import "server-only";
import { z } from "zod";
import { getDb } from "../dal/db";
import { findPrimaryByAddress, getEmailById, getEmails, insertVerifiedEmail, markEmailVerified, normaliseEmail, upsertEmail } from "../dal/emails";
import {
  acceptTotpStep,
  consumeRecoveryCode,
  countRecoveryCodes,
  getPasskeyByCredentialId,
  getPasswordHash,
  getTotp,
  insertPasskey,
  replacePasswordHashKeepDate,
  setPasswordHash,
  touchPasskey,
} from "../dal/credentials";
import { putChallenge, takeChallenge } from "../dal/misc";
import { listAllSessions, revokeAllSessions, revokeSession } from "../dal/sessions";
import type { SessionRow } from "../dal/sessions";
import { consumeToken, invalidateTokens, peekToken } from "../dal/tokens";
import { getUser, insertUser } from "../dal/users";
import { enforce, hit, POLICIES } from "../abuse/rate-limit";
import { audit } from "../audit/audit";
import { burnPasswordVerify, checkPasswordPolicy, hashPassword, needsRehash, verifyPassword } from "../auth/password";
import { hashRecoveryCode, looksLikeRecoveryCode } from "../auth/recovery-codes";
import { matchTotp } from "../auth/totp";
import { authenticationOptions, registrationOptions, verifyAuthentication, verifyRegistration } from "../auth/webauthn";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "../auth/webauthn";
import { clock } from "../clock";
import { config } from "../config";
import type { RequestContext } from "../context";
import { decryptField, randomToken, sha256, uuid } from "../crypto";
import { AppError } from "../errors";
import { queueMail, scheduleDelivery } from "../mail/outbox";
import { createSession, elevateSession } from "../session/session";
import type { Factor, IssuedSession } from "../session/session";
import { persistLedger } from "../export/workbook";
import { factorState, issueToken, notifySecurity, openPayload } from "./common";

// Schemas shared with the client --------------------------------------------

export const emailSchema = z.string().trim().min(3).max(254).email();
export const passwordSchema = z.string().min(1).max(1024);

export const RegisterInput = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
});
export const SignInInput = z.strictObject({ email: emailSchema, password: passwordSchema });
export const MfaInput = z.strictObject({ code: z.string().trim().min(6).max(32) });
export const TokenInput = z.strictObject({ token: z.string().min(20).max(128) });
export const ResetRequestInput = z.strictObject({ email: emailSchema });
export const ResetCompleteInput = z.strictObject({ token: z.string().min(20).max(128), password: passwordSchema });

const GENERIC_SIGNIN_FAILURE = "Email or password is incorrect.";
export const REGISTER_ACCEPTED = { status: "accepted", message: "Check your email to continue." } as const;
export const RESET_ACCEPTED = { status: "accepted", message: "If an account exists for that address, we sent a reset link." } as const;

function deviceKey(ctx: RequestContext): string | null {
  return ctx.deviceId ? `dev:${ctx.deviceId}` : null;
}

/**
 * Bot mitigation hook (ADR-008). A privacy-respecting challenge is required only on risk
 * signals. No provider is configured in development, so no challenge is ever requested.
 */
function challengeRequired(_ctx: RequestContext): boolean {
  return false;
}

// Registration -------------------------------------------------------------

/**
 * Identical response for new and existing addresses. Both paths spend one Argon2id hash
 * so timing stays comparable. A new address, and an address that is not activated yet,
 * get the activation link. A verified address gets the existing-account notice.
 */
