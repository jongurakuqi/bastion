# PLAN-09 - Frictionless identity: passkeys, authenticator apps, continuity, Excel, operations

Status: PROPOSED, awaiting approval. No code written.
Source: `Frictionless_Auth_Bastion.pdf` (build prompt 09, 6 pages). The file has no text layer; it was read from rendered page images, so quoted wording should be checked against the original where it matters.
Audit date: 27 November 2026. Shared findings and decisions D1 to D10 are in [ROADMAP.md](./ROADMAP.md).

This plan sits on top of [PLAN-07.md](./PLAN-07.md) and never weakens it. Where a frictionless principle and a prompt 07 security rule disagree, the security rule wins and the conflict is written down in section 5. Prompt 09 also requires prompt 08 in the repository context; it was not supplied (ROADMAP decision D2).

## 1. Current state

| Area | Today |
| --- | --- |
| Accounts, sign-in, sessions, credentials | None. Everything in PLAN-07 section 1 applies. Prompt 09 extends a system that does not exist yet |
| Passkeys, authenticator apps, recovery codes | None |
| Remembered state | One `localStorage` key, `bastion.prefs.v1` (`src/lib/ui/prefs.ts`): palette, city style, flicker, reduced motion, telemetry, legend, panel positions. Read with `JSON.parse` and a type cast, so a malformed value is not rejected field by field. No schema version beyond the key name, no migration |
| Last route, last view, last run | Not remembered. Every visit starts from the default camera and the first scenario |
| Drafts | None. There are no forms beyond search boxes |
| Cross-device state | None. No server |
| Undo | None |
| Background tasks | None on the server. Map work runs in three web workers |
| Exports | Briefing as a printed page (`briefing.ts`). No spreadsheet export, no run data to export (nothing about a run is stored) |
| Well-known endpoints | None. No `/.well-known/` directory |
| Performance budgets | Not measured for any account screen, because none exists. No bundle budget in the build |
| Metrics | None. No analytics, which is also the correct starting point for privacy |
| Tests | Five check scripts, no runner, no coverage measurement |
| Domain | `bastionsimulationplatform.vercel.app` only. Passkeys are bound to a domain (ROADMAP finding 6, decision D5) |

## 2. Gaps, by capability

"Built by PLAN-07" means the secure baseline exists after PLAN-07 phase 3. This plan adds the part that removes friction.

| Capability | Built by PLAN-07 | Added by this plan |
| --- | --- | --- |
| 1. Passkeys | Registration, sign-in, removal, credential table with AAGUID and backup flags | Discoverable credentials required, user verification preferred, existing credentials excluded on registration, provider name from AAGUID, autofill sign-in on the email field, "Sign in with a passkey" button, last-used method remembered per device, upgrade prompt shown once and then not for 30 days, automatic upgrade after a password sign-in where the browser supports it, credential list kept in step with the password manager, `/.well-known/passkey-endpoints`, related origins if a second domain is ever added |
| 2. Authenticator apps | TOTP enrolment and challenge, ten recovery codes | Setup link that opens the app on a phone, grouped setup key for manual entry, one code field with numeric keyboard and one-time-code autofill, submit on the sixth digit, one step of clock drift, reuse of a code rejected, recovery codes with Copy, Download and Print and an acknowledgement, "Trust this device for 30 days" |
| 3. Password managers | Password change, reset | Correct `autocomplete` on every field, hidden username on change forms, `/.well-known/change-password`, show and hide, paste never blocked, one sign-in page that reveals the next field instead of navigating |
| 4. Continuity | Sessions, step-up within 5 minutes | Server-side user state store mirrored locally, last route and view, last run, account section, interface preferences, drafts saved every 2 seconds, dismissed hints, scroll positions, sync across devices within 2 seconds, "Reset interface to defaults", one step-up window shared by all sensitive actions and satisfied by the fastest factor, long tasks in the background, 10-second undo |
| 5. Excel | JSON and CSV export for data protection requests | 5.1 personal workbook with sheets Profile, Sessions, Saved scenarios, Runs, Run time series, Objectives and scores, Sources, README with the run manifest. 5.2 organisation account register with download and optional one-way Microsoft sync |
| 6. Operations | Monitoring, runbook, backups | Speed budgets, idempotency keys, funnel metrics, 90 percent coverage on identity modules, user guide, runbook, Excel integration guide |

