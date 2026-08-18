# Hosting on Cursor Origin + dual Vercel

**Updated:** 2026-08-18

This document is the operator guide for hosting **both** Stellar products on **Cursor Origin**, with **separate Vercel environments**.

Maritime live reference:  
https://stellar-jongurakuqis-projects.vercel.app/?lat=54.3028&lon=22.2830&zoom=1.91

---

## Products

| Product | Local path | Git branch (shared history) | Intended Origin repo | Vercel |
|---------|------------|-----------------------------|----------------------|--------|
| **Stellar Maritime** — supply-chain / AIS / chokepoints / ports | `~/Projects/stellar-maritime` | `maritime` | **`stellar-1/stellar-maritime`** | Existing project **`stellar`** — Production Branch = `maritime` |
| **Stellar Strategic Forces** — ICBM / nuclear ballistic sim | `~/Projects/sovereign-oracle` | `main` | **`stellar-1/stellar-strategic-forces`** | **New** project e.g. `stellar-strategic` — Production Branch = `main` |

They share UI language (dark C2, MapLibre, 2D/3D) but **must not share one Vercel production branch**.

---

## Cursor Origin (required for this hosting plan)

Origin is Cursor’s git forge ([cursor.com/codebase](https://cursor.com/codebase)).

### One-time setup

```bash
curl -fsSL https://downloads.cursor.com/origin/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
origin auth login    # browser login with Cursor account (Pro+)
origin --version
```

### Create + push (Origin-hosted)

```bash
# remotes (already created under codebase owner stellar-1)
cd ~/Projects/sovereign-oracle
git remote add origin-maritime https://origin.cursor.com/stellar-1/stellar-maritime.git
git remote add origin-icbm https://origin.cursor.com/stellar-1/stellar-strategic-forces.git

git push -u origin-maritime maritime:main
git push -u origin-icbm main:main
```

Browse:  
- https://cursor.com/codebase/stellar-1/stellar-maritime  
- https://cursor.com/codebase/stellar-1/stellar-strategic-forces

### Alternative: GitHub source of truth + Origin mirror

1. Push both branches to GitHub (`Sovereign-Oracle-Platform` or separate repos)
2. At [cursor.com/codebase](https://cursor.com/codebase) → **Sync from GitHub**
3. Origin becomes a live mirror; GitHub stays source of truth for synced repos

---

## Vercel — two environments

### A. Maritime (keep live URL)

1. Vercel project **`stellar`** (`prj_fSF1As7hg27BqJTM4EnlpcpOwrwn`)
2. Connect GitHub **or** Origin remote for maritime
3. **Production Branch = `maritime`** (or `main` of `stellar-maritime` repo)
4. Env: AIS / Axiom / OFAC / news keys as in maritime `.env.local.example`
5. Confirm: https://stellar-jongurakuqis-projects.vercel.app/

### B. ICBM Strategic Forces (new)

1. Vercel → **Add New Project** → import `stellar-strategic-forces`
2. Framework: Next.js
3. Production Branch = `main`
4. Usually no maritime API keys required for core sim
5. Suggested name: `stellar-strategic` or `stellar-wargame`

---

## Latest ICBM scope (summary)

See [SCOPE_STRATEGIC_FORCES.md](./SCOPE_STRATEGIC_FORCES.md).

- Unclassified ICBM/SLBM trajectory wargame
- USA blue / Russia red / flag-aligned peers
- 2D/3D MapLibre projection toggle
- Open-source arsenal + launchers; combinatorial sandbox
- Street-detail basemap; restrained country labels
- Explicit non-targeting / open-source framing
- Maritime surface removed from `main` (lives only on `maritime` / `stellar-maritime`)

---

## Local status checklist

- [x] Maritime frozen on branch `maritime` + worktree `stellar-maritime`
- [x] ICBM pivot committed on `main`
- [x] iCloud archive: `iCloud Drive/Stellar-Software-Archive`
- [x] Origin CLI installed (`~/.local/bin/origin`)
- [x] `origin auth login` completed (`jgurakuqi@uet.edu.al`)
- [x] Origin repos created (`stellar-1/stellar-maritime`, `stellar-1/stellar-strategic-forces`)
- [x] Origin remotes pushed (`stellar-maritime` + `stellar-strategic-forces`)
- [ ] Vercel production branch for maritime locked to maritime
- [ ] New Vercel project for ICBM

---

## Why two Origin repos (recommended)

| Approach | Pros |
|----------|------|
| **Two Origin repos** (`stellar-maritime` + `stellar-strategic-forces`) | Clean Vercel imports; clear “whole code section” for maritime; no accidental deploy mix |
| One repo, two branches | Simpler history; harder for separate Vercel + Origin UX |

This project standardizes on **two Origin repos**.
