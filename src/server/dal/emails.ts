import type { Queryable } from "./db";
import { getDb } from "./db";

export type EmailRow = {
  id: string;
  user_id: string;
  kind: "primary" | "recovery";
  address: string;
  address_normalised: string;
  verified_at: Date | null;
  created_at: Date;
};

export function normaliseEmail(address: string): string {
  return address.normalize("NFC").trim().toLowerCase();
}

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

export async function findPrimaryByAddress(address: string, tx?: Queryable): Promise<EmailRow | null> {
  const rows = await (await q(tx)).query<EmailRow>(
    "SELECT * FROM emails WHERE address_normalised = $1 AND kind = 'primary'",
    [normaliseEmail(address)],
  );
  return rows[0] ?? null;
}

export async function getEmails(userId: string, tx?: Queryable): Promise<{ primary: EmailRow | null; recovery: EmailRow | null }> {
  const rows = await (await q(tx)).query<EmailRow>("SELECT * FROM emails WHERE user_id = $1", [userId]);
  return { primary: rows.find((r) => r.kind === "primary") ?? null, recovery: rows.find((r) => r.kind === "recovery") ?? null };
}

export async function getEmailById(id: string, tx?: Queryable): Promise<EmailRow | null> {
  const rows = await (await q(tx)).query<EmailRow>("SELECT * FROM emails WHERE id = $1", [id]);
  return rows[0] ?? null;
}

/** Inserts or replaces the user's email of the given kind. A replaced address starts unverified. */
export async function upsertEmail(
  e: { id: string; userId: string; kind: EmailRow["kind"]; address: string; now: Date },
  tx?: Queryable,
): Promise<EmailRow> {
  const db = await q(tx);
  const rows = await db.query<EmailRow>(
    `INSERT INTO emails (id, user_id, kind, address, address_normalised, verified_at, created_at)
     VALUES ($1, $2, $3, $4, $5, NULL, $6)
     ON CONFLICT (user_id, kind) DO UPDATE SET address = EXCLUDED.address,
       address_normalised = EXCLUDED.address_normalised, verified_at = NULL, created_at = EXCLUDED.created_at
     RETURNING *`,
    [e.id, e.userId, e.kind, e.address.trim(), normaliseEmail(e.address), e.now],
  );
  // A verification link sent for the previous address must not verify the new one.
  await db.query("DELETE FROM tokens WHERE email_id = $1 AND kind = 'verify_email' AND used_at IS NULL", [rows[0].id]);
  return rows[0];
}

/** Inserts a primary address that the provider has already confirmed. */
export async function insertVerifiedEmail(
  e: { id: string; userId: string; address: string; now: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO emails (id, user_id, kind, address, address_normalised, verified_at, created_at)
     VALUES ($1, $2, 'primary', $3, $4, $5, $5)`,
    [e.id, e.userId, e.address.trim(), normaliseEmail(e.address), e.now],
  );
}

export async function markEmailVerified(id: string, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE emails SET verified_at = coalesce(verified_at, $2) WHERE id = $1", [id, now]);
}

export async function deleteEmail(userId: string, kind: EmailRow["kind"], tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM emails WHERE user_id = $1 AND kind = $2", [userId, kind]);
}
