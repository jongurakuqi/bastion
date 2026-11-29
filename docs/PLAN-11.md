# PLAN-11 - Repository setup for daily unattended improvement

Status: APPROVED 27 November 2026, 16:31 CET. Build started. Nothing is committed or pushed.
Approved: D1 yes. D5 first-party error log, as recommended. D6 weekly digest to jongurakuqi@gmail.com. D4 stays report-only.
Still yours: D2 land the uncommitted tree, D3 create the five automations, D7 enable Bugbot.
Audit date: 27 November 2026, 16:27 CET.
Source: the repository-setup brief (guardrails, metrics, Bugbot, memory, daily report, five automations).

This plan prepares the repository so a cloud agent can improve Bastion every day, safely, measurably and reversibly. It does not start that improvement. The files in section 2 were written after approval and are uncommitted.

## 1. Audit

| Check | Result today |
| --- | --- |
| Last commit | `e1b5f839`, 1 November 2026, 10:54 CET, "Document Bastion with the showcase pictures and the battlement mark." Everything since then is uncommitted, including the agent model, the dashboard, the account system and plans 06 to 09 |
| Git binary | `/usr/bin/git` exists. It was not run. `gh` is installed at `~/.local/bin/gh`. Authentication was not checked |
| Remotes | `github` is `https://github.com/jongurakuqi/bastion.git` and `main` tracks it. `origin` is `JonGurakuqi/Sovereign-Oracle-Platform`. `origin-maritime` and `origin-icbm` point at other products and must never be pushed |
| GitHub Actions | None on GitHub at the audit. `.github/workflows/ci.yml` was added locally after approval and is uncommitted |
| Test runner | None. Twelve check scripts in `scripts/` run under `node --experimental-strip-types`. No Vitest, Jest or Playwright. No accessibility suite |
| Determinism | Four `Math.random()` calls in `city-engine.ts` and `street-crowd.ts`, plus one in `runs/store.ts` for new seeds. Scenario start time still comes from the wall clock in `scenarios.ts`. No determinism gate |
| Provenance | `scripts/dashboard-provenance-check` does not exist. `src/lib/scenarios/provenance.ts` and `scripts/dashboard-model-check.ts` do. A CI gate would have to call the library |
| Performance budgets | None stored. No frame-time gate, no bundle budget, no INP measurement |
| Error tracking | None. No Sentry or equivalent, so there is no 24-hour error feed to rank |
| Layout manager | Not built. `src/lib/layout` does not exist. Screen-space UI is still placed by several owners (PLAN-06 phase 1) |
| Pattern library | `src/lib/hologram/patterns.ts` holds 1,000 variations of one day template. There is no `tools/generatePatterns.ts`, no culture pack, no mood state, no "selected in the last 7 days" record. PLAN-06 phases 2 to 5 are not built |
| Feature flags | None |
| Migrations | `src/server/dal/migrations/0001_identity.sql` has no down step |
| Account and identity code | Present and working locally: `src/server/auth`, `src/server/session`, `src/server/services/identity.ts`, `src/server/services/security.ts`, `src/server/services/privacy.ts`, `src/app/api/auth`, `src/app/api/account`, `src/app/(auth)`, `src/app/(account)` |
| Audio | `src/lib/dashboard/sound.ts` is a silent engine. No licensed audio files |
| Population source data | `public/data/population/` |
| Automation docs | `docs/automation/`, `tools/`, `reports/`, `.cursor/BUGBOT.md` do not exist |
| Cursor automations | This session can look up an automation by id. It cannot create one. Creation is done in the Cursor automations dashboard |
| Product rule | `.cursor/rules/bastion.mdc` still names prompt 04 as the source of truth |

Consequence: an unattended agent opened against this repository today would have no guardrails file, no green CI to wait for, no baseline to beat, and a working tree that is not on a branch. Turning the automations on before phase 1 would produce either no pull requests or unsafe ones.

## 2. What gets written after approval

Each item is one pull request, under the limits in the guardrails (one concern, at most 400 changed lines). The current uncommitted tree is not one of these pull requests. It is a precondition, and it is yours to land (section 5, D2).

