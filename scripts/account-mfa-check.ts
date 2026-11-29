/**
 * Phase 3 checks: TOTP, recovery codes, passkeys (virtual authenticator), step-up,
 * recovery and primary email, notifications, session control, MFA lockout.
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types scripts/account-mfa-check.ts
 */
import { assert, eq, rejects, run, setBeforeEach, test } from "./account-harness";
import { createAuthenticator } from "./account-virtual-authenticator";

const { clearAllRatesForTests } = await import("../src/server/dal/misc");
const { getDb } = await import("../src/server/dal/db");
const pw = await import("../src/server/auth/password");
const totpLib = await import("../src/server/auth/totp");
const id = await import("../src/server/services/identity");
const sec = await import("../src/server/services/security");
const sess = await import("../src/server/session/session");
const { clock } = await import("../src/server/clock");
const { testContext } = await import("../src/server/context");
const mail = await import("../src/server/mail/outbox");

setBeforeEach(clearAllRatesForTests);
pw.setBreachFetcher(async () => "");
const outbox = mail.memoryTransport();
mail.setTransport(outbox);
const auth = createAuthenticator({ origin: "http://localhost:3000", rpId: "localhost" });

async function flush() {
  await new Promise((r) => setTimeout(r, 5));
  await mail.deliverOutbox();
}
const mailsTo = (to: string, template: string) => outbox.sent.filter((m) => m.recipient === to && m.template === template);
const tokenFrom = (body: string) => {
  const m = /token=([A-Za-z0-9_-]+)/.exec(body);
  assert(m, "token in mail");
  return m[1];
};
let n = 0;
const ctx = () => testContext({ ip: `192.0.2.${++n}`, deviceId: "dev-main" });

const EMAIL = "planner@health.eu";
const PASS = "harbour-violet-compass-42";
let s: Awaited<ReturnType<typeof sess.validateSession>> & object;
let token = "";
let totpSecret = "";
let recoveryCodes: string[] = [];

async function refresh() {
  const v = await sess.validateSession(token);
  assert(v, "session valid");
  s = v;
}

test("setup: register, verify, sign in with password (fresh step-up)", async () => {
  await id.register({ name: "Pat Planner", email: EMAIL, password: PASS }, ctx());
  await flush();
  await id.verifyEmailToken(tokenFrom(mailsTo(EMAIL, "verify_email")[0].body_text), ctx());
  const r = await id.signIn({ email: EMAIL, password: PASS }, ctx());
  assert(r.kind === "signed_in", "signed in");
  token = r.issued.token;
  await refresh();
  assert(sess.hasFreshStepUp(s), "fresh at sign-in");
});

test("step-up bypass: sensitive action after 5 minutes is refused, then allowed after step-up", async () => {
  clock.advance(5 * 60_000 + 1000);
  try {
    await refresh();
    await rejects(sec.beginTotp(s), "step_up_required", "TOTP enrolment");
    await rejects(sec.revokeAllOtherSessions(s, ctx()), "step_up_required", "sign out others");
    await rejects(sec.setRecoveryEmail(s, "x@y.eu", ctx()), "step_up_required", "recovery email");
    await rejects(sec.changePassword(s, "new-long-password-xyz", ctx()), "step_up_required", "password change");
    await rejects(sec.passkeyRegistrationOptions(s), "step_up_required", "passkey enrolment");
    await rejects(sec.stepUp(s, { method: "password", password: "wrong" }, ctx()), "invalid_credentials", "wrong password step-up");
    const up = await sec.stepUp(s, { method: "password", password: PASS }, ctx());
    eq(await sess.validateSession(token), null, "step-up rotated the session id");
    token = up.token;
    await refresh();
    assert(sess.hasFreshStepUp(s), "fresh after step-up");
  } finally {
    clock.reset();
  }
  await refresh();
});

test("TOTP enrolment: confirm with a code; ten recovery codes issued once; notification sent", async () => {
  const begin = await sec.beginTotp(s);
  assert(begin.uri.startsWith("otpauth://totp/Bastion:") && begin.uri.includes("algorithm=SHA1") && begin.uri.includes("digits=6") && begin.uri.includes("period=30"), "otpauth URI");
  totpSecret = begin.secret;
  await rejects(sec.confirmTotp(s, "000000", ctx()), "invalid_credentials", "wrong code");
  const r = await sec.confirmTotp(s, totpLib.generateTotp(totpSecret, clock.now()), ctx());
  assert(r.recoveryCodes && r.recoveryCodes.length === 10, "10 codes");
  recoveryCodes = r.recoveryCodes!;
  eq(new Set(recoveryCodes).size, 10, "unique");
  const db = await getDb();
  const rows = await db.query<{ code_hash: string }>("SELECT code_hash FROM recovery_codes");
  assert(rows.every((x) => !recoveryCodes.some((c) => x.code_hash.includes(c.replace("-", "")))), "stored hashed, not plain");
  await flush();
  assert(mailsTo(EMAIL, "mfa_changed").length >= 1, "mfa_changed email");
  assert(/This was not me/.test(mailsTo(EMAIL, "mfa_changed")[0].body_text), "has This was not me");
});

