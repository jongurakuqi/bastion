# PLAN-40 - Daily friction and speed summary

Status: PROPOSED, awaiting approval. No setup files written. No product code changed.
Audit date: 2 January 2027, 08:00 UTC.
Source: Prompt 40, Part A. This run stopped at the plan, as Part A requires.

This plan prepares a report-only daily automation. It does not start that automation's measurements. Part A says: audit the repo, write this file, wait for approval, then create the listed files. Part A also says: if no staging exists, stop and tell me.

No staging host was found. The seven setup files were not written. No test user was created. Production was not used as a stand-in.

## 1. Stop conditions found today

| Check | Result |
| --- | --- |
| Staging URL | Not found. No `STAGING` secret is present in this run. `.env.local.example` has no staging URL. `docs/PLAN-07.md` C5 still says there is one Vercel project and one environment. |
| Public hosts | `README.md` names `https://bastionsimulationplatform.vercel.app`. GitHub homepage names `https://stellar-strategic-forces.vercel.app`. Both returned a public marketing page titled "Bastion - Pandemic Preparedness Simulation Platform". They are treated as production. They were not signed into and were not measured. |
| Prompt 36 robot | `tests/friction/routes.ts` does not exist. `tests/` does not exist on `main`. CI still lists "Playwright journeys" as not wired. |
| Prompt 36 artifact | `friction.json` from a Playwright robot was not found. `tools/metrics/friction.ts` writes HTTP timings to git-ignored `reports/<date>/friction.json`. That is a different file. |
| Brand file named by the prompt | `src/copy/brand.ts` does not exist. Names on `main` live in `src/lib/brand.ts` (`Bastion`). |
| Modes named by the prompt | The prompt asks for Simulation and Hyperion. On `main`, and on branch `cursor/kal-el-hyperion-phase-a-e6cd`, `src/lib/modes/console-mode.ts` defines `"simulation" \| "satellite"`. The on-screen switch in `src/components/preparedness/ModeSwitch.tsx` reads Satellite and Simulation. The word Hyperion was not found in the tree. |
| `/sources` | No `src/app/sources` route. Scenario citations live in `src/lib/scenarios/sources.ts`. |
| Hyperion ship flow | No Hyperion search, place summary, ship summary, radar chip, or quay zoom exists on `main`. |
| Test account | Cannot be created. There is no staging environment to create it in. Credentials were not invented and were not written to the repo. |
| This automation | Already exists and fired at 08:00 UTC on 2 January 2027. Dashboard name is "Untitled". Prompt 40 asked for cron `12 4 * * *` and for Part A to finish before the automation is created. |
| `main` protection | GitHub reports `main` as unprotected. Required review and checks are off. |

Consequence: a daily run today would have to open production, invent Hyperion places, or skip the places the prompt requires. All three break Prompt 40. The honest result is this plan, and a stop.

## 2. Audit of the repository

| Check | Result today |
| --- | --- |
| Last commit on this branch | `512c8c5`, 1 January 2027, "Add the master plan, dossier, and unused logo ideas". Same SHA as `origin/main`. |
| Remote | `origin` is `github.com/jongurakuqi/bastion`. |
| CI | `.github/workflows/ci.yml` exists. Latest run on `main` (Actions run 53149597088) failed at lint. Type check passed. Later steps were skipped. |
| Guardrails | `docs/automation/GUARDRAILS.md` and `docs/automation/LEARNINGS.md` exist. LEARNINGS rejects turning automations on before guardrails, CI and a measured baseline exist. |
| Existing friction runner | `tools/metrics/friction.ts` times a few HTTP routes. Browser journeys are `"measured": false`. `tools/metrics/baseline.json` is `"status": "unmeasured"`. |
| Reports | `.gitignore` ignores `/reports/`. GUARDRAILS say metric output stays git-ignored. Prompt 40 asks for committed daily reports under `reports/YYYY-MM-DD/`. Those two rules conflict. See D4. |
| Playwright | Not in `package.json`. No browser harness for INP, layout shift, or dead clicks. |
| Account system | Present: sign-in, register redirect, reset, verify, passkey, MFA, account, security, privacy. Protected paths are listed in GUARDRAILS. |
| Sign-in gate | `/` is the public gate. `/sign-in` and `/register` redirect to `/`. `/dashboard`, `/console`, `/preparedness`, `/conclusions` and `/account/*` call `requireSignedIn`. `/systems` does not. |
| Dev routes | `/dev/camera-lab` and `/dev/live-data` return not found when `NODE_ENV === "production"`. `/dev/efficiency`, `/dev/interaction` and `/dev/systems` have no such guard. `/dev/touch` redirects to `/account/touch`. |

