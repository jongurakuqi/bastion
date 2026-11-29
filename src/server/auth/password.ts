import { createHash } from "node:crypto";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { config } from "../config";

/**
 * Argon2id at the first OWASP Password Storage configuration (m=19 MiB, t=2, p=1).
 * Parameters are encoded in the PHC string, so raising them later rehashes on next sign-in.
 */
export const ARGON2_PARAMS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

/** NFC so that visually identical input from different keyboards hashes the same. */
function prepare(password: string): string {
  return password.normalize("NFC");
}

export async function hashPassword(password: string): Promise<string> {
  return argonHash(prepare(password), ARGON2_PARAMS);
}

export async function verifyPassword(phc: string, password: string): Promise<boolean> {
  try {
    return await argonVerify(phc, prepare(password));
  } catch {
    return false;
  }
}

export function needsRehash(phc: string): boolean {
  const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(phc);
  if (!m) return true;
  return Number(m[1]) < ARGON2_PARAMS.memoryCost || Number(m[2]) < ARGON2_PARAMS.timeCost || Number(m[3]) !== ARGON2_PARAMS.parallelism;
}

let dummyHash: Promise<string> | null = null;

/** Verifies against a fixed hash so unknown accounts cost the same time as known ones. */
export async function burnPasswordVerify(password: string): Promise<void> {
  dummyHash ??= hashPassword("bastion-timing-equaliser-not-a-password");
  await verifyPassword(await dummyHash, password);
}

export type PolicyResult = { ok: true; breachCheck: "clean" | "unavailable" | "disabled" } | { ok: false; reason: string };

export type BreachFetcher = (prefix: string) => Promise<string>;

const defaultFetcher: BreachFetcher = async (prefix) => {
  const res = await fetch(config.breachCheck.endpoint + prefix, {
    headers: { "Add-Padding": "true", "User-Agent": "Bastion-Account-Security" },
    signal: AbortSignal.timeout(config.breachCheck.timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`range API status ${res.status}`);
  return res.text();
};

const g = globalThis as typeof globalThis & { __bxBreachFetcher?: BreachFetcher };

export function setBreachFetcher(f: BreachFetcher | null): void {
  g.__bxBreachFetcher = f ?? undefined;
}

/**
 * k-anonymity range query: only the first 5 hex characters of the SHA-1 leave the server.
 * Padding is requested so the response size does not reveal the suffix count.
 */
export async function breachCount(password: string): Promise<number> {
  const sha1 = createHash("sha1").update(prepare(password), "utf8").digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  const body = await (g.__bxBreachFetcher ?? defaultFetcher)(prefix);
  for (const line of body.split(/\r?\n/)) {
    const [s, c] = line.trim().split(":");
    if (s === suffix) return Number(c) || 0;
  }
  return 0;
}

function containsPersonal(password: string, name: string | null, email: string | null): boolean {
  const pw = password.normalize("NFKC").toLowerCase();
  const parts: string[] = [];
  if (email) {
    const e = email.toLowerCase();
    parts.push(e);
    const local = e.split("@")[0];
    if (local.length >= 3) parts.push(local);
  }
  if (name) {
    const n = name.normalize("NFKC").toLowerCase();
    if (n.replace(/\s+/g, "").length >= 3) parts.push(n.replace(/\s+/g, ""));
    for (const token of n.split(/[\s\-_.]+/)) if (token.length >= 3) parts.push(token);
  }
  return parts.some((p) => pw.includes(p));
}

/**
 * NIST SP 800-63B and prompt 07 section 3: length 12 to 128 code points, any Unicode,
 * no composition rules, not in a breach corpus, not containing the user's name or email.
 */
export async function checkPasswordPolicy(password: string, who: { name: string | null; email: string | null }): Promise<PolicyResult> {
  const length = [...prepare(password)].length;
  if (length < config.password.min) return { ok: false, reason: `Use at least ${config.password.min} characters.` };
  if (length > config.password.max) return { ok: false, reason: `Use at most ${config.password.max} characters.` };
  if (containsPersonal(password, who.name, who.email)) return { ok: false, reason: "Do not include your name or email address." };
  if (!config.breachCheck.enabled) return { ok: true, breachCheck: "disabled" };
  try {
    const n = await breachCount(password);
    if (n > 0) return { ok: false, reason: "This password appears in known data breaches. Choose a different one." };
    return { ok: true, breachCheck: "clean" };
  } catch {
    if (config.breachCheck.onUnavailable === "deny") {
      return { ok: false, reason: "We could not check this password right now. Try again in a moment." };
    }
    return { ok: true, breachCheck: "unavailable" };
  }
}