let pending = "";

test("sign-in with MFA: password gives an MFA-pending session that cannot act as a full session", async () => {
  const r = await id.signIn({ email: EMAIL, password: PASS }, ctx());
  assert(r.kind === "mfa_required", "mfa required");
  eq(r.methods, ["totp", "recovery_code"], "methods");
  pending = r.issued.token;
  eq(await sess.validateSession(pending), null, "pending session refused for normal requests");
  assert(await sess.validateSession(pending, { allowPending: true }), "usable for the second step only");
});

test("TOTP: code accepted once; the same code is rejected on replay", async () => {
  clock.advance(31_000);
  try {
    const p = await sess.validateSession(pending, { allowPending: true });
    assert(p, "pending");
    const code = totpLib.generateTotp(totpSecret, clock.now());
    const full = await id.completeMfaWithCode(p, code, ctx());
    assert(full.session.state === "full", "full");
    eq(await sess.validateSession(pending, { allowPending: true }), null, "pending id rotated away");
    const r2 = await id.signIn({ email: EMAIL, password: PASS }, ctx());
    assert(r2.kind === "mfa_required", "mfa");
    const p2 = await sess.validateSession(r2.issued.token, { allowPending: true });
    await rejects(id.completeMfaWithCode(p2!, code, ctx()), "invalid_credentials", "replayed TOTP");
  } finally {
    clock.reset();
  }
});

test("recovery code: works once, then refused", async () => {
  const r = await id.signIn({ email: EMAIL, password: PASS }, ctx());
  assert(r.kind === "mfa_required", "mfa");
  const p = await sess.validateSession(r.issued.token, { allowPending: true });
  const full = await id.completeMfaWithCode(p!, recoveryCodes[0].toLowerCase(), ctx());
  assert(full.session.factors.includes("recovery_code"), "factor recorded");
  const r2 = await id.signIn({ email: EMAIL, password: PASS }, ctx());
  const p2 = await sess.validateSession(r2.issued.token, { allowPending: true });
  await rejects(id.completeMfaWithCode(p2!, recoveryCodes[0], ctx()), "invalid_credentials", "reuse");
});

test("MFA lockout: 5 failures then temporary lock with one notification; unlocks after 15 minutes", async () => {
  const before = mailsTo(EMAIL, "mfa_lockout").length;
  const r = await id.signIn({ email: EMAIL, password: PASS }, ctx());
  const p = await sess.validateSession(r.issued.token, { allowPending: true });
  for (let i = 0; i < 5; i++) await rejects(id.completeMfaWithCode(p!, "111111", ctx()), "invalid_credentials", `attempt ${i + 1}`);
  const locked = await rejects(id.completeMfaWithCode(p!, totpLib.generateTotp(totpSecret, clock.now()), ctx()), "mfa_locked", "6th locked even with a valid code");
  eq(locked.status, 429, "429");
  await rejects(id.completeMfaWithCode(p!, "222222", ctx()), "mfa_locked", "still locked");
  await flush();
  eq(mailsTo(EMAIL, "mfa_lockout").length, before + 1, "one lockout email");
  clock.advance(15 * 60_000 + 1000);
  try {
    const r2 = await id.signIn({ email: EMAIL, password: PASS }, ctx());
    const p2 = await sess.validateSession(r2.issued.token, { allowPending: true });
    const ok = await id.completeMfaWithCode(p2!, totpLib.generateTotp(totpSecret, clock.now()), ctx());
    assert(ok.session.state === "full", "not permanent");
  } finally {
    clock.reset();
  }
});

test("step-up must use the strongest factor: password refused once TOTP is on", async () => {
  await refresh();
  await rejects(sec.stepUp(s, { method: "password", password: PASS }, ctx()), "forbidden", "password not enough");
  // The lockout case accepted a TOTP step 15 minutes ahead; TOTP steps only move forward.
  clock.advance(16 * 60_000);
  try {
    const up = await sec.stepUp(s, { method: "code", code: totpLib.generateTotp(totpSecret, clock.now()) }, ctx());
    token = up.token;
  } finally {
    clock.reset();
  }
  await refresh();
});