## 3. Places found on the real router

Generated from `src/app/**/page.tsx`, `src/proxy.ts`, `src/lib/gate/topics.ts`, and `src/lib/modes/console-mode.ts`. Not from memory. `tests/friction/routes.ts` could not be merged in, because it does not exist.

`PLACES.md` will be generated from this table after approval, then regenerated whenever the router or `tests/friction/routes.ts` changes.

| id | How to reach it | Mode | Sign-in | Notes |
| --- | --- | --- | --- | --- |
| landing | `/` | shared | no | Public gate. Signed-in users redirect to `/dashboard`. |
| sign-in | `/` ( `/sign-in` redirects here) | shared | no | Observe only. `needs-human`. |
| register | `/register` redirects to `/` | shared | no | Observe only. `needs-human`. |
| reset | `/reset` | shared | no | Observe only. `needs-human`. |
| verify | `/verify` | shared | no | Observe only. `needs-human`. Do not consume a real token. |
| not-me | `/not-me` | shared | no | Observe only. `needs-human`. |
| gate-about | `/about` | shared | no | From `GATE_TOPICS`. |
| gate-app | `/app` | shared | no | From `GATE_TOPICS`. |
| gate-scenarios | `/scenarios` | shared | no | From `GATE_TOPICS`. |
| gate-help | `/help` | shared | no | From `GATE_TOPICS`. |
| gate-terms | `/terms` | shared | no | From `GATE_TOPICS`. |
| gate-privacy | `/privacy` | shared | no | From `GATE_TOPICS`. |
| gate-cookies | `/cookies` | shared | no | From `GATE_TOPICS`. |
| gate-careers | `/careers` | shared | no | From `GATE_TOPICS`. |
| gate-press | `/press` | shared | no | From `GATE_TOPICS`. |
| gate-imprint | `/imprint` | shared | no | From `GATE_TOPICS`. |
| scenario-list | `/dashboard` | shared | yes | Command dashboard. |
| scenario-briefing | `/console?s=<id>&day=0` | simulation | yes | Briefing lives on the console. |
| simulation-run | `/console?s=<id>&mode=simulation` | simulation | yes | Observe only. Simulation stays frozen. |
| zoom-globe-city | same console URL, zoom in | simulation | yes | Camera path. Risk high if a later fixer touches it. |
| city-hologram | console, city band | simulation | yes | Observe only. |
| heatmap | console, Incidence heat layer | simulation | yes | Layer label is "Incidence heat" in `LayerRail.tsx`. |
| neural-view | `/systems` | shared | no on this route | Page title "System network". Copy says it is not a neural network. |
| mode-toggle | console, Satellite / Simulation switch | shared | yes | Both directions. Product name today is Satellite. |
| satellite-console | `/console?mode=satellite` | satellite | yes, except local non-production | Closest existing stand-in for the prompt's Hyperion mode. Not the same product. |
| account-home | `/account` | shared | yes | Observe only. |
| account-operator | `/account/operator` | shared | yes | Observe only. |
| account-security | `/account/security` | shared | yes | Observe only. `needs-human`. |
| account-privacy | `/account/privacy` | shared | yes | Observe only. `needs-human`. Export and deletion stay untouched. |
| account-touch | `/account/touch` | shared | yes | |
| conclusions | `/conclusions` | shared | yes | CIC board. |
| preparedness | `/preparedness` | simulation | yes | |
| sources | `/sources` | shared | unknown | Route not found. List under Places to add only after a route exists. |
| hyperion-search | not on the router | hyperion | unknown | Not built on `main`. |
| hyperion-place | not on the router | hyperion | unknown | Not built on `main`. |
| hyperion-ship | not on the router | hyperion | unknown | Not built on `main`. |
| phone-390 | every signed-out and signed-in place above | both | varies | Same places, 390 px width. |
| error-empty | unknown scenario id, empty dashboard filters, missing verify token | shared | varies | |
| offline-slow | same places, offline and Fast 4G | both | varies | Phone profile in METHOD.md. |
| not-found | a path with no page, for example `/this-place-does-not-exist` | shared | no | No `not-found.tsx` in `src/app`. |
| dev-efficiency | `/dev/efficiency` | shared | no guard found | Candidate for Places to add. |
| dev-interaction | `/dev/interaction` | shared | no guard found | Candidate for Places to add. |
| dev-systems | `/dev/systems` | shared | no guard found | Candidate for Places to add. |

