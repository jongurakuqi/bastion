import type { Queryable } from "./db";
import { getDb } from "./db";

export type SessionRow = {
  id: string;
  token_hash: string;
  csrf_hash: string;
  user_id: string;
  state: "mfa_pending" | "full";
  created_at: Date;
  last_activity_at: Date;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  auth_at: Date;
  step_up_at: Date | null;
  factors: string[];
  ip: string | null;
  device_id: string | null;
  browser: string | null;
  os: string | null;
  device_kind: string | null;
  city: string | null;
  country: string | null;
  revoked_at: Date | null;
  revoked_reason: string | null;
};

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

export async function insertSession(s: Omit<SessionRow, "revoked_at" | "revoked_reason">, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO sessions (id, token_hash, csrf_hash, user_id, state, created_at, last_activity_at, idle_expires_at,
       absolute_expires_at, auth_at, step_up_at, factors, ip, device_id, browser, os, device_kind, city, country)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [s.id, s.token_hash, s.csrf_hash, s.user_id, s.state, s.created_at, s.last_activity_at, s.idle_expires_at,
      s.absolute_expires_at, s.auth_at, s.step_up_at, s.factors, s.ip, s.device_id, s.browser, s.os, s.device_kind, s.city, s.country],
  );
}

export async function findSessionByTokenHash(tokenHash: string, tx?: Queryable): Promise<SessionRow | null> {
  const rows = await (await q(tx)).query<SessionRow>("SELECT * FROM sessions WHERE token_hash = $1", [tokenHash]);
  return rows[0] ?? null;
}

export async function getSessionById(id: string, tx?: Queryable): Promise<SessionRow | null> {
  const rows = await (await q(tx)).query<SessionRow>("SELECT * FROM sessions WHERE id = $1", [id]);
  return rows[0] ?? null;
}

export async function touchSession(id: string, now: Date, idleExpires: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "UPDATE sessions SET last_activity_at = $2, idle_expires_at = $3 WHERE id = $1 AND revoked_at IS NULL",
    [id, now, idleExpires],
  );
}

/** Rotates the opaque identifier (and CSRF secret) and optionally raises the session's privilege. */
export async function rotateSession(
  id: string,
  patch: { tokenHash: string; csrfHash: string; state?: SessionRow["state"]; authAt?: Date; stepUpAt?: Date | null; factors?: string[]; absoluteExpiresAt?: Date; idleExpiresAt?: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `UPDATE sessions SET token_hash = $2, csrf_hash = $3, state = coalesce($4, state), auth_at = coalesce($5, auth_at),
       step_up_at = CASE WHEN $6::boolean THEN $7 ELSE step_up_at END, factors = coalesce($8, factors),
       absolute_expires_at = coalesce($9, absolute_expires_at), idle_expires_at = coalesce($10, idle_expires_at)
     WHERE id = $1`,
    [id, patch.tokenHash, patch.csrfHash, patch.state ?? null, patch.authAt ?? null, patch.stepUpAt !== undefined,
      patch.stepUpAt ?? null, patch.factors ?? null, patch.absoluteExpiresAt ?? null, patch.idleExpiresAt ?? null],
  );
}

export async function revokeSession(userId: string, id: string, reason: string, now: Date, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    "UPDATE sessions SET revoked_at = $3, revoked_reason = $4 WHERE user_id = $1 AND id = $2 AND revoked_at IS NULL RETURNING id",
    [userId, id, now, reason],
  );
  return rows.length === 1;
}

/** Undo for a revocation within the restore window. Never restores an expired session. */
export async function restoreSession(userId: string, id: string, notBefore: Date, now: Date, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    `UPDATE sessions SET revoked_at = NULL, revoked_reason = NULL
     WHERE user_id = $1 AND id = $2 AND revoked_reason = 'user_single' AND revoked_at >= $3
       AND idle_expires_at > $4 AND absolute_expires_at > $4 RETURNING id`,
    [userId, id, notBefore, now],
  );
  return rows.length === 1;
}

export async function revokeAllSessions(userId: string, reason: string, now: Date, exceptId: string | null, tx?: Queryable): Promise<number> {
  const rows = await (await q(tx)).query(
    `UPDATE sessions SET revoked_at = $2, revoked_reason = $3
     WHERE user_id = $1 AND revoked_at IS NULL AND ($4::uuid IS NULL OR id <> $4::uuid) RETURNING id`,
    [userId, now, reason, exceptId],
  );
  return rows.length;
}

export async function listActiveSessions(userId: string, now: Date, tx?: Queryable): Promise<SessionRow[]> {
  return (await q(tx)).query<SessionRow>(
    `SELECT * FROM sessions WHERE user_id = $1 AND revoked_at IS NULL AND state = 'full'
       AND idle_expires_at > $2 AND absolute_expires_at > $2 ORDER BY last_activity_at DESC`,
    [userId, now],
  );
}

export async function listAllSessions(userId: string, tx?: Queryable): Promise<SessionRow[]> {
  return (await q(tx)).query<SessionRow>("SELECT * FROM sessions WHERE user_id = $1 ORDER BY created_at DESC", [userId]);
}

export async function hasSeenDevice(userId: string, deviceId: string | null, city: string | null, country: string | null, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    `SELECT 1 FROM sessions WHERE user_id = $1 AND state = 'full'
       AND (($2::text IS NOT NULL AND device_id = $2) OR ($3::text IS NOT NULL AND city = $3 AND country = $4)) LIMIT 1`,
    [userId, deviceId, city, country],
  );
  return rows.length > 0;
}

export async function purgeExpiredSessions(before: Date, tx?: Queryable): Promise<number> {
  const rows = await (await q(tx)).query("DELETE FROM sessions WHERE absolute_expires_at < $1 RETURNING id", [before]);
  return rows.length;
}
