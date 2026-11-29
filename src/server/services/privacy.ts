import "server-only";
import fs from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { z } from "zod";
import { getDb } from "../dal/db";
import { getEmails } from "../dal/emails";
import { listPasskeys } from "../dal/credentials";
import {
  cancelDeletion,
  claimExportDownload,
  deleteMailFor,
  dueDeletions,
  expireExports,
  insertDeletion,
  insertErasureRecord,
  insertExport,
  latestExport,
  listAudit,
  listExportArchives,
  markExportFailed,
  markExportReady,
  openDeletion,
  pseudonymiseAudit,
  queuedExports,
} from "../dal/misc";
import type { ExportRow } from "../dal/misc";
import { listAllSessions, purgeExpiredSessions, revokeAllSessions } from "../dal/sessions";
import type { SessionRow } from "../dal/sessions";
import { consumeToken } from "../dal/tokens";
import { deleteUser, getAddress, getUser, setUserStatus } from "../dal/users";
import { audit } from "../audit/audit";
import { clock } from "../clock";
import { config } from "../config";
import type { RequestContext } from "../context";
import { hmac, sha256, uuid } from "../crypto";
import { AppError } from "../errors";
import { deliverOutbox, scheduleDelivery } from "../mail/outbox";
import { requireStepUp } from "../session/session";
import { issueToken, notifySecurity } from "./common";

export const DeleteInput = z.strictObject({ confirm: z.literal("DELETE") });

// Export (GDPR Articles 15 and 20) ------------------------------------------------

export type ExportStatus = {
  state: "none" | "queued" | "ready" | "downloaded" | "expired" | "failed";
  requestedAt: string | null;
  readyAt: string | null;
  expiresAt: string | null;
  nextAllowedAt: string | null;
  jobId: string | null;
};

function view(job: ExportRow | null): ExportStatus {
  if (!job) return { state: "none", requestedAt: null, readyAt: null, expiresAt: null, nextAllowedAt: null, jobId: null };
  const next = new Date(job.requested_at.getTime() + config.export.cooldownMs);
  const expired = job.state === "ready" && job.expires_at && job.expires_at <= clock.now();
  return {
    state: expired ? "expired" : job.state,
    requestedAt: job.requested_at.toISOString(),
    readyAt: job.ready_at?.toISOString() ?? null,
    expiresAt: job.expires_at?.toISOString() ?? null,
    nextAllowedAt: next > clock.now() ? next.toISOString() : null,
    jobId: job.id,
  };
}

export async function exportStatus(userId: string): Promise<ExportStatus> {
  return view(await latestExport(userId));
}

export async function requestExport(s: SessionRow, ctx: RequestContext): Promise<ExportStatus> {
  requireStepUp(s);
  const last = await latestExport(s.user_id);
  const now = clock.now();
  if (last && now.getTime() - last.requested_at.getTime() < config.export.cooldownMs) {
    const retry = Math.ceil((last.requested_at.getTime() + config.export.cooldownMs - now.getTime()) / 1000);
    await audit({ action: "export.request", outcome: "denied", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { reason: "cooldown" } });
    throw new AppError("rate_limited", "One export request per 24 hours.", { retryAfterSec: retry });
  }
  const id = uuid();
  await insertExport(id, s.user_id, now);
  await audit({ action: "export.request", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { job: id } });
  return view(await latestExport(s.user_id));
}

function csv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
    // Leading formula characters are neutralised so spreadsheets do not execute cell content.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

