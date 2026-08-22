# Stellar — Dual Platform Architecture

**HARD RULE:** Maritime and ICBM are completely separate on **Cursor Origin** and **Vercel**. Shared local git history is for convenience only — never mix deploys.

| Product | Local branch | Cursor Origin | Vercel |
|---------|--------------|---------------|--------|
| **Stellar Maritime** | `maritime` | [`stellar-1/stellar-maritime`](https://cursor.com/codebase/stellar-1/stellar-maritime) | Existing **`stellar`** only → [live](https://stellar-jongurakuqis-projects.vercel.app/) |
| **Bastion (Preparedness)** | `main` | [`stellar-1/stellar-strategic-forces`](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) | **NEW** project only (never existing `stellar` maritime) |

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

## 2. Bastion — Pandemic Preparedness (Environment B) — active on `main`

### Latest scope (Aug 2026)

**Product name:** Bastion — Pandemic Preparedness Console  
**Framing:** Civilian epidemic education & policy drills (not bioweapon / warfare)

See [SCOPE_STRATEGIC_FORCES.md](./SCOPE_STRATEGIC_FORCES.md) for current in/out of scope.
The former ICBM / Strategic Forces framing has been removed from this product.

#### In scope
- SEIR-lite multi-region epidemic drills + pathogen catalog
- Clustered global hospital sample + surge stress markers
- WHO / GHO–aligned curated context themes
- MCM logistics, policy levers, scenario picker
- **2D / 3D** MapLibre C2 chrome parity with Maritime

#### Out of scope / removed from this branch
- Trade routes, OFAC UI, live ships, major ports board, chokepoint corridors
- Maritime API routes and vessel/port/chokepoint lib code (live only on `maritime`)
- ICBM / nuclear / WMD domain (removed)
- Bioweapon framing, weaponization, attack planning

#### Explicit non-goals
- Clinical decision support or official public-health authority claims
- Literal complete coverage of every hospital on Earth
- Live GHO OData in-browser (static WHO-aligned seed instead)

#### UI lineage from maritime
- Dark C2 console aesthetic, mono HUD typography
- MapLibre imperative `setData` update pattern
- 2D/3D mode switch
- Side panels + bottom status bar composition
- Layer rail + adjacent PathogenTable glass panel

---

## 3. Git layout

```
sovereign-oracle/          ← main = Bastion preparedness (this checkout)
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
