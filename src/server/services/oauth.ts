import "server-only";
import { createHash } from "node:crypto";
import { findPrimaryByAddress, insertVerifiedEmail, markEmailVerified, normaliseEmail } from "../dal/emails";
import { clearLocalCredentials, findFederated, insertFederated, touchFederated } from "../dal/federated";
import type { ProviderName } from "../dal/federated";
import { getDb } from "../dal/db";
import { putChallenge, takeChallenge } from "../dal/misc";
import type { ChallengePurpose } from "../dal/misc";
import { revokeAllSessions } from "../dal/sessions";
import { insertUser } from "../dal/users";
import { enforce, POLICIES } from "../abuse/rate-limit";
import { audit } from "../audit/audit";
import { signEs256, verifyJwt } from "../auth/provider-jwt";
import type { JwtAlg } from "../auth/provider-jwt";
import { clock } from "../clock";
import { config } from "../config";
import type { RequestContext } from "../context";
import { randomToken, sha256, uuid } from "../crypto";
import { AppError } from "../errors";
import { createSession } from "../session/session";
import type { Factor } from "../session/session";
import { persistLedger } from "../export/workbook";
import { factorState } from "./common";
import { afterFullSignIn } from "./identity";
import type { SignInResult } from "./identity";

export type Provider = ProviderName;

type Flow = "off" | "denied" | "failed" | "email";

export class ProviderFlow extends Error {
  readonly flow: Flow;
  constructor(flow: Flow) {
    super(flow);
    this.name = "ProviderFlow";
    this.flow = flow;
  }
}

type Pending = { verifier: string; nonce: string; redirectUri: string };

type Jwk = JsonWebKey & { kid?: string };

const jwksCache = new Map<string, { at: number; keys: Jwk[] }>();

function purpose(provider: Provider): ChallengePurpose {
  switch (provider) {
    case "google":
      return "oauth_google";
    case "apple":
      return "oauth_apple";
    default: {
      const unreachable: never = provider;
      return unreachable;
    }
  }
}

function configured(provider: Provider): boolean {
  switch (provider) {
    case "google":
      return config.google.clientId !== "" && config.google.clientSecret !== "";
    case "apple":
      return (
        config.apple.clientId !== "" &&
        config.apple.teamId !== "" &&
        config.apple.keyId !== "" &&
        config.apple.privateKey.includes("PRIVATE KEY")
      );
    default: {
      const unreachable: never = provider;
      return unreachable;
    }
  }
}

function callbackUrl(provider: Provider): string {
  return `${config.origin}/api/auth/${provider}/callback`;
}

