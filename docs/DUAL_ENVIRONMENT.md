# Dual Environment Architecture

**Rule:** Two **Cursor Origin environments**. Never merge deploys. UI/pattern inheritance only — not a shared runtime.

```
┌─────────────────────────────────────┐
│  ENVIRONMENT A — Stellar Maritime   │
│  Origin: stellar-1/stellar-maritime │
│  Vercel: existing `stellar` project │
│  Live: stellar-*-projects.vercel.app│
│                                     │
│  = Foundation product               │
│  UI · MapLibre C2 · 2D/3D · HUD     │
│  Pattern inheritance source         │
└─────────────────┬───────────────────┘
                  │
                  │  inherit patterns only
                  │  (copy / re-implement)
                  ▼
┌─────────────────────────────────────┐
│  ENVIRONMENT B — ICBM Strategic     │
│  Origin: stellar-1/stellar-         │
│          strategic-forces           │
│  Vercel: NEW project (separate URL) │
│                                     │
│  = New product built on A’s craft   │
│  Same look & interaction grammar    │
│  Different domain (ballistic sim)   │
└─────────────────────────────────────┘
```

## What “built on top” means

| Inherit from Maritime (A) | Do **not** share |
|---------------------------|------------------|
| Dark C2 console aesthetic | Origin repository |
| MapLibre + imperative `setData` | Vercel project / URL |
| 2D / 3D projection toggle pattern | AIS / ports / OFAC / ships code |
| Side panels + time/status chrome | Maritime API routes |
| Dense monospace HUD language | Production branch of `stellar` |

ICBM is a **second software product** that reuses Maritime’s **UI and pattern-inheritance logic**, not a feature flag inside Maritime.

## Access

| Environment | Origin Codebase |
|-------------|-----------------|
| A Maritime | https://cursor.com/codebase/stellar-1/stellar-maritime |
| B ICBM | https://cursor.com/codebase/stellar-1/stellar-strategic-forces |

## Local worktrees

| Env | Path | Push remote |
|-----|------|-------------|
| A | `~/Projects/stellar-maritime` | `origin-maritime` → `main` |
| B | `~/Projects/sovereign-oracle` | `origin-icbm` → `main` |

See [ORIGIN_HOSTING.md](./ORIGIN_HOSTING.md) and [PATTERN_INHERITANCE.md](./PATTERN_INHERITANCE.md).
