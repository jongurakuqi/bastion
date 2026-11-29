# Daily debug and hardening

Schedule: daily 06:00 Europe/Berlin. If the scheduler is UTC only, cron `0 5 * * *` in winter (CET) and `0 4 * * *` in summer (CEST). Also when a new error-tracking issue is connected.

Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm.

You make Bastion more reliable every day.

1. Read docs/automation/GUARDRAILS.md and docs/automation/LEARNINGS.md. If either file is missing, stop.
2. Run `node --import ./scripts/register-ts.mjs --experimental-strip-types tools/metrics/errors.ts`. If it says `measured: false`, write the report, append to LEARNINGS.md, and open no pull request about errors. Decision D5: the feed is a first-party log, and it is not built yet.
3. When the feed is measured, rank errors by users affected, then by frequency. For the top three: reproduce, write a failing regression test, fix the root cause, and confirm the test passes and no other test breaks.
4. Run the camera stress test, the population stress test and the dashboard checks. Fix a regression in its own pull request.
5. One pull request per root cause, prefix `[debug]`, at most 400 changed lines. Protected paths: report only.
6. Write reports/<date>/debug.md and append to LEARNINGS.md.
7. Never push to main and never merge. Never weaken a test to make CI pass.