export async function register(input: z.infer<typeof RegisterInput>, ctx: RequestContext): Promise<typeof REGISTER_ACCEPTED> {
  await enforce([
    [`register:ip:${ctx.ip}`, POLICIES.registerIp],
    [deviceKey(ctx) && `register:${deviceKey(ctx)}`, POLICIES.registerDevice],
  ]);
  if (challengeRequired(ctx)) throw new AppError("forbidden", "Complete the challenge to continue.");
  const policy = await checkPasswordPolicy(input.password, { name: input.name, email: input.email });
  if (!policy.ok) throw new AppError("password_policy", policy.reason, { fields: { password: policy.reason } });

  const phc = await hashPassword(input.password);
  const existing = await findPrimaryByAddress(input.email);
  const db = await getDb();
  if (existing) {
    await db.tx(async (tx) => {
      if (!existing.verified_at) {
        const token = await issueToken("verify_email", existing.user_id, config.tokens.verifyEmailMs, { emailId: existing.id }, tx);
        const user = await getUser(existing.user_id, tx);
        await queueMail("verify_email", existing.address, { name: user?.display_name, link: `${config.origin}/verify?token=${token}` }, tx);
        await audit({ action: "auth.register", outcome: "denied", subjectUserId: existing.user_id, ctx, detail: { reason: "unverified_resend" } }, tx);
      } else {
        await queueMail("register_existing", existing.address, {}, tx);
        await audit({ action: "auth.register", outcome: "denied", subjectUserId: existing.user_id, ctx, detail: { reason: "existing_address" } }, tx);
      }
    });
  } else {
    const now = clock.now();
    const userId = uuid();
    try {
      await db.tx(async (tx) => {
        await insertUser({ id: userId, displayName: input.name, region: "DE", language: "en", now }, tx);
        const email = await upsertEmail({ id: uuid(), userId, kind: "primary", address: input.email, now }, tx);
        await setPasswordHash(userId, phc, now, tx);
        const token = await issueToken("verify_email", userId, config.tokens.verifyEmailMs, { emailId: email.id }, tx);
        await queueMail("verify_email", email.address, { name: input.name, link: `${config.origin}/verify?token=${token}` }, tx);
        await audit({ action: "auth.register", outcome: "success", subjectUserId: userId, ctx, detail: { breachCheck: policy.breachCheck } }, tx);
      });
    } catch (err) {
      // A concurrent registration for the same address lost the unique-index race. Same response.
      if (!(err instanceof Error) || !/emails_primary_normalised_uq/.test(err.message)) throw err;
    }
  }
  scheduleDelivery();
  await persistLedger();
  return REGISTER_ACCEPTED;
}

// Email verification -------------------------------------------------------

export async function verifyEmailToken(token: string, ctx: RequestContext): Promise<{ status: "verified"; kind: "primary" | "recovery" | "primary_change" }> {
  await enforce([[`verify:ip:${ctx.ip}`, POLICIES.verifyIp]]);
  const now = clock.now();
  const db = await getDb();
  const result = await db.tx(async (tx) => {
    const t = await consumeToken(["verify_email", "change_primary_email"], sha256(token), now, tx);
    if (!t) return null;
    if (t.kind === "change_primary_email") {
      const address = t.payload ? openPayload(t.payload) : null;
      if (!address) return null;
      const before = await getEmails(t.user_id, tx);
      const taken = await findPrimaryByAddress(address, tx);
      if (taken && taken.user_id !== t.user_id) throw new AppError("conflict", "That address cannot be used.");
      const email = await upsertEmail({ id: uuid(), userId: t.user_id, kind: "primary", address, now }, tx);
      await markEmailVerified(email.id, now, tx);
      await notifySecurity(t.user_id, "primary_email_changed", { detail: `The sign-in email on your account is now ${address}.` }, tx, before.primary ? [before.primary.address] : []);
      await audit({ action: "email.primary.change", outcome: "success", subjectUserId: t.user_id, ctx }, tx);
      return { kind: "primary_change" as const };
    }
    const email = t.email_id ? await getEmailById(t.email_id, tx) : null;
    if (!email) return null;
    await markEmailVerified(email.id, now, tx);
    await audit({ action: `email.${email.kind}.verify`, outcome: "success", subjectUserId: t.user_id, ctx }, tx);
    return { kind: email.kind };
  });
  scheduleDelivery();
  if (!result) {
    await audit({ action: "email.verify", outcome: "failure", ctx, detail: { reason: "invalid_or_expired_token" } });
    throw new AppError("invalid_token", "This link is invalid or has expired.");
  }
  await persistLedger();
  return { status: "verified", kind: result.kind };
}

// Sign-in ------------------------------------------------------------------

