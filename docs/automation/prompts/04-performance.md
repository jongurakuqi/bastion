# Weekly performance and dependency care

Schedule: Sunday 05:00 Europe/Berlin. If the scheduler is UTC only, cron `0 4 * * 0` in winter (CET) and `0 3 * * 0` in summer (CEST).

Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm.

1. Read docs/automation/GUARDRAILS.md and docs/automation/LEARNINGS.md. If either file is missing, stop.
2. Measure frame time per altitude band, worker memory, bundle size and INP against the budgets in tools/metrics/baseline.json. A budget that is not measured is not a pass.
3. Propose at most two performance pull requests, prefix `[perf]`, at most 400 changed lines each, with before and after numbers. Behaviour changes go behind src/lib/flags.ts.
4. Dependency updates that fix a security advisory go in a separate pull request. Summarise the changelog. Never upgrade a major version without a written migration note in the pull request.
5. Do not weaken a performance budget to make the numbers pass. If a target cannot be met, open an issue.
6. Append to docs/automation/LEARNINGS.md. Never push to main and never merge. Never touch a protected path.