Dependencies on the other plans:

- The Runs, Run time series and README sheets need the run store and manifest (ROADMAP phase 0, PLAN-08 phase 1).
- The Sources sheet needs the provenance records (PLAN-06 section 5, PLAN-08 section 5).
- Capability 5.2 needs organisations, which prompt 07 puts out of scope (decision D6).

## 3. Architecture

```
Browser
  state client          in-memory store, mirrored to localStorage, schema-validated
    |  optimistic write, then PATCH with version and idempotency key
    |  other tabs: BroadcastChannel       other devices: change feed
  WebAuthn client       feature-detected: autofill, automatic upgrade, credential sync
  undo tray             one pending action at a time, 10 seconds

App Router (all dynamic, behind src/proxy.ts from PLAN-07)
  (auth)/sign-in        one page, progressive disclosure
  api/state             GET snapshot, PATCH keys, GET changes since version
  api/auth/passkey/*    options, verify, list, rename, remove
  api/auth/totp/*       enrol, confirm, challenge
  api/auth/device-trust create, list, revoke
  api/undo/[id]         reverse a pending action
  api/export/xlsx       request, status, single-use download
  .well-known/          change-password, passkey-endpoints, webauthn (only if needed)

src/server/ (extends PLAN-07)
  state/                registry of allowed keys with schemas, per-key versions
  auth/passkeys.ts      policy on top of the PLAN-07 WebAuthn code
  auth/trust.ts         trusted-device tokens
  undo/                 pending actions with expiry
  idempotency/          key store and replay
  export/workbook.ts    builds the workbook from DAL reads only
  metrics/              first-party funnel counters, no third party
```

Rules, in addition to the PLAN-07 rules:

1. **Optimism stops at the security boundary.** Preferences, layout, drafts and reversible changes apply at once and reconcile afterwards. A sign-in, a step-up, adding or removing a credential, and anything that changes who can get in are shown as done only after the server says so.
2. **The state store is an allow-list.** A key exists only if it is registered with a schema. Unregistered keys are rejected on write, on both sides. That is how "no sensitive data in the store" is enforced, not by convention. Drafts are registered per form, and credential fields (password, code, recovery code) cannot be registered.
3. **Every browser feature beyond basic WebAuthn is detected, never assumed.** Autofill sign-in, automatic upgrade, credential-list sync and related origins have uneven browser support. I have not verified the current support table and will do so in phase 2 from the browser vendors' documentation; each feature degrades to the button flow.
4. **Identity screens stay a separate bundle** with a size budget enforced in the build.
5. **Exports read through the DAL**, with a single list of fields that may never leave it.

Proposed decisions, to be recorded as ADRs in phase 1, numbered after the twelve in PLAN-07:

| ADR | Decision | Proposal | Alternative and why not first choice |
| --- | --- | --- | --- |
| 013 | User state storage | One PostgreSQL table, one row per user and key, JSON value, per-key version | One document per user: simpler, but last-writer-wins would then be per user, not per key as the prompt requires |
| 014 | Cross-device sync within 2 seconds | Change feed read by short polling while the tab is visible, BroadcastChannel between tabs, measured against the 2-second target | Server-sent events or a socket: lower latency, but long-lived connections depend on the hosting decision (D3). Revisit if polling misses the target |
| 015 | Conflict rule | Last writer wins per key, by server time, with the losing value kept for one version so a draft can be recovered | Merging: not justified for preferences |
| 016 | Passkey policy | Discoverable credential required, user verification preferred, attestation none, existing credentials excluded | Requiring user verification: stricter, but blocks some security keys; step-up can still demand it |
| 017 | Trusted device | A random token, hashed at rest, in its own `__Host-` cookie, 30 days, listed and revocable under Sign-in Activity, revoked on password change and reset | Fingerprinting the device: unreliable and a privacy cost |
| 018 | Undo model | The action takes effect at once on the server and is reversible for 10 seconds by the same session; both events audited | Delaying the action for 10 seconds: leaves a window in which a revoked thing still works |
| 019 | Idempotency | Client-generated key on every state-changing request, stored 24 hours with the response | - |
| 020 | Workbook writer | A maintained library that passes the dependency gate, chosen in phase 5. I have not evaluated candidates yet | Hand-writing the file format: forbidden by the same reasoning as hand-written protocols |
| 021 | Funnel metrics | First-party counters per step, no user identifier, no third-party script | A hosted analytics product: conflicts with the CSP and the residency decision |