export type SignInResult =
  | { kind: "signed_in"; issued: IssuedSession }
  | { kind: "mfa_required"; issued: IssuedSession; methods: Array<"passkey" | "totp" | "recovery_code"> };

export async function afterFullSignIn(userId: string, s: SessionRow, ctx: RequestContext, factors: Factor[]): Promise<void> {
  const db = await getDb();
  await db.tx(async (tx) => {
    const history = await listAllSessions(userId, tx);
    const prior = history.filter((h) => h.id !== s.id && h.state === "full");
    const recognised = prior.some(
      (p) => (!!ctx.deviceId && p.device_id === ctx.deviceId) || (!!s.city && p.city === s.city && p.country === s.country),
    );
    if (prior.length > 0 && !recognised) {
      const where = [s.browser, s.os].filter(Boolean).join(" on ") || "Unknown device";
      const place = s.city ? `near ${s.city}, ${s.country}` : "location unavailable";
      await notifySecurity(userId, "new_signin", { detail: `${where}, ${place}, ${clock.now().toUTCString()}` }, tx);
    }
    await audit({ action: "auth.signin", outcome: "success", subjectUserId: userId, sessionId: s.id, ctx, detail: { factors } }, tx);
  });
  scheduleDelivery();
  await persistLedger();
}

export async function signIn(input: z.infer<typeof SignInInput>, ctx: RequestContext): Promise<SignInResult> {
  await enforce([
    [`signin:ip:${ctx.ip}`, POLICIES.signinIp],
    [`signin:acct:${normaliseEmail(input.email)}`, POLICIES.signinAccount],
    [deviceKey(ctx) && `signin:${deviceKey(ctx)}`, POLICIES.signinDevice],
  ]);
  const email = await findPrimaryByAddress(input.email);
  const cred = email ? await getPasswordHash(email.user_id) : null;
  if (!email || !cred) {
    await burnPasswordVerify(input.password);
    await audit({ action: "auth.signin", outcome: "failure", ctx, detail: { reason: "unknown_account" } });
    throw new AppError("invalid_credentials", GENERIC_SIGNIN_FAILURE);
  }
  if (!(await verifyPassword(cred.phc_hash, input.password))) {
    await audit({ action: "auth.signin", outcome: "failure", subjectUserId: email.user_id, ctx, detail: { reason: "bad_password" } });
    throw new AppError("invalid_credentials", GENERIC_SIGNIN_FAILURE);
  }
  if (needsRehash(cred.phc_hash)) await replacePasswordHashKeepDate(email.user_id, await hashPassword(input.password));

  const f = await factorState(email.user_id);
  if (f.mfaEnabled) {
    const issued = await createSession(email.user_id, "mfa_pending", ["password"], ctx, { freshStepUp: false });
    await audit({ action: "auth.signin.password", outcome: "success", subjectUserId: email.user_id, sessionId: issued.session.id, ctx, detail: { next: "mfa" } });
    const methods: Array<"passkey" | "totp" | "recovery_code"> = [];
    if (f.passkeys.length) methods.push("passkey");
    if (f.totpOn) methods.push("totp");
    methods.push("recovery_code");
    return { kind: "mfa_required", issued, methods };
  }
  const issued = await createSession(email.user_id, "full", ["password"], ctx, { freshStepUp: true });
  await afterFullSignIn(email.user_id, issued.session, ctx, ["password"]);
  return { kind: "signed_in", issued };
}

/**
 * Verifies a TOTP or recovery code. Shared by the sign-in second step and step-up.
 * Failures count towards a temporary per-account lockout; the first lockout notifies the user.
 */
