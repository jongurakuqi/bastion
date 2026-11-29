import "server-only";

import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { config } from "./config";
import type { RequestContext } from "./context";
import { findSessionByTokenHash } from "./dal/sessions";
import type { SessionRow } from "./dal/sessions";
import { sha256 } from "./crypto";
import { AppError } from "./errors";
import { checkSessionCsrf, openSealedSession, sealSession, validateSession } from "./session/session";
import type { IssuedSession } from "./session/session";

const baseCookie = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

export async function requestContext(): Promise<RequestContext> {
  const h = await headers();
  const jar = await cookies();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || h.get("x-real-ip"),
    userAgent: h.get("user-agent"),
    deviceId: jar.get(config.deviceCookie)?.value ?? null,
  };
}

function applySession(jar: { set: (name: string, value: string, opts: typeof baseCookie & { expires: Date; httpOnly?: boolean }) => void }, issued: IssuedSession) {
  const expires = issued.session.absolute_expires_at;
  jar.set(config.session.cookie, issued.token, { ...baseCookie, expires });
  jar.set(config.csrfCookie, issued.csrf, { ...baseCookie, httpOnly: false, expires });
  jar.set(config.session.grantCookie, sealSession(issued), { ...baseCookie, expires });
}

export async function writeSession(issued: IssuedSession): Promise<void> {
  applySession(await cookies(), issued);
}

export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  jar.delete(config.session.cookie);
  jar.delete(config.csrfCookie);
  jar.delete(config.session.grantCookie);
}

export async function currentSession(opts?: { allowPending?: boolean }): Promise<SessionRow | null> {
  const jar = await cookies();
  const token = jar.get(config.session.cookie)?.value;
  try {
    if (token && token.length <= 128) {
      const stored = await findSessionByTokenHash(sha256(token));
      if (stored) return validateSession(token, opts);
    }
  } catch (err) {
    console.error(err);
  }
  return openSealedSession(jar.get(config.session.grantCookie)?.value, token, opts);
}

/** Full session plus a matching CSRF header. Anonymous endpoints do not call this. */
export async function authorizedSession(): Promise<SessionRow> {
  const session = await currentSession();
  if (!session) throw new AppError("unauthenticated", "Sign in to continue.");
  const h = await headers();
  const jar = await cookies();
  if (!checkSessionCsrf(session, h.get("x-csrf"), jar.get(config.csrfCookie)?.value ?? null)) {
    throw new AppError("csrf", "This request could not be verified. Reload the page and try again.");
  }
  return session;
}

export function fail(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const headers: Record<string, string> = {};
    if (err.retryAfterSec) headers["retry-after"] = String(err.retryAfterSec);
    return NextResponse.json(
      { error: { code: err.code, message: err.message, fields: err.fields ?? null } },
      { status: err.status, headers },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Check the fields and try again.", fields: null } },
      { status: 400 },
    );
  }
  console.error(err);
  return NextResponse.json(
    { error: { code: "unavailable", message: "Something went wrong. Try again.", fields: null } },
    { status: 500 },
  );
}

export function ok(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status });
}

/** Browser redirect that carries the session cookies on the response itself. */
export function sessionRedirect(path: string, issued?: IssuedSession): NextResponse {
  const res = NextResponse.redirect(new URL(path, config.origin), 302);
  if (issued) applySession(res.cookies, issued);
  return res;
}

/** Sends the browser back to the gate with a short, fixed reason code. */
export function authReturn(code: string): NextResponse {
  const url = new URL("/", config.origin);
  url.searchParams.set("auth", code);
  return NextResponse.redirect(url, 302);
}