test("passkey: register with virtual authenticator, named, listed; notification sent", async () => {
  const { handle, options } = await sec.passkeyRegistrationOptions(s);
  eq(options.authenticatorSelection?.userVerification, "required", "UV required");
  eq(options.authenticatorSelection?.residentKey, "required", "discoverable");
  const resp = auth.register(options);
  const r = await sec.registerPasskey(s, handle, resp, "MacBook", ctx());
  eq(r.name, "MacBook", "named");
  eq(r.recoveryCodes, null, "codes not re-issued when they already exist");
  const o = await sec.securityOverview(s);
  eq(o.passkeys.map((p) => p.name), ["MacBook"], "listed");
  eq(o.strongestFactor, "passkey", "passkey is strongest");
  await rejects(sec.registerPasskey(s, handle, resp, "Again", ctx()), "invalid_token", "challenge single use");
  await flush();
  assert(mailsTo(EMAIL, "passkey_added").length === 1, "passkey_added email");
});

test("passkey registration from a wrong origin is rejected", async () => {
  const { handle, options } = await sec.passkeyRegistrationOptions(s);
  await rejects(sec.registerPasskey(s, handle, auth.register(options, { origin: "https://evil.example" }), "Evil", ctx()), "invalid_credentials", "origin mismatch");
});

test("passkey sign-in (usernameless): full session; replayed challenge, tampered signature and wrong origin refused", async () => {
  const a = await id.passkeySignInOptions();
  eq(a.options.userVerification, "required", "UV");
  const resp = auth.assert(a.options, { cred: auth.creds[0] });
  const issued = await id.passkeySignIn(a.handle, resp, ctx(), null);
  assert(issued.session.state === "full" && issued.session.factors.includes("passkey"), "full via passkey");
  await rejects(id.passkeySignIn(a.handle, auth.assert(a.options, { cred: auth.creds[0] }), ctx(), null), "invalid_credentials", "challenge replay");
  const b = await id.passkeySignInOptions();
  await rejects(id.passkeySignIn(b.handle, auth.assert(b.options, { cred: auth.creds[0], tamper: true }), ctx(), null), "invalid_credentials", "tampered");
  const c = await id.passkeySignInOptions();
  await rejects(id.passkeySignIn(c.handle, auth.assert(c.options, { cred: auth.creds[0], origin: "https://evil.example" }), ctx(), null), "invalid_credentials", "phishing origin");
});

test("step-up with passkey enrolled: TOTP refused, passkey accepted", async () => {
  await rejects(sec.stepUp(s, { method: "code", code: totpLib.generateTotp(totpSecret, clock.now()) }, ctx()), "forbidden", "TOTP not strongest");
  const o = await sec.passkeyStepUpOptions(s);
  const up = await sec.passkeyStepUp(s, o.handle, auth.assert(o.options, { cred: auth.creds[0] }), ctx());
  token = up.token;
  await refresh();
  assert(sess.hasFreshStepUp(s), "fresh");
});

test("recovery email: set, verify, change notifies old and new; checkup counts it only once verified", async () => {
  await sec.setRecoveryEmail(s, "pat.backup@uni.eu", ctx());
  let o = await sec.securityOverview(s);
  eq(o.checkup.recoveryEmail, false, "not counted until verified");
  await flush();
  await id.verifyEmailToken(tokenFrom(mailsTo("pat.backup@uni.eu", "recovery_email_verify")[0].body_text), ctx());
  o = await sec.securityOverview(s);
  eq([o.checkup.recoveryEmail, o.recoveryEmail?.masked], [true, "pat.b\u2022\u2022\u2022@uni.eu"], "verified and masked");
  eq(o.checkup.completed, 4, "4 of 4");
  await sec.setRecoveryEmail(s, "pat.other@uni.eu", ctx());
  await flush();
  assert(mailsTo("pat.backup@uni.eu", "recovery_email_changed").length >= 1, "old address notified");
  assert(mailsTo("pat.other@uni.eu", "recovery_email_verify").length === 1, "new address asked to verify");
  assert(mailsTo(EMAIL, "recovery_email_changed").length >= 1, "primary notified");
  await rejects(sec.setRecoveryEmail(s, EMAIL.toUpperCase(), ctx()), "invalid_input", "cannot equal primary");
});

test("primary email change: needs confirmation by the new owner; both addresses notified", async () => {
  await sec.requestPrimaryEmailChange(s, "pat.new@health.eu", ctx());
  await flush();
  let o = await sec.securityOverview(s);
  eq(o.primaryEmail?.address, EMAIL, "unchanged until confirmed");
  await id.verifyEmailToken(tokenFrom(mailsTo("pat.new@health.eu", "primary_email_verify")[0].body_text), ctx());
  await flush();
  o = await sec.securityOverview(s);
  eq([o.primaryEmail?.address, o.primaryEmail?.verified], ["pat.new@health.eu", true], "changed and verified");
  assert(mailsTo(EMAIL, "primary_email_changed").some((m) => /now pat\.new@health\.eu/.test(m.body_text)), "old address notified of the change");
  assert(mailsTo("pat.new@health.eu", "primary_email_changed").length >= 1, "new address notified");
});

