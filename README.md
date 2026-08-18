# Stellar — Strategic Forces Simulator

Unclassified **ICBM / nuclear ballistic** simulation platform for strategic-stability analysis and education.

Built on the UI language, MapLibre patterns, and C2 HUD of the original **Stellar Maritime** console — now a separate product line.

| | |
|--|--|
| **This branch (`main`)** | ICBM Strategic Forces Simulator |
| **Branch `maritime`** | Frozen maritime / supply-chain console |
| **Cursor Origin (maritime)** | [stellar-1/stellar-maritime](https://cursor.com/codebase/stellar-1/stellar-maritime) |
| **Cursor Origin (ICBM)** | [stellar-1/stellar-strategic-forces](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) |
| **Dual-platform guide** | [docs/PLATFORM_SPLIT.md](./docs/PLATFORM_SPLIT.md) · [docs/ORIGIN_HOSTING.md](./docs/ORIGIN_HOSTING.md) |
| **Maritime live** | [stellar-jongurakuqis-projects.vercel.app](https://stellar-jongurakuqis-projects.vercel.app/) |

---

## Latest scope

- Deterministic simulation clock + time scaling
- Open-source ICBM/SLBM arsenal & launcher locations
- Ballistic trajectories on MapLibre (plans, trails, heads, MIRV, impacts)
- Nation colors: USA blue · Russia red · flag-aligned peers
- **2D / 3D** projection toggle
- High-zoom street-detail basemap (label-light C2 style)
- Scenario sandbox with combinatorial launches
- Explicit unclassified / non-targeting framing

Maritime features (ships, ports, chokepoints, OFAC, trade routes) live **only** on branch `maritime`.

---

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If macOS `git` fails with `xcode-select`, use the bundled dugite binary (see `scripts/push-to-github.sh`) or install Xcode CLT.

---

## Documentation

| Doc | Purpose |
|-----|---------|
| [docs/PLATFORM_SPLIT.md](./docs/PLATFORM_SPLIT.md) | **Maritime vs ICBM**, Git branches, Vercel envs |
| [docs/GITHUB_SETUP.md](./docs/GITHUB_SETUP.md) | Publishing to GitHub |
| [docs/SCOPE_STRATEGIC_FORCES.md](./docs/SCOPE_STRATEGIC_FORCES.md) | Detailed ICBM product scope |

---

## Disclaimer

Open-source analytical model. Parameters from public sources. Illustrative aim points. **Not** a war plan, targeting system, or source of classified information.
