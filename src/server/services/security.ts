import "server-only";
import { z } from "zod";
import { getDb } from "../dal/db";
import { findPrimaryByAddress, getEmails, deleteEmail, upsertEmail, normaliseEmail } from "../dal/emails";
import {
  acceptTotpStep,
  countRecoveryCodes,
  deletePasskey,
  deleteRecoveryCodes,
  deleteTotp,
  getPasswordHash,
  getTotp,
  insertPasskey,
  listPasskeys,
  putPendingTotp,
  renamePasskey,
  replaceRecoveryCodes,
  setPasswordHash,
  touchPasskey,
  getPasskeyByCredentialId,
} from "../dal/credentials";
import { putChallenge, takeChallenge } from "../dal/misc";
import { getSessionById, listActiveSessions, restoreSession, revokeAllSessions, revokeSession } from "../dal/sessions";
import type { SessionRow } from "../dal/sessions";
import { getUser } from "../dal/users";
import { enforce, POLICIES } from "../abuse/rate-limit";
import { audit } from "../audit/audit";
import { checkPasswordPolicy, hashPassword, verifyPassword } from "../auth/password";
import { generateRecoveryCodes, hashRecoveryCode } from "../auth/recovery-codes";
import { matchTotp, newTotpSecret, totpUri } from "../auth/totp";
import { authenticationOptions, registrationOptions, verifyAuthentication, verifyRegistration } from "../auth/webauthn";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "../auth/webauthn";
import { clock } from "../clock";
import { config } from "../config";
import type { RequestContext } from "../context";
import { decryptField, encryptField, randomToken, sha256, uuid } from "../crypto";
import { AppError } from "../errors";
import { queueMail, scheduleDelivery } from "../mail/outbox";
import { elevateSession, requireStepUp } from "../session/session";
import type { Factor, IssuedSession } from "../session/session";
import { factorState, issueToken, maskEmail, notifySecurity, sealPayload } from "./common";
import { verifyCodeFactor } from "./identity";

export const StepUpPasswordInput = z.strictObject({ method: z.literal("password"), password: z.string().min(1).max(1024) });
export const StepUpCodeInput = z.strictObject({ method: z.literal("code"), code: z.string().trim().min(6).max(32) });
export const StepUpInput = z.discriminatedUnion("method", [StepUpPasswordInput, StepUpCodeInput]);
export const TotpConfirmInput = z.strictObject({ code: z.string().trim().regex(/^\d{6}$/) });
export const PasskeyNameInput = z.strictObject({ name: z.string().trim().min(1).max(64) });
export const EmailChangeInput = z.strictObject({ email: z.string().trim().min(3).max(254).email() });
export const PasswordChangeInput = z.strictObject({ password: z.string().min(1).max(1024) });
export const SessionIdInput = z.strictObject({ sessionId: z.string().uuid() });

// Overview -------------------------------------------------------------------

export type SessionView = {
  id: string;
  current: boolean;
  browser: string | null;
  os: string | null;
  deviceKind: string | null;
  city: string | null;
  country: string | null;
  lastActiveAt: string;
  createdAt: string;
};

export type SecurityOverview = {
  primaryEmail: { address: string; verified: boolean } | null;
  recoveryEmail: { masked: string; verified: boolean } | null;
  passwordUpdatedAt: string | null;
  totp: boolean;
  passkeys: Array<{ id: string; name: string; createdAt: string; lastUsedAt: string | null; backedUp: boolean }>;
  recoveryCodes: { total: number; unused: number };
  strongestFactor: "passkey" | "totp" | "password";
  hasPassword: boolean;
  stepUpFreshUntil: string | null;
  checkup: { mfa: boolean; recoveryEmail: boolean; passkey: boolean; emailVerified: boolean; completed: number };
  sessions: SessionView[];
};

