/**
 * Phase 5 checks: GDPR export (JSON + CSV, 72 h single-use, one per 24 h) and deletion
 * (typed DELETE, 14-day grace, cancel, erasure end to end, audit pseudonymisation).
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types scripts/account-privacy-check.ts
 */
import fs from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { assert, eq, rejects, run, setBeforeEach, test } from "./account-harness";

const { clearAllRatesForTests, countPersonalRows } = await import("../src/server/dal/misc");
const { getDb } = await import("../src/server/dal/db");
const pw = await import("../src/server/auth/password");
const id = await import("../src/server/services/identity");
const privacy = await import("../src/server/services/privacy");
const profile = await import("../src/server/services/profile");
const sess = await import("../src/server/session/session");
const { clock } = await import("../src/server/clock");
const { testContext } = await import("../src/server/context");
const mail = await import("../src/server/mail/outbox");

setBeforeEach(clearAllRatesForTests);
pw.setBreachFetcher(async () => "");
const outbox = mail.memoryTransport();
mail.setTransport(outbox);
const ctx = () => testContext();
async function flush() {
  await new Promise((r) => setTimeout(r, 5));
  await mail.deliverOutbox();
}
const mailsTo = (to: string, t: string) => outbox.sent.filter((m) => m.recipient === to && m.template === t);
const tokenFrom = (body: string) => /token=([A-Za-z0-9_-]+)/.exec(body)![1];

async function newUser(email: string, name: string) {
  await id.register({ name, email, password: "meadow-signal-copper-58" }, ctx());
  await flush();
  await id.verifyEmailToken(tokenFrom(mailsTo(email, "verify_email")[0].body_text), ctx());
  const r = await id.signIn({ email, password: "meadow-signal-copper-58" }, ctx());
  assert(r.kind === "signed_in", "signed in");
  const s = await sess.validateSession(r.issued.token);
  assert(s, "session");
  return { s, token: r.issued.token };
}

const A = "owner@thinktank.eu";
let a: Awaited<ReturnType<typeof newUser>>;

test("setup: two users; profile fields and encrypted address", async () => {
  a = await newUser(A, "Olivia Owner");
  await newUser("other@thinktank.eu", "Oscar Other");
  const p = await profile.patchProfile(a.s, { region: "AT", language: "de", address: "Ringstrasse 1, 1010 Wien" }, ctx());
  eq([p.region, p.language, p.address], ["AT", "de", "Ringstrasse 1, 1010 Wien"], "saved");
  const db = await getDb();
  const raw = await db.query<{ ciphertext: string }>("SELECT ciphertext FROM user_addresses");
  assert(raw.length === 1 && !raw[0].ciphertext.includes("Ringstrasse"), "address encrypted at rest");
  await rejects(profile.patchProfile(a.s, { region: "AT", language: "ja" }, ctx()), "invalid_input", "language must belong to region");
});

test("export request needs step-up within 5 minutes", async () => {
  clock.advance(6 * 60_000);
  try {
    const stale = await sess.validateSession(a.token);
    await rejects(privacy.requestExport(stale!, ctx()), "step_up_required", "stale session refused");
  } finally {
    clock.reset();
  }
});

let jobId = "";

test("export: queued, built asynchronously as JSON + CSV, email with 72 h link; one per 24 h", async () => {
  const st = await privacy.requestExport(a.s, ctx());
  eq(st.state, "queued", "queued");
  jobId = st.jobId!;
  await rejects(privacy.requestExport(a.s, ctx()), "rate_limited", "second request within 24 h");
  eq(await privacy.runExportJobs(), 1, "one job built");
  const ready = await privacy.exportStatus(a.s.user_id);
  eq(ready.state, "ready", "ready");
  const hours = (new Date(ready.expiresAt!).getTime() - new Date(ready.readyAt!).getTime()) / 3_600_000;
  eq(hours, 72, "valid for 72 hours");
  await flush();
  assert(mailsTo(A, "export_ready").length === 1, "export_ready email");
});

test("export archive contains profile, sessions, audit history, scenarios and runs as JSON and CSV", async () => {
  const db = await getDb();
  const job = await db.query<{ archive_path: string }>("SELECT archive_path FROM export_jobs WHERE id = $1", [jobId]);
  const files = unzipSync(new Uint8Array(fs.readFileSync(job[0].archive_path)));
  eq(Object.keys(files).sort(), ["README.txt", "audit-history.csv", "bastion-export.json", "profile.csv", "run-manifests.csv", "saved-scenarios.csv", "sessions.csv"], "files");
  const doc = JSON.parse(strFromU8(files["bastion-export.json"]));
  eq([doc.profile.displayName, doc.profile.address, doc.profile.primaryEmail.address], ["Olivia Owner", "Ringstrasse 1, 1010 Wien", A], "profile");
  assert(doc.sessions.length >= 1 && doc.auditHistory.length >= 3, "sessions and audit");
  assert(Array.isArray(doc.savedScenarios) && Array.isArray(doc.runManifests), "scenario and run sections");
  assert(strFromU8(files["sessions.csv"]).startsWith("createdAt,lastActivityAt,browser,os,device,ip,city,country"), "sessions CSV header");
  assert(!JSON.stringify(doc).includes("argon2"), "no credential material");
});

