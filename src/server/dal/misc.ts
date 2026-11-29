import type { Queryable } from "./db";
import { getDb } from "./db";

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

// WebAuthn challenges -----------------------------------------------------

export type ChallengePurpose = "passkey_register" | "passkey_signin" | "passkey_stepup" | "oauth_google" | "oauth_apple";

export async function putChallenge(
  c: { id: string; handleHash: string; purpose: ChallengePurpose; challenge: string; userId: string | null; expiresAt: Date; now: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    "INSERT INTO auth_challenges (id, handle_hash, purpose, challenge, user_id, expires_at, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [c.id, c.handleHash, c.purpose, c.challenge, c.userId, c.expiresAt, c.now],
  );
}

/** Single use: the challenge row is deleted when read. */
export async function takeChallenge(handleHash: string, purpose: ChallengePurpose, now: Date, tx?: Queryable): Promise<{ challenge: string; user_id: string | null } | null> {
  const rows = await (await q(tx)).query<{ challenge: string; user_id: string | null; expires_at: Date }>(
    "DELETE FROM auth_challenges WHERE handle_hash = $1 AND purpose = $2 RETURNING challenge, user_id, expires_at",
    [handleHash, purpose],
  );
  const row = rows[0];
  if (!row || row.expires_at <= now) return null;
  return { challenge: row.challenge, user_id: row.user_id };
}

// Rate limits -------------------------------------------------------------

export type RateRow = { key: string; window_start: Date; count: number; violations: number; blocked_until: Date | null };

export async function getRate(key: string, tx?: Queryable): Promise<RateRow | null> {
  const rows = await (await q(tx)).query<RateRow>("SELECT * FROM rate_limits WHERE key = $1", [key]);
  return rows[0] ?? null;
}

