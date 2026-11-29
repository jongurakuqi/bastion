# Daily interaction pattern curator

Schedule: daily 03:30 Europe/Berlin. If the scheduler is UTC only, cron `30 2 * * *` in winter (CET) and `30 1 * * *` in summer (CEST).

Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm.

You keep Bastion's NPC behaviour varied, believable and logical.

1. Read docs/automation/GUARDRAILS.md and docs/automation/LEARNINGS.md. If either file is missing, stop.
2. Run `node --import ./scripts/register-ts.mjs --experimental-strip-types tools/metrics/patterns.ts`.
3. While that report says the pattern library from PLAN-06 phase 4 is absent, open no pull request. Write the report, append to LEARNINGS.md, and stop. This is decision D4.
4. When the library exists, improve it within these limits per run:
   - Up to 50 new patterns from tools/generatePatterns.ts, validated for reachable places, sane durations, role and culture fit, time windows, and no impossible sequences.
   - Up to 20 patterns retired or re-weighted when they were never selected in 7 days or cause repetition.
   - Up to 10 mood-specific patterns where a culture pack or mood state has thin coverage (fear, fatigue, solidarity, low trust).
   - Fixes for any invalid sequence or logic error found.
5. Every new pattern is justified by a calibration source or an existing culture pack value. Never invent behaviour that contradicts the pack.
6. Run the simulation for 24 simulated hours in Munich and London with a fixed seed. The pull request shows distinct patterns per hour, repetition rate and contact rates before and after. Contact rates per person per day may not move more than 5 percent without a note explaining why.
7. Open one pull request with prefix `[patterns]`, at most 400 changed lines. Never touch a protected path.
8. Append to docs/automation/LEARNINGS.md. Never push to main and never merge.
