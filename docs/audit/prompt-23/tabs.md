# Prompt 23, Phase 0: open tabs and in-app panels (C1, C4)

Status: IN PROGRESS. This file is written as the runs finish. A finding listed here has been
measured unless it says "code reading only".

- Scope: browser tabs and windows (C1, first list), in-app tabs and panels (C1, second list),
  the 3-tab test (C4), and the see-through building panel from the user's screenshot.
- Phase 0 changes no product code. Everything here was produced by the scripts under
  `tools/prompt-23/tabs/` against the unmodified build.
- Build under test: `next dev` (Turbopack) on `http://localhost:3000`, Next.js 16.2.6, React 19.
- Browser: the audit's own headless Chrome 159 (new headless) on CDP port 9402, profile
  `/tmp/p23-tabs-chrome`, Apple Silicon Mac.
- Account: a fresh `@example.test` account registered through the gate on a fresh, empty dev
  database (`BX_DATA_DIR=/tmp/bastion-p23-data`). The account has no run history.
- Every timing number in this file was **taken under load**: two other audit agents were
  measuring on the same Mac at the same time. Counts (loops, workers, keys, events) are not
  affected by load; times and frame rates are.

Rerun everything (rewrites the JSON, the screenshots and the tables' source data):

```
node --experimental-strip-types --no-warnings --import ./scripts/ts-ext.mjs tools/prompt-23/tabs/run.ts
```

## Findings

Findings are appended below as each run ends, then ranked by pain at the end of Phase 0.

