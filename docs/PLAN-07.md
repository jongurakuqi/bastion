# PLAN-07 - Account system: security baseline and Account Settings

Status: PROPOSED, awaiting approval. No code written.
Sources: `Bastion _ Account Settings.pdf` (build prompt 07), `Bastion_Account_Settings.pdf` (interface specification, 11 screens).
Audit date: 27 November 2026. Shared findings and decisions D1 to D10 are in [ROADMAP.md](./ROADMAP.md).

## 1. Audit

| Area | Finding |
| --- | --- |
| Stack | Next.js 16.2.6 (App Router, webpack build), React 19.2.4, TypeScript strict, Tailwind 4, MapLibre GL 5 |
| Existing authentication | None. No sign-in, no user concept, no cookies set by the application |
| Database | None |
| API surface | None. `src/app` has no route handlers, no server actions, no `proxy.ts` |
| Hosting | Vercel project `bastionsimulationplatform`. All 10 routes are prerendered static. No function region is set, so any function added today would run in the default US region |
| Domain | `bastionsimulationplatform.vercel.app` only |
| Email provider | None. No sending domain, no SPF, DKIM or DMARC |
| Secrets | `.env.local` holds two keys from the earlier maritime product (`AISSTREAM_API_KEY`, `AIS_PROVIDER`), unused by Bastion. `.env*` is git-ignored |
| Security headers | None configured. No CSP, HSTS, Referrer-Policy or Permissions-Policy |
| Accessibility | `src/app/layout.tsx` sets `userScalable: false` and `maximumScale: 1`, which blocks zoom and fails WCAG 2.2 AA |
| Copy and locale | All copy inline in components; one use of `Intl` in the whole tree; no message catalogue |
| Theme | Dark only. Colours are scattered through 6,325 lines of `globals.css` under legacy class prefixes (`osiris-`, `wg-`) |
| Dependency scan | 2 critical, 5 high, 1 moderate in production dependencies |
| Tests and CI | Five standalone check scripts, no runner, no CI |

Framework notes read from `node_modules/next/dist/docs/` as `AGENTS.md` requires:

- Next.js 16 renames Middleware to Proxy (`src/proxy.ts`). The documentation says Proxy is for optimistic checks and headers and must not be the session or authorisation layer. Authoritative checks go in a data access layer.
- A nonce-based CSP requires dynamic rendering. Pages under the CSP cannot stay static.

Consequence: this prompt does not extend an account system, it creates the first server-side code in the product. Everything below is new.

## 2. Target architecture

```
Browser
  | HTTPS, HSTS preload, __Host- session cookie
src/proxy.ts            CSP nonce, security headers, optimistic redirect only
  |
App Router
  (auth)/               sign-in, register, verify, reset            dynamic
  (account)/account/    personal, security, privacy                 dynamic
  api/auth/*            route handlers, schema-validated, CSRF      dynamic
  api/account/*         route handlers, step-up enforced            dynamic
  console, landing      unchanged rendering, session-aware header
  |
src/server/             marked server-only
  dal/                  the only code that reads or writes account tables
  auth/                 password, WebAuthn, TOTP, recovery codes, step-up
  session/              create, rotate, touch, revoke
  abuse/                rate limits, lockout, bot challenge
  audit/                append-only writer
  mail/                 templated security email, outbox
  jobs/                 export, deletion, pseudonymisation
  geo/                  local GeoIP lookup
  |
PostgreSQL (EU)         separate database and role per environment
Secrets store           per environment, never in the repository or client bundle
```

Rules:

1. No table access outside `src/server/dal/`. Route handlers call the DAL; the DAL checks the session and, where required, the step-up time, on every call.
2. Every request and response body has a schema shared by client and server. Input is rejected, not coerced.
3. No hand-written cryptography and no hand-written protocol. Password hashing, WebAuthn, TOTP and random tokens come from maintained libraries or the platform.
4. Identity code is a separate bundle from the console. The account screens must not import MapLibre.
5. All interface copy goes through a message catalogue from the first screen.

## 3. Data model

A user is a stable UUID. Everything that proves who they are lives in separate tables. This is what lets organisations and single sign-on arrive later as new tables (`organisations`, `memberships`, `federated_identities`) without altering or migrating an existing account.

