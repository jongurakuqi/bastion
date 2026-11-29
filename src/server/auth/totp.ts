import * as OTPAuth from "otpauth";
import { config } from "../config";

/**
 * RFC 6238 TOTP via the otpauth library: HMAC-SHA1, 6 digits, 30 seconds.
 * SHA-1 here is HMAC inside TOTP, which is what authenticator apps implement
 * (documented exception X8 in PLAN-09). One step of drift is accepted.
 */
const PERIOD = 30;

export function newTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

function totp(secretB32: string, label: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: config.rpName,
    label,
    algorithm: "SHA1",
    digits: 6,
    period: PERIOD,
    secret: OTPAuth.Secret.fromBase32(secretB32),
  });
}

export function totpUri(secretB32: string, label: string): string {
  return totp(secretB32, label).toString();
}

/** Returns the absolute time step that matched, or null. Callers reject steps already used. */
export function matchTotp(secretB32: string, code: string, now: Date): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const delta = totp(secretB32, "x").validate({ token: code, timestamp: now.getTime(), window: 1 });
  if (delta === null) return null;
  return Math.floor(now.getTime() / 1000 / PERIOD) + delta;
}

/** Test helper: the code an authenticator would show at `at`. */
export function generateTotp(secretB32: string, at: Date): string {
  return totp(secretB32, "x").generate({ timestamp: at.getTime() });
}
