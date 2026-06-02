# Sovereign Oracle — Project Reference

> **One-file overview** of everything in this repository: features, data sources, APIs, architecture, and how to run it.  
> Live demo: [sovereign-oracle.vercel.app](https://sovereign-oracle.vercel.app)

---

## What it is

**Sovereign Oracle** is a dark tactical **3D global economic console**. Spin an interactive globe with a GDP growth heatmap, inspect nations and city hubs, open **Supernova Wisdom** dossiers (macro data + AI outlook), filter **real CelesTrak satellites** as 3D objects with live SGP4 propagation, and skim **Stellar Daily** headlines plus a **Markets Daily** ticker.

---

## Installed APIs (12 total)


| #   | API                  | Provider                               | Key required? | Default UI | Powers                                                                                                                    |
| --- | -------------------- | -------------------------------------- | ------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | World Bank Open Data | World Bank                             | No            | Yes        | GDP, inflation, debt, governance, population, **natural resource rents**, **rare earth / critical mineral trade proxies** |
| 2   | FRED                 | Federal Reserve (St. Louis)            | No            | Yes        | Fed funds rate, US 10Y yield                                                                                              |
| 3   | ECB Data Portal      | European Central Bank                  | No            | Yes        | ECB policy rates                                                                                                          |
| 4   | EIA Open Data        | U.S. Energy Information Administration | Yes (free)    | Yes        | WTI & Brent crude spot                                                                                                    |
| 5   | UN Comtrade          | United Nations                         | Optional      | Yes        | Top trading partners                                                                                                      |
| 6   | CelesTrak GP         | CelesTrak / NORAD TLE                  | No            | Yes        | Live satellite catalog + SGP4 orbits (Nexus layer)                                                                        |
| 7   | NASA Earth APIs      | NASA                                   | Optional      | No         | GIBS textures, EPIC, EONET natural events                                                                                 |
| 8   | Yahoo Finance Chart  | Yahoo                                  | No            | Yes        | Markets Daily ticker strip                                                                                                |
| 9   | Global RSS           | Reuters · BBC · FT · Economist         | No            | Yes        | Stellar Daily news brief                                                                                                  |
| 10  | adsb.lol             | adsb.lol                               | No            | No         | Live civilian aircraft (optional layer)                                                                                   |
| 11  | Anthropic Claude     | Anthropic                              | Optional      | Yes        | AI Supernova Wisdom analyst (heuristic fallback without key)                                                              |
| 12  | Economist API        | The Economist                          | Optional      | No         | Stellar Daily Espresso briefs (optional)                                                                                  |


**Summary:** **12 APIs installed** · **9 active in default UI** · **8 keyless**

Registry source of truth: `src/lib/installed-apis.ts`

---

## Features

### Globe & HUD

- Dark C2-style earth texture with GDP growth heatmap overlay
- City hub nodes (blue) and nation nodes (steel blue)
- Grey financial hub arcs (NYC, LON, FRA, DXB, SIN, HKG, SHA, TOK, SYD, SAO)
- Header: SOVEREIGN ORACLE branding, nation/city counts, Stellar Daily toggle
- Markets Daily scrolling ticker (Yahoo Finance)
- GDP legend (bottom-left on desktop)

### Nexus filter console (left panel)

- **Satellites** toggle — loads CelesTrak group, renders **3D procedural satellite meshes** on the globe
- **Orbit Trails** — full-group or selected-object trajectory overlay
- **CelesTrak groups:** Space Stations · Weather & EO · Earth Resources
- **Selected object card** — NORAD ID, altitude, velocity, lat/lng — **updates every 1 second** via client-side SGP4
- Footer shows **12 APIs installed** count

### Supernova Wisdom (right panel)

Single merged country dossier (no mode toggle):

- Overall economic assessment (Claude or heuristic fallback)
- Macro snapshot: GDP growth, inflation, unemployment, debt, current account
- Policy rates (FRED / ECB / BoE / BoJ / PBoC mapping by monetary bloc)
- Crude oil (EIA)
- Population & governance (World Bank WGI)
- Trade partners (World Bank + UN Comtrade)
- **Natural Resources · World Bank** — oil, gas, coal, mineral, forest rents (% GDP)
- **Rare Earth & Critical Minerals · World Bank** — mineral rents, ores/metals export/import shares, metal ore export value (auto-updated; WB has no dedicated REE-only series, so these are the closest official proxies)

### Stellar Daily (drawer)

- Economist API when configured, else RSS aggregation (Reuters, BBC, FT, Economist)

### Optional layers (wired, off by default)

- Live flights (adsb.lol / FlightRadar24)
- NASA Earth events & imagery modes
- Google Earth Engine tiles
- Military ADS-B

---

## Real satellites — how they work

1. **Server** fetches CelesTrak OMM JSON (`/api/satellites?group=stations|weather|resource`) and returns positions + full **catalog** (OMM records for SGP4).
2. **Client** stores the catalog and runs **SGP4 propagation every 1 second** (`src/lib/satellite-client.ts`) — positions move on their own without polling.
3. **Catalog refresh** every 30 minutes (TLE updates from CelesTrak).
4. **Click a satellite** on the globe → orbit path loads, Nexus card shows live telemetry, mesh switches to highlighted variant.
5. **Mesh variants** by inferred kind: ISS, weather, earth observation, comms, station (`src/lib/satellite-mesh.ts`).

---

## Stack


| Layer            | Technology                                      |
| ---------------- | ----------------------------------------------- |
| Framework        | Next.js 16 (App Router) + TypeScript            |
| UI               | Tailwind CSS v4, custom HUD/tactical CSS        |
| Globe            | react-globe.gl · three.js · satellite.js (SGP4) |
| AI               | @anthropic-ai/sdk                               |
| Maps (city zoom) | maplibre-gl                                     |


---

## Project structure

```
sovereign-oracle/
├── PROJECT.md                 ← this file
├── README.md                  ← quick start
├── .env.local.example         ← environment template
├── src/
│   ├── app/
│   │   ├── page.tsx           ← main console shell
│   │   ├── layout.tsx
│   │   └── api/
│   │       ├── country/[code]/route.ts   ← country dossier (all WB + analyst)
│   │       ├── satellites/route.ts       ← CelesTrak proxy
│   │       ├── world-metrics/route.ts    ← GDP heatmap data
│   │       ├── markets/route.ts          ← ticker
│   │       ├── news/route.ts             ← Stellar Daily
│   │       ├── trade/[code]/route.ts
│   │       ├── flights/route.ts
│   │       ├── nasa-earth/route.ts
│   │       ├── google-earth/route.ts
│   │       └── military/route.ts
│   ├── components/
│   │   ├── GlobeView.tsx      ← 3D globe, satellites, heatmap
│   │   ├── NexusPanel.tsx     ← filter console + API count
│   │   ├── CountryPanel.tsx   ← Supernova Wisdom dossier
│   │   ├── MarketTicker.tsx
│   │   └── NewsPanel.tsx
│   └── lib/
│       ├── countries.ts       ← nodes, ISO3, monetary blocs
│       ├── worldbank.ts       ← macro indicators
│       ├── natural-resources.ts ← resource rents + rare earth proxies
│       ├── policyrates.ts     ← FRED + ECB
│       ├── oil.ts               ← EIA
│       ├── trade.ts             ← WB + Comtrade
│       ├── governance.ts        ← WGI
│       ├── population.ts
│       ├── analyst.ts           ← Claude + heuristic
│       ├── markets.ts           ← Yahoo Finance
│       ├── news.ts              ← RSS
│       ├── economist.ts         ← Economist API
│       ├── satellites.ts        ← CelesTrak server-side
│       ├── satellite-client.ts  ← client SGP4 propagation
│       ├── satellite-mesh.ts    ← 3D satellite meshes
│       ├── installed-apis.ts    ← API registry (12 entries)
│       ├── adsb.ts, flights.ts, nasa-earth.ts, google-earth.ts, military-adsb.ts
│       └── comtrade-codes.ts
└── scripts/
    └── push-to-github.sh
```

---

## Environment variables


| Variable                  | Required? | Powers                                       |
| ------------------------- | --------- | -------------------------------------------- |
| `ANTHROPIC_API_KEY`       | Optional  | Claude AI analyst                            |
| `ANTHROPIC_MODEL`         | Optional  | Model override (default `claude-sonnet-4-5`) |
| `EIA_API_KEY`             | Optional  | Crude oil prices                             |
| `ECONOMIST_CLIENT_ID`     | Optional  | Stellar Daily (Economist)                    |
| `ECONOMIST_CLIENT_SECRET` | Optional  | Stellar Daily auth                           |
| `COMTRADE_API_KEY`        | Optional  | Fuller trade partner data                    |
| `NASA_API_KEY`            | Optional  | EPIC metadata (GIBS works without)           |
| `FR24_API_KEY`            | Optional  | FlightRadar24 layer                          |
| `GEE_SERVICE_ACCOUNT`     | Optional  | Google Earth Engine                          |
| `GEE_PRIVATE_KEY`         | Optional  | GEE auth                                     |
| `GEE_PROJECT_ID`          | Optional  | GEE project                                  |


Copy `.env.local.example` → `.env.local` and fill as needed.

---

## Run locally

```bash
npm install
cp .env.local.example .env.local   # optional keys
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**

- Turn on **Nexus → Satellites** to see real CelesTrak objects
- Click a **country node** for Supernova Wisdom (including rare earth data)
- Click a **satellite** for live orbit + telemetry

---

## Deploy

Standard Next.js on **Vercel**:

```bash
npx vercel --prod
```

Set env vars in the Vercel dashboard. Country route uses `maxDuration = 60` for parallel fetches + AI.

---

## Data refresh & caching


| Source                                    | Cache / refresh                    |
| ----------------------------------------- | ---------------------------------- |
| World Bank (macro, resources, rare earth) | 12h server revalidate              |
| CelesTrak catalog                         | 1h server + 30m client refetch     |
| Satellite positions                       | 1s client SGP4 (no network)        |
| FRED / ECB rates                          | 6h                                 |
| EIA oil                                   | 6h (global, shared)                |
| Markets ticker                            | ~5 min                             |
| Stellar Daily                             | 30 min brief; Economist token ~24h |
| AI analyst                                | Per-request (Supernova Wisdom)     |


---

## Rate limits & notes

- **World Bank** — no key; generous limits; cached aggressively
- **CelesTrak** — free, public TLE/GP data
- **EIA** — free key, 5,000 req/hr; oil cached globally
- **Rare earth data** — World Bank does not publish country-level dedicated REE series; app uses official **mineral rents** and **ores/metals trade** indicators as proxies, labeled clearly in the UI
- **EIA oil** — daily spot data is 1–3 days lagged; dates shown in UI

---

## License & attribution

- CelesTrak / NORAD TLE data — public domain via celestrak.org
- World Bank Open Data — CC BY 4.0
- Globe textures — three-globe / unpkg CDN examples
- See individual API terms for commercial use

---

*Generated for Sovereign Oracle · Global Economic Console*