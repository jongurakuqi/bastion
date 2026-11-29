import type { Queryable } from "./db";
import { getDb } from "./db";
import { decryptField, encryptField } from "../crypto";

export type UserRow = {
  id: string;
  display_name: string;
  region: string;
  language: string;
  status: "active" | "pending_deletion";
  created_at: Date;
  updated_at: Date;
};

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

export async function insertUser(
  u: { id: string; displayName: string; region: string; language: string; now: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    "INSERT INTO users (id, display_name, region, language, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5)",
    [u.id, u.displayName, u.region, u.language, u.now],
  );
}

export async function getUser(id: string, tx?: Queryable): Promise<UserRow | null> {
  const rows = await (await q(tx)).query<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
  return rows[0] ?? null;
}

export async function updateProfile(
  id: string,
  patch: { displayName?: string; region?: string; language?: string },
  now: Date,
  tx?: Queryable,
): Promise<UserRow | null> {
  const rows = await (await q(tx)).query<UserRow>(
    `UPDATE users SET display_name = coalesce($2, display_name), region = coalesce($3, region),
       language = coalesce($4, language), updated_at = $5 WHERE id = $1 RETURNING *`,
    [id, patch.displayName ?? null, patch.region ?? null, patch.language ?? null, now],
  );
  return rows[0] ?? null;
}

export async function setUserStatus(id: string, status: UserRow["status"], now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE users SET status = $2, updated_at = $3 WHERE id = $1", [id, status, now]);
}

export async function deleteUser(id: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM users WHERE id = $1", [id]);
}

export async function getAddress(userId: string, tx?: Queryable): Promise<string | null> {
  const rows = await (await q(tx)).query<{ ciphertext: string; key_id: string }>(
    "SELECT ciphertext, key_id FROM user_addresses WHERE user_id = $1",
    [userId],
  );
  return rows[0] ? decryptField(rows[0].ciphertext, rows[0].key_id) : null;
}

export async function setAddress(userId: string, address: string | null, now: Date, tx?: Queryable): Promise<void> {
  const db = await q(tx);
  if (address === null) {
    await db.query("DELETE FROM user_addresses WHERE user_id = $1", [userId]);
    return;
  }
  const enc = encryptField(address);
  await db.query(
    `INSERT INTO user_addresses (user_id, ciphertext, key_id, updated_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET ciphertext = EXCLUDED.ciphertext, key_id = EXCLUDED.key_id, updated_at = EXCLUDED.updated_at`,
    [userId, enc.ciphertext, enc.keyId, now],
  );
}