## 4. Data model changes

Additions to PLAN-07 section 3. No existing table is altered, because PLAN-07 already carries the passkey fields this plan needs.

| Table | Purpose | Notes |
| --- | --- | --- |
| `user_state` | user, key, value, schema version, version counter, updated at, updated by device | Unique on user and key. Allowed keys: last route and view, last run, account section, interface preferences, drafts, dismissed hints, scroll positions |
| `trusted_devices` | user, token hash, label from parsed device, created, expires, last used, revoked at | Skips the second factor at sign-in only. Never satisfies step-up |
| `pending_undos` | id, user, session, kind, payload to restore, expires at, state | Rows expire after 10 seconds; a job removes them |
| `idempotency_keys` | key, user, route, response digest, expires | 24 hours |
| `export_jobs` (from PLAN-07) | gains a format value for the workbook | Same one-time, expiring download as PLAN-07 |
| `funnel_counters` | step, day, count | No user column |

Stored on the device, not the server: the last-used sign-in method (method name only, no email) and the date the passkey prompt was last shown. Neither reveals whether an account exists.

Migration of existing data: `bastion.prefs.v1` is read once on first sign-in, validated against the new schemas, written to `user_state`, and kept as the local mirror. A value that fails validation is dropped and the default used.

Deferred with decision D6: `organisations`, `memberships`, the account register and its Microsoft connection.

## 5. Conflicts between frictionless and secure, and how each is resolved

The prompt says security friction is allowed only when it buys security, and that prompt 07 is never weakened. These are the places the two meet.

| # | Frictionless ask | Prompt 07 rule | Resolution |
| --- | --- | --- | --- |
| X1 | 10-second undo on signing out another session | Revocation takes effect on the next request | Revoke at once. The same session, inside its step-up window, may restore it within 10 seconds. Both events are audited. (ADR 018) |
| X2 | "Reset interface to defaults" in account settings | The Preferences section is out of scope | One action under Data and Privacy. No Preferences section |
| X3 | Remember, do not ask twice | Idle timeout 30 minutes, absolute lifetime 12 hours | Sessions are not lengthened. What is remembered is where the user was, so signing in again with a passkey returns them to the same route, view and draft |
| X4 | Trust this device for 30 days | Second factor required; step-up for sensitive actions | Trust removes the second factor prompt at sign-in on that device only. It never satisfies step-up, is visible and revocable, and ends on password change or reset |
| X5 | Drafts saved every 2 seconds | No secrets at rest in the clear | Credential fields cannot be drafts (section 3 rule 2). Tested by trying to register one |
| X6 | Optimistic and instant | Outcomes must be true | Section 3 rule 1 |
| X7 | Code submits itself on the sixth digit | Rate limiting on code attempts | Auto-submit counts as an attempt like any other. One step of drift accepted, a used code rejected |
| X8 | Authenticator settings: SHA-1, 6 digits, 30 seconds | Static analysis flags SHA-1 | These are the values authenticator apps expect and the prompt specifies them. The use is HMAC inside TOTP, recorded as a documented exception so the scanner finding is explained, not hidden |
| X9 | Passkey autofill on the email field | Enumeration resistance | The browser offers only credentials it already holds for this site. The server's responses for known and unknown addresses stay identical |
| X10 | Single-page sign-in that reveals the next field | Enumeration resistance | The next step shown is the same for every address. The page never branches on whether the account exists |