export async function securityOverview(s: SessionRow): Promise<SecurityOverview> {
  const now = clock.now();
  const [emails, pw, f, codes, sessions] = await Promise.all([
    getEmails(s.user_id),
    getPasswordHash(s.user_id),
    factorState(s.user_id),
    countRecoveryCodes(s.user_id),
    listActiveSessions(s.user_id, now),
  ]);
  const checkup = {
    mfa: f.mfaEnabled,
    recoveryEmail: !!emails.recovery?.verified_at,
    passkey: f.passkeys.length > 0,
    emailVerified: !!emails.primary?.verified_at,
    completed: 0,
  };
  checkup.completed = [checkup.mfa, checkup.recoveryEmail, checkup.passkey, checkup.emailVerified].filter(Boolean).length;
  return {
    primaryEmail: emails.primary ? { address: emails.primary.address, verified: !!emails.primary.verified_at } : null,
    recoveryEmail: emails.recovery ? { masked: maskEmail(emails.recovery.address), verified: !!emails.recovery.verified_at } : null,
    passwordUpdatedAt: pw?.updated_at.toISOString() ?? null,
    totp: f.totpOn,
    passkeys: f.passkeys.map((p) => ({ id: p.id, name: p.name, createdAt: p.created_at.toISOString(), lastUsedAt: p.last_used_at?.toISOString() ?? null, backedUp: p.backed_up })),
    recoveryCodes: codes,
    strongestFactor: f.strongest,
    hasPassword: !!pw,
    stepUpFreshUntil: s.step_up_at ? new Date(s.step_up_at.getTime() + config.session.stepUpMs).toISOString() : null,
    checkup,
    sessions: sessions.map((x) => ({
      id: x.id,
      current: x.id === s.id,
      browser: x.browser,
      os: x.os,
      deviceKind: x.device_kind,
      city: x.city,
      country: x.country,
      lastActiveAt: x.last_activity_at.toISOString(),
      createdAt: x.created_at.toISOString(),
    })),
  };
}

// Step-up ----------------------------------------------------------------------

/**
 * Fresh authentication with the strongest enrolled factor (prompt 07 section 6):
 * passkey if any, otherwise TOTP, otherwise password. A recovery code is accepted
 * whenever MFA is on, so a user who lost an authenticator can still remove it.
 */
export async function stepUp(s: SessionRow, input: z.infer<typeof StepUpInput>, ctx: RequestContext): Promise<IssuedSession> {
  await enforce([[`stepup:session:${s.id}`, POLICIES.stepUpSession]]);
  const f = await factorState(s.user_id);
  let factor: Factor;
  if (input.method === "password") {
    if (f.strongest !== "password") throw new AppError("forbidden", "Use your strongest sign-in method to confirm.");
    const pw = await getPasswordHash(s.user_id);
    if (!pw) throw new AppError("forbidden", "This account signs in with Google or Apple. Sign in that way again to confirm.");
    if (!(await verifyPassword(pw.phc_hash, input.password))) {
      await audit({ action: "stepup", outcome: "failure", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { method: "password" } });
      throw new AppError("invalid_credentials", "That password is not correct.", { fields: { password: "That password is not correct." } });
    }
    factor = "password";
  } else {
    if (!f.mfaEnabled) throw new AppError("forbidden", "Confirm with your password.");
    if (f.strongest === "passkey" && /^\d{6}$/.test(input.code.replace(/\s+/g, ""))) {
      throw new AppError("forbidden", "Confirm with your passkey or a recovery code.");
    }
    factor = await verifyCodeFactor(s.user_id, input.code, ctx, s.id);
  }
  const issued = await elevateSession(s, [factor], { freshStepUp: true });
  await audit({ action: "stepup", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { method: factor } });
  return issued;
}

export async function passkeyStepUpOptions(s: SessionRow) {
  const passkeys = await listPasskeys(s.user_id);
  if (passkeys.length === 0) throw new AppError("not_found", "No passkey is enrolled.");
  const options = await authenticationOptions(passkeys);
  const handle = randomToken();
  const now = clock.now();
  await putChallenge({ id: uuid(), handleHash: sha256(handle), purpose: "passkey_stepup", challenge: options.challenge, userId: s.user_id, expiresAt: new Date(now.getTime() + 5 * 60_000), now });
  return { handle, options };
}

export async function passkeyStepUp(s: SessionRow, handle: string | null, response: AuthenticationResponseJSON, ctx: RequestContext): Promise<IssuedSession> {
  await enforce([[`stepup:session:${s.id}`, POLICIES.stepUpSession]]);
  const now = clock.now();
  const ch = handle ? await takeChallenge(sha256(handle), "passkey_stepup", now) : null;
  const cred = await getPasskeyByCredentialId(response.id);
  let ok = !!ch && ch.user_id === s.user_id && !!cred && cred.user_id === s.user_id;
  if (ok && cred && ch) {
    try {
      const v = await verifyAuthentication(response, ch.challenge, cred);
      if (v) await touchPasskey(cred.id, v.newCounter, v.backedUp, now);
      ok = !!v;
    } catch {
      ok = false;
    }
  }
  if (!ok) {
    await audit({ action: "stepup", outcome: "failure", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { method: "passkey" } });
    throw new AppError("invalid_credentials", "That passkey could not be verified.");
  }
  const issued = await elevateSession(s, ["passkey"], { freshStepUp: true });
  await audit({ action: "stepup", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { method: "passkey" } });
  return issued;
}

