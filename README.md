# Bastion — Pandemic Preparedness (Environment B)

Civilian **epidemic / pandemic preparedness** simulator.

Built on Maritime (Environment A) **console chrome parity** (header · layer rail · pathogen table · tool strip · slideouts · status bar) with pandemic domain content only — separate Origin + Vercel home.

| | |
|--|--|
| **This product (B)** | Bastion Pandemic Preparedness — [Origin](https://cursor.com/codebase/stellar-1/stellar-strategic-forces) |
| **Foundation (A)** | Stellar Maritime — [Origin](https://cursor.com/codebase/stellar-1/stellar-maritime) · [Live](https://stellar-jongurakuqis-projects.vercel.app/) |
| **Architecture** | [docs/DUAL_ENVIRONMENT.md](./docs/DUAL_ENVIRONMENT.md) |
| **Scope** | [docs/SCOPE_STRATEGIC_FORCES.md](./docs/SCOPE_STRATEGIC_FORCES.md) |

## Features

- SEIR-lite regional spread (educational) driven by a **pathogen catalog** (20 natural / historical disease profiles)
- **Global hospital sample** on the map (~3.8k points, MapLibre clustered) + scenario surge stress markers
- **WHO / GHO–aligned** curated context themes (static seed; see below)
- MCM logistics stock
- Policy levers + scenario drills
- 2D / 3D MapLibre C2 map

**Not** for bioweapon, warfare, or attack planning. ICBM/nuclear domain removed.

## Data sources

### Hospitals
Static GeoJSON at `public/data/hospitals.geojson` (regenerate with `node scripts/build-hospitals.mjs`).

This is a **best-effort metro-anchored global sample** for performant clustering — **not** a claim of every hospital on Earth. Prefer replacing with a filtered [healthsites.io](https://healthsites.io/) / OSM `amenity=hospital` extract (ODbL) when you need authoritative facility IDs.

### WHO / GHO
Curated teaching snapshots in `src/lib/preparedness/who-context.ts`, themed to WHO public materials and GHO indicator families. Live GHO OData (`https://ghoapi.azureedge.net/api`) needs no key but is awkward for browser CORS / payload size — we ship static attribution instead of a live feed.

### Pathogens
`src/lib/preparedness/pathogens.ts` — public-literature ballpark R₀ / CFR / SEIR defaults for education only. Historical profiles (e.g. smallpox, natural anthrax) are disease parameters only — no weaponization content.

```bash
npm install && npm run dev
```
