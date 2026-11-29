# Automation learnings

Agents read this before planning. Do not propose an idea that was rejected here. Append an entry after every run. Do not rewrite history.

Format:

```
## YYYY-MM-DD
- Tried:
- Merged:
- Rejected: (and why)
- Decided:
```

## 2026-11-27

- Tried: nothing automated yet. The guardrails, metric runners and CI workflow were added after PLAN-11 was approved. No pull request was opened, because the tree since 1 November 2026 is uncommitted and is a human commit (PLAN-11 D2).
- Merged: nothing.
- Rejected: turning the five automations on before guardrails, CI and a measured baseline exist. An agent would have no gate and no reference.
- Decided: D1 plan approved. D4 pattern curator is report-only until PLAN-06 phase 4. D5 errors come from a first-party log, not a new vendor; that log is not built yet, so the debug automation opens no pull request. D6 the Monday digest goes to jongurakuqi@gmail.com. D2, D3 and D7 stay with the human: land the tree, create the automations, enable Bugbot.