// TOTP -----------------------------------------------------------------------------

export async function beginTotp(s: SessionRow): Promise<{ secret: string; uri: string }> {
  requireStepUp(s);
  const existing = await getTotp(s.user_id);
  if (existing?.confirmed_at) throw new AppError("conflict", "An authenticator app is already set up.");
  const emails = await getEmails(s.user_id);
  const secret = newTotpSecret();
  const enc = encryptField(secret);
  await putPendingTotp(s.user_id, enc.ciphertext, enc.keyId, clock.now());
  return { secret, uri: totpUri(secret, emails.primary?.address ?? "Bastion account") };
}

/** Confirms the pending secret with a first code. Turning MFA on issues ten recovery codes, shown once. */
export async function confirmTotp(s: SessionRow, code: string, ctx: RequestContext): Promise<{ recoveryCodes: string[] | null }> {
  requireStepUp(s);
  const t = await getTotp(s.user_id);
  if (!t || t.confirmed_at) throw new AppError("conflict", "Start authenticator setup again.");
  const now = clock.now();
  const step = matchTotp(decryptField(t.secret_ciphertext, t.key_id), code, now);
  if (step === null || !(await acceptTotpStep(s.user_id, step, now))) {
    await audit({ action: "mfa.totp.enable", outcome: "failure", subjectUserId: s.user_id, sessionId: s.id, ctx });
    throw new AppError("invalid_credentials", "That code is not valid.", { fields: { code: "That code is not valid." } });
  }
  const before = await countRecoveryCodes(s.user_id);
  const codes = before.total === 0 ? await writeRecoveryCodes(s.user_id) : null;
  const db = await getDb();
  await db.tx(async (tx) => {
    await notifySecurity(s.user_id, "mfa_changed", { detail: "An authenticator app was turned on for your account." }, tx);
    await audit({ action: "mfa.totp.enable", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx }, tx);
  });
  scheduleDelivery();
  return { recoveryCodes: codes };
}

async function lastStrongFactorGuard(s: SessionRow, removing: "totp" | "passkey"): Promise<{ last: boolean }> {
  const f = await factorState(s.user_id);
  const remaining = (removing === "totp" ? 0 : f.totpOn ? 1 : 0) + (removing === "passkey" ? f.passkeys.length - 1 : f.passkeys.length);
  return { last: remaining <= 0 };
}

export async function disableTotp(s: SessionRow, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const { last } = await lastStrongFactorGuard(s, "totp");
  const db = await getDb();
  await db.tx(async (tx) => {
    await deleteTotp(s.user_id, tx);
    if (last) await deleteRecoveryCodes(s.user_id, tx);
    await notifySecurity(s.user_id, "mfa_changed", { detail: last ? "The authenticator app was removed. Multi-factor authentication is now off." : "The authenticator app was removed." }, tx);
    await audit({ action: "mfa.totp.disable", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { lastStrongFactor: last } }, tx);
  });
  scheduleDelivery();
}

async function writeRecoveryCodes(userId: string): Promise<string[]> {
  const codes = generateRecoveryCodes();
  await replaceRecoveryCodes(userId, uuid(), codes.map(hashRecoveryCode), codes.map(() => uuid()), clock.now());
  return codes;
}

export async function regenerateRecoveryCodes(s: SessionRow, ctx: RequestContext): Promise<string[]> {
  requireStepUp(s);
  const f = await factorState(s.user_id);
  if (!f.mfaEnabled) throw new AppError("conflict", "Turn on multi-factor authentication first.");
  const codes = await writeRecoveryCodes(s.user_id);
  await notifySecurity(s.user_id, "recovery_codes_regenerated");
  await audit({ action: "mfa.recovery.regenerate", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx });
  scheduleDelivery();
  return codes;
}

// Passkeys ---------------------------------------------------------------------------

