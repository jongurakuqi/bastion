import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const DEVICE = "__Host-bx_device";

function nonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Optimistic checks and headers only. Session and authorisation decisions stay in the
 * data access layer, which this file never imports.
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/signin") return NextResponse.redirect(new URL("/sign-in", request.url));
  const strict =
    path.startsWith("/account") ||
    path.startsWith("/sign-in") ||
    path.startsWith("/register") ||
    path.startsWith("/reset") ||
    path.startsWith("/api/auth") ||
    path.startsWith("/api/account");

  const requestHeaders = new Headers(request.headers);
  const value = strict ? nonce() : "";
  if (value) requestHeaders.set("x-nonce", value);
  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  if (value) {
    response.headers.set("Content-Security-Policy", [
      "default-src 'self'",
      `script-src 'self' 'nonce-${value}'`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "));
  }

  if (!request.cookies.get(DEVICE)) {
    response.cookies.set(DEVICE, crypto.randomUUID(), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|data/|icon.svg).*)"],
};
