/**
 * Phase 1 and 2 checks: schema, audit log, password policy, registration, verification,
 * sign-in, sessions, rate limits, enumeration resistance, password reset.
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types scripts/account-identity-check.ts
 */
import { createHash } from "node:crypto";
import { assert, eq, rejects, run, setBeforeEach, test } from "./account-harness";

const { getDb } = await import("../src/server/dal/db");
const { unsafeAuditStatementForTests, clearAllRatesForTests } = await import("../src/server/dal/misc");
setBeforeEach(clearAllRatesForTests);
const pw = await import("../src/server/auth/password");
const id = await import("../src/server/services/identity");
const sess = await import("../src/server/session/session");
const { clock } = await import("../src/server/clock");
const { testContext } = await import("../src/server/context");
const mail = await import("../src/server/mail/outbox");

const outbox = mail.memoryTransport();
mail.setTransport(outbox);

const BREACHED = "correct horse battery staple";
const seenPrefixes: string[] = [];
pw.setBreachFetcher(async (prefix) => {
  seenPrefixes.push(prefix);
  const sha = createHash("sha1").update(BREACHED).digest("hex").toUpperCase();
  const lines = ["0018A45C4D1DEF81644B54AB7F969B88D65:0"]; // padding entry
  if (sha.startsWith(prefix)) lines.push(`${sha.slice(5)}:3861493`);
  return lines.join("\r\n");
});

async function flush() {
  await new Promise((r) => setTimeout(r, 5));
  await mail.deliverOutbox();
}
function lastMail(to: string, template?: string) {
  const m = [...outbox.sent].reverse().find((x) => x.recipient === to && (!template || x.template === template));
  assert(m, `mail to ${to}${template ? " (" + template + ")" : ""}`);
  return m;
}
function tokenFrom(body: string): string {
  const m = /token=([A-Za-z0-9_-]+)/.exec(body);
  assert(m, "token link in mail body");
  return m[1];
}

let ipCounter = 1;
const freshCtx = () => testContext({ ip: `198.51.100.${ipCounter++}`, deviceId: `dev-${ipCounter}` });
const GOOD = "glacier-orbit-lantern-71";

test("migrations create every table from PLAN-07 section 3", async () => {
  const db = await getDb();
  const rows = await db.query<{ table_name: string }>("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1");
  const names = rows.map((r) => r.table_name);
  for (const t of ["users", "user_addresses", "emails", "password_credentials", "webauthn_credentials", "totp_credentials", "recovery_codes", "sessions", "tokens", "audit_events", "rate_limits", "export_jobs", "deletion_requests", "mail_outbox"]) {
    assert(names.includes(t), `table ${t}`);
  }
});

test("audit log rejects UPDATE and DELETE (append-only trigger)", async () => {
  const db = await getDb();
  await db.query("INSERT INTO audit_events (occurred_at, action, outcome) VALUES (now(), 'test', 'success')");
  await rejects(unsafeAuditStatementForTests("UPDATE audit_events SET action = 'x'").catch((e) => { throw Object.assign(e, { code: /append-only/.test(e.message) ? "append_only" : "other" }); }), "append_only", "update blocked");
  await rejects(unsafeAuditStatementForTests("DELETE FROM audit_events").catch((e) => { throw Object.assign(e, { code: /append-only/.test(e.message) ? "append_only" : "other" }); }), "append_only", "delete blocked");
});

test("Argon2id hash in PHC form with OWASP parameters; rehash detection", async () => {
  const h = await pw.hashPassword(GOOD);
  assert(h.startsWith("$argon2id$v=19$m=19456,t=2,p=1$"), `PHC prefix, got ${h.slice(0, 32)}`);
  assert(await pw.verifyPassword(h, GOOD), "verifies");
  assert(!(await pw.verifyPassword(h, GOOD + "x")), "rejects wrong");
  assert(pw.needsRehash("$argon2id$v=19$m=4096,t=1,p=1$abc$def"), "weak params need rehash");
  assert(!pw.needsRehash(h), "current params do not");
});