| Table | Purpose | Notes |
| --- | --- | --- |
| `users` | id, display name, region, language, created, status, deletion_scheduled_for | No credential columns |
| `user_addresses` | optional short address | Field-level encrypted; row absent when not given |
| `emails` | address, kind (primary, recovery), verified_at | Unique on normalised address |
| `password_credentials` | Argon2id hash in PHC string form, updated_at | Parameters travel in the hash, so rehash on sign-in is transparent |
| `webauthn_credentials` | credential id, public key, sign counter, transports, backup eligible, backup state, AAGUID, name, created, last used | Fields beyond the prompt 07 minimum are included now so prompt 09 needs no migration |
| `totp_credentials` | encrypted secret, confirmed_at, last accepted time-step | Last step stored to reject reuse |
| `recovery_codes` | hash, used_at, batch id | Ten per batch; a new batch invalidates the old |
| `sessions` | hash of the opaque id, user, created, last activity, idle and absolute expiry, auth time, step-up time, factors used, IP, parsed device, city, country, revoked_at | The cookie holds the id; the table holds only its hash |
| `tokens` | kind (verify email, reset, change email, export download), hash, expires, used_at | Single use, high entropy, hashed at rest |
| `audit_events` | actor, action, time, IP, session, outcome, detail | Insert-only database role plus a trigger that rejects update and delete |
| `rate_limits` | key (account, IP, device), window, count, backoff until | |
| `export_jobs` | user, state, requested, ready, archive location, download token | One per 24 hours enforced here |
| `deletion_requests` | user, requested, executes_at, cancelled_at, completed_at | 14-day grace |
| `mail_outbox` | template, recipient, state, attempts | Sent by the job runner, so a mail failure never fails a request |

Retention: audit events kept 12 months, then pseudonymised by job. Sessions deleted after expiry plus a short window for the activity list.

## 4. Components and proposed decisions

These become Architecture Decision Records under `docs/adr/` in phase 1. They are listed here as proposals because the first two are yours to make (ROADMAP D3, D4).

| ADR | Decision | Proposal | Alternatives and why not first choice |
| --- | --- | --- | --- |
| 001 | Hosting and data residency | Keep Vercel, pin functions to Frankfurt, PostgreSQL in Frankfurt, both listed as processors in the record of processing | EU-only host (for example Hetzner, IONOS, Scaleway) with containers: cleanest residency answer, more operations work. See constraint C1 |
| 002 | Identity component | Library stack: a maintained WebAuthn server and browser library (SimpleWebAuthn), a maintained TOTP library, a maintained Argon2id binding, server-side sessions in PostgreSQL | Ory Kratos self-hosted: covers passwords, breach check, TOTP, passkeys, recovery codes and privileged sessions, but needs a container host (not Vercel) and exposes fewer WebAuthn options than prompt 09 needs. Keycloak: heavy, custom interface is hard. Managed provider in the EU: fastest, most lock-in, least auditability |
| 003 | Database and migrations | PostgreSQL, SQL migrations in the repository, typed query layer | - |
| 004 | Field encryption for address | AES-256-GCM through the platform crypto API, key from the secrets store, key id stored with the ciphertext for rotation | Database-side `pgcrypto`: keys would pass through SQL |
| 005 | Transactional email | A provider with EU processing, on a subdomain of the custom domain, SPF, DKIM, DMARC reject | - |
| 006 | Rate limit storage | PostgreSQL to start | Redis in the EU if sign-in latency needs it |
| 007 | GeoIP | A local city database file shipped with the deployment and refreshed monthly, licence recorded | No third-party lookup, as the prompt requires |
| 008 | Bot challenge | Friendly Captcha or Cloudflare Turnstile, shown only on risk signals | Choice depends on D3: Friendly Captcha is EU-operated |
| 009 | Background jobs | Job table in PostgreSQL and a scheduled runner; every job idempotent | - |
| 010 | Internationalisation | Message catalogues, locale-aware dates and numbers | - |
| 011 | Test stack | Vitest, Playwright with a virtual WebAuthn authenticator, axe | - |
| 012 | Theme tokens | One token set, dark and light, shared by header, account screens and later the dashboard | - |

Library versions and their maintenance and audit status are confirmed in phase 1 and written into each ADR. I have not verified them yet and will not present them as verified.

## 5. Threat model (STRIDE summary)

The full model with data-flow diagram is a phase 1 deliverable in `docs/security/THREAT-MODEL.md`. This is the outline it will expand.

