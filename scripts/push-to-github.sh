#!/usr/bin/env bash
set -euo pipefail

# Push Sovereign Oracle to GitHub (works without Xcode CLT via dugite).
#
# 1. Create empty repo: https://github.com/new
#    Name: Sovereign-Oracle-Supply-Chain-ChokePoints
# 2. Authenticate once: gh auth login   OR   git credential / SSH key
# 3. Run: ./scripts/push-to-github.sh

REPO_URL="${1:-https://github.com/JonGurakuqi/Sovereign-Oracle-Supply-Chain-ChokePoints.git}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if command -v git >/dev/null 2>&1 && git --version >/dev/null 2>&1; then
  GIT=git
elif [ -x "$ROOT/node_modules/dugite/git/bin/git" ]; then
  GIT="$ROOT/node_modules/dugite/git/bin/git"
  export GIT_EXEC_PATH="$ROOT/node_modules/dugite/git/libexec/git-core"
  export PATH="$ROOT/node_modules/dugite/git/bin:$PATH"
else
  echo "Install git (xcode-select --install) or run: npm install dugite --no-save"
  exit 1
fi

if [ ! -d .git ]; then
  "$GIT" init
  "$GIT" branch -M main
fi

"$GIT" add -A
"$GIT" diff --cached --quiet || "$GIT" commit -m "Update Sovereign Oracle chokepoint console"
"$GIT" branch -M main

if "$GIT" remote get-url origin >/dev/null 2>&1; then
  "$GIT" remote set-url origin "$REPO_URL"
else
  "$GIT" remote add origin "$REPO_URL"
fi

"$GIT" push -u origin main
echo "Pushed to $REPO_URL"
echo "Connect the repo in Vercel for production deploy."