export async function verifyCodeFactor(userId: string, code: string, ctx: RequestContext, sessionId: string | null): Promise<Factor> {
  const acct = await hit(`mfa:acct:${userId}`, POLICIES.mfaAccount);
  const ip = await hit(`mfa:ip:${ctx.ip}`, POLICIES.mfaIp);
  if (!acct.ok || !ip.ok) {
    if (!acct.ok && acct.firstBlock) {
      await notifySecurity(userId, "mfa_lockout");
      await audit({ action: "mfa.lockout", outcome: "denied", subjectUserId: userId, sessionId, ctx });
      scheduleDelivery();
    }
    const retry = Math.max(acct.ok ? 0 : acct.retryAfterSec, ip.ok ? 0 : ip.retryAfterSec);
    throw new AppError("mfa_locked", "Too many attempts. Code entry is paused for a few minutes.", { retryAfterSec: retry });
  }
  const now = clock.now();
  const clean = code.replace(/\s+/g, "");
  if (/^\d{6}$/.test(clean)) {
    const totp = await getTotp(userId);
    if (totp?.confirmed_at) {
      const step = matchTotp(decryptField(totp.secret_ciphertext, totp.key_id), clean, now);
      if (step !== null && (await acceptTotpStep(userId, step, null))) return "totp";
    }
  } else if (looksLikeRecoveryCode(clean)) {
    if (await consumeRecoveryCode(userId, hashRecoveryCode(clean), now)) {
      const left = await countRecoveryCodes(userId);
      await notifySecurity(userId, "mfa_changed", { detail: `A recovery code was used. ${left.unused} of 10 codes remain.` });
      await audit({ action: "mfa.recovery_code.used", outcome: "success", subjectUserId: userId, sessionId, ctx, detail: { remaining: left.unused } });
      scheduleDelivery();
      return "recovery_code";
    }
  }
  await audit({ action: "mfa.verify", outcome: "failure", subjectUserId: userId, sessionId, ctx });
  throw new AppError("invalid_credentials", "That code is not valid.", { fields: { code: "That code is not valid." } });
}

export async function completeMfaWithCode(pending: SessionRow, code: string, ctx: RequestContext): Promise<IssuedSession> {
  if (pending.state !== "mfa_pending") throw new AppError("forbidden", "No sign-in is waiting for a second step.");
  const factor = await verifyCodeFactor(pending.user_id, code, ctx, pending.id);
  const f = await factorState(pending.user_id);
  const issued = await elevateSession(pending, [factor], { freshStepUp: f.strongest === "totp" && factor === "totp" });
  await afterFullSignIn(pending.user_id, issued.session, ctx, issued.session.factors as Factor[]);
  return issued;
}

// Passkey sign-in ------------------------------------------------------------

/** Usernameless options. The challenge is bound to a random handle carried in a short-lived cookie. */
export async function passkeySignInOptions(): Promise<{ handle: string; options: Awaited<ReturnType<typeof authenticationOptions>> }> {
  const options = await authenticationOptions(null);
  const handle = randomToken();
  const now = clock.now();
  await putChallenge({ id: uuid(), handleHash: sha256(handle), purpose: "passkey_signin", challenge: options.challenge, userId: null, expiresAt: new Date(now.getTime() + 5 * 60_000), now });
  return { handle, options };
}

export async function passkeySignIn(handle: string | null, response: AuthenticationResponseJSON, ctx: RequestContext, pending: SessionRow | null): Promise<IssuedSession> {
  await enforce([[`signin:ip:${ctx.ip}`, POLICIES.signinIp], [deviceKey(ctx) && `signin:${deviceKey(ctx)}`, POLICIES.signinDevice]]);
  const now = clock.now();
  const challenge = handle ? await takeChallenge(sha256(handle), "passkey_signin", now) : null;
  const cred = await getPasskeyByCredentialId(response.id);
  const fail = async (reason: string) => {
    await audit({ action: "auth.signin.passkey", outcome: "failure", subjectUserId: cred?.user_id ?? null, ctx, detail: { reason } });
    return new AppError("invalid_credentials", "That passkey could not be verified.");
  };
  if (!challenge) throw await fail("missing_or_expired_challenge");
  if (!cred) throw await fail("unknown_credential");
  if (pending && pending.user_id !== cred.user_id) throw await fail("user_mismatch");
  let verified: Awaited<ReturnType<typeof verifyAuthentication>> = null;
  try {
    verified = await verifyAuthentication(response, challenge.challenge, cred);
  } catch {
    verified = null;
  }
  if (!verified) throw await fail("signature");
  await touchPasskey(cred.id, verified.newCounter, verified.backedUp, now);
  const issued = pending
    ? await elevateSession(pending, ["passkey"], { freshStepUp: true })
    : await createSession(cred.user_id, "full", ["passkey"], ctx, { freshStepUp: true });
  await afterFullSignIn(cred.user_id, issued.session, ctx, ["passkey"]);
  return issued;
}