| Category | Threat | Control | Proven by |
| --- | --- | --- | --- |
| Spoofing | Credential stuffing, password spraying | Argon2id, breach-corpus rejection by hash prefix, rate limits per account, IP and device with backoff, risk-triggered challenge | Rate-limit and abuse tests |
| Spoofing | Phishing | Passkeys preferred, origin-bound; no SMS | WebAuthn end-to-end tests |
| Spoofing | Session theft or fixation | Opaque id, hashed at rest, `__Host-` cookie, Secure, HttpOnly, SameSite, rotation on every authentication event and privilege change | Fixation and reuse-after-revocation tests |
| Tampering | Cross-site request forgery | CSRF token on every state change in addition to SameSite | CSRF negative tests |
| Tampering | Script injection | Nonce CSP, no inline script, no eval, output encoded by context, schema validation | CSP report-only run, DAST baseline |
| Repudiation | Disputed security change | Append-only audit log, security email with a "This was not me" path | Audit completeness test per flow |
| Information disclosure | Account enumeration | Identical responses and comparable timing on sign-in, registration and reset | Timing comparison test with a stated tolerance |
| Information disclosure | Database leak | Hashed tokens, hashed session ids, hashed recovery codes, encrypted TOTP secrets and address | Schema review, restore test |
| Information disclosure | Export link leak | Signed, single-use, 72 hours, re-authentication to request | Replay and expiry tests |
| Denial of service | Lockout used as a weapon | Temporary lockout with notification, never permanent | Lockout tests |
| Elevation of privilege | Skipping step-up | Step-up time checked in the DAL for each sensitive action, 5-minute window | Step-up bypass tests per action |
| Elevation of privilege | Recovery path weaker than sign-in | Reset revokes all sessions and notifies; recovery email is verified and change notifies old and new | Reset flow tests |

## 6. Constraints I must report, not work around

The prompt says not to weaken a requirement silently. These are the ones the current stack or hosting cannot meet as it stands.

| # | Requirement | Constraint | Risk if ignored | Options |
| --- | --- | --- | --- | --- |
| C1 | Personal data stored and processed in the EU | Compute and database can be pinned to Frankfurt on Vercel, but requests terminate on Vercel's global network and Vercel is a US company. Whether that meets "processed in the EU" is a legal judgement I cannot certify | A client institution's data protection officer rejects the platform | (a) Accept with a data processing agreement and record it. (b) Move the application to an EU-only host in phase 1. The code is the same either way if it is written against plain PostgreSQL |
| C2 | Passkeys, DMARC reject, HSTS preload | All three need a domain you control. None is possible on `vercel.app` | Passkeys created before a domain move stop working | Register the domain before phase 2 (D5) |
| C3 | Zero high or critical scan findings | Two critical and five high today. The `maplibre-gl` fix is a major version | The gate fails from the first run | Upgrade in phase 0 on a branch, verified by the camera stress test; if the upgrade breaks rendering, record a time-boxed exception with the specific advisory |
| C4 | Strict CSP with nonces | Needs dynamic rendering, and the console creates map workers from blob URLs and uses many inline style attributes | Either the console loses static rendering or its CSP is looser than the account screens | Apply the strict policy to auth and account routes first, a documented second policy to the console, and tighten the console policy in phase 6 |
| C5 | Infrastructure as code, three isolated environments | Nothing exists; one Vercel project, one environment | Staging tests run against production identity configuration | Create development, staging and production projects and databases in phase 1, defined in code |
| C6 | Dynamic scan against staging on each release candidate, container image scan | No staging, no containers on Vercel | Two CI gates have nothing to scan | DAST runs once staging exists; image scanning applies only if C1 option (b) is chosen, and is otherwise recorded as not applicable |
| C7 | Independent penetration test | Outside what I can do | Unverified claims of security | You commission it after phase 6; I prepare the readiness checklist |

## 7. Interface specification, mapped

From `Bastion_Account_Settings.pdf`. Each row is a screen to build and a browser test to write.

| # | Screen | Behaviour to reproduce |
| --- | --- | --- |
| 1 | Personal Information | Name, region, language, verified primary email, optional address. "Change" opens the region overlay. Primary email change needs fresh sign-in and notifies both addresses |
| 2 | Security, sign-in management | Sign-in email, password, multi-factor, passkey, recovery email in one list, one action each. Every change needs step-up within 5 minutes and sends a security email |
| 3 | Security Checkup, in progress | Four steps, progress bar, "n of 4 completed". Completing a step opens the next open one. Status lines on the left update at the same moment |
| 4 | Account secured, session control | Checkup collapses to "Account secured". Sessions listed with device, time, city-level location, "Current" badge. Sign out one or all others |
| 5 | Data and Privacy | Two functions only: request a copy, delete the account |
| 6 | Data export ready | Asynchronous export, JSON and CSV, email when ready, link valid 72 hours, works once, one request per 24 hours |
| 7 | Delete account, confirmation | Fresh authentication and the word DELETE typed in full; button disabled until then; consequences stated first; "Keep my account" always present |
| 8 | Deletion scheduled | All sessions signed out at once, cancellable until the date shown, email confirmation |
| 9 | Region and language overlay | Right panel over a blurred page, wordmark stays visible, grouped by continent, sets language, date and number formats, never data location, focus trapped, closes on Escape or outside click |
| 10, 11 | Light mode | Same layout and grid. Wordmark `#171A20` on white. Teal darkened to hold at least 4.5:1 on white. Choice remembered per device |

