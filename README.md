# Stellar

**A dark 3D global economic console** — spin an interactive globe, monitor maritime chokepoints and major ports, inspect nations, and read live economic briefs backed by official open data and optional AI analysis.

Live demo: [stellar.vercel.app](https://stellar.vercel.app)

**Documentation:** [Development history & session changelog](./docs/DEVELOPMENT_HISTORY.md) · [GitHub setup guide](./docs/GITHUB_SETUP.md)

---

## Vision

Stellar is built for people who think in **systems**: trade routes, energy flows, policy rates, and the physical world that carries them. The product goal is not another dashboard of charts — it is a **single operational picture**:

- **Where** things move (globe, chokepoints, ports, vessels)
- **How** economies are performing (GDP heatmap, country dossiers)
- **What** is changing right now (news, markets, disruption signals)
- **What it means** (AI-assisted Stellar dossier, supply-chain briefs)

The interface deliberately feels like a command console: minimal chrome, high information density, and focus on **maritime corridors** — the arteries of global commerce.

---

## Core experience

### 1. Interactive 3D globe
- Dark earth texture with **GDP growth heatmap** overlay
- City hubs and nation nodes (click for country assessment)
- Financial hub trade arcs (NYC, London, Singapore, Dubai, etc.)
- Auto-rotate when idle; fly-to on selection

### 2. Maritime chokepoints (top toolbar)
Five strategic straits and canals, each with **NORMAL / WATCH / ALERT** status:

| ID | Name |
|---|---|
| hormuz | Strait of Hormuz |
| malacca | Strait of Malacca |
| suez | Suez Canal |
| panama | Panama Canal |
| bab | Bab el-Mandeb |

**Signals blended per zone:** Brent crude z-score (30-day), RSS disruption news, corridor traffic (AIS vessels or ADS-B proxy), vessel congestion metrics.

**Actions:**
- Click a chokepoint on the **board** or **globe** → side panel with metrics, supply-chain brief, vessel list
- **Corridor view** → full-screen MapLibre map with live AIS trails and crossing analytics

### 3. Major ports (second toolbar)
Eleven global container/bulk hubs with the same status model:

Shanghai · Singapore · Rotterdam · Antwerp · Los Angeles · Busan · Jebel Ali · Hamburg · Houston · Piraeus · Odessa

Ports use a **subtle, low-profile** toolbar design so chokepoints remain visually primary. Harbor corridors render on the globe; harbor view mirrors chokepoint corridor UX.

### 4. Live vessel tracking (AIS)
When configured (VesselFinder or MarineTraffic), ship positions appear on the globe and in corridor/harbor views:

- Tankers, LNG, container, cargo — color-coded meshes
- Unified `/api/maritime` snapshot (one fetch for chokepoints + ports + fleet)
- Zone-based filtering when a chokepoint or port is selected

### 5. Seismic / earthquakes (OSIRIS-style HAZARD layer)
Aligned with [OSIRIS](https://github.com/simplifaisoul/osiris) **Seismic** domain — USGS real-time feed, no API key.

- **`GET /api/earthquakes`** — M2.5+ events from the last 24 hours ([USGS GeoJSON summary](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson))
- **2D map** — orange magnitude-scaled dots, `M4.8 EARTHQUAKE`-style labels, hover/click popup with depth, coords, and **USGS DETAILS** link
- **3D globe** — same events as interactive points; click opens detail card + fly-to
- **Nexus → Hazard · Earthquakes** toggle (on by default); refreshes every 5 minutes while the tab is visible
- **EONET** (NASA) remains for non-seismic hazards (storms, wildfires, etc.) — earthquake categories are filtered out when the USGS layer is active

### 6. Nexus filter console (left panel)
- **Earthquakes** — USGS M2.5+ (OSIRIS seismic)
- **Satellites** — CelesTrak catalog with client-side SGP4 propagation
- 3D satellite meshes on the globe; click for live telemetry card
- **2D / 3D** map mode and CARTO dark / Esri satellite basemap

### 7. Stellar dossier (country panel)
Click any country for a merged economic dossier:

- Macro snapshot (World Bank): GDP growth, inflation, unemployment, debt, trade, FDI, life expectancy
- Policy rates (FRED / ECB / BoE / BoJ / PBoC by monetary bloc)
- Crude oil spot (EIA WTI/Brent)
- Population & governance (World Bank WGI)
- Trade partners (World Bank + optional UN Comtrade)
- Natural resource rents & critical mineral trade proxies
- Cost of living (Numbeo, when keyed)
- **Country profile:** currency, languages, religions, terrain, climate (REST Countries + CIA Factbook internally)
- **AI economic assessment** (Anthropic Claude) with heuristic fallback — deduplicated, evidence-based

### 8. Oraculum Daily (news drawer)
- The Economist *World in Brief* when API credentials are set
- RSS fallback: Reuters, BBC, Guardian, FT, Economist feeds

### 9. Markets Daily (ticker)
- Yahoo Finance chart API — major indices, FX, Brent, gold
- Auto-refreshes during session

---

## Architecture

```
src/
├── app/
│   ├── page.tsx                 # Main console shell
│   ├── api/
│   │   ├── maritime/            # Unified choke + port + AIS snapshot
│   │   ├── chokepoints/         # Board + per-zone detail
│   │   ├── ports/               # Board + per-port detail
│   │   ├── vessels/             # AIS fleet by zone
│   │   ├── country/[code]/      # Stellar dossier payload
│   │   ├── markets/             # Ticker data
│   │   ├── news/                # Oraculum Daily
│   │   ├── earthquakes/         # USGS M2.5+ (OSIRIS seismic)
│   │   └── satellites/          # CelesTrak catalog
├── components/
│   ├── GlobeView.tsx            # react-globe.gl + Three.js
│   ├── ChokepointBoard/Panel/Corridor*
│   ├── PortBoard/Panel/Corridor*
│   ├── NexusPanel.tsx
│   ├── CountryPanel.tsx
│   └── MarketTicker.tsx
└── lib/
    ├── chokepoints.ts           # 5 chokepoint definitions + evaluation
    ├── ports.ts                 # 11 port definitions + evaluation
    ├── maritime-snapshot.ts     # Shared Brent/RSS/AIS cache
    ├── maritime-eval.ts         # Shared zone scoring
    ├── marinetraffic.ts         # AIS types + MarineTraffic client
    ├── ais-fleet.ts             # VesselFinder / MT unified provider
    ├── supply-chain-analyst.ts  # Chokepoint supply-chain briefs
    ├── port-supply-chain.ts     # Port supply-chain briefs
    └── worldbank.ts, analyst.ts, …
```

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · react-globe.gl · three.js · MapLibre GL · satellite.js (SGP4)

---

## Data sources

| Source | Key? | Used for |
|---|---|---|
| World Bank Open Data | No | Macro indicators, governance, population, resources |
| FRED + ECB (+ BoE/BoJ/PBoC mapping) | No | Policy rates |
| EIA Open Data | Free key | WTI/Brent spot |
| Yahoo Finance | No | Markets ticker |
| Global RSS | No | Oraculum Daily fallback |
| The Economist API | B2B creds | Oraculum Daily Espresso |
| USGS Earthquake feeds | No | M2.5+ seismic layer (OSIRIS parity) |
| NASA EONET | No | Non-seismic natural events on globe |
| CelesTrak GP | No | Satellite catalog |
| adsb.lol | No | Chokepoint traffic *proxy* (backend only, not a globe layer) |
| VesselFinder | Optional | Live AIS — **one `VESSELFINDER_USERKEY`**, 50 km per strait/port |
| MarineTraffic | Optional | AIS fallback only if `AIS_PROVIDER=marinetraffic` |
| Anthropic Claude | Optional | AI analyst |
| Numbeo | Optional | Cost of living |
| REST Countries + CIA Factbook | No | Country profile fields |

Registry: `src/lib/installed-apis.ts`

---

## Environment variables

Copy `.env.local.example` → `.env.local`:

| Variable | Required? | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Optional | Claude analyst (heuristic fallback without) |
| `EIA_API_KEY` | Optional | Crude oil prices |
| `ECONOMIST_CLIENT_ID` / `SECRET` | Optional | Oraculum Daily Espresso |
| `VESSELFINDER_USERKEY` | Optional | **Live AIS (recommended)** — one global LiveData key |
| `AIS_PROVIDER` | Optional | Default `vesselfinder` |
| `MARINETRAFFIC_API_KEY` | Optional | Only if you switch provider to `marinetraffic` |
| `NUMBEO_API_KEY` | Optional | Cost of living |
| `COMTRADE_API_KEY` | Optional | Richer trade partner data |

The app runs fully without keys — AIS, oil, Economist, and Claude sections degrade gracefully.

---

## Getting started

```bash
npm install
cp .env.local.example .env.local   # optional
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

**Production build:**
```bash
npm run build
npm start
```

**Node:** 20+ (see `.nvmrc`)

---

## Deploy to GitHub + Vercel

### 1. Create GitHub repository

```bash
git init
git add -A
git commit -m "Initial commit: Stellar"
git branch -M main
# Create empty repo "Stellar" at https://github.com/new
git remote add origin https://github.com/YOUR_USERNAME/Stellar.git
git push -u origin main
```

### 2. Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) → Import your GitHub repo
2. Framework: **Next.js** (auto-detected)
3. Add environment variables from the table above
4. Deploy — every push to `main` redeploys automatically

**Notes:**
- Country API route uses `maxDuration = 60` for parallel fetches + optional Claude call
- Server keys never reach the browser
- Globe textures load from unpkg CDN

---

## Performance design

- **Single `/api/maritime` call** on load (chokepoints + ports + vessels together)
- Server-side `unstable_cache` for Brent, RSS, AIS fleet (5 min TTL)
- VesselFinder: one LiveData download filtered per zone (not 16×)
- Lazy-loaded panels (globe, country, corridor views)
- Polling pauses when browser tab is hidden
- Satellite propagation throttled; capped display count on globe

---

## Key interactions

| Action | Result |
|---|---|
| Click chokepoint (board/globe) | Chokepoint panel + corridor view prompt |
| Click port (board/globe) | Port panel + harbor view prompt |
| Click country | Stellar country dossier (right drawer) |
| Nexus → Earthquakes | USGS events on 2D/3D map · USGS link on click |
| Nexus → Satellites | Live orbital objects on globe |
| Header → Oraculum Daily | News drawer |
| Click vessel on globe | Highlights zone; selects ship |

---

## License

Private / project use — adjust as needed for your deployment.

---

## Roadmap ideas

- Compare mode (two countries side by side)
- Time-scrub historical GDP on the heatmap
- Alert notifications when chokepoint status flips to ALERT
- Export corridor briefs as PDF