test("export download: other user refused; owner succeeds once; replay refused", async () => {
  const t = tokenFrom(mailsTo(A, "export_ready")[0].body_text);
  const other = await id.signIn({ email: "other@thinktank.eu", password: "meadow-signal-copper-58" }, ctx());
  const os = await sess.validateSession((other as { issued: { token: string } }).issued.token);
  await rejects(privacy.downloadExport(os!, { jobId }, ctx()), "invalid_token", "another user cannot use the job id");
  const d = await privacy.downloadExport(a.s, { token: t }, ctx());
  assert(fs.existsSync(d.file) && d.filename.endsWith(".zip"), "file served");
  privacy.discardArchive(d.file);
  await rejects(privacy.downloadExport(a.s, { token: t }, ctx()), "invalid_token", "token replay");
  await rejects(privacy.downloadExport(a.s, { jobId }, ctx()), "invalid_token", "in-app replay");
});

test("export link expires after 72 hours", async () => {
  clock.advance(25 * 3_600_000);
  try {
    const s = (await id.signIn({ email: A, password: "meadow-signal-copper-58" }, ctx())) as { issued: { token: string } };
    const fresh = await sess.validateSession(s.issued.token);
    const st = await privacy.requestExport(fresh!, ctx());
    await privacy.runExportJobs();
    clock.advance(73 * 3_600_000);
    const s2 = (await id.signIn({ email: A, password: "meadow-signal-copper-58" }, ctx())) as { issued: { token: string } };
    const f2 = await sess.validateSession(s2.issued.token);
    await rejects(privacy.downloadExport(f2!, { jobId: st.jobId! }, ctx()), "invalid_token", "expired");
    const ret = await privacy.runRetention();
    assert(ret.exportsExpired >= 1, "expiry job removed the archive");
  } finally {
    clock.reset();
  }
});

test("deletion: requires the typed word DELETE and step-up", async () => {
  await rejects(Promise.resolve().then(() => privacy.DeleteInput.parse({ confirm: "delete" })).catch((e) => { throw Object.assign(e, { code: "invalid_input" }); }), "invalid_input", "lowercase refused by schema");
  clock.advance(6 * 60_000);
  try {
    const stale = await sess.validateSession(a.token);
    await rejects(privacy.scheduleDeletion(stale!, { confirm: "DELETE" }, ctx()), "step_up_required", "stale refused");
  } finally {
    clock.reset();
  }
});

test("deletion scheduled: 14-day date, every session signed out at once, email sent; cancel restores", async () => {
  const s2 = (await id.signIn({ email: A, password: "meadow-signal-copper-58" }, ctx())) as { issued: { token: string } };
  const fresh = await sess.validateSession(a.token);
  const st = await privacy.scheduleDeletion(fresh!, { confirm: "DELETE" }, ctx());
  const days = (new Date(st.executesAt!).getTime() - clock.now().getTime()) / 86_400_000;
  assert(days > 13.99 && days <= 14, `14-day grace (${days.toFixed(3)})`);
  eq(await sess.validateSession(a.token), null, "current session ended");
  eq(await sess.validateSession(s2.issued.token), null, "other session ended");
  await flush();
  assert(mailsTo(A, "deletion_scheduled").length === 1, "email");
  const back = (await id.signIn({ email: A, password: "meadow-signal-copper-58" }, ctx())) as { issued: { token: string } };
  const bs = await sess.validateSession(back.issued.token);
  eq((await privacy.cancelScheduledDeletion(bs!, ctx())).scheduled, false, "cancelled");
  eq((await profile.getProfile(A ? bs!.user_id : "")).status, "active", "active again");
  await flush();
  assert(mailsTo(A, "deletion_cancelled").length === 1, "cancel email");
  a = { s: bs!, token: back.issued.token };
});

test("deletion executes after 14 days: personal rows erased everywhere, audit kept pseudonymised", async () => {
  const userId = a.s.user_id;
  await privacy.scheduleDeletion(a.s, { confirm: "DELETE" }, ctx());
  clock.advance(13 * 86_400_000);
  try {
    eq(await privacy.runDeletionJobs(), 0, "not before the date");
    clock.advance(86_400_000 + 1000);
    eq(await privacy.runDeletionJobs(), 1, "executed");
  } finally {
    clock.reset();
  }
  const counts = await countPersonalRows(userId);
  for (const [k, v] of Object.entries(counts)) eq(v, 0, `${k} rows`);
  const db = await getDb();
  const pseud = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_events WHERE subject_user_id LIKE 'erased:%' AND ip IS NULL AND pseudonymised_at IS NOT NULL");
  assert(pseud[0].n > 5, "audit events kept in pseudonymised form");
  const er = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM erasure_records");
  eq(er[0].n, 1, "erasure record");
  const outboxLeft = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM mail_outbox WHERE recipient = $1", [A]);
  eq(outboxLeft[0].n, 0, "no queued mail for the erased address");
  await rejects(id.signIn({ email: A, password: "meadow-signal-copper-58" }, ctx()), "invalid_credentials", "cannot sign in");
});

test("retention: audit events older than 12 months are pseudonymised", async () => {
  clock.advance(366 * 86_400_000);
  try {
    const r = await privacy.runRetention();
    assert(r.auditPseudonymised > 0, `pseudonymised ${r.auditPseudonymised}`);
    const db = await getDb();
    const left = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_events WHERE pseudonymised_at IS NULL AND occurred_at < $1", [new Date(clock.now().getTime() - 365 * 86_400_000)]);
    eq(left[0].n, 0, "none left identifiable");
  } finally {
    clock.reset();
  }
});

await run("BASTION account - data and privacy checks (phase 5)");