Header: wordmark "B A S T I O N" top-left, 48 px left margin aligned with the navigation column, about 120 by 13 px as SVG, header about 92 px high, no icon or tagline, links to the dashboard. Right side: theme, region, profile.

The reference layout the prompt mentions was not among the supplied files. I will build from the eleven Bastion screens above, which already carry the spacing and grid, and will not reproduce any other brand's glyphs, icons or copy.

## 8. Migration steps

There are no existing accounts, so there is no account data to migrate. What does change:

1. Phase 0 from the roadmap: commit, test runner, CI, lint, dependency fixes.
2. Add `src/proxy.ts` with security headers in report-only mode first, then enforcing.
3. Create the database and run migrations per environment.
4. Remove `userScalable: false` and `maximumScale: 1` from `src/app/layout.tsx`.
5. Introduce theme tokens and the message catalogue; the console keeps its current styles until PLAN-08.
6. Decide whether `/console` stays public. The dashboard specification reads "from login to scenario", which implies it does not. I will not gate it without your word.
7. `bastion.prefs.v1` in `localStorage` stays as it is; prompt 09 moves it into the user state service.

## 9. Test strategy

| Layer | Scope |
| --- | --- |
| Unit and integration | Every flow in the prompt: registration, verification, sign-in, multi-factor enrolment and challenge, passkey registration and removal, recovery codes, password reset, email change, session listing and revocation, export, deletion, cancellation |
| Negative and abuse | Enumeration (identical bodies, timing within a stated tolerance), rate limits, replayed and expired tokens, CSRF, session fixation, session reuse after revocation, step-up bypass on each sensitive action |
| End to end | Playwright against a real database, WebAuthn through a virtual authenticator, TOTP through a controlled clock |
| Accessibility | axe on every screen, keyboard-only paths, focus trap in the overlay, reduced motion |
| Pipeline | Static analysis with security rules, dependency scan failing on high and critical, secret scan on every push, licence check, DAST baseline against staging per release candidate |
| Evidence | `docs/security/ASVS-MAPPING.md`: every ASVS 5.0 Level 2 requirement for the account system with status and the test name or configuration that proves it |

No phase is reported complete with a failing or skipped test.

## 10. Phases and estimates

Working days of build, excluding your review. Estimates, to be replaced by actuals in each phase report.

| Phase | Content | Estimate |
| --- | --- | --- |
| 1 | Architecture, STRIDE model, ADRs 001 to 012, identity component chosen, data model and migrations, three environments, CI security gates, ASVS mapping skeleton | 3 to 4 |
| 2 | Registration, email verification, sign-in, password policy with breach check, sessions, rate limiting, enumeration resistance, audit log | 5 to 7 |
| 3 | Passkeys and TOTP, recovery codes, recovery email, step-up, security notifications with "This was not me" | 5 to 7 |
| 4 | Account Settings interface: header and wordmark, Personal Information, Security, Security Checkup, Sign-in Activity, region overlay, dark and light, accessibility | 5 to 7 |
| 5 | Data and Privacy: export pipeline, deletion pipeline with grace period and cancellation, privacy documentation under `docs/privacy/` | 3 to 5 |
| 6 | Hardening: ASVS mapping complete, DAST findings resolved, incident runbook, restore test recorded in `docs/ops/`, penetration-test readiness checklist | 3 to 4 |
| | Total | 24 to 34 |

Each phase ends with the report the prompt defines: delivered and stubbed, test results including negative tests, scan results by severity, ASVS coverage with evidence, ADRs added, lines changed, open risks.

## 11. Open risks

1. Hosting decision (C1) made late forces rework of deployment, secrets and jobs. Decide in phase 1.
2. The library-stack choice puts session and token glue in our own code. That is the largest source of ASVS evidence work and the first thing a penetration tester will read.
3. Timing-uniformity tests are sensitive to noise. The tolerance and method will be stated, not hidden.
4. A solo-maintained identity system needs the monitoring and runbook in phase 6 to be real, with someone receiving the alerts.