If a new conflict appears during the build, it is added here and reported in that phase, not settled quietly.

## 6. Excel integration

**5.1 Personal workbook.** Requested from Data and Privacy, built in the background, delivered by the same single-use expiring link as the PLAN-07 export. Sheets as the prompt lists them. The README sheet carries the run manifest so a run can be reproduced from the file.

**Never in any workbook:** passwords, password hashes, TOTP secrets, recovery codes, credential identifiers, session tokens. The prompt's list also names IP addresses; I read that list as attached to the organisation register in 5.2, and the personal Sessions sheet as showing device, time and city-level location as the Sign-in Activity screen does. Whether the user's own IP addresses belong in their personal workbook is question Q2. The PLAN-07 JSON and CSV export remains the complete copy for a data protection request either way.

**Formula injection.** A cell whose text begins with `=`, `+`, `-` or `@` is written as text, never as a formula. Display names and scenario titles are user-controlled, so this is tested with hostile values.

**5.2 Organisation register.** Deferred under decision D6. When organisations exist: on-demand download for an administrator, and optional one-way sync to a workbook through Microsoft Graph, which needs an application registration and a test tenant that only you can provide.

**Opening the file.** A generated workbook is validated structurally in CI. Opening it in Excel and in Numbers is a manual acceptance step that needs you.

## 7. Risks

| # | Risk | Proposal |
| --- | --- | --- |
| R1 | This plan is built on an account system that does not exist yet | Do not start before PLAN-07 phase 3 is accepted, except phase 1 continuity work, which can run on local storage alone |
| R2 | Domain not decided (D5). Passkeys, the well-known endpoints and related origins all hang on it | No passkey work on the `vercel.app` address |
| R3 | Browser support for the newer passkey features is uneven and changes | Section 3 rule 3. The support table is verified in phase 2 and written into the ADR with its date |
| R4 | Sync within 2 seconds by polling costs requests | Poll only while visible, back off when idle, measure. Move to a push channel if the target is missed |
| R5 | Last-writer-wins can drop a draft typed on two devices | Keep the losing value for one version and offer it back (ADR 015) |
| R6 | Trusted devices widen what a stolen laptop can do | Second factor only, never step-up; visible list; revoke on password change; notification when a device is trusted |
| R7 | The 120 KB budget for account scripts | Measured in CI from phase 1. If the WebAuthn and validation code do not fit, the phase report says so and gives options |
| R8 | Speed targets are defined on a mid-range phone over 4G | Measured with throttled profiles in CI and stated as such. A real-device check needs you |
| R9 | Funnel metrics become tracking | Counters without identifiers, documented in `docs/privacy/` |
| R10 | Three criteria need hardware or accounts I do not have | A passkey created on a Mac appearing on an iPhone, the file opening in Excel and Numbers, the Microsoft sync. Listed as manual steps with a checklist |
| R11 | Prompt 08 missing | Decision D2 |
| R12 | The PDF is image-only | Any wording I rely on for a test is quoted in the phase 1 report so you can check it against the original |

## 8. Test strategy

