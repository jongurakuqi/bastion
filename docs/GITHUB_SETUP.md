# Publishing Stellar to GitHub

Follow these steps to create a **new GitHub repository** and push this project (including [DEVELOPMENT_HISTORY.md](./DEVELOPMENT_HISTORY.md)).

## Prerequisites

1. **Node.js 20+** (see `.nvmrc`)
2. **Git** — on macOS, install Xcode Command Line Tools if needed:
   ```bash
   xcode-select --install
   ```
3. **GitHub CLI** (optional but recommended): [cli.github.com](https://cli.github.com/)
   ```bash
   gh auth login
   ```

## 1. Verify the app runs locally

```bash
cd stellar
npm install
cp .env.local.example .env.local   # optional API keys
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 2. Initialize git (if not already a repo)

```bash
git init
git branch -M main
```

Ensure secrets are **not** committed — `.gitignore` already excludes `.env*` and `node_modules/`.

## 3. Create the GitHub repository

### Option A — GitHub CLI (recommended)

```bash
git add .
git commit -m "$(cat <<'EOF'
Initial commit: Stellar global economic console.

Interactive 3D map with maritime chokepoints/ports, World Bank country
assessments, and open-data layers. Includes full development history docs.
EOF
)"

gh repo create stellar --public --source=. --remote=origin --push
```

Use a different name if `stellar` is taken:

```bash
gh repo create YOUR-USERNAME/stellar --public --source=. --remote=origin --push
```

### Option B — GitHub website

1. Go to [github.com/new](https://github.com/new)
2. Repository name: **stellar**
3. Public or Private — your choice
4. **Do not** add README/license (this repo already has them)
5. Create repository, then:

```bash
git add .
git commit -m "Initial commit: Stellar global economic console"
git remote add origin https://github.com/YOUR-USERNAME/stellar.git
git push -u origin main
```

## 4. Deploy to Vercel (optional)

1. [vercel.com/new](https://vercel.com/new) → Import the GitHub repo
2. Framework: **Next.js**
3. Add environment variables from `.env.local.example`
4. Deploy — README already references `stellar.vercel.app`

## 5. Repository documentation map

| File | Purpose |
|------|---------|
| [README.md](../README.md) | Product overview, features, env vars, deploy |
| [PROJECT.md](../PROJECT.md) | Architecture & API registry |
| [docs/DEVELOPMENT_HISTORY.md](./DEVELOPMENT_HISTORY.md) | **Full log of work completed in Cursor sessions** |
| [docs/GITHUB_SETUP.md](./GITHUB_SETUP.md) | This file |

## 6. Suggested repository description (GitHub)

**Name:** Stellar  
**Description:** Dark 3D global economic console — country assessments, maritime chokepoints, ports, and live open-data layers on MapLibre GL.

**Topics:** `nextjs` `maplibre` `maritime` `economics` `typescript`

---

If `git` or `gh` fails with `xcode-select` errors on Mac, install Command Line Tools first, then retry.
