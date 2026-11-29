import type { Queryable } from "../dal/db";
import { getEmails } from "../dal/emails";
import { getTotp, listPasskeys } from "../dal/credentials";
import { insertToken } from "../dal/tokens";
import type { TokenKind } from "../dal/tokens";
import { getUser } from "../dal/users";
import { clock } from "../clock";
import { config } from "../config";
import { decryptField, encryptField, randomToken, sha256, uuid } from "../crypto";
import { queueMail } from "../mail/outbox";
import type { MailTemplate, MailVars } from "../mail/templates";

export type StrongestFactor = "passkey" | "totp" | "password";

export async function factorState(userId: string, tx?: Queryable) {
  const [passkeys, totp] = await Promise.all([listPasskeys(userId, tx), getTotp(userId, tx)]);
  const totpOn = !!totp?.confirmed_at;
  const strongest: StrongestFactor = passkeys.length > 0 ? "passkey" : totpOn ? "totp" : "password";
  return { passkeys, totpOn, mfaEnabled: passkeys.length > 0 || totpOn, strongest };
}

/** Creates a single-use token and returns the raw value. Only its SHA-256 is stored. */
export async function issueToken(
  kind: TokenKind,
  userId: string,
  ttlMs: number,
  extra: { emailId?: string | null; subjectId?: string | null; payload?: string | null } = {},
  tx?: Queryable,
): Promise<string> {
  const raw = randomToken();
  const now = clock.now();
  await insertToken({ id: uuid(), kind, tokenHash: sha256(raw), userId, ...extra, expiresAt: new Date(now.getTime() + ttlMs), now }, tx);
  return raw;
}

export async function notMeLink(userId: string, tx?: Queryable): Promise<string> {
  const t = await issueToken("not_me", userId, config.tokens.notMeMs, {}, tx);
  return `${config.origin}/not-me?token=${t}`;
}

/**
 * Security notification to the primary address and, when verified, the recovery address.
 * Every message carries a "This was not me" link.
 */
export async function notifySecurity(userId: string, template: MailTemplate, vars: MailVars = {}, tx?: Queryable, extraRecipients: string[] = []): Promise<void> {
  const [user, emails] = await Promise.all([getUser(userId, tx), getEmails(userId, tx)]);
  if (!user) return;
  const notMe = await notMeLink(userId, tx);
  const recipients = new Set<string>(extraRecipients);
  if (emails.primary) recipients.add(emails.primary.address);
  if (emails.recovery?.verified_at) recipients.add(emails.recovery.address);
  for (const r of recipients) await queueMail(template, r, { name: user.display_name, notMeLink: notMe, ...vars }, tx);
}

/** Encrypted token payload, stored as "keyId.ciphertext" so the key can rotate. */
export function sealPayload(plaintext: string): string {
  const e = encryptField(plaintext);
  return `${e.keyId}.${e.ciphertext}`;
}

export function openPayload(sealed: string): string | null {
  const dot = sealed.indexOf(".");
  if (dot < 1) return null;
  try {
    return decryptField(sealed.slice(dot + 1), sealed.slice(0, dot));
  } catch {
    return null;
  }
}

export function maskEmail(address: string): string {
  const [local, domain] = address.split("@");
  if (!domain) return address;
  const keep = local.length <= 3 ? local.slice(0, 1) : local.slice(0, 5);
  return `${keep}\u2022\u2022\u2022@${domain}`;
}
