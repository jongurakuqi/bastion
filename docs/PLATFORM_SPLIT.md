# Stellar — Dual Platform Architecture

**HARD RULE:** Maritime and ICBM are completely separate on **Cursor Origin** and **Vercel**. Shared local git history is for convenience only — never mix deploys.

| Product | Local branch | Cursor Origin | Vercel |
|---------|--------------|---------------|--------|
| **Stellar Maritime** | `maritime` | [`stellar-1/stellar-maritime`](https://cursor.com/codebase/stellar-1/stellar-maritime) | Existing **`stellar`** only → [live](https://stellar-jongurakuqis-projects.vercel.app/) |
| **Stellar Strategic Forces** | `main` | [`stellar-1/stellar-strategic-forces`](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) | **NEW** project only (`stellar-strategic` / `stellar-wargame`) |

Operator guide: [ORIGIN_HOSTING.md](./ORIGIN_HOSTING.md)

They share ancestry (UI language, MapLibre patterns, C2 HUD chrome) but **must not be mixed in one deploy**.

---

## 1. Maritime — frozen production snapshot

- **Commit frozen at:** `2b4b1c0` — *Fix vessel layer paint typing for production build.*
- **Contents:** full console (`/console`), AIS/vessels, chokepoints, ports, OFAC, satellites, country dossiers, GlobeView, etc.
- **Worktree:** `git worktree` checkout of branch `maritime` at `../stellar-maritime`
- **Origin home:** `stellar-1/stellar-maritime` only
- **Do not delete this branch.** It is the source of truth for the maritime product.

### Preserve / redeploy maritime on Vercel

1. In Vercel → existing project **`stellar`** (`prj_fSF1As7hg27BqJTM4EnlpcpOwrwn`)
2. Connect **`stellar-maritime`** (Origin) — **not** strategic-forces
3. Production Branch = `main` of that maritime repo
4. Keep env vars from the maritime stack (AIS, Axiom, OFAC, etc.)
5. Redeploy — the public maritime URL stays the maritime product
6. **Never** point this project at ICBM `main`
---

## 2. Strategic Forces (ICBM) — active development on `main`

### Latest scope (Aug 2026)

**Product name:** Stellar — Strategic Forces Simulator  
**Framing:** Unclassified strategic-stability / analytical wargame (not operational targeting)

#### In scope
- Browser-native **ICBM / SLBM** ballistic trajectory simulation
- Open-source arsenal + launcher dataset (FAS / SIPRI / IISS-class public sources)
- Deterministic sim clock with time scaling
- Nation-colored arcs: **USA blue**, **Russia red**, others flag-aligned
- **2D (mercator chart) / 3D (globe)** projection toggle (maritime pattern)
- Street-detail basemap at high zoom (`CARTO dark_nolabels` + restrained country labels)
- HUD: time control, launcher / missile inspectors, scenario picker, status bar
- Combinatorial sandbox launches (hundreds of launcher × missile × aim combinations)
- Epistemic disclaimers in UI and docs

#### Out of scope / removed from this branch
- Trade routes, OFAC UI, live ships, major ports board, chokepoint corridors
- Maritime API routes and vessel/port/chokepoint lib code (live only on `maritime`)

#### Explicit non-goals
- Live SSBN tracks (not publicly available — use notional patrol zones only)
- Classified performance data / Restricted Data
- Marketing as a Pentagon targeting system

#### UI lineage from maritime
- Dark C2 console aesthetic, mono HUD typography
- MapLibre imperative `setData` update pattern
- 2D/3D mode switch
- Side panels + bottom status bar composition

---

## 3. Git layout

```
sovereign-oracle/          ← main = ICBM (this checkout)
stellar-maritime/          ← worktree = maritime branch (full old app)
```

```bash
export PATH="…/node_modules/dugite/git/bin:$PATH"   # if Xcode CLT missing
export GIT_EXEC_PATH="…/node_modules/dugite/git/libexec/git-core"

git branch -v
# * main      <icbm commits>
#   maritime  2b4b1c0  (frozen maritime)
```

---

## 4. Vercel — two environments (required)

| Vercel project | Git branch | Suggested name | Notes |
|----------------|------------|----------------|-------|
| Existing `stellar` | `maritime` | keep as-is | Preserves live maritime demo |
| **New** project | `main` | `stellar-strategic` or `stellar-wargame` | ICBM platform; separate env vars |

Do **not** point both projects at the same branch.

Env for ICBM: typically none required for core sim (MapLibre + public tiles).  
Env for maritime: AIS / Axiom / news / OFAC keys as before (see `.env.local.example` on `maritime`).

---

## 5. Cursor Origin hosting (primary)

Codebase owner: **`stellar-1`**

| Product | Origin repo | URL |
|---------|-------------|-----|
| Maritime | `stellar-1/stellar-maritime` | https://cursor.com/codebase/stellar-1/stellar-maritime |
| ICBM Strategic Forces | `stellar-1/stellar-strategic-forces` | https://cursor.com/codebase/stellar-1/stellar-strategic-forces |

Full operator steps: [ORIGIN_HOSTING.md](./ORIGIN_HOSTING.md)

```bash
# remotes (shared .git)
git remote add origin-maritime https://origin.cursor.com/stellar-1/stellar-maritime.git
git remote add origin-icbm https://origin.cursor.com/stellar-1/stellar-strategic-forces.git
git push -u origin-maritime maritime:main
git push -u origin-icbm main:main
```

## 5b. GitHub (optional mirror)

1. `gh auth login` (or set `GH_TOKEN`)
2. Remote: `https://github.com/JonGurakuqi/Sovereign-Oracle-Platform.git`
3. Push both branches; optionally **Sync from GitHub** into Origin instead of dual remotes.

---

## 6. Reference

- Maritime live demo: https://stellar-jongurakuqis-projects.vercel.app/
- Example deep-link: `?lat=54.3028&lon=22.2830&zoom=1.91`
- ICBM local: `npm run dev` → http://localhost:3000/