| Order | Pull request | Contents |
| --- | --- | --- |
| 1 | `[friction] add automation guardrails` | `docs/automation/GUARDRAILS.md`, `docs/automation/LEARNINGS.md` (empty log with the format), `docs/automation/REPORT-TEMPLATE.md`, `.cursor/BUGBOT.md` |
| 2 | `[friction] add metric runners` | `tools/metrics/friction.ts`, `patterns.ts`, `errors.ts`, `baseline.json`, `tools/metrics/run.ts` writing `reports/<date>/*.json`. A run with a missing source writes `"measured": false` and the reason. It never writes a zero for a number it did not measure |
| 3 | `[debug] add the CI gates that exist today` | `.github/workflows/ci.yml` running type check, lint, and the twelve check scripts. Gates that do not exist yet (Playwright, axe, frame-time, bundle size) are listed in the workflow as not wired, and the summary says so. They are not marked passing |
| 4 | `[perf] record the first baseline` | One measured `baseline.json`, reviewed by you before it becomes the reference. Agents compare against it and append the trend under `reports/` |

The five automation prompts are stored in `docs/automation/prompts/` so the text is reviewed in git. You create the five automations in the Cursor dashboard from those files. I cannot create them from here.

## 3. Guardrails, made concrete

`docs/automation/GUARDRAILS.md` will say what the brief says, plus the paths that exist in this repository.

Protected paths. An agent may write a finding in the daily report. It may not change the code. A pull request that touches one must carry `needs-human` and contain no other change:

| Area | Paths |
| --- | --- |
| Authentication, sessions, passkeys, MFA, recovery | `src/server/auth/`, `src/server/session/`, `src/server/services/identity.ts`, `src/server/services/security.ts`, `src/app/api/auth/`, `src/app/(auth)/` |
| Account deletion, data export | `src/server/services/privacy.ts`, `src/app/api/account/`, `src/app/(account)/account/privacy/` |
| Encryption | `src/server/crypto.ts` |
| Billing | None exists. The path is reserved as `src/server/billing/` |
| Audio licences | `src/lib/dashboard/sound.ts` and any future `public/audio/` |
| Population source data | `public/data/population/` |

Also forbidden for agents: pushing to `main`, merging, pushing to `origin-maritime` or `origin-icbm`, editing `.env*`, and printing secret values.

Reversibility: behaviour changes go behind a flag in a new `src/lib/flags.ts` (default off, read from the environment). Schema changes come as a pair of SQL files, up and down. The existing `0001_identity.sql` has no down step. Writing one drops every account table, so it is a human change, not an agent change.

A pull request is not marked ready unless the gates that are actually wired are green. A gate that is not wired is named in the pull request. An agent that cannot meet a target opens an issue and stops. It does not edit a test, a budget or a security rule to get there.

## 4. Metrics, and what they can measure now

`tools/metrics/friction.ts` replays the journeys the brief names. Today only some of them exist:

| Journey | Can be measured now | Gap |
| --- | --- | --- |
| Sign in, account changes, export | Yes, against the local account API | Needs a seeded test account. No real email round trip |
| Open scenario, brief, run | Yes, as HTTP plus the dashboard query | The console hand-off is not scripted |
| Zoom, select building | No | Needs a browser harness. There is no Playwright |
| Steps, INP, layout shift, dead clicks | No | Same harness |

Until that harness exists, the friction script records the journeys it can run and marks the rest `measured: false`. The nightly sweep may only propose a fix for a journey that was measured.

`tools/metrics/patterns.ts` cannot yet report distinct patterns per hour, repetition, mood coverage or duplicate headlines, because that library does not exist. The script will report the one fact it can check: `src/lib/hologram/patterns.ts` contains 1,000 variations of one template, so the distinct-pattern count under the PLAN-06 signature rule is 1. Automation 2 stays in report-only mode until PLAN-06 phase 4 lands (section 5, D4).

`tools/metrics/errors.ts` has no error feed. It will write `measured: false` until a source is chosen (section 5, D5). It will not invent counts.

`baseline.json` starts as a file of keys with `"measured": false`. The first real numbers are written by pull request 4, after a run you can see, and only then become the reference. A later run stores its delta under `reports/<date>/trend.json`.