function pkce(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function displayName(raw: string | null, email: string): string {
  const cleaned = (raw ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (cleaned.length > 0) return cleaned;
  const local = email.split("@")[0]?.replace(/[^A-Za-z0-9 .'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  return local && local.length > 0 ? local : "Responder";
}

function personName(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { name?: { firstName?: unknown; lastName?: unknown } };
    const parts = [parsed.name?.firstName, parsed.name?.lastName].filter((part): part is string => typeof part === "string");
    const name = parts.map((part) => part.trim()).filter(Boolean).join(" ");
    return name || null;
  } catch {
    return null;
  }
}

function readPending(raw: string): Pending | null {
  try {
    const parsed = JSON.parse(raw) as Partial<Pending>;
    if (!parsed.verifier || !parsed.nonce || !parsed.redirectUri) return null;
    return { verifier: parsed.verifier, nonce: parsed.nonce, redirectUri: parsed.redirectUri };
  } catch {
    return null;
  }
}

async function loadJwks(url: string, force: boolean): Promise<Jwk[]> {
  const hit = jwksCache.get(url);
  if (!force && hit && clock.now().getTime() - hit.at < 60 * 60 * 1000) return hit.keys;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new ProviderFlow("failed");
  const body = (await res.json()) as { keys?: Jwk[] };
  const keys = body.keys ?? [];
  jwksCache.set(url, { at: clock.now().getTime(), keys });
  return keys;
}

async function verifyIdentity(token: string, url: string, alg: JwtAlg): Promise<Record<string, unknown>> {
  const header = JSON.parse(Buffer.from(token.split(".")[0] ?? "", "base64url").toString("utf8")) as { kid?: string };
  let keys = await loadJwks(url, false);
  let jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await loadJwks(url, true);
    jwk = keys.find((key) => key.kid === header.kid);
  }
  if (!jwk) throw new ProviderFlow("failed");
  try {
    return verifyJwt(token, jwk, alg);
  } catch {
    throw new ProviderFlow("failed");
  }
}

function assertClaims(claims: Record<string, unknown>, opts: { iss: string[]; aud: string; nonce: string }): void {
  const exp = typeof claims.exp === "number" ? claims.exp : Number(claims.exp);
  if (!Number.isFinite(exp) || exp * 1000 < clock.now().getTime() - 60_000) throw new ProviderFlow("failed");
  if (!opts.iss.includes(String(claims.iss))) throw new ProviderFlow("failed");
  const aud = claims.aud;
  const matches = Array.isArray(aud) ? aud.includes(opts.aud) : aud === opts.aud;
  if (!matches) throw new ProviderFlow("failed");
  if (claims.nonce !== opts.nonce) throw new ProviderFlow("failed");
}

function readEmail(claims: Record<string, unknown>): { email: string; verified: boolean } | null {
  if (typeof claims.email !== "string") return null;
  const email = claims.email.trim();
  if (email.length < 3 || email.length > 254 || !email.includes("@")) return null;
  const flag = claims.email_verified;
  return { email, verified: flag === true || flag === "true" };
}

function appleSecret(): string {
  const now = Math.floor(clock.now().getTime() / 1000);
  return signEs256(
    config.apple.privateKey,
    { alg: "ES256", kid: config.apple.keyId, typ: "JWT" },
    { iss: config.apple.teamId, iat: now, exp: now + 3600, aud: "https://appleid.apple.com", sub: config.apple.clientId },
  );
}

async function exchange(provider: Provider, code: string, pending: Pending): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: pending.redirectUri,
    client_id: provider === "google" ? config.google.clientId : config.apple.clientId,
    code_verifier: pending.verifier,
  });
  if (provider === "google") body.set("client_secret", config.google.clientSecret);
  else body.set("client_secret", appleSecret());
  const endpoint = provider === "google" ? "https://oauth2.googleapis.com/token" : "https://appleid.apple.com/auth/token";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(8000),
  });
  const json = (await res.json().catch(() => null)) as { id_token?: unknown } | null;
  if (!res.ok || !json || typeof json.id_token !== "string") throw new ProviderFlow("failed");
  return json.id_token;
}

function isRace(err: unknown): boolean {
  const message = err instanceof Error ? err.message : "";
  return message.includes("emails_primary_normalised_uq") || message.includes("federated_provider_subject_uq");
}

async function linkAccount(
  provider: Provider,
  subject: string,
  email: { email: string; verified: boolean } | null,
  profileName: string | null,
  ctx: RequestContext,
): Promise<string> {
  const now = clock.now();
  const db = await getDb();
  return db.tx(async (tx) => {
    const existing = await findFederated(provider, subject, tx);
    if (existing) {
      const next = email?.verified ? normaliseEmail(email.email) : existing.email;
      await touchFederated(existing.id, next, now, tx);
      return existing.user_id;
    }
    if (!email?.verified) throw new ProviderFlow("email");
    const normalised = normaliseEmail(email.email);
    const primary = await findPrimaryByAddress(email.email, tx);
    if (primary) {
      const unproven = !primary.verified_at;
      if (unproven) {
        await clearLocalCredentials(primary.user_id, tx);
        await revokeAllSessions(primary.user_id, "provider_claim", now, null, tx);
      }
      await markEmailVerified(primary.id, now, tx);
      await insertFederated({ id: uuid(), userId: primary.user_id, provider, subject, email: normalised, now }, tx);
      await audit(
        { action: "auth.provider.link", outcome: "success", subjectUserId: primary.user_id, ctx, detail: { provider, unverifiedClaim: unproven } },
        tx,
      );
      return primary.user_id;
    }
    const userId = uuid();
    await insertUser({ id: userId, displayName: displayName(profileName, email.email), region: "DE", language: "en", now }, tx);
    await insertVerifiedEmail({ id: uuid(), userId, address: email.email, now }, tx);
    await insertFederated({ id: uuid(), userId, provider, subject, email: normalised, now }, tx);
    await audit({ action: "auth.register", outcome: "success", subjectUserId: userId, ctx, detail: { provider } }, tx);
    return userId;
  });
}