/**
 * Creates a passkey account from the gate when this device has none yet.
 * The placeholder address is not a mailbox. Activation mail is not sent.
 */
export async function passkeyEnrollOptions(): Promise<{ handle: string; options: Awaited<ReturnType<typeof registrationOptions>> }> {
  const userId = uuid();
  const options = await registrationOptions({ id: userId, email: "responder", name: "Responder" }, []);
  // The user row does not exist yet, and auth_challenges.user_id references users.
  // The id rides in the handle. The stored hash covers the whole handle, so it cannot be swapped.
  const handle = `${userId}.${randomToken()}`;
  const now = clock.now();
  await putChallenge({
    id: uuid(),
    handleHash: sha256(handle),
    purpose: "passkey_register",
    challenge: options.challenge,
    userId: null,
    expiresAt: new Date(now.getTime() + 5 * 60_000),
    now,
  });
  return { handle, options };
}

export async function passkeyEnroll(handle: string, response: RegistrationResponseJSON, ctx: RequestContext): Promise<IssuedSession> {
  await enforce([
    [`register:ip:${ctx.ip}`, POLICIES.registerIp],
    [deviceKey(ctx) && `register:${deviceKey(ctx)}`, POLICIES.registerDevice],
  ]);
  const now = clock.now();
  const userId = handle.split(".")[0] ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(userId)) {
    throw new AppError("invalid_token", "Passkey setup expired. Try again.");
  }
  const challenge = await takeChallenge(sha256(handle), "passkey_register", now);
  if (!challenge) throw new AppError("invalid_token", "Passkey setup expired. Try again.");
  let verified: Awaited<ReturnType<typeof verifyRegistration>> = null;
  try {
    verified = await verifyRegistration(response, challenge.challenge);
  } catch {
    verified = null;
  }
  if (!verified) throw new AppError("invalid_credentials", "That passkey could not be verified.");
  const created = verified;
  const existing = await getPasskeyByCredentialId(created.credentialId);
  if (existing) {
    const issued = await createSession(existing.user_id, "full", ["passkey"], ctx, { freshStepUp: true });
    await afterFullSignIn(existing.user_id, issued.session, ctx, ["passkey"]);
    return issued;
  }
  const address = `passkey-${userId.replace(/-/g, "").slice(0, 12)}@passkey.bastionsimulation.com`;
  const db = await getDb();
  await db.tx(async (tx) => {
    await insertUser({ id: userId, displayName: "Responder", region: "DE", language: "en", now }, tx);
    await insertVerifiedEmail({ id: uuid(), userId, address, now }, tx);
    await insertPasskey(
      {
        id: uuid(),
        userId,
        credentialId: created.credentialId,
        publicKey: created.publicKey,
        signCount: created.counter,
        transports: created.transports,
        deviceType: created.deviceType,
        backedUp: created.backedUp,
        aaguid: created.aaguid,
        name: "This device",
        now,
      },
      tx,
    );
    await audit({ action: "auth.register.passkey", outcome: "success", subjectUserId: userId, ctx }, tx);
  });
  const issued = await createSession(userId, "full", ["passkey"], ctx, { freshStepUp: true });
  await afterFullSignIn(userId, issued.session, ctx, ["passkey"]);
  return issued;
}

// Sign-out -------------------------------------------------------------------

export async function signOut(s: SessionRow, ctx: RequestContext): Promise<void> {
  await revokeSession(s.user_id, s.id, "signout", clock.now());
  await audit({ action: "auth.signout", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx });
}

// Password reset ---------------------------------------------------------------

