# Account report

Status: sign-in and the three account sections work locally. Built in this session on 27 November 2026 on top of the tested server layer (`scripts/account-identity-check.ts` 22/22, `scripts/account-mfa-check.ts` 19/19). No commit, no deploy.

## What works

- Register, email verify at `/verify?token=`, sign in, passkey sign-in, MFA code, password reset at `/reset`, "this was not me" at `/not-me`.
- Session cookie `__Host-bx_session` (HttpOnly, Secure, SameSite) and CSRF cookie checked on account changes.
- `/account` personal information and region overlay. `/account/security` checkup count, step-up, authenticator setup, passkey add and remove, recovery codes, session list. `/account/privacy` export request, deletion with typed DELETE and cancel, reset interface.
- Strict CSP with a nonce, HSTS, and a device cookie on auth and account routes. `/`, `/dashboard` and `/console` stay 200.
- Mail is written to `.data/outbox`, which is git-ignored. The database is embedded Postgres in `.data`.

Verified 27 Nov 2026: register returned `{"status":"accepted"}`, sign-in returned `{"status":"signed_in"}` and set the session cookie, `/api/account/me` returned 200 with the new profile, `/verify?token=` rendered "Email verified", `/signin` redirected to `/sign-in`. `npx tsc --noEmit` and eslint on these files exit 0.

## Stubbed, and why

- The 11-screen specification is covered by three sections, not eleven separate states. The checkup is a count and a bar, not a guided four-step sequence.
- No architecture decision records, threat-model document, or ASVS mapping yet.
- No real email provider, no EU database, no custom domain, no GeoIP database, so session cities are empty.
- An independent penetration test has not been done. Do not put real institutional data here yet.