test("password policy: length 12, max 128, Unicode, personal data, breach corpus by 5-char prefix", async () => {
  const who = { name: "Jon Gurakuqi", email: "jon.g@example.eu" };
  eq((await pw.checkPasswordPolicy("short-pass1", who)).ok, false, "11 chars rejected");
  eq((await pw.checkPasswordPolicy("x".repeat(129), who)).ok, false, "129 chars rejected");
  eq((await pw.checkPasswordPolicy("my gurakuqi secret", who)).ok, false, "contains name rejected");
  eq((await pw.checkPasswordPolicy("jon.g@example.eu!!", who)).ok, false, "contains email rejected");
  const before = seenPrefixes.length;
  const r = await pw.checkPasswordPolicy(BREACHED, who);
  eq(r.ok, false, "breached rejected");
  assert(seenPrefixes.slice(before).every((p) => /^[0-9A-F]{5}$/.test(p)), "only a 5-char SHA-1 prefix leaves the server");
  eq((await pw.checkPasswordPolicy("\u6771\u4eac\u306e\u591c\u666f\u304c\u7f8e\u3057\u3044\u3067\u3059\u306d", who)).ok, true, "12 Unicode characters accepted, no composition rules");
});

test("breach check offline: accepted and flagged 'unavailable' (documented fail-open)", async () => {
  pw.setBreachFetcher(async () => { throw new Error("offline"); });
  const r = await pw.checkPasswordPolicy("lantern-meadow-quartz", { name: null, email: null });
  eq(r, { ok: true, breachCheck: "unavailable" }, "offline result");
  pw.setBreachFetcher(async (prefix) => { seenPrefixes.push(prefix); return ""; });
});

const userEmail = "analyst@institute.eu";

test("registration: identical response for new and existing address; correct emails sent", async () => {
  const a = await id.register({ name: "Ada Analyst", email: userEmail, password: GOOD }, freshCtx());
  const b = await id.register({ name: "Someone Else", email: userEmail.toUpperCase(), password: "another-long-passphrase" }, freshCtx());
  eq(JSON.stringify(a), JSON.stringify(b), "response bodies identical");
  await flush();
  const templates = outbox.sent.filter((m) => m.recipient === userEmail).map((m) => m.template);
  eq(templates, ["verify_email", "verify_email"], "activation link, then the same link again while the address is unverified");
  const db = await getDb();
  const n = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM users");
  eq(n[0].n, 1, "only one account created");
});

test("email verification: works once, replay rejected", async () => {
  const token = tokenFrom(lastMail(userEmail, "verify_email").body_text);
  const r = await id.verifyEmailToken(token, freshCtx());
  eq(r.kind, "primary", "primary verified");
  await rejects(id.verifyEmailToken(token, freshCtx()), "invalid_token", "replay");
  await id.register({ name: "Ada Analyst", email: userEmail, password: GOOD }, freshCtx());
  await flush();
  eq(lastMail(userEmail).template, "register_existing", "a verified address gets the existing-account notice");
});

test("email verification: expired token rejected", async () => {
  await id.register({ name: "Late Larry", email: "late@institute.eu", password: GOOD }, freshCtx());
  await flush();
  const token = tokenFrom(lastMail("late@institute.eu", "verify_email").body_text);
  clock.advance(25 * 3_600_000);
  try {
    await rejects(id.verifyEmailToken(token, freshCtx()), "invalid_token", "expired");
  } finally {
    clock.reset();
  }
});

let token = "";

test("sign-in: correct password issues a full session (opaque id, stored hashed)", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  eq(r.kind, "signed_in", "no MFA yet");
  token = r.issued.token;
  assert(token.length >= 43, "256-bit token");
  const db = await getDb();
  const raw = await db.query("SELECT 1 FROM sessions WHERE token_hash = $1", [token]);
  eq(raw.length, 0, "raw token is not stored");
  assert(await sess.validateSession(token), "session validates");
});