test("sessions: list marks current; single revoke is immediate; undo within 10 s; not after", async () => {
  const o1 = await id.passkeySignInOptions();
  const second = await id.passkeySignIn(o1.handle, auth.assert(o1.options, { cred: auth.creds[0] }), testContext({ ip: "192.0.2.200", deviceId: "dev-phone", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" }), null);
  const list = (await sec.securityOverview(s)).sessions;
  eq(list.filter((x) => x.current).length, 1, "exactly one current");
  const phone = list.find((x) => x.id === second.session.id);
  eq([phone?.os, phone?.browser, phone?.deviceKind], ["iOS 18.1", "Mobile Safari", "mobile"], "parsed device");
  const r = await sec.revokeOtherSession(s, second.session.id, ctx());
  assert(r.restorableUntil, "undo window");
  eq(await sess.validateSession(second.token), null, "revoked on the next request");
  await sec.restoreOtherSession(s, second.session.id, ctx());
  assert(await sess.validateSession(second.token), "restored within 10 s");
  await sec.revokeOtherSession(s, second.session.id, ctx());
  clock.advance(11_000);
  try {
    await refresh();
    await rejects(sec.restoreOtherSession(s, second.session.id, ctx()), "conflict", "no undo after 10 s");
  } finally {
    clock.reset();
  }
  await rejects(sec.revokeOtherSession(s, s.id, ctx()), "invalid_input", "cannot revoke current via this path");
});

test("sign out of all other sessions leaves only the current one", async () => {
  await refresh();
  const r = await sec.revokeAllOtherSessions(s, ctx());
  assert(r.revoked >= 1, "revoked some");
  const list = (await sec.securityOverview(s)).sessions;
  eq(list.map((x) => x.current), [true], "only current remains");
});

test("removing factors: passkey then TOTP; last strong factor removal clears codes and notifies", async () => {
  const o = await sec.passkeyStepUpOptions(s);
  token = (await sec.passkeyStepUp(s, o.handle, auth.assert(o.options, { cred: auth.creds[0] }), ctx())).token;
  await refresh();
  const pk = (await sec.securityOverview(s)).passkeys[0];
  await sec.removePasskey(s, pk.id, ctx());
  let ov = await sec.securityOverview(s);
  eq([ov.passkeys.length, ov.totp, ov.recoveryCodes.total > 0], [0, true, true], "TOTP still on, codes kept");
  await sec.disableTotp(s, ctx());
  ov = await sec.securityOverview(s);
  eq([ov.totp, ov.recoveryCodes.total, ov.checkup.mfa], [false, 0, false], "MFA off, codes cleared");
  await flush();
  assert(mailsTo("pat.new@health.eu", "mfa_changed").some((m) => /Multi-factor authentication is now off/.test(m.body_text)), "last-factor email");
  assert(mailsTo("pat.new@health.eu", "passkey_removed").length === 1, "passkey_removed email");
});

test("password change: revokes other sessions, rotates current id, notifies", async () => {
  const other = await id.signIn({ email: "pat.new@health.eu", password: PASS }, testContext({ ip: "192.0.2.250", deviceId: "dev-x" }));
  assert(other.kind === "signed_in", "other session");
  const rotated = await sec.changePassword(s, "new-harbour-violet-77", ctx());
  eq(await sess.validateSession(other.issued.token), null, "other revoked");
  eq(await sess.validateSession(token), null, "old current id rotated");
  token = rotated.token;
  await refresh();
  await flush();
  assert(mailsTo("pat.new@health.eu", "password_changed").length >= 1, "notified");
});

test("new sign-in from an unrecognised device and location triggers an email", async () => {
  const before = mailsTo("pat.new@health.eu", "new_signin").length;
  await id.signIn({ email: "pat.new@health.eu", password: "new-harbour-violet-77" }, testContext({ ip: "192.0.2.9", deviceId: "dev-main" }));
  await flush();
  eq(mailsTo("pat.new@health.eu", "new_signin").length, before, "recognised device: no email");
  await id.signIn({ email: "pat.new@health.eu", password: "new-harbour-violet-77" }, testContext({ ip: "192.0.2.77", deviceId: "dev-unknown-laptop" }));
  await flush();
  eq(mailsTo("pat.new@health.eu", "new_signin").length, before + 1, "unknown device: one email");
});

await run("BASTION account - MFA, step-up and session control checks (phase 3)");