export async function putRate(r: RateRow, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO rate_limits (key, window_start, count, violations, blocked_until) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (key) DO UPDATE SET window_start = EXCLUDED.window_start, count = EXCLUDED.count,
       violations = EXCLUDED.violations, blocked_until = EXCLUDED.blocked_until`,
    [r.key, r.window_start, r.count, r.violations, r.blocked_until],
  );
}

export async function clearRate(key: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM rate_limits WHERE key = $1", [key]);
}

/** Test isolation only; refuses to run outside the in-memory test database. */
export async function clearAllRatesForTests(): Promise<void> {
  if (process.env.BX_DB_MODE !== "memory") throw new Error("clearAllRatesForTests is test-only");
  await (await getDb()).query("DELETE FROM rate_limits");
}

// Audit -------------------------------------------------------------------

export type AuditRow = {
  id: string;
  occurred_at: Date;
  actor_id: string | null;
  subject_user_id: string | null;
  action: string;
  outcome: "success" | "failure" | "denied";
  ip: string | null;
  session_id: string | null;
  detail: Record<string, unknown>;
  pseudonymised_at: Date | null;
};

export async function insertAudit(
  e: Omit<AuditRow, "id" | "pseudonymised_at">,
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO audit_events (occurred_at, actor_id, subject_user_id, action, outcome, ip, session_id, detail)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [e.occurred_at, e.actor_id, e.subject_user_id, e.action, e.outcome, e.ip, e.session_id, JSON.stringify(e.detail)],
  );
}

export async function listAudit(userId: string, limit: number, tx?: Queryable): Promise<AuditRow[]> {
  return (await q(tx)).query<AuditRow>(
    "SELECT * FROM audit_events WHERE subject_user_id = $1 ORDER BY occurred_at DESC, id DESC LIMIT $2",
    [userId, limit],
  );
}

/**
 * Pseudonymisation is the only permitted update. The guard trigger checks the
 * transaction-local opt-in and that only personal columns change.
 */
export async function pseudonymiseAudit(where: { before?: Date; subject?: string }, pseudonym: (id: string) => string, now: Date): Promise<number> {
  const db = await getDb();
  return db.tx(async (tx) => {
    await tx.query("SELECT set_config('bx.pseudonymise', 'on', true)");
    const rows = await tx.query<{ id: string; actor_id: string | null; subject_user_id: string | null }>(
      `SELECT id, actor_id, subject_user_id FROM audit_events WHERE pseudonymised_at IS NULL
         AND ($1::timestamptz IS NULL OR occurred_at < $1) AND ($2::text IS NULL OR subject_user_id = $2 OR actor_id = $2)`,
      [where.before ?? null, where.subject ?? null],
    );
    for (const r of rows) {
      await tx.query(
        `UPDATE audit_events SET actor_id = $2, subject_user_id = $3, ip = NULL, session_id = NULL,
           detail = '{}'::jsonb, pseudonymised_at = $4 WHERE id = $1`,
        [r.id, r.actor_id ? pseudonym(r.actor_id) : null, r.subject_user_id ? pseudonym(r.subject_user_id) : null, now],
      );
    }
    return rows.length;
  });
}

/** Raw statement access for the append-only negative test only. */
export async function unsafeAuditStatementForTests(sql: string): Promise<void> {
  await (await getDb()).query(sql);
}

// Mail outbox ---------------------------------------------------------------

export type OutboxRow = { id: string; template: string; recipient: string; subject: string; body_text: string; state: string; attempts: number; created_at: Date };

export async function enqueueMail(m: { id: string; template: string; recipient: string; subject: string; body: string; now: Date }, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "INSERT INTO mail_outbox (id, template, recipient, subject, body_text, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
    [m.id, m.template, m.recipient, m.subject, m.body, m.now],
  );
}

export async function claimQueuedMail(limit: number, tx?: Queryable): Promise<OutboxRow[]> {
  return (await q(tx)).query<OutboxRow>(
    "UPDATE mail_outbox SET attempts = attempts + 1 WHERE id IN (SELECT id FROM mail_outbox WHERE state = 'queued' ORDER BY created_at LIMIT $1) RETURNING *",
    [limit],
  );
}

export async function markMailSent(id: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM mail_outbox WHERE id = $1", [id]);
}

export async function markMailFailed(id: string, giveUp: boolean, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE mail_outbox SET state = CASE WHEN $2 THEN 'failed' ELSE 'queued' END WHERE id = $1", [id, giveUp]);
}

export async function deleteMailFor(recipients: string[], tx?: Queryable): Promise<void> {
  if (recipients.length === 0) return;
  await (await q(tx)).query("DELETE FROM mail_outbox WHERE recipient = ANY($1::text[])", [recipients]);
}

// Export jobs ---------------------------------------------------------------

export type ExportRow = {
  id: string;
  user_id: string;
  state: "queued" | "ready" | "downloaded" | "expired" | "failed";
  requested_at: Date;
  ready_at: Date | null;
  expires_at: Date | null;
  downloaded_at: Date | null;
  archive_path: string | null;
};

export async function latestExport(userId: string, tx?: Queryable): Promise<ExportRow | null> {
  const rows = await (await q(tx)).query<ExportRow>("SELECT * FROM export_jobs WHERE user_id = $1 ORDER BY requested_at DESC LIMIT 1", [userId]);
  return rows[0] ?? null;
}

export async function insertExport(id: string, userId: string, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("INSERT INTO export_jobs (id, user_id, state, requested_at) VALUES ($1, $2, 'queued', $3)", [id, userId, now]);
}

export async function queuedExports(tx?: Queryable): Promise<ExportRow[]> {
  return (await q(tx)).query<ExportRow>("SELECT * FROM export_jobs WHERE state = 'queued' ORDER BY requested_at");
}

export async function markExportReady(id: string, archivePath: string, now: Date, expiresAt: Date, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    "UPDATE export_jobs SET state = 'ready', archive_path = $2, ready_at = $3, expires_at = $4 WHERE id = $1 AND state = 'queued' RETURNING id",
    [id, archivePath, now, expiresAt],
  );
  return rows.length === 1;
}

export async function markExportFailed(id: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE export_jobs SET state = 'failed' WHERE id = $1", [id]);
}

/** Single use: only one caller can move a ready, unexpired job to downloaded. */
export async function claimExportDownload(id: string, userId: string, now: Date, tx?: Queryable): Promise<ExportRow | null> {
  const rows = await (await q(tx)).query<ExportRow>(
    `UPDATE export_jobs SET state = 'downloaded', downloaded_at = $3
     WHERE id = $1 AND user_id = $2 AND state = 'ready' AND expires_at > $3 RETURNING *`,
    [id, userId, now],
  );
  return rows[0] ?? null;
}

export async function expireExports(now: Date, tx?: Queryable): Promise<ExportRow[]> {
  return (await q(tx)).query<ExportRow>(
    "UPDATE export_jobs SET state = 'expired' WHERE state = 'ready' AND expires_at <= $1 RETURNING *",
    [now],
  );
}

export async function listExportArchives(userId: string, tx?: Queryable): Promise<string[]> {
  const rows = await (await q(tx)).query<{ archive_path: string }>(
    "SELECT archive_path FROM export_jobs WHERE user_id = $1 AND archive_path IS NOT NULL",
    [userId],
  );
  return rows.map((r) => r.archive_path);
}

// Deletion requests ---------------------------------------------------------

export type DeletionRow = { id: string; user_id: string; requested_at: Date; executes_at: Date; cancelled_at: Date | null; completed_at: Date | null };

export async function openDeletion(userId: string, tx?: Queryable): Promise<DeletionRow | null> {
  const rows = await (await q(tx)).query<DeletionRow>(
    "SELECT * FROM deletion_requests WHERE user_id = $1 AND cancelled_at IS NULL AND completed_at IS NULL",
    [userId],
  );
  return rows[0] ?? null;
}

export async function insertDeletion(id: string, userId: string, now: Date, executesAt: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "INSERT INTO deletion_requests (id, user_id, requested_at, executes_at) VALUES ($1, $2, $3, $4)",
    [id, userId, now, executesAt],
  );
}

export async function cancelDeletion(userId: string, now: Date, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    "UPDATE deletion_requests SET cancelled_at = $2 WHERE user_id = $1 AND cancelled_at IS NULL AND completed_at IS NULL AND executes_at > $2 RETURNING id",
    [userId, now],
  );
  return rows.length === 1;
}

export async function dueDeletions(now: Date, tx?: Queryable): Promise<DeletionRow[]> {
  return (await q(tx)).query<DeletionRow>(
    "SELECT * FROM deletion_requests WHERE cancelled_at IS NULL AND completed_at IS NULL AND executes_at <= $1",
    [now],
  );
}

export async function insertErasureRecord(id: string, pseudonym: string, requestedAt: Date, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "INSERT INTO erasure_records (id, subject_pseudonym, requested_at, completed_at) VALUES ($1, $2, $3, $4)",
    [id, pseudonym, requestedAt, now],
  );
}

/** Counts rows that still reference a user, across every personal-data table. Used by the erasure test. */
export async function countPersonalRows(userId: string): Promise<Record<string, number>> {
  const db = await getDb();
  const tables = ["users:id", "emails:user_id", "user_addresses:user_id", "password_credentials:user_id", "webauthn_credentials:user_id",
    "totp_credentials:user_id", "recovery_codes:user_id", "sessions:user_id", "tokens:user_id", "export_jobs:user_id", "deletion_requests:user_id"];
  const out: Record<string, number> = {};
  for (const t of tables) {
    const [table, col] = t.split(":");
    const rows = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE ${col} = $1`, [userId]);
    out[table] = rows[0].n;
  }
  const audit = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_events WHERE subject_user_id = $1 OR actor_id = $1", [userId]);
  out.audit_events_identifying = audit[0].n;
  return out;
}