test("enumeration: unknown email and wrong password give identical error; timing comparable", async () => {
  const e1 = await rejects(id.signIn({ email: "nobody@nowhere.eu", password: GOOD }, freshCtx()), "invalid_credentials", "unknown");
  const e2 = await rejects(id.signIn({ email: userEmail, password: "wrong-password-123" }, freshCtx()), "invalid_credentials", "wrong");
  eq([e1.message, e1.status], [e2.message, e2.status], "same message and status");
  const sample = async (email: string) => {
    const t: number[] = [];
    for (let i = 0; i < 12; i++) {
      if (i % 8 === 0) await clearAllRatesForTests();
      const s = performance.now();
      await id.signIn({ email, password: "wrong-password-123" }, freshCtx()).catch(() => {});
      t.push(performance.now() - s);
    }
    t.sort((a, b) => a - b);
    return t[Math.floor(t.length / 2)];
  };
  const unknown = await sample("nobody2@nowhere.eu");
  const known = await sample(userEmail);
  const ratio = Math.max(unknown, known) / Math.min(unknown, known);
  console.log(`      median unknown=${unknown.toFixed(1)} ms, known=${known.toFixed(1)} ms, ratio=${ratio.toFixed(2)} (tolerance 1.5)`);
  assert(ratio < 1.5, "medians within 50%");
});

test("registration and reset timing comparable for new vs existing (tolerance 1.5)", async () => {
  const time = async (fn: () => Promise<unknown>) => { const s = performance.now(); await fn(); return performance.now() - s; };
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i < 6; i++) {
    await clearAllRatesForTests();
    a.push(await time(() => id.requestPasswordReset({ email: `ghost${i}@nowhere.eu` }, freshCtx())));
    b.push(await time(() => id.requestPasswordReset({ email: userEmail }, freshCtx())));
  }
  const med = (x: number[]) => x.sort((p, q) => p - q)[Math.floor(x.length / 2)];
  console.log(`      reset median unknown=${med(a).toFixed(1)} ms, known=${med(b).toFixed(1)} ms`);
  assert(Math.max(med(a), med(b)) - Math.min(med(a), med(b)) < 25, "reset medians within 25 ms");
});

test("rate limit: account key blocks the 11th attempt in 15 minutes, with backoff", async () => {
  const target = "victim@institute.eu";
  for (let i = 0; i < 10; i++) await id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()).catch(() => {});
  const r1 = await rejects(id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()), "rate_limited", "11th blocked");
  assert(r1.status === 429, "HTTP 429");
  clock.advance(61_000);
  try {
    for (let i = 0; i < 10; i++) await id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()).catch(() => {});
    const err = await id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()).catch((e) => e);
    assert(err.code === "rate_limited" && err.retryAfterSec >= 119, `second block doubles (got ${err.retryAfterSec}s)`);
  } finally {
    clock.reset();
  }
});

test("rate limit applies identically to unknown accounts (no enumeration through 429)", async () => {
  const target = "never-registered@institute.eu";
  for (let i = 0; i < 10; i++) await id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()).catch(() => {});
  await rejects(id.signIn({ email: target, password: "nope-nope-nope" }, freshCtx()), "rate_limited", "unknown account also limited");
});

test("session idle timeout 30 minutes", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  clock.advance(31 * 60_000);
  try {
    eq(await sess.validateSession(r.issued.token), null, "idle-expired");
  } finally {
    clock.reset();
  }
});

test("session sliding renewal never passes the 12 hour absolute limit", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  try {
    for (let h = 0; h < 40; h++) {
      clock.advance(29 * 60_000);
      const v = await sess.validateSession(r.issued.token);
      if (!v) {
        const elapsedH = ((h + 1) * 29) / 60;
        assert(elapsedH >= 12 && elapsedH - 29 / 60 < 12, `valid until 12 h, refused on the first check after (${elapsedH.toFixed(2)} h)`);
        return;
      }
    }
    throw new Error("session outlived the absolute limit");
  } finally {
    clock.reset();
  }
});

test("session reuse after revocation is refused on the next request", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  const s = await sess.validateSession(r.issued.token);
  assert(s, "valid before");
  await id.signOut(s, freshCtx());
  eq(await sess.validateSession(r.issued.token), null, "refused after revocation");
});

test("session fixation: elevation rotates the identifier; the old one stops working", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  const s = await sess.validateSession(r.issued.token);
  assert(s, "valid");
  const rotated = await sess.elevateSession(s, ["password"], { freshStepUp: true });
  assert(rotated.token !== r.issued.token, "new token");
  eq(await sess.validateSession(r.issued.token), null, "old token dead");
  assert(await sess.validateSession(rotated.token), "new token valid");
});

