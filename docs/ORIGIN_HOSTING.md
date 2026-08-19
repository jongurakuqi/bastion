# Hosting — two Origin environments (never mixed)

**Updated:** 2026-08-19

## The model (read this first)

1. **Environment A — Stellar Maritime** on Origin = the foundation software (UI + pattern inheritance source).  
2. **Environment B — ICBM Strategic Forces** on Origin = a **totally separate** software product that **reuses A’s UI/pattern logic**, not A’s codebase or deploy.

See [DUAL_ENVIRONMENT.md](./DUAL_ENVIRONMENT.md) and [PATTERN_INHERITANCE.md](./PATTERN_INHERITANCE.md).

Maritime live (A):  
https://stellar-jongurakuqis-projects.vercel.app/?lat=54.3028&lon=22.2830&zoom=1.91

---

## Origin (authoritative homes)

Codebase owner: **`stellar-1`**

| Environment | Origin repo | Browse |
|-------------|-------------|--------|
| **A Maritime** | `stellar-1/stellar-maritime` | https://cursor.com/codebase/stellar-1/stellar-maritime |
| **B ICBM** | `stellar-1/stellar-strategic-forces` | https://cursor.com/codebase/stellar-1/stellar-strategic-forces |

```bash
origin-maritime  → https://origin.cursor.com/stellar-1/stellar-maritime.git
origin-icbm      → https://origin.cursor.com/stellar-1/stellar-strategic-forces.git
```

Push only the matching product:

```bash
# Environment A
cd ~/Projects/stellar-maritime && git push origin-maritime HEAD:main

# Environment B
cd ~/Projects/sovereign-oracle && git push origin-icbm HEAD:main
```

**Forbidden:** pushing ICBM `main` into `stellar-maritime`, or maritime into `stellar-strategic-forces`.

---

## Vercel (two projects)

| Environment | Vercel project | Source | Notes |
|-------------|----------------|--------|-------|
| A Maritime | Existing **`stellar`** | Origin/Git `stellar-maritime` only | Keep current live URL |
| B ICBM | **New** `stellar-strategic` (or `stellar-wargame`) | Origin/Git `stellar-strategic-forces` only | New `*.vercel.app` |

**Forbidden:** one Vercel project serving both; swapping production branch between products.

---

## Checklist

- [x] Origin A = `stellar-maritime` (maritime only)
- [x] Origin B = `stellar-strategic-forces` (ICBM only)
- [x] Docs: foundation vs separate product + pattern inheritance
- [ ] Vercel A locked to maritime repo
- [ ] Vercel B created as **new** project for ICBM only
