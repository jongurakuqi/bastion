import "server-only";
import type { Queryable } from "../dal/db";
import {
  findSessionByTokenHash,
  insertSession,
  rotateSession,
  touchSession,
} from "../dal/sessions";
import type { SessionRow } from "../dal/sessions";
import { clock } from "../clock";
import { config } from "../config";
import { randomToken, safeEqual, sha256, uuid } from "../crypto";
import type { RequestContext } from "../context";
import { AppError } from "../errors";
import { lookupGeo, parseUserAgent } from "../geo/device";

export type Factor = "password" | "totp" | "passkey" | "recovery_code" | "email_link" | "google" | "apple";

export type IssuedSession = { token: string; csrf: string; session: SessionRow };

/** Creates a server-side session. The cookie carries `token`; the table stores only its SHA-256. */
export async function createSession(
  userId: string,
  state: SessionRow["state"],
  factors: Factor[],
  ctx: RequestContext,
  opts: { freshStepUp: boolean },
  tx?: Queryable,
): Promise<IssuedSession> {
  const now = clock.now();
  const token = randomToken();
  const csrf = randomToken();
  const device = parseUserAgent(ctx.userAgent);
  const geo = await lookupGeo(ctx.ip);
  const absolute = new Date(now.getTime() + (state === "full" ? config.session.absoluteMs : config.session.mfaPendingMs));
  const idle = new Date(Math.min(now.getTime() + (state === "full" ? config.session.idleMs : config.session.mfaPendingMs), absolute.getTime()));
  const session: SessionRow = {
    id: uuid(),
    token_hash: sha256(token),
    csrf_hash: sha256(csrf),
    user_id: userId,
    state,
    created_at: now,
    last_activity_at: now,
    idle_expires_at: idle,
    absolute_expires_at: absolute,
    auth_at: now,
    step_up_at: state === "full" && opts.freshStepUp ? now : null,
    factors,
    ip: ctx.ip,
    device_id: ctx.deviceId,
    browser: device.browser,
    os: device.os,
    device_kind: device.kind,
    city: geo.city,
    country: geo.country,
    revoked_at: null,
    revoked_reason: null,
  };
  await insertSession(session, tx);
  return { token, csrf, session };
}

/**
 * Promotes an MFA-pending session to full, or records a step-up. Either way the identifier
 * and CSRF secret rotate (session fixation defence). step_up_at is set only when the
 * factor used is the strongest one the user has enrolled.
 */
export async function elevateSession(s: SessionRow, factors: Factor[], opts: { freshStepUp: boolean }, tx?: Queryable): Promise<IssuedSession> {
  const now = clock.now();
  const token = randomToken();
  const csrf = randomToken();
  const promoting = s.state === "mfa_pending";
  const absolute = promoting ? new Date(now.getTime() + config.session.absoluteMs) : s.absolute_expires_at;
  const idle = new Date(Math.min(now.getTime() + config.session.idleMs, absolute.getTime()));
  const merged = Array.from(new Set([...s.factors, ...factors]));
  const stepUpAt = opts.freshStepUp ? now : promoting ? null : s.step_up_at;
  await rotateSession(
    s.id,
    { tokenHash: sha256(token), csrfHash: sha256(csrf), state: "full", authAt: now, stepUpAt, factors: merged, absoluteExpiresAt: absolute, idleExpiresAt: idle },
    tx,
  );
  return {
    token,
    csrf,
    session: { ...s, token_hash: sha256(token), csrf_hash: sha256(csrf), state: "full", auth_at: now, step_up_at: stepUpAt, factors: merged, absolute_expires_at: absolute, idle_expires_at: idle },
  };
}

export type ValidSession = SessionRow & { expired?: never };

/**
 * Loads and checks a session: not revoked, inside idle and absolute limits.
 * Sliding renewal extends the idle deadline but never past the absolute deadline.
 */
export async function validateSession(token: string | null | undefined, opts: { allowPending?: boolean; touch?: boolean } = {}): Promise<ValidSession | null> {
  if (!token || token.length > 128) return null;
  const s = await findSessionByTokenHash(sha256(token));
  if (!s || s.revoked_at) return null;
  const now = clock.now();
  if (s.idle_expires_at <= now || s.absolute_expires_at <= now) return null;
  if (s.state === "mfa_pending" && !opts.allowPending) return null;
  if (opts.touch !== false && s.state === "full") {
    const idle = new Date(Math.min(now.getTime() + config.session.idleMs, s.absolute_expires_at.getTime()));
    // Write at most once a minute to keep the activity column useful without a write per request.
    if (now.getTime() - s.last_activity_at.getTime() > 60_000 || idle.getTime() - s.idle_expires_at.getTime() > 60_000) {
      await touchSession(s.id, now, idle);
      s.last_activity_at = now;
      s.idle_expires_at = idle;
    }
  }
  return s;
}

export function hasFreshStepUp(s: SessionRow): boolean {
  return !!s.step_up_at && clock.now().getTime() - s.step_up_at.getTime() <= config.session.stepUpMs;
}

/** Enforced in the service layer for every sensitive action (prompt 07 section 6). */
export function requireStepUp(s: SessionRow): void {
  if (!hasFreshStepUp(s)) {
    throw new AppError("step_up_required", "Confirm it is you to continue.");
  }
}

/** Session-bound CSRF check: the header must match the cookie and the hash stored on the session. */
export function checkSessionCsrf(s: SessionRow, header: string | null, cookie: string | null): boolean {
  if (!header || !cookie || !safeEqual(header, cookie)) return false;
  return safeEqual(sha256(header), s.csrf_hash);
}
