import { clearRate, getRate, putRate } from "../dal/misc";
import { clock } from "../clock";
import { hmac } from "../crypto";
import { AppError } from "../errors";

export type Policy = { limit: number; windowMs: number; baseBlockMs: number; maxBlockMs: number };

const MIN = 60_000;

export const POLICIES = {
  signinIp: { limit: 30, windowMs: 15 * MIN, baseBlockMs: MIN, maxBlockMs: 60 * MIN },
  signinAccount: { limit: 10, windowMs: 15 * MIN, baseBlockMs: MIN, maxBlockMs: 60 * MIN },
  signinDevice: { limit: 20, windowMs: 15 * MIN, baseBlockMs: MIN, maxBlockMs: 60 * MIN },
  registerIp: { limit: 10, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 240 * MIN },
  registerDevice: { limit: 10, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 240 * MIN },
  resetIp: { limit: 10, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 240 * MIN },
  resetAccount: { limit: 5, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 240 * MIN },
  resetDevice: { limit: 10, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 240 * MIN },
  mfaAccount: { limit: 5, windowMs: 15 * MIN, baseBlockMs: 15 * MIN, maxBlockMs: 60 * MIN },
  mfaIp: { limit: 30, windowMs: 15 * MIN, baseBlockMs: MIN, maxBlockMs: 60 * MIN },
  verifyIp: { limit: 20, windowMs: 60 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 60 * MIN },
  stepUpSession: { limit: 10, windowMs: 15 * MIN, baseBlockMs: 5 * MIN, maxBlockMs: 60 * MIN },
} satisfies Record<string, Policy>;

export type Decision = { ok: true } | { ok: false; retryAfterSec: number; firstBlock: boolean };

/**
 * Fixed window counter with exponential backoff once the limit is exceeded.
 * Keys are HMACed before storage so the table holds no raw emails or IPs.
 */
export async function hit(rawKey: string, p: Policy): Promise<Decision> {
  const key = hmac(`rl:${rawKey}`);
  const now = clock.now();
  const row = await getRate(key);
  if (row?.blocked_until && row.blocked_until > now) {
    return { ok: false, retryAfterSec: Math.ceil((row.blocked_until.getTime() - now.getTime()) / 1000), firstBlock: false };
  }
  let windowStart = row?.window_start ?? now;
  let count = row?.count ?? 0;
  let violations = row?.violations ?? 0;
  if (now.getTime() - windowStart.getTime() >= p.windowMs) {
    if (now.getTime() - windowStart.getTime() >= 4 * p.windowMs) violations = 0;
    windowStart = now;
    count = 0;
  }
  count++;
  if (count > p.limit) {
    violations++;
    const blockMs = Math.min(p.baseBlockMs * 2 ** (violations - 1), p.maxBlockMs);
    const blockedUntil = new Date(now.getTime() + blockMs);
    await putRate({ key, window_start: now, count: 0, violations, blocked_until: blockedUntil });
    return { ok: false, retryAfterSec: Math.ceil(blockMs / 1000), firstBlock: true };
  }
  await putRate({ key, window_start: windowStart, count, violations, blocked_until: null });
  return { ok: true };
}

/** Applies several limits; all are counted so one key cannot be used to dodge another. */
export async function enforce(checks: Array<[string | null, Policy]>): Promise<void> {
  let worst = 0;
  for (const [key, policy] of checks) {
    if (!key) continue;
    const d = await hit(key, policy);
    if (!d.ok) worst = Math.max(worst, d.retryAfterSec);
  }
  if (worst > 0) throw new AppError("rate_limited", "Too many attempts. Try again later.", { retryAfterSec: worst });
}

export async function reset(rawKey: string): Promise<void> {
  await clearRate(hmac(`rl:${rawKey}`));
}