export async function passkeyRegistrationOptions(s: SessionRow) {
  requireStepUp(s);
  const [user, emails, existing] = await Promise.all([getUser(s.user_id), getEmails(s.user_id), listPasskeys(s.user_id)]);
  if (!user || !emails.primary) throw new AppError("not_found", "Account not found.");
  const options = await registrationOptions({ id: user.id, email: emails.primary.address, name: user.display_name }, existing);
  const handle = randomToken();
  const now = clock.now();
  await putChallenge({ id: uuid(), handleHash: sha256(handle), purpose: "passkey_register", challenge: options.challenge, userId: s.user_id, expiresAt: new Date(now.getTime() + 5 * 60_000), now });
  return { handle, options };
}

export async function registerPasskey(
  s: SessionRow,
  handle: string | null,
  response: RegistrationResponseJSON,
  name: string,
  ctx: RequestContext,
): Promise<{ id: string; name: string; recoveryCodes: string[] | null }> {
  requireStepUp(s);
  const now = clock.now();
  const ch = handle ? await takeChallenge(sha256(handle), "passkey_register", now) : null;
  if (!ch || ch.user_id !== s.user_id) throw new AppError("invalid_token", "Passkey setup expired. Try again.");
  let v: Awaited<ReturnType<typeof verifyRegistration>> = null;
  try {
    v = await verifyRegistration(response, ch.challenge);
  } catch {
    v = null;
  }
  if (!v) {
    await audit({ action: "passkey.add", outcome: "failure", subjectUserId: s.user_id, sessionId: s.id, ctx });
    throw new AppError("invalid_credentials", "That passkey could not be verified.");
  }
  const id = uuid();
  const cleanName = name.trim().slice(0, 64) || "Passkey";
  await insertPasskey({ id, userId: s.user_id, credentialId: v.credentialId, publicKey: v.publicKey, signCount: v.counter, transports: v.transports, deviceType: v.deviceType, backedUp: v.backedUp, aaguid: v.aaguid, name: cleanName, now });
  const before = await countRecoveryCodes(s.user_id);
  const codes = before.total === 0 ? await writeRecoveryCodes(s.user_id) : null;
  await notifySecurity(s.user_id, "passkey_added", { detail: cleanName });
  await audit({ action: "passkey.add", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { name: cleanName } });
  scheduleDelivery();
  return { id, name: cleanName, recoveryCodes: codes };
}

export async function renameUserPasskey(s: SessionRow, id: string, name: string, ctx: RequestContext): Promise<void> {
  if (!(await renamePasskey(s.user_id, id, name.trim()))) throw new AppError("not_found", "Passkey not found.");
  await audit({ action: "passkey.rename", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx });
}

export async function removePasskey(s: SessionRow, id: string, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const passkeys = await listPasskeys(s.user_id);
  const target = passkeys.find((p) => p.id === id);
  if (!target) throw new AppError("not_found", "Passkey not found.");
  const { last } = await lastStrongFactorGuard(s, "passkey");
  const db = await getDb();
  await db.tx(async (tx) => {
    await deletePasskey(s.user_id, id, tx);
    if (last) await deleteRecoveryCodes(s.user_id, tx);
    await notifySecurity(s.user_id, "passkey_removed", { detail: last ? `${target.name}. This was your last strong sign-in factor; multi-factor authentication is now off` : target.name }, tx);
    await audit({ action: "passkey.remove", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { lastStrongFactor: last } }, tx);
  });
  scheduleDelivery();
}

// Emails -------------------------------------------------------------------------------

export async function setRecoveryEmail(s: SessionRow, address: string, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const emails = await getEmails(s.user_id);
  if (emails.primary && normaliseEmail(address) === emails.primary.address_normalised) {
    throw new AppError("invalid_input", "Use a different address from your sign-in email.", { fields: { email: "Use a different address from your sign-in email." } });
  }
  const old = emails.recovery;
  const db = await getDb();
  await db.tx(async (tx) => {
    const now = clock.now();
    const email = await upsertEmail({ id: uuid(), userId: s.user_id, kind: "recovery", address, now }, tx);
    const token = await issueToken("verify_email", s.user_id, config.tokens.verifyEmailMs, { emailId: email.id }, tx);
    await queueMail("recovery_email_verify", email.address, { link: `${config.origin}/verify?token=${token}` }, tx);
    await notifySecurity(s.user_id, "recovery_email_changed", { detail: `The recovery email on your account was changed to ${maskEmail(address)}.` }, tx, old ? [old.address] : []);
    await audit({ action: "email.recovery.change", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx }, tx);
  });
  scheduleDelivery();
}