export async function buildExportArchive(userId: string): Promise<Uint8Array> {
  const [user, emails, address, sessions, passkeys, events] = await Promise.all([
    getUser(userId),
    getEmails(userId),
    getAddress(userId),
    listAllSessions(userId),
    listPasskeys(userId),
    listAudit(userId, 100_000),
  ]);
  if (!user) throw new Error("user missing");
  const profile = {
    id: user.id,
    displayName: user.display_name,
    region: user.region,
    language: user.language,
    createdAt: user.created_at.toISOString(),
    primaryEmail: emails.primary ? { address: emails.primary.address, verifiedAt: emails.primary.verified_at?.toISOString() ?? null } : null,
    recoveryEmail: emails.recovery ? { address: emails.recovery.address, verifiedAt: emails.recovery.verified_at?.toISOString() ?? null } : null,
    address,
    passkeys: passkeys.map((p) => ({ name: p.name, createdAt: p.created_at.toISOString(), lastUsedAt: p.last_used_at?.toISOString() ?? null })),
  };
  const sessionRows = sessions.map((x) => ({
    createdAt: x.created_at, lastActivityAt: x.last_activity_at, browser: x.browser, os: x.os, device: x.device_kind,
    ip: x.ip, city: x.city, country: x.country, revokedAt: x.revoked_at, revokedReason: x.revoked_reason,
  }));
  const auditRows = events.map((e) => ({ occurredAt: e.occurred_at, action: e.action, outcome: e.outcome, ip: e.ip }));
  const doc = {
    format: "bastion-export/1",
    generatedAt: clock.now().toISOString(),
    storage: "Stored and processed in the EU (Frankfurt).",
    profile,
    sessions: sessionRows,
    auditHistory: auditRows,
    // Scenarios and run manifests are kept in the browser in this version; there is no server copy to export.
    savedScenarios: [],
    runManifests: [],
  };
  return zipSync({
    "bastion-export.json": strToU8(JSON.stringify(doc, null, 2)),
    "profile.csv": strToU8(csv([{ ...profile, primaryEmail: profile.primaryEmail?.address ?? "", recoveryEmail: profile.recoveryEmail?.address ?? "", passkeys: profile.passkeys.length }])),
    "sessions.csv": strToU8(csv(sessionRows)),
    "audit-history.csv": strToU8(csv(auditRows)),
    "saved-scenarios.csv": strToU8("id,name,updatedAt\r\n"),
    "run-manifests.csv": strToU8("id,scenarioId,startedAt\r\n"),
    "README.txt": strToU8("Bastion personal data export. JSON and CSV contain the same records. Generated under GDPR Articles 15 and 20.\r\n"),
  });
}

function exportDir(): string {
  return path.join(config.dataDir, "exports");
}

export async function runExportJobs(): Promise<number> {
  let done = 0;
  for (const job of await queuedExports()) {
    try {
      const zip = await buildExportArchive(job.user_id);
      fs.mkdirSync(exportDir(), { recursive: true });
      const file = path.join(exportDir(), `${job.id}.zip`);
      fs.writeFileSync(file, zip, { mode: 0o600 });
      const now = clock.now();
      const db = await getDb();
      await db.tx(async (tx) => {
        if (!(await markExportReady(job.id, file, now, new Date(now.getTime() + config.tokens.exportDownloadMs), tx))) return;
        const token = await issueToken("export_download", job.user_id, config.tokens.exportDownloadMs, { subjectId: job.id }, tx);
        await notifySecurity(job.user_id, "export_ready", { link: `${config.origin}/api/account/export/download?token=${token}` }, tx);
        await audit({ action: "export.ready", outcome: "success", subjectUserId: job.user_id, detail: { job: job.id } }, tx);
      });
      done++;
    } catch (err) {
      await markExportFailed(job.id);
      await audit({ action: "export.ready", outcome: "failure", subjectUserId: job.user_id, detail: { job: job.id, error: err instanceof Error ? err.message.slice(0, 120) : "unknown" } });
    }
  }
  if (done) scheduleDelivery();
  return done;
}

/**
 * Single use, 72 hours, owner's signed-in session required. Either the emailed token or the
 * in-app button may be used, and whichever comes first consumes the archive.
 */
export async function downloadExport(s: SessionRow, by: { token: string } | { jobId: string }, ctx: RequestContext): Promise<{ file: string; filename: string }> {
  const now = clock.now();
  let jobId: string | null = null;
  if ("token" in by) {
    const t = await consumeToken("export_download", sha256(by.token), now);
    if (t && t.user_id === s.user_id) jobId = t.subject_id;
  } else {
    jobId = by.jobId;
  }
  const job = jobId ? await claimExportDownload(jobId, s.user_id, now) : null;
  if (!job || !job.archive_path || !fs.existsSync(job.archive_path)) {
    await audit({ action: "export.download", outcome: "denied", subjectUserId: s.user_id, sessionId: s.id, ctx });
    throw new AppError("invalid_token", "This download link is invalid, expired or already used.");
  }
  await audit({ action: "export.download", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { job: job.id } });
  return { file: job.archive_path, filename: `bastion-export-${now.toISOString().slice(0, 10)}.zip` };
}