Required Prompt 40 places that cannot be visited on `main` today: Hyperion search, Hyperion place summary, ship summary, `/sources`. They stay in the inventory as missing, with that reason. They are not invented.

## 4. What gets written after approval

Only after you approve this plan, and only after a staging host with fake data exists:

1. `docs/automation/friction-summary/PLACES.md` from the router and from `tests/friction/routes.ts` if that file then exists.
2. `docs/automation/friction-summary/METHOD.md` with the measurement list in Prompt 40 section 3.
3. `docs/automation/friction-summary/RUBRIC.md` with the ranking in Prompt 40 section 4.
4. `docs/automation/friction-summary/REPORT-TEMPLATE.md` with the one-page format in Prompt 40 section 5.
5. `docs/automation/friction-summary/baseline.json` from the first staging run. Until that run, every key is `"measured": false` with a reason. A missing number is never written as zero.
6. `docs/automation/friction-summary/README.md`, 10 lines: what this is, how to pause it, where reports land.
7. A CI check that fails if a pull request from this automation touches anything outside `reports/` and `docs/automation/friction-summary/`.

Nothing else. No product code. No weekly roll-up until the daily report is trusted.

The first baseline run happens only on staging, with the test account, after the files above exist. That run writes the measured `baseline.json` in its own pull request for you to review.

## 5. Decisions

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Approve this plan, or change it | Approve only after D2 is answered. Nothing in section 4 starts until you do. |
| D2 | Staging | Create a staging host with fake data, separate from the two production URLs above. Put the staging URL in Cursor automation secrets. If you already have a staging URL, name it. Until then this automation stays stopped. |
| D3 | Prompt 36 | Land `tests/friction/routes.ts` and the Playwright robot before the first daily run, or allow `PLACES.md` to be generated from the router alone until that file exists. Recommendation: wait for Prompt 36 if you want the daily report to reuse robot ids. |
| D4 | Where reports live | GUARDRAILS git-ignore `reports/`. Prompt 40 commits them. Recommendation: keep daily reports on the `reports/friction-YYYY-MM-DD` branch and in the pull request, and add a gitignore exception for `reports/**/friction-summary.md`, `friction-summary.json` and `evidence/`. Do not commit other metric dumps. |
| D5 | Mode names | Use the names on screen today: Simulation and Satellite. Treat Hyperion checks as not measured until a Hyperion mode exists on the branch the staging host runs. Do not rename Satellite in this setup. |
| D6 | Brand source | Use `src/lib/brand.ts` until `src/copy/brand.ts` exists. |
| D7 | Test account | You create the staging user and the seeded scenario, or you tell me the staging URL and confirm fake data, then I create them on staging only. Secrets stay in Cursor automation secrets. Nothing goes in git. |
| D8 | This automation's schedule | Pause the current 08:00 UTC run until Part A files exist and staging answers. Then set cron `12 4 * * *`, after the 03:17 UTC robot. |
| D9 | `main` protection | Turn on required review and the CI check from section 4 item 7. `main` is unprotected today. |
| D10 | Weekly roll-up | Not before the daily report is trusted. |

## 6. What this run did not do

- Did not write the seven setup files.
- Did not write `baseline.json`.
- Did not open staging, because none was found.
- Did not sign in to production.
- Did not create a user.
- Did not measure speed or friction.
- Did not write a daily report. A report without measurements would invent numbers.

## 7. What is still needed from you

1. Answer D2: staging URL, or confirm that none exists and that you will create one.
2. Approve or edit D1 to D10.
3. Pause this automation until those answers land, so the next 08:00 UTC run does not repeat this stop against production.
