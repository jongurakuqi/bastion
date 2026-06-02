#!/usr/bin/env bash
set -euo pipefail

# Run from repo root after Xcode CLT is installed:
#   xcode-select --install
#
# Create an empty GitHub repo first (no README):
#   https://github.com/new  → name: sovereign-oracle

REPO_URL="${1:-https://github.com/jongurakuqi/sovereign-oracle.git}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! command -v git >/dev/null 2>&1; then
  echo "Git not found. Install Xcode Command Line Tools: xcode-select --install"
  exit 1
fi

if [ ! -d .git ]; then
  git init
fi

git add -A
git commit -m "Add Nexus filter console with CelesTrak satellites" || true
git branch -M main

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

git push -u origin main
echo "Done. Vercel will auto-deploy if this repo is connected."
