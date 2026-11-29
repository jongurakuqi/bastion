import { randomInt } from "node:crypto";
import { hmac } from "../crypto";

/** Crockford-style alphabet without I, L, O, U to avoid misreading. 10 characters = 50 bits. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const RECOVERY_CODE_COUNT = 10;

export function generateRecoveryCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
    let c = "";
    for (let j = 0; j < 10; j++) c += ALPHABET[randomInt(ALPHABET.length)];
    codes.push(`${c.slice(0, 5)}-${c.slice(5)}`);
  }
  return codes;
}

export function normaliseRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

/** Keyed hash at rest. The codes are high-entropy, so a slow hash is not needed. */
export function hashRecoveryCode(code: string): string {
  return hmac(`rc:${normaliseRecoveryCode(code)}`);
}

export function looksLikeRecoveryCode(input: string): boolean {
  return normaliseRecoveryCode(input).length === 10;
}
