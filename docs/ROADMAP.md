# Bastion roadmap - Prompts 06 to 09

Status: PROPOSED, awaiting approval. No application code has been changed.
Audit date: 27 November 2026.

This file ties together the six specification documents supplied on 27 November 2026 and the four plans written from them. Each prompt asks for an audit, a plan and a halt before any code. This is that halt.

## 1. What was supplied

| File | What it is | Plan |
| --- | --- | --- |
| `NPC - Interaction Patterns (1).pdf` | Build prompt 06: calibration packs, identity generation, collective behaviour, synthetic media, interface and spatial integrity | [PLAN-06.md](./PLAN-06.md) |
| `Bastion _ Account Settings.pdf` | Build prompt 07: account security baseline | [PLAN-07.md](./PLAN-07.md) |
| `Bastion_Account_Settings.pdf` | Interface specification for prompt 07, 11 screens, dark and light | [PLAN-07.md](./PLAN-07.md) section 7 |
| `Bastion_Command_Dashboard.pdf` | Interface specification for the entry screen, 9 states | [PLAN-08.md](./PLAN-08.md) |
| `Frictionless_Auth_Bastion.pdf` | Build prompt 09: frictionless identity. Image-only PDF, read from rendered pages | [PLAN-09.md](./PLAN-09.md) |
| `Bastion_Screenshots_Jon_Gurakuqi.pdf` | 13 screenshots of the console as it runs today. Used as evidence of current behaviour, mainly for prompt 06 capability 5 | [PLAN-06.md](./PLAN-06.md) section 2.3 |

Not supplied, and needed:

- Prompt 05. Prompt 06 says it "established exact population accounting, three simulation tiers with lossless promotion and demotion, the interaction pattern grammar, personas, the novelty engine and contact events". Its text is not in the repository and most of what it describes is not in the code (section 2).
- Prompt 08 ("entry flow"). Prompt 09 requires it in the repository context. PLAN-08 is written from the Command Dashboard interface specification only.

## 2. Where the repository stands (measured today)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| `npm run build` | Pass, 5 static routes (`/`, `/console`, `/preparedness`, icon, not-found) |
| `npx eslint` | Fail: 2 errors, 2 warnings (`prefer-const` in `src/lib/agents/model.ts` and `scripts/agents-utility-check.ts`) |
| Five check scripts in `scripts/` | All pass (agents model, utility, world, camera stress 500 ops, population stress) |
| `npm audit --omit=dev` | 8 findings: 2 critical (`next`, `maplibre-gl`), 5 high, 1 moderate |
| Test runner, CI | None. No `.github/`, no Vitest, Jest or Playwright config |
| Authentication, sessions, database, API routes, email | None. `src/app` has no `api` directory. The console at `/console` is public |
| Persistence | One `localStorage` key, `bastion.prefs.v1` (`src/lib/ui/prefs.ts`) |
| Hosting | Vercel project `bastionsimulationplatform`, static output, no region pinned, `vercel.app` subdomain only |
| Internationalisation, light theme | None. `colorScheme: "dark"` only, all copy inline |
| Version control | Last commit 1 November 2026. Most of `src/` was modified 18 to 22 November and is uncommitted. `git` is not installed on this machine (Xcode Command Line Tools missing) |

Size: 97 source files, about 22,000 lines of TypeScript, plus 6,325 lines in `src/app/globals.css`.

Findings that affect every plan:

1. **Four weeks of work are not under version control.** Nothing in this roadmap should start until that work is committed.
2. **Prompt 05 has not been built here.** There are zero matches for novelty, contact events or personas in `src/`, and no tier promotion or demotion. What exists is `src/lib/agents/` (traits, count-conserving split and merge, a needs-based activity choice, a shared world table) and `src/lib/hologram/patterns.ts`, which holds 1,000 day patterns that are parameter variations of one template.
3. **Runs are not reproducible.** Four `Math.random()` calls in simulation code (`src/lib/hologram/city-engine.ts`, `src/lib/preparedness/street-crowd.ts`), scenario start time taken from `new Date()` in `src/lib/preparedness/scenarios.ts`, no seed input, no run manifest. The dashboard Resume strip shows a seed, so this blocks PLAN-08 as well as PLAN-06.
4. **The security gate is already red.** Prompts 07 and 09 require zero high or critical findings. The `next` fix is a minor upgrade. The `maplibre-gl` fix is a major version, and ten files depend on it.
5. **Leftovers from an earlier product remain.** `PROJECT.md` and `docs/DEVELOPMENT_HISTORY.md` describe Stellar; four dependencies have no imports (`@anthropic-ai/sdk`, `react-globe.gl`, `satellite.js`, `three`). The five think-tank pages that used to ship here were removed on 27 November 2026 at the owner's request (moved to the macOS Trash, not yet committed).
6. **A custom domain is a precondition for identity work.** A passkey is bound to the domain it was created on, so passkeys created on the `vercel.app` address stop working after a move. DMARC with policy reject and HSTS preload also need a domain you control.
7. **`.cursor/rules/bastion.mdc` still names prompt 04 as the source of truth** and says to work one workstream at a time, with WS5 unfinished and WS3, WS4 and WS6 not started. That rule and this roadmap cannot both be followed as written.

## 3. Decisions that are yours