/** Starts the provider redirect. The PKCE verifier stays on the server, keyed by the state. */
export async function beginProvider(provider: Provider, ctx: RequestContext): Promise<string> {
  await enforce([[`signin:ip:${ctx.ip ?? "none"}`, POLICIES.signinIp]]);
  if (!configured(provider)) throw new ProviderFlow("off");
  if (provider === "apple") {
    try {
      appleSecret();
    } catch {
      throw new ProviderFlow("failed");
    }
  }
  const verifier = randomToken();
  const nonce = randomToken();
  const state = randomToken();
  const redirectUri = callbackUrl(provider);
  const now = clock.now();
  await putChallenge({
    id: uuid(),
    handleHash: sha256(state),
    purpose: purpose(provider),
    challenge: JSON.stringify({ verifier, nonce, redirectUri } satisfies Pending),
    userId: null,
    expiresAt: new Date(now.getTime() + 10 * 60_000),
    now,
  });
  const url =
    provider === "google" ? new URL("https://accounts.google.com/o/oauth2/v2/auth") : new URL("https://appleid.apple.com/auth/authorize");
  const clientId = provider === "google" ? config.google.clientId : config.apple.clientId;
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", provider === "google" ? "openid email profile" : "name email");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", pkce(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  if (provider === "google") url.searchParams.set("prompt", "select_account");
  else url.searchParams.set("response_mode", "form_post");
  return url.toString();
}

/** Completes the provider callback and opens a session. */
export async function finishProvider(
  provider: Provider,
  input: { code: string | null; state: string | null; error: string | null; name: string | null },
  ctx: RequestContext,
): Promise<SignInResult> {
  await enforce([[`signin:ip:${ctx.ip ?? "none"}`, POLICIES.signinIp]]);
  if (!configured(provider)) throw new ProviderFlow("off");
  if (input.error) {
    if (input.state) await takeChallenge(sha256(input.state), purpose(provider), clock.now());
    throw new ProviderFlow(input.error === "access_denied" ? "denied" : "failed");
  }
  if (!input.code || !input.state) throw new ProviderFlow("failed");
  const stored = await takeChallenge(sha256(input.state), purpose(provider), clock.now());
  const pending = stored ? readPending(stored.challenge) : null;
  if (!pending) throw new ProviderFlow("failed");
  const idToken = await exchange(provider, input.code, pending);
  const claims = await verifyIdentity(
    idToken,
    provider === "google" ? "https://www.googleapis.com/oauth2/v3/certs" : "https://appleid.apple.com/auth/keys",
    provider === "google" ? "RS256" : "ES256",
  );
  assertClaims(claims, {
    iss: provider === "google" ? ["https://accounts.google.com", "accounts.google.com"] : ["https://appleid.apple.com"],
    aud: provider === "google" ? config.google.clientId : config.apple.clientId,
    nonce: pending.nonce,
  });
  if (typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 255) throw new ProviderFlow("failed");
  const email = readEmail(claims);
  const profileName = provider === "apple" ? personName(input.name) : typeof claims.name === "string" ? claims.name : null;
  let userId: string;
  try {
    userId = await linkAccount(provider, claims.sub, email, profileName, ctx);
  } catch (err) {
    if (!isRace(err)) throw err;
    userId = await linkAccount(provider, claims.sub, email, profileName, ctx);
  }
  const factor: Factor = provider;
  const f = await factorState(userId);
  if (f.mfaEnabled) {
    const issued = await createSession(userId, "mfa_pending", [factor], ctx, { freshStepUp: false });
    await audit({ action: "auth.signin.provider", outcome: "success", subjectUserId: userId, sessionId: issued.session.id, ctx, detail: { provider, next: "mfa" } });
    await persistLedger();
    const methods: Array<"passkey" | "totp" | "recovery_code"> = [];
    if (f.passkeys.length) methods.push("passkey");
    if (f.totpOn) methods.push("totp");
    methods.push("recovery_code");
    return { kind: "mfa_required", issued, methods };
  }
  const issued = await createSession(userId, "full", [factor], ctx, { freshStepUp: true });
  await afterFullSignIn(userId, issued.session, ctx, [factor]);
  return { kind: "signed_in", issued };
}

/** Maps a provider failure to the gate query code. Never includes a token or a secret. */
export function flowCode(provider: Provider, err: unknown): string {
  if (err instanceof ProviderFlow) {
    switch (err.flow) {
      case "off":
        return `${provider}_off`;
      case "denied":
      case "failed":
      case "email":
        return err.flow;
      default: {
        const unreachable: never = err.flow;
        return unreachable;
      }
    }
  }
  if (err instanceof AppError && err.code === "rate_limited") return "limited";
  console.error("provider sign-in", provider, err instanceof Error ? err.name : "error");
  return "failed";
}
