# Stellar — Strategic Forces Simulator (Environment B)

Unclassified **ICBM / nuclear ballistic** simulation platform.

**This Origin environment is separate from Maritime.**  
It is built **on top of** Stellar Maritime’s UI and pattern-inheritance logic (C2 HUD, MapLibre, 2D/3D), not inside the maritime product.

| | |
|--|--|
| **This product (B)** | ICBM Strategic Forces — [Origin](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) |
| **Foundation (A)** | Stellar Maritime — [Origin](https://cursor.com/codebase/stellar-1/stellar-maritime) · [Live](https://stellar-jongurakuqis-projects.vercel.app/) |
| **Architecture** | [docs/DUAL_ENVIRONMENT.md](./docs/DUAL_ENVIRONMENT.md) |
| **What we inherit from A** | [docs/PATTERN_INHERITANCE.md](./docs/PATTERN_INHERITANCE.md) |
| **Hosting** | [docs/ORIGIN_HOSTING.md](./docs/ORIGIN_HOSTING.md) |
| **Scope** | [docs/SCOPE_STRATEGIC_FORCES.md](./docs/SCOPE_STRATEGIC_FORCES.md) |

---

## Latest scope

- Deterministic sim clock + time scaling
- Open-source ICBM/SLBM arsenal & launchers
- Nation-colored arcs (USA blue · Russia red · flag-aligned peers)
- 2D / 3D MapLibre projection (pattern from A)
- Street-detail basemap; restrained labels
- Scenario sandbox; unclassified framing

Maritime domain (ships, ports, OFAC, chokepoints) lives **only** in Environment A.

---

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000/

---

## Disclaimer

Open-source analytical model. Illustrative aim points. **Not** a war plan or targeting system.