| # | Decision | Why it cannot be defaulted | Recommendation |
| --- | --- | --- | --- |
| D1 | Which track runs first: identity (07, 08, 09) or simulation (05, 06) | They are independent; it is a product priority | Identity first. It has all its inputs. The simulation track is blocked on prompt 05 |
| D2 | Supply prompt 05 and prompt 08, or confirm they should be reconstructed | I cannot plan against text I have not seen | Add both to `docs/` next to `bastion-prompt-04.md` |
| D3 | Where account data lives | Legal and cost judgement about EU processing | Start on Vercel pinned to Frankfurt with Postgres in Frankfurt, written so a move to an EU-only host is a deploy change. See PLAN-07 section 4, ADR-001 |
| D4 | Identity component: library stack, Ory Kratos, Keycloak or a managed provider | Trade-off between control, operations and audit evidence | Library stack. See PLAN-07 section 4, ADR-002 |
| D5 | The custom domain name | Yours to register | Decide before PLAN-07 phase 2 |
| D6 | Organisation account register (prompt 09 section 5.2) | Prompt 07 puts organisations out of scope; 5.2 needs them | Defer 5.2 until an organisations prompt exists; build personal exports now |
| D7 | Historical scenarios | The dashboard shows nine real outbreaks marked "Confirmed". The current catalogue and README say no scenario is a historical outbreak | Accept, on the condition that every parameter carries a published source. See PLAN-08 section 5 |
| D8 | The score | "Original, licensed briefing-room score" must be commissioned or licensed. I can build the sound engine, not the music | You source the audio; the engine ships with silence until then |
| D9 | Remove the Stellar documents (`PROJECT.md`, `docs/DEVELOPMENT_HISTORY.md`) | Deleting your files | Remove, after the commit in phase 0. The think-tank pages are already removed |
| D10 | What happens to prompt 04 workstreams WS3 to WS6, and update the Cursor rule | The rule is yours | State the order; I will update the rule to match |

## 4. Sequence

Phase 0 is shared and comes first whatever the answer to D1.

**Phase 0 - Foundation** (estimate 3 to 4 working days)

1. Install Xcode Command Line Tools, commit the current tree. Your action; I can write the commit once `git` exists.
2. Test runner (Vitest) wrapping the five existing check scripts, Playwright for browser tests.
3. CI: type check, lint, tests, dependency audit with a failing threshold, secret scan.
4. Lint to zero errors. `next` upgraded to the patched release. `maplibre-gl` major upgrade assessed on a branch against the camera stress test.
5. Remove unused dependencies and, if D9 is yes, the Stellar documents.
6. Seeded random source and run manifest, replacing the four `Math.random()` calls and the wall-clock start time.

**Identity track** (estimate 58 to 80 working days)

| Order | Plan | Phases | Estimate |
| --- | --- | --- | --- |
| 1 | PLAN-07 account security baseline | 6 | 24 to 34 days |
| 2 | PLAN-08 command dashboard | 5 | 12 to 16 days |
| 3 | PLAN-09 frictionless identity | 6 | 22 to 30 days |

PLAN-08 can start after PLAN-07 phase 2, because Saved, Recent and Resume need an account to belong to.

**Simulation track** (estimate 40 to 56 working days, after prompt 05)

| Order | Plan | Phases | Estimate |
| --- | --- | --- | --- |
| 1 | Prompt 04 remainder and prompt 05 | - | Not estimated: prompt 05 text missing |
| 2 | PLAN-06 interaction patterns | 6 | 40 to 56 days |

Estimates are working days of build, not calendar time, and exclude your review at each halt. They are estimates, not measurements, and will be restated after each phase with actuals.

## 5. The frictionless rule, applied to everything

You asked for all of this to be done on the frictionless basis. Prompt 09 defines six principles. This is how each one becomes an acceptance check in every plan, not only in the identity work.

| Principle | Account (07, 09) | Dashboard (08) | Simulation (06) |
| --- | --- | --- | --- |
| Remember, do not ask twice | Last sign-in method, theme, region, language | Tab, filters, selection, globe position, sound levels | Pinned cards, panel layout, media language toggle |
| Recognise, do not re-type | Passkey autofill, one-time-code autofill, password manager attributes | Search with `/`, deep links | "Ask the map" keeps its last queries |
| Undo over confirm | 10-second undo on reversible actions | Removing a saved scenario | "Reopen last" for an auto-closed card |
| Optimistic and instant | Response within 100 ms, reconcile after | Hover preview without queued globe flights | Interface never blocks camera motion |
| Never lose work | Drafts survive session expiry | Resume strip, state in the address | Run manifest and autosave |
| Friction only when it buys security | One step-up window of 5 minutes | No sign-in wall on the public landing page | Not applicable |

Where a principle and a prompt 07 security rule disagree, the security rule wins and the conflict is recorded. Two are already known:

- Prompt 09 offers a 10-second undo on signing out another session. Prompt 07 says revocation takes effect on the next request. Proposed resolution: revoke at once, and let the same step-up-authenticated user reverse it within 10 seconds, with both events in the audit log.
- Prompt 07 removes the Preferences section. Prompt 09 asks for "Reset interface to defaults" in account settings. Proposed resolution: one action under Data and Privacy, no Preferences section.

## 6. What "done" will and will not mean

- Every phase ends with the report its prompt asks for, with the commands run and their output.
- Some acceptance criteria cannot be automated and need you: a passkey created on a Mac appearing on an iPhone through iCloud; opening an export in Excel and Numbers; the Microsoft 365 sync, which needs a test tenant.
- Prompt 07 says it itself: verified against standards and tested continuously is not the same as absolute. An independent penetration test is still required before real institutional data.