## 5. Decisions

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Approve this plan, or change it | Approve. Nothing else in this brief starts until you do |
| D2 | Land the uncommitted tree before any agent runs | You commit it, on a branch, into `github` (`jongurakuqi/bastion`). It is far over 400 lines and it contains protected paths, so an agent must not open it as one pull request. I will not push, and I will not touch the maritime or ICBM remotes |
| D3 | Where the automations are created | You create the five in the Cursor automations dashboard from `docs/automation/prompts/`, after pull requests 1 to 3 are merged. Schedules stay as you wrote them: `30 1 * * *`, `30 2 * * *`, `0 5 * * *`, `0 4 * * 0`, `30 6 * * 1`. Those are correct for Munich in winter (CET, UTC+1). If the dashboard offers a timezone, choose Europe/Berlin instead, so summer time does not need a manual edit. If it only offers UTC, shift each cron one hour earlier on the last Sunday in March and back on the last Sunday in October |
| D4 | Pattern curator before the pattern library exists | Report only. It reads the metrics, writes the report, and opens no pull request. It starts proposing patterns after PLAN-06 phase 4 |
| D5 | Error source for the debug automation | A first-party log written by the app to a file the metrics script reads. No new vendor and no personal data in the log (error name, route, count, release). A hosted tracker can replace it later |
| D6 | Weekly digest destination | Tell me the Slack channel or the email address. I will not guess, and the digest automation is not created until you do. The digest changes no files |
| D7 | Bugbot | Enable it on `jongurakuqi/bastion` for every pull request, using `.cursor/BUGBOT.md`. Enabling it is a dashboard switch, done by you |

## 6. The five automations, as they will be stored

The prompt text you wrote is the prompt, with four additions so an agent cannot improvise around a missing input:

1. Read `GUARDRAILS.md` and `LEARNINGS.md` first, and refuse to continue if either file is missing.
2. If a metric says `measured: false`, do not treat it as a success and do not open a pull request about it.
3. Automation 2 opens no pull request while D4 is in force.
4. Automation 5 sends nowhere until D6 is answered. It writes `reports/<week>/digest.md` and stops.

Pull request titles use the prefixes you named: `[friction]`, `[patterns]`, `[debug]`, `[perf]`. One cause each. At most 400 changed lines. Protected-path findings go in the report, not in the diff.

## 7. Bugbot rules

`.cursor/BUGBOT.md` will contain the seven rules you listed, with the protected paths from section 3, and two repository-specific additions:

- Flag a new dependency that is unused, and flag a push or a workflow that names `origin-maritime` or `origin-icbm`.
- Flag a historical or medical number that is not read from `src/lib/scenarios/sources.ts`.

## 8. Test strategy for this plan

| Check | What it proves |
| --- | --- |
| A metrics run on a clean tree | Each script exits 0 and writes JSON. Unmeasured journeys are `measured: false`, never `0` |
| A fixture with one known slow journey | `friction.ts` reports that journey worse than the fixture baseline |
| A fixture pattern set with one duplicate name and one impossible sequence | `patterns.ts` reports both, once the library exists |
| CI on a pull request that only edits a comment | Type check, lint and the twelve check scripts pass |
| A pull request that edits `src/server/auth/` | The guardrail check fails the ready state and asks for `needs-human` |

No phase is reported done without the command output.

## 9. Phases and estimates

Working days of build, excluding your review.

| Phase | Content | Estimate |
| --- | --- | --- |
| 0 | You land the current tree on `jongurakuqi/bastion` (D2). I do not push | Your time |
| 1 | Pull requests 1 and 2: guardrails, memory, report template, Bugbot rules, metric runners that tell the truth | 2 to 3 |
| 2 | Pull request 3: CI for the gates that exist, with the missing gates named and not marked passing | 1 |
| 3 | Pull request 4: measure and record `baseline.json`, you approve the numbers | 1 |
| 4 | You create the five automations and enable Bugbot (D3, D6, D7) | Your time |
| | Total of my build | 4 to 5 |

Automation 2's pattern work and automation 3's error ranking stay report-only after phase 4 until PLAN-06 phase 4 and the error log exist. Those are separate plans, not folded into this estimate.

## 10. What is still needed

1. Approval of this plan. Done, 27 November 2026, 16:31 CET.
2. D2: you land the uncommitted tree, or tell me to prepare the branch without pushing. Pull requests cannot open until that exists on `github.com/jongurakuqi/bastion`.
3. D5 stays the first-party error log. D6 is jongurakuqi@gmail.com.
4. D3 and D7: you create the five automations from `docs/automation/prompts/` and enable Bugbot. This session cannot create an automation.
