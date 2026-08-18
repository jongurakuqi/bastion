# Hosting on Cursor Origin + dual Vercel

**Updated:** 2026-08-18  

**HARD RULE:** Maritime and ICBM are **completely separate products**. Never deploy ICBM from the maritime Vercel project. Never push ICBM commits into `stellar-maritime`. Never point the live maritime URL at `stellar-strategic-forces`.

Maritime live reference:  
https://stellar-jongurakuqis-projects.vercel.app/?lat=54.3028&lon=22.2830&zoom=1.91

---

## Products (isolated)

| Product | Local path | Local branch | **Cursor Origin (only home)** | **Vercel (only home)** |
|---------|------------|--------------|-------------------------------|-------------------------|
| **Stellar Maritime** | `~/Projects/stellar-maritime` | `maritime` | [`stellar-1/stellar-maritime`](https://cursor.com/codebase/stellar-1/stellar-maritime) | Existing project **`stellar`** (`prj_fSF1As7hg27BqJTM4EnlpcpOwrwn`) |
| **Stellar Strategic Forces (ICBM)** | `~/Projects/sovereign-oracle` | `main` | [`stellar-1/stellar-strategic-forces`](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) | **NEW** project (suggested names: `stellar-strategic` or `stellar-wargame`) |

They may share UI *patterns* (dark C2, MapLibre, 2D/3D). They **must not** share Origin repos or Vercel production projects.

---

## Cursor Origin

Codebase owner: **`stellar-1`**

| Repo | Contents | Browse |
|------|----------|--------|
| `stellar-1/stellar-maritime` | Full maritime / supply-chain console only | https://cursor.com/codebase/stellar-1/stellar-maritime |
| `stellar-1/stellar-strategic-forces` | ICBM Strategic Forces Simulator only | https://cursor.com/codebase/stellar-1/stellar-strategic-forces |

### Remotes (already configured)

```bash
# GitHub (optional / legacy)
origin            → https://github.com/JonGurakuqi/Sovereign-Oracle-Platform.git

# Cursor Origin (authoritative product homes)
origin-maritime   → https://origin.cursor.com/stellar-1/stellar-maritime.git
origin-icbm       → https://origin.cursor.com/stellar-1/stellar-strategic-forces.git
```

```bash
# Push maritime ONLY to maritime Origin
git push origin-maritime maritime:main

# Push ICBM ONLY to strategic-forces Origin
git push origin-icbm main:main
```

---

## Vercel — two projects (mandatory)

### A. Maritime only (keep live URL)

1. Open Vercel project **`stellar`**
2. Connect **`stellar-1/stellar-maritime`** (or GitHub mirror of that code) — **not** strategic-forces
3. **Production Branch = `main`** of `stellar-maritime` (or local branch name `maritime` if still monorepo-mirrored)
4. Env vars: AIS / Axiom / OFAC / news — maritime stack only
5. Confirm deploy still serves: https://stellar-jongurakuqis-projects.vercel.app/
6. **Do not** change this project’s root directory or branch to ICBM `main`

### B. ICBM only (new project)

1. Vercel → **Add New Project**
2. Import **`stellar-strategic-forces`** only (Origin or synced GitHub)
3. Framework preset: **Next.js**
4. Production Branch: **`main`**
5. Project name suggestion: **`stellar-strategic`** or **`stellar-wargame`**
6. Env: core sim needs no maritime API keys
7. Deploy → get a **new** `*.vercel.app` URL (separate from maritime)

### Forbidden

- ❌ One Vercel project with two production branches for both products  
- ❌ Pointing `stellar` (maritime) Production to ICBM `main`  
- ❌ Importing `stellar-strategic-forces` into the existing maritime Vercel project  
- ❌ Pushing ICBM tree into `stellar-1/stellar-maritime`

---

## Latest ICBM scope

See [SCOPE_STRATEGIC_FORCES.md](./SCOPE_STRATEGIC_FORCES.md).

- Unclassified ICBM/SLBM trajectory wargame (strategic-stability / education)
- USA blue / Russia red / flag-aligned peers
- 2D/3D MapLibre toggle; street-detail basemap; restrained labels
- Open-source arsenal + launchers; combinatorial sandbox
- Maritime UI (ships, ports, chokepoints, OFAC, trade routes) **removed from ICBM `main`**

---

## Checklist

- [x] Maritime frozen + worktree `stellar-maritime`
- [x] ICBM on local `main`
- [x] iCloud: `Stellar-Software-Archive`
- [x] Origin CLI + auth
- [x] Origin repos created & pushed (separated)
- [x] No maritime branch on `stellar-strategic-forces`
- [ ] Vercel `stellar` locked to maritime-only source
- [ ] New Vercel project created for ICBM-only source
