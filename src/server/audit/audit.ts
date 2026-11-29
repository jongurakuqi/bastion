import type { Queryable } from "../dal/db";
import { insertAudit, listAudit } from "../dal/misc";
import type { AuditRow } from "../dal/misc";
import { clock } from "../clock";
import type { RequestContext } from "../context";

export type AuditInput = {
  action: string;
  outcome: AuditRow["outcome"];
  actorId?: string | null;
  subjectUserId?: string | null;
  sessionId?: string | null;
  ctx?: RequestContext | null;
  detail?: Record<string, unknown>;
};

/** Append-only security audit writer. Never pass secrets, tokens or passwords in `detail`. */
export async function audit(e: AuditInput, tx?: Queryable): Promise<void> {
  await insertAudit(
    {
      occurred_at: clock.now(),
      actor_id: e.actorId ?? e.subjectUserId ?? null,
      subject_user_id: e.subjectUserId ?? null,
      action: e.action,
      outcome: e.outcome,
      ip: e.ctx?.ip ?? null,
      session_id: e.sessionId ?? null,
      detail: e.detail ?? {},
    },
    tx,
  );
}

export type SecurityEvent = { at: string; action: string; outcome: string; ip: string | null };

export async function securityHistory(userId: string, limit = 50): Promise<SecurityEvent[]> {
  const rows = await listAudit(userId, limit);
  return rows.map((r) => ({ at: r.occurred_at.toISOString(), action: r.action, outcome: r.outcome, ip: r.ip }));
}
