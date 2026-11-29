import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

/** 256-bit random token, base64url. Used for sessions, CSRF and single-use links. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function uuid(): string {
  return randomUUID();
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

type Keys = { hmac: Buffer; field: Buffer; fieldKeyId: string };

const g = globalThis as typeof globalThis & { __bxKeys?: Keys };

function decodeKey(name: string): Buffer | null {
  const raw = process.env[name];
  if (!raw) return null;
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error(`${name} must be 32 bytes, base64 encoded`);
  return buf;
}

/**
 * Keys come from the secrets store in staging and production (BX_HMAC_KEY, BX_FIELD_KEY).
 * In development only, missing keys are generated once into the git-ignored data directory.
 */
function keys(): Keys {
  if (g.__bxKeys) return g.__bxKeys;
  let hmac = decodeKey("BX_HMAC_KEY");
  let field = decodeKey("BX_FIELD_KEY");
  if ((!hmac || !field) && config.env === "production") {
    throw new Error("BX_HMAC_KEY and BX_FIELD_KEY are required in production");
  }
  if (!hmac || !field) {
    const file = path.join(config.dataDir, "dev-keys.json");
    let stored: { hmac: string; field: string } | null = null;
    if (config.dbMode !== "memory" && fs.existsSync(file)) stored = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!stored) {
      stored = { hmac: randomBytes(32).toString("base64"), field: randomBytes(32).toString("base64") };
      if (config.dbMode !== "memory") {
        fs.mkdirSync(config.dataDir, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(stored), { mode: 0o600 });
      }
    }
    hmac ??= Buffer.from(stored.hmac, "base64");
    field ??= Buffer.from(stored.field, "base64");
  }
  g.__bxKeys = { hmac, field, fieldKeyId: process.env.BX_FIELD_KEY_ID || "k1" };
  return g.__bxKeys;
}

export function hmac(value: string): string {
  return createHmac("sha256", keys().hmac).update(value, "utf8").digest("hex");
}

/** AES-256-GCM field encryption. Output: base64url(iv | tag | ciphertext). */
export function encryptField(plaintext: string): { ciphertext: string; keyId: string } {
  const k = keys();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k.field, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return { ciphertext: Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64url"), keyId: k.fieldKeyId };
}

export function decryptField(ciphertext: string, keyId: string): string {
  const k = keys();
  if (keyId !== k.fieldKeyId) throw new Error(`unknown field key id ${keyId}`);
  const buf = Buffer.from(ciphertext, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", k.field, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}