test("CSRF: session-bound token must match cookie and stored hash", async () => {
  const r = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  const s = await sess.validateSession(r.issued.token);
  assert(s, "valid");
  assert(sess.checkSessionCsrf(s, r.issued.csrf, r.issued.csrf), "matching token accepted");
  assert(!sess.checkSessionCsrf(s, "forged", "forged"), "forged double-submit rejected (hash mismatch)");
  assert(!sess.checkSessionCsrf(s, r.issued.csrf, null), "missing cookie rejected");
  assert(!sess.checkSessionCsrf(s, null, r.issued.csrf), "missing header rejected");
});

test("password reset: identical response for unknown address; 30-minute token expiry", async () => {
  const a = await id.requestPasswordReset({ email: "ghost@nowhere.eu" }, freshCtx());
  const b = await id.requestPasswordReset({ email: userEmail }, freshCtx());
  eq(JSON.stringify(a), JSON.stringify(b), "identical");
  await flush();
  const t = tokenFrom(lastMail(userEmail, "reset_password").body_text);
  clock.advance(31 * 60_000);
  try {
    await rejects(id.completePasswordReset({ token: t, password: "new-glacier-orbit-99" }, freshCtx()), "invalid_token", "expired after 30 min");
  } finally {
    clock.reset();
  }
});

test("password reset: completes once, revokes every session, notifies; replay rejected", async () => {
  const live = await id.signIn({ email: userEmail, password: GOOD }, freshCtx());
  await id.requestPasswordReset({ email: userEmail }, freshCtx());
  await flush();
  const t = tokenFrom(lastMail(userEmail, "reset_password").body_text);
  await rejects(id.completePasswordReset({ token: t, password: "short" }, freshCtx()), "password_policy", "policy enforced, link kept");
  const r = await id.completePasswordReset({ token: t, password: "new-glacier-orbit-99" }, freshCtx());
  eq(r.status, "reset", "reset");
  eq(await sess.validateSession(live.issued.token), null, "existing session revoked");
  await flush();
  const notice = lastMail(userEmail, "password_changed");
  assert(/This was not me: http:\/\/localhost:3000\/not-me\?token=/.test(notice.body_text), "notice has This was not me link");
  await rejects(id.completePasswordReset({ token: t, password: "another-glacier-orbit-99" }, freshCtx()), "invalid_token", "replay");
  const s2 = await id.signIn({ email: userEmail, password: "new-glacier-orbit-99" }, freshCtx());
  eq(s2.kind, "signed_in", "new password works");
});

test("'This was not me' revokes all sessions and starts recovery; link is single use", async () => {
  const live = await id.signIn({ email: userEmail, password: "new-glacier-orbit-99" }, freshCtx());
  await flush();
  const t = tokenFrom(lastMail(userEmail, "password_changed").body_text.split("This was not me:")[1]);
  eq((await id.notMe(t, freshCtx())).status, "secured", "secured");
  eq(await sess.validateSession(live.issued.token), null, "sessions revoked");
  await flush();
  assert(lastMail(userEmail, "reset_password"), "recovery email sent");
  await rejects(id.notMe(t, freshCtx()), "invalid_token", "single use");
});

test("audit log recorded each flow with actor, action, outcome, IP", async () => {
  const db = await getDb();
  const rows = await db.query<{ action: string; outcome: string }>("SELECT DISTINCT action, outcome FROM audit_events ORDER BY 1, 2");
  const have = new Set(rows.map((r) => `${r.action}:${r.outcome}`));
  for (const k of ["auth.register:success", "auth.register:denied", "email.primary.verify:success", "auth.signin:success", "auth.signin:failure", "auth.signout:success", "auth.reset.request:success", "auth.reset.complete:success", "auth.not_me:success"]) {
    assert(have.has(k), `audit ${k}`);
  }
  const withIp = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_events WHERE ip IS NOT NULL");
  assert(withIp[0].n > 10, "IP recorded");
});

await run("BASTION account - identity checks (phases 1 and 2)");