/** Called after the archive has been streamed, so the single-use file does not linger. */
export function discardArchive(file: string): void {
  try {
    fs.rmSync(file, { force: true });
  } catch {
    // Expiry job retries.
  }
}

// Deletion (GDPR Article 17) --------------------------------------------------------

export type DeletionStatus = { scheduled: boolean; executesAt: string | null };

export async function deletionStatus(userId: string): Promise<DeletionStatus> {
  const d = await openDeletion(userId);
  return { scheduled: !!d, executesAt: d?.executes_at.toISOString() ?? null };
}

/** Requires step-up and the typed word DELETE. Every session, including this one, ends at once. */
export async function scheduleDeletion(s: SessionRow, input: z.infer<typeof DeleteInput>, ctx: RequestContext): Promise<DeletionStatus> {
  requireStepUp(s);
  if (input.confirm !== "DELETE") throw new AppError("invalid_input", "Type DELETE to confirm.");
  const now = clock.now();
  const executesAt = new Date(now.getTime() + config.deletion.graceMs);
  const db = await getDb();
  await db.tx(async (tx) => {
    if (await openDeletion(s.user_id, tx)) return;
    await insertDeletion(uuid(), s.user_id, now, executesAt, tx);
    await setUserStatus(s.user_id, "pending_deletion", now, tx);
    await revokeAllSessions(s.user_id, "deletion_scheduled", now, null, tx);
    await notifySecurity(s.user_id, "deletion_scheduled", { date: executesAt.toUTCString().slice(0, 16) }, tx);
    await audit({ action: "deletion.schedule", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { executesAt: executesAt.toISOString() } }, tx);
  });
  scheduleDelivery();
  return deletionStatus(s.user_id);
}

/** Cancelling is the safe direction, so a signed-in session is enough. */
export async function cancelScheduledDeletion(s: SessionRow, ctx: RequestContext): Promise<DeletionStatus> {
  const now = clock.now();
  const db = await getDb();
  const ok = await db.tx(async (tx) => {
    if (!(await cancelDeletion(s.user_id, now, tx))) return false;
    await setUserStatus(s.user_id, "active", now, tx);
    await notifySecurity(s.user_id, "deletion_cancelled", {}, tx);
    await audit({ action: "deletion.cancel", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx }, tx);
    return true;
  });
  if (!ok) throw new AppError("conflict", "There is no scheduled deletion to cancel.");
  scheduleDelivery();
  return deletionStatus(s.user_id);
}

function pseudonym(userId: string): string {
  return `erased:${hmac(`pseudonym:${userId}`).slice(0, 24)}`;
}

/**
 * Erases personal data once the grace period ends: account rows (cascade), export archives,
 * queued mail; audit events are kept only in pseudonymised form with an erasure record.
 */
export async function runDeletionJobs(): Promise<number> {
  let n = 0;
  for (const d of await dueDeletions(clock.now())) {
    const emails = await getEmails(d.user_id);
    const archives = await listExportArchives(d.user_id);
    for (const file of archives) discardArchive(file);
    await audit({ action: "deletion.execute", outcome: "success", subjectUserId: d.user_id });
    await pseudonymiseAudit({ subject: d.user_id }, pseudonym, clock.now());
    const db = await getDb();
    await db.tx(async (tx) => {
      await deleteMailFor([emails.primary?.address, emails.recovery?.address].filter((x): x is string => !!x), tx);
      await insertErasureRecord(uuid(), pseudonym(d.user_id), d.requested_at, clock.now(), tx);
      await deleteUser(d.user_id, tx);
    });
    n++;
  }
  return n;
}

// Retention -----------------------------------------------------------------------------

export async function runRetention(): Promise<{ auditPseudonymised: number; sessionsPurged: number; exportsExpired: number }> {
  const now = clock.now();
  const auditPseudonymised = await pseudonymiseAudit({ before: new Date(now.getTime() - config.audit.retentionMs) }, pseudonym, now);
  const sessionsPurged = await purgeExpiredSessions(new Date(now.getTime() - 30 * 24 * 3_600_000));
  const expired = await expireExports(now);
  for (const e of expired) if (e.archive_path) discardArchive(e.archive_path);
  return { auditPseudonymised, sessionsPurged, exportsExpired: expired.length };
}

/** One idempotent pass over every background job. Safe to call concurrently with requests. */
export async function runJobs(): Promise<void> {
  await runExportJobs();
  await runDeletionJobs();
  await runRetention();
  await deliverOutbox();
}