export async function removeRecoveryEmail(s: SessionRow, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const emails = await getEmails(s.user_id);
  if (!emails.recovery) return;
  const db = await getDb();
  await db.tx(async (tx) => {
    await notifySecurity(s.user_id, "recovery_email_changed", { detail: "The recovery email was removed from your account." }, tx, [emails.recovery!.address]);
    await deleteEmail(s.user_id, "recovery", tx);
    await audit({ action: "email.recovery.remove", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx }, tx);
  });
  scheduleDelivery();
}

/** Starts a primary email change. The new address takes effect only after its owner confirms it. */
export async function requestPrimaryEmailChange(s: SessionRow, address: string, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const taken = await findPrimaryByAddress(address);
  const db = await getDb();
  await db.tx(async (tx) => {
    if (!taken) {
      const token = await issueToken("change_primary_email", s.user_id, config.tokens.verifyEmailMs, { payload: sealPayload(address.trim()) }, tx);
      await queueMail("primary_email_verify", address.trim(), { link: `${config.origin}/verify?token=${token}` }, tx);
    }
    // Same visible outcome whether or not the address is in use elsewhere.
    await notifySecurity(s.user_id, "primary_email_changed", { detail: `A change of your sign-in email to ${maskEmail(address)} was requested. It takes effect once the new address is confirmed.` }, tx);
    await audit({ action: "email.primary.change_request", outcome: taken ? "denied" : "success", subjectUserId: s.user_id, sessionId: s.id, ctx }, tx);
  });
  scheduleDelivery();
}

// Password -------------------------------------------------------------------------------

export async function changePassword(s: SessionRow, password: string, ctx: RequestContext): Promise<IssuedSession> {
  requireStepUp(s);
  const [user, emails] = await Promise.all([getUser(s.user_id), getEmails(s.user_id)]);
  const policy = await checkPasswordPolicy(password, { name: user?.display_name ?? null, email: emails.primary?.address ?? null });
  if (!policy.ok) throw new AppError("password_policy", policy.reason, { fields: { password: policy.reason } });
  const phc = await hashPassword(password);
  const db = await getDb();
  await db.tx(async (tx) => {
    const now = clock.now();
    await setPasswordHash(s.user_id, phc, now, tx);
    await revokeAllSessions(s.user_id, "password_change", now, s.id, tx);
    await notifySecurity(s.user_id, "password_changed", {}, tx);
    await audit({ action: "auth.password.change", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { breachCheck: policy.breachCheck } }, tx);
  });
  scheduleDelivery();
  // Privilege change: rotate the identifier of the session that made it.
  return elevateSession(s, [], { freshStepUp: true });
}

// Sessions ---------------------------------------------------------------------------------

export async function revokeOtherSession(s: SessionRow, targetId: string, ctx: RequestContext): Promise<{ restorableUntil: string }> {
  requireStepUp(s);
  if (targetId === s.id) throw new AppError("invalid_input", "Use Sign out to end this session.");
  const now = clock.now();
  if (!(await revokeSession(s.user_id, targetId, "user_single", now))) throw new AppError("not_found", "Session not found.");
  await audit({ action: "session.revoke", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { target: targetId } });
  return { restorableUntil: new Date(now.getTime() + config.session.restoreWindowMs).toISOString() };
}

/** PLAN-09 X1: revocation is immediate; the same step-up-fresh session may undo it within 10 seconds. */
export async function restoreOtherSession(s: SessionRow, targetId: string, ctx: RequestContext): Promise<void> {
  requireStepUp(s);
  const now = clock.now();
  const target = await getSessionById(targetId);
  if (!target || target.user_id !== s.user_id) throw new AppError("not_found", "Session not found.");
  const ok = await restoreSession(s.user_id, targetId, new Date(now.getTime() - config.session.restoreWindowMs), now);
  await audit({ action: "session.restore", outcome: ok ? "success" : "denied", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { target: targetId } });
  if (!ok) throw new AppError("conflict", "This session can no longer be restored.");
}

export async function revokeAllOtherSessions(s: SessionRow, ctx: RequestContext): Promise<{ revoked: number }> {
  requireStepUp(s);
  const n = await revokeAllSessions(s.user_id, "user_all_others", clock.now(), s.id);
  await audit({ action: "session.revoke_all_others", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { revoked: n } });
  return { revoked: n };
}
