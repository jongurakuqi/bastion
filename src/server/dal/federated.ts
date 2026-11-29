import type { Queryable } from "./db";
import { getDb } from "./db";

export type ProviderName = "google" | "apple";

export type FederatedRow = {
  id: string;
  user_id: string;
  provider: ProviderName;
  subject: string;
  email: string;
  created_at: Date;
  last_used_at: Date;
};

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

export async function findFederated(provider: ProviderName, subject: string, tx?: Queryable): Promise<FederatedRow | null> {
  const rows = await (await q(tx)).query<FederatedRow>(
    "SELECT * FROM federated_identities WHERE provider = $1 AND subject = $2",
    [provider, subject],
  );
  return rows[0] ?? null;
}

export async function insertFederated(
  row: { id: string; userId: string; provider: ProviderName; subject: string; email: string; now: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO federated_identities (id, user_id, provider, subject, email, created_at, last_used_at)
     VALUES ($1, $2, $3, $4, $5, $6, $6)`,
    [row.id, row.userId, row.provider, row.subject, row.email, row.now],
  );
}

export async function touchFederated(id: string, email: string, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "UPDATE federated_identities SET last_used_at = $2, email = $3 WHERE id = $1",
    [id, now, email],
  );
}

/**
 * Drops credentials on an account whose email was never verified here.
 * A provider-verified mailbox may claim that account, and the earlier password must not survive.
 */
export async function clearLocalCredentials(userId: string, tx?: Queryable): Promise<void> {
  const db = await q(tx);
  await db.query("DELETE FROM password_credentials WHERE user_id = $1", [userId]);
  await db.query("DELETE FROM webauthn_credentials WHERE user_id = $1", [userId]);
  await db.query("DELETE FROM totp_credentials WHERE user_id = $1", [userId]);
  await db.query("DELETE FROM recovery_codes WHERE user_id = $1", [userId]);
}
