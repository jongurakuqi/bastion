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
import { hmac, randomToken, safeEqual, sha256, uuid } from "../crypto";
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

type SealBody = {
  v: 1;
  id: string;
  uid: string;
  st: SessionRow["state"];
  abs: string;
  auth: string;
  step: string | null;
  factors: string[];
  th: string;
  ch: string;
};

function isSealBody(value: unknown): value is SealBody {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.v === 1 &&
    typeof v.id === "string" &&
    typeof v.uid === "string" &&
    (v.st === "mfa_pending" || v.st === "full") &&
    typeof v.abs === "string" &&
    typeof v.auth === "string" &&
    (v.step === null || typeof v.step === "string") &&
    Array.isArray(v.factors) &&
    v.factors.every((factor) => typeof factor === "string") &&
    typeof v.th === "string" &&
    typeof v.ch === "string"
  );
}

/**
 * The session row lives on whichever server copy handled sign-in.
 * This signed cookie lets the next copy open the dashboard until the absolute expiry.
 * A copy that still has the row, including a revoked row, ignores this cookie.
 */
export function sealSession(issued: IssuedSession): string {
  const s = issued.session;
  const payload = Buffer.from(
    JSON.stringify({
      v: 1,
      id: s.id,
      uid: s.user_id,
      st: s.state,
      abs: s.absolute_expires_at.toISOString(),
      auth: s.auth_at.toISOString(),
      step: s.step_up_at ? s.step_up_at.toISOString() : null,
      factors: s.factors,
      th: s.token_hash,
      ch: s.csrf_hash,
    } satisfies SealBody),
    "utf8",
  ).toString("base64url");
  return `${payload}.${hmac(payload)}`;
}

export function openSealedSession(
  seal: string | null | undefined,
  token: string | null | undefined,
  opts: { allowPending?: boolean } = {},
): SessionRow | null {
  if (!seal || !token || token.length > 128 || seal.length > 4000) return null;
  const dot = seal.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = seal.slice(0, dot);
  const sig = seal.slice(dot + 1);
  const expected = hmac(payload);
  if (expected.length !== sig.length || !safeEqual(expected, sig)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!isSealBody(parsed)) return null;
  const tokenHash = sha256(token);
  if (tokenHash.length !== parsed.th.length || !safeEqual(tokenHash, parsed.th)) return null;
  const absolute = new Date(parsed.abs);
  const auth = new Date(parsed.auth);
  const stepUp = parsed.step ? new Date(parsed.step) : null;
  if (Number.isNaN(absolute.getTime()) || Number.isNaN(auth.getTime())) return null;
  if (stepUp && Number.isNaN(stepUp.getTime())) return null;
  if (absolute <= clock.now()) return null;
  if (parsed.st === "mfa_pending" && !opts.allowPending) return null;
  return {
    id: parsed.id,
    token_hash: parsed.th,
    csrf_hash: parsed.ch,
    user_id: parsed.uid,
    state: parsed.st,
    created_at: auth,
    last_activity_at: auth,
    idle_expires_at: absolute,
    absolute_expires_at: absolute,
    auth_at: auth,
    step_up_at: stepUp,
    factors: parsed.factors,
    ip: null,
    device_id: null,
    browser: null,
    os: null,
    device_kind: null,
    city: null,
    country: null,
    revoked_at: null,
    revoked_reason: null,
  };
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
