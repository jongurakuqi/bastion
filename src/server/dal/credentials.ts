import type { Queryable } from "./db";
import { getDb } from "./db";

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

// Password ---------------------------------------------------------------

export async function getPasswordHash(userId: string, tx?: Queryable): Promise<{ phc_hash: string; updated_at: Date } | null> {
  const rows = await (await q(tx)).query<{ phc_hash: string; updated_at: Date }>(
    "SELECT phc_hash, updated_at FROM password_credentials WHERE user_id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

export async function setPasswordHash(userId: string, phc: string, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO password_credentials (user_id, phc_hash, updated_at) VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET phc_hash = EXCLUDED.phc_hash, updated_at = EXCLUDED.updated_at`,
    [userId, phc, now],
  );
}

/** Rehash on sign-in keeps updated_at, which records when the user chose the password. */
export async function replacePasswordHashKeepDate(userId: string, phc: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE password_credentials SET phc_hash = $2 WHERE user_id = $1", [userId, phc]);
}

// TOTP -------------------------------------------------------------------

export type TotpRow = {
  user_id: string;
  secret_ciphertext: string;
  key_id: string;
  confirmed_at: Date | null;
  last_step: string | null;
  created_at: Date;
};

export async function getTotp(userId: string, tx?: Queryable): Promise<TotpRow | null> {
  const rows = await (await q(tx)).query<TotpRow>("SELECT * FROM totp_credentials WHERE user_id = $1", [userId]);
  return rows[0] ?? null;
}

export async function putPendingTotp(userId: string, ciphertext: string, keyId: string, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO totp_credentials (user_id, secret_ciphertext, key_id, confirmed_at, last_step, created_at)
     VALUES ($1, $2, $3, NULL, NULL, $4)
     ON CONFLICT (user_id) DO UPDATE SET secret_ciphertext = EXCLUDED.secret_ciphertext, key_id = EXCLUDED.key_id,
       confirmed_at = NULL, last_step = NULL, created_at = EXCLUDED.created_at
     WHERE totp_credentials.confirmed_at IS NULL`,
    [userId, ciphertext, keyId, now],
  );
}

/** Advances last_step atomically; returns false when the step was already used (replay). */
export async function acceptTotpStep(userId: string, step: number, confirmAt: Date | null, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    `UPDATE totp_credentials SET last_step = $2, confirmed_at = coalesce(confirmed_at, $3)
     WHERE user_id = $1 AND (last_step IS NULL OR last_step < $2) RETURNING user_id`,
    [userId, step, confirmAt],
  );
  return rows.length === 1;
}

export async function deleteTotp(userId: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM totp_credentials WHERE user_id = $1", [userId]);
}

// WebAuthn ---------------------------------------------------------------

export type WebauthnRow = {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: Uint8Array;
  sign_count: string | number;
  transports: string[];
  device_type: "singleDevice" | "multiDevice";
  backed_up: boolean;
  aaguid: string | null;
  name: string;
  created_at: Date;
  last_used_at: Date | null;
};

export async function listPasskeys(userId: string, tx?: Queryable): Promise<WebauthnRow[]> {
  return (await q(tx)).query<WebauthnRow>("SELECT * FROM webauthn_credentials WHERE user_id = $1 ORDER BY created_at", [userId]);
}

export async function getPasskeyByCredentialId(credentialId: string, tx?: Queryable): Promise<WebauthnRow | null> {
  const rows = await (await q(tx)).query<WebauthnRow>("SELECT * FROM webauthn_credentials WHERE credential_id = $1", [credentialId]);
  return rows[0] ?? null;
}

export async function insertPasskey(
  p: {
    id: string;
    userId: string;
    credentialId: string;
    publicKey: Uint8Array;
    signCount: number;
    transports: string[];
    deviceType: WebauthnRow["device_type"];
    backedUp: boolean;
    aaguid: string | null;
    name: string;
    now: Date;
  },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key, sign_count, transports, device_type, backed_up, aaguid, name, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [p.id, p.userId, p.credentialId, p.publicKey, p.signCount, p.transports, p.deviceType, p.backedUp, p.aaguid, p.name, p.now],
  );
}

export async function touchPasskey(id: string, signCount: number, backedUp: boolean, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query(
    "UPDATE webauthn_credentials SET sign_count = $2, backed_up = $3, last_used_at = $4 WHERE id = $1",
    [id, signCount, backedUp, now],
  );
}

export async function renamePasskey(userId: string, id: string, name: string, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query("UPDATE webauthn_credentials SET name = $3 WHERE user_id = $1 AND id = $2 RETURNING id", [userId, id, name]);
  return rows.length === 1;
}

export async function deletePasskey(userId: string, id: string, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query("DELETE FROM webauthn_credentials WHERE user_id = $1 AND id = $2 RETURNING id", [userId, id]);
  return rows.length === 1;
}

// Recovery codes ---------------------------------------------------------

export async function replaceRecoveryCodes(userId: string, batchId: string, hashes: string[], ids: string[], now: Date, tx?: Queryable): Promise<void> {
  const db = await q(tx);
  await db.query("DELETE FROM recovery_codes WHERE user_id = $1", [userId]);
  for (let i = 0; i < hashes.length; i++) {
    await db.query(
      "INSERT INTO recovery_codes (id, user_id, batch_id, code_hash, created_at) VALUES ($1, $2, $3, $4, $5)",
      [ids[i], userId, batchId, hashes[i], now],
    );
  }
}

export async function consumeRecoveryCode(userId: string, hash: string, now: Date, tx?: Queryable): Promise<boolean> {
  const rows = await (await q(tx)).query(
    "UPDATE recovery_codes SET used_at = $3 WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL RETURNING id",
    [userId, hash, now],
  );
  return rows.length === 1;
}

export async function countRecoveryCodes(userId: string, tx?: Queryable): Promise<{ total: number; unused: number }> {
  const rows = await (await q(tx)).query<{ total: number; unused: number }>(
    "SELECT count(*)::int AS total, count(*) FILTER (WHERE used_at IS NULL)::int AS unused FROM recovery_codes WHERE user_id = $1",
    [userId],
  );
  return rows[0] ?? { total: 0, unused: 0 };
}

export async function deleteRecoveryCodes(userId: string, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("DELETE FROM recovery_codes WHERE user_id = $1", [userId]);
}