| Layer | Scope |
| --- | --- |
| Unit | State registry and schemas, version and conflict rule, TOTP window and reuse, trusted-device token, undo expiry, idempotent replay, workbook builder, formula escaping |
| Integration | Every endpoint in section 3 against a real database |
| Negative | Unregistered state key rejected; credential field cannot be a draft; trusted device does not satisfy step-up; undo after 10 seconds fails; undo from another session fails; replayed TOTP code fails; workbook contains none of the forbidden fields, checked by scanning the generated file for seeded secrets; sign-in page behaves identically for known and unknown addresses |
| End to end | Playwright with a virtual authenticator: register, autofill sign-in, button sign-in, upgrade prompt once then silent for 30 days (controlled clock), removal reflected in the list. TOTP through a controlled clock. Two browser contexts as two devices: a preference changed in one appears in the other within 2 seconds. Session expiry mid-draft, sign in, draft restored |
| Password managers | Attribute audit on every form; paste allowed; `/.well-known/change-password` redirects |
| Performance | Sign-in interactive under 1.5 s and passkey sign-in under 2 s on a throttled mid-range profile; interaction to next paint under 200 ms; account scripts under 120 KB compressed. Gates in CI |
| Accessibility | axe on every new screen, keyboard paths, the undo tray announced to screen readers and reachable within its 10 seconds |
| Coverage | 90 percent on identity modules, reported per module |
| Acceptance | The eleven criteria in the prompt, run one by one in phase 6 with the command or the manual step and its result |
| Regression | Every PLAN-07 negative test still passes. A PLAN-07 test may not be loosened to make a PLAN-09 feature pass |

## 9. Phases and estimates

Working days of build, excluding your review. Estimates, to be replaced by actuals in each phase report.

| Phase | Content | Depends on | Estimate |
| --- | --- | --- | --- |
| 1 | This audit confirmed against the code as it then stands, ADRs 013 to 021, user state service, local mirror, migration of `bastion.prefs.v1`, last route, view and run, drafts, scroll, cross-device sync, "Reset interface to defaults" | PLAN-07 phase 2 for the server half | 4 to 5 |
| 2 | Passkeys: policy, provider names, autofill sign-in, button, last-used method, upgrade prompt, automatic upgrade, list sync, well-known endpoint | PLAN-07 phase 3, decision D5 | 4 to 6 |
| 3 | Authenticator apps: setup link and key, single code field, drift and reuse, recovery code actions and acknowledgement, trusted device | PLAN-07 phase 3 | 3 to 4 |
| 4 | Password-manager compatibility, single-page sign-in, shared step-up window, undo, idempotency keys, background tasks | Phases 2 and 3 | 4 to 5 |
| 5 | Excel: personal workbook, formula escaping, forbidden-field test. Organisation register only if D6 changes | PLAN-08 phase 1 for run data | 4 to 6 |
| 6 | Speed budgets met and gated, funnel metrics, `docs/identity/USER-GUIDE.md`, `docs/identity/RUNBOOK.md`, `docs/integrations/EXCEL.md`, the acceptance run | All | 3 to 4 |
| | Total | | 22 to 30 |

Each phase ends with the report prompt 07 defines, plus the measured speed figures, and a halt.

## 10. The six principles as checks

| Principle | Check |
| --- | --- |
| Remember, do not ask twice | After sign-in on a second device, route, view, run, theme, region, language and panel layout match the first. The passkey prompt is not shown again within 30 days of a dismissal |
| Recognise, do not re-type | A returning user signs in from the email field's autofill without typing. A code arrives by autofill from the authenticator or the keyboard suggestion |
| Undo over confirm | No confirmation dialog on any reversible action; a 10-second undo instead. Irreversible actions (account deletion, new recovery codes, password change) keep their PLAN-07 confirmation |
| Optimistic and instant | Visible response within 100 ms on preference and layout changes, with a tested rollback when the server refuses |
| Never lose work | Closing the tab, losing the network or an expired session never loses more than 2 seconds of a draft |
| Friction only when it buys security | Every prompt, dialog and extra step on the identity screens is listed in the phase 6 report with the threat it answers. One with no threat is removed |

## 11. Questions

| # | Question | My default if you do not answer |
| --- | --- | --- |
| Q1 | Decision D6: defer the organisation register | Deferred; personal workbook only |
| Q2 | Should the personal workbook include the user's own IP addresses | No; city-level location only, with the full record available in the PLAN-07 export |
| Q3 | Which actions get undo | Signing out another session, removing a trusted device, removing a saved scenario, renaming a passkey, dismissing a hint. Not removing a credential, which keeps step-up and a notification |
| Q4 | Decision D5: the domain | No passkey work until it is set |
| Q5 | Supply prompt 08 | Proceed from the dashboard specification |
