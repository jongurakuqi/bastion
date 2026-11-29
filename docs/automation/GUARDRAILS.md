# Automation guardrails

Every automation reads this file first. If it is missing, the agent stops.

Repository: `github.com/jongurakuqi/bastion` (git remote `github`). Never push to `origin-maritime` or `origin-icbm`.

## Who merges

- Agents never push to `main` and never merge. They open pull requests only. A human approves every merge.
- One concern per pull request. At most 400 changed lines. Title prefix: `[friction]`, `[patterns]`, `[debug]`, `[perf]`.
- A pull request is not marked ready until the gates that are wired are green: type check, lint, and the check scripts in `.github/workflows/ci.yml`.
- Gates that are not wired are named in the pull request and are not described as passing. Today those are: Playwright journeys, axe, a determinism hash, frame-time budgets, bundle size, INP.
- Never weaken a test, a performance budget or a security rule to make CI pass. If a target cannot be met, open an issue and stop.

## Protected paths

An agent may report a finding. It may not change the code. A pull request that touches one of these carries the label `needs-human` and contains no other change.

| Area | Paths |
| --- | --- |
| Authentication, sessions, passkeys, MFA, recovery | `src/server/auth/`, `src/server/session/`, `src/server/services/identity.ts`, `src/server/services/security.ts`, `src/app/api/auth/`, `src/app/(auth)/` |
| Account deletion and data export | `src/server/services/privacy.ts`, `src/app/api/account/`, `src/app/(account)/account/privacy/` |
| Encryption | `src/server/crypto.ts` |
| Billing | `src/server/billing/` (reserved; nothing is there yet) |
| Audio licences | `src/lib/dashboard/sound.ts`, `public/audio/` |
| Population source data | `public/data/population/` |

`tools/metrics/guardrails.ts` checks a file list and exits non-zero when a protected path is included.

## Secrets and data

- No secrets, tokens, personal data or user content in pull requests, logs or agent memories.
- Do not print values from `.env*`. Do not commit `.env*` or `.data/`.
- Metric output goes to `reports/`, which is git-ignored. The only committed reference is `tools/metrics/baseline.json`, and it contains no personal data.

## Measurement

- A metric that was not measured is `"measured": false` with a reason. It is never written as zero.
- Do not open a pull request about a metric that was not measured.
- `baseline.json` is the reference. Compare a run to it and store the trend under `reports/<date>/`. Do not edit the baseline to make a change look good. A new baseline is its own pull request, reviewed by a human.

## Reversibility

- Behaviour changes go behind `src/lib/flags.ts`. A flag is off unless the environment sets it, so reverting is unsetting the variable.
- A schema change is two SQL files, up and down. `src/server/dal/migrations/0001_identity.sql` has no down step. Adding one drops every account table, so it is a human change.

## Pattern and error automations

- The pattern curator opens no pull request until PLAN-06 phase 4 has landed. Until then it writes the report only. `tools/metrics/patterns.ts` says so.
- The debug automation ranks errors only from the first-party log once that log exists. Until `tools/metrics/errors.ts` reports `measured: true`, it writes the report and opens no pull request.

## Digest

- The weekly digest is sent to jongurakuqi@gmail.com. It changes no files.
