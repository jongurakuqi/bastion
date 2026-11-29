import type { Queryable } from "./db";
import { getDb } from "./db";

export type TokenKind = "verify_email" | "change_primary_email" | "reset_password" | "not_me" | "export_download";

export type TokenRow = {
  id: string;
  kind: TokenKind;
  token_hash: string;
  user_id: string;
  email_id: string | null;
  subject_id: string | null;
  payload: string | null;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
};

async function q(tx?: Queryable): Promise<Queryable> {
  return tx ?? (await getDb());
}

export async function insertToken(
  t: { id: string; kind: TokenKind; tokenHash: string; userId: string; emailId?: string | null; subjectId?: string | null; payload?: string | null; expiresAt: Date; now: Date },
  tx?: Queryable,
): Promise<void> {
  await (await q(tx)).query(
    `INSERT INTO tokens (id, kind, token_hash, user_id, email_id, subject_id, payload, expires_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [t.id, t.kind, t.tokenHash, t.userId, t.emailId ?? null, t.subjectId ?? null, t.payload ?? null, t.expiresAt, t.now],
  );
}

/** Atomically marks a token used. Returns null for unknown, wrong-kind, expired or already used tokens. */
export async function consumeToken(kinds: TokenKind | TokenKind[], tokenHash: string, now: Date, tx?: Queryable): Promise<TokenRow | null> {
  const list = Array.isArray(kinds) ? kinds : [kinds];
  const rows = await (await q(tx)).query<TokenRow>(
    `UPDATE tokens SET used_at = $3 WHERE token_hash = $1 AND kind = ANY($2::text[]) AND used_at IS NULL AND expires_at > $3 RETURNING *`,
    [tokenHash, list, now],
  );
  return rows[0] ?? null;
}

export async function peekToken(kind: TokenKind, tokenHash: string, now: Date, tx?: Queryable): Promise<TokenRow | null> {
  const rows = await (await q(tx)).query<TokenRow>(
    "SELECT * FROM tokens WHERE token_hash = $1 AND kind = $2 AND used_at IS NULL AND expires_at > $3",
    [tokenHash, kind, now],
  );
  return rows[0] ?? null;
}

export async function invalidateTokens(userId: string, kind: TokenKind, now: Date, tx?: Queryable): Promise<void> {
  await (await q(tx)).query("UPDATE tokens SET used_at = $3 WHERE user_id = $1 AND kind = $2 AND used_at IS NULL", [userId, kind, now]);
}