export async function requestPasswordReset(input: z.infer<typeof ResetRequestInput>, ctx: RequestContext): Promise<typeof RESET_ACCEPTED> {
  await enforce([
    [`reset:ip:${ctx.ip}`, POLICIES.resetIp],
    [`reset:acct:${normaliseEmail(input.email)}`, POLICIES.resetAccount],
    [deviceKey(ctx) && `reset:${deviceKey(ctx)}`, POLICIES.resetDevice],
  ]);
  if (challengeRequired(ctx)) throw new AppError("forbidden", "Complete the challenge to continue.");
  const email = await findPrimaryByAddress(input.email);
  if (email) {
    const db = await getDb();
    await db.tx(async (tx) => {
      const now = clock.now();
      await invalidateTokens(email.user_id, "reset_password", now, tx);
      const token = await issueToken("reset_password", email.user_id, config.tokens.resetPasswordMs, {}, tx);
      await queueMail("reset_password", email.address, { link: `${config.origin}/reset?token=${token}` }, tx);
      await audit({ action: "auth.reset.request", outcome: "success", subjectUserId: email.user_id, ctx }, tx);
    });
    scheduleDelivery();
  } else {
    await audit({ action: "auth.reset.request", outcome: "failure", ctx, detail: { reason: "unknown_account" } });
  }
  return RESET_ACCEPTED;
}

export async function completePasswordReset(input: z.infer<typeof ResetCompleteInput>, ctx: RequestContext): Promise<{ status: "reset" }> {
  await enforce([[`reset:ip:${ctx.ip}`, POLICIES.resetIp]]);
  const tokenHash = sha256(input.token);
  const invalid = async () => {
    await audit({ action: "auth.reset.complete", outcome: "failure", ctx, detail: { reason: "invalid_or_expired_token" } });
    return new AppError("invalid_token", "This reset link is invalid or has expired.");
  };
  // Policy is checked before the token is consumed, so a rejected password leaves the link usable.
  const peek = await peekToken("reset_password", tokenHash, clock.now());
  if (!peek) throw await invalid();
  const [user, emails] = await Promise.all([getUser(peek.user_id), getEmails(peek.user_id)]);
  const policy = await checkPasswordPolicy(input.password, { name: user?.display_name ?? null, email: emails.primary?.address ?? null });
  if (!policy.ok) throw new AppError("password_policy", policy.reason, { fields: { password: policy.reason } });
  const phc = await hashPassword(input.password);
  const db = await getDb();
  const now = clock.now();
  const ok = await db.tx(async (tx) => {
    const t = await consumeToken("reset_password", tokenHash, now, tx);
    if (!t) return false;
    await setPasswordHash(t.user_id, phc, now, tx);
    await revokeAllSessions(t.user_id, "password_reset", now, null, tx);
    await notifySecurity(t.user_id, "password_changed", {}, tx);
    await audit({ action: "auth.reset.complete", outcome: "success", subjectUserId: t.user_id, ctx, detail: { breachCheck: policy.breachCheck } }, tx);
    return true;
  });
  if (!ok) throw await invalid();
  scheduleDelivery();
  return { status: "reset" };
}

// "This was not me" -----------------------------------------------------------

export async function notMe(token: string, ctx: RequestContext): Promise<{ status: "secured" }> {
  await enforce([[`verify:ip:${ctx.ip}`, POLICIES.verifyIp]]);
  const now = clock.now();
  const db = await getDb();
  const ok = await db.tx(async (tx) => {
    const t = await consumeToken("not_me", sha256(token), now, tx);
    if (!t) return false;
    await revokeAllSessions(t.user_id, "not_me", now, null, tx);
    const emails = await getEmails(t.user_id, tx);
    await invalidateTokens(t.user_id, "reset_password", now, tx);
    const reset = await issueToken("reset_password", t.user_id, config.tokens.resetPasswordMs, {}, tx);
    const targets = [emails.primary?.address, emails.recovery?.verified_at ? emails.recovery.address : null].filter((x): x is string => !!x);
    for (const to of targets) {
      await queueMail("not_me_done", to, {}, tx);
      await queueMail("reset_password", to, { link: `${config.origin}/reset?token=${reset}` }, tx);
    }
    await audit({ action: "auth.not_me", outcome: "success", subjectUserId: t.user_id, ctx }, tx);
    return true;
  });
  if (!ok) throw new AppError("invalid_token", "This link is invalid or has expired.");
  scheduleDelivery();
  return { status: "secured" };
}
