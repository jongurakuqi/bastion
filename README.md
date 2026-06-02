# Sovereign Oracle

An interactive 3D geospatial console for the **global economy**.

Spin a dark night-lights globe with an economic heatmap, hover any country to
lift and inspect it, then click for a live **economic dossier** — GDP growth,
inflation, unemployment, debt, trade, population, oil prices, and governance —
sourced from official open data and framed against the relevant monetary
authority (Federal Reserve, ECB, BoE, BoJ, PBoC). An **AI analyst** (Anthropic
Claude) then produces an annual outlook, drivers, risks, and concrete **advice
for a student** living in that country.

## Stack

- **Next.js (App Router) + TypeScript + Tailwind v4**
- **react-globe.gl / three.js** — the interactive 3D globe visualization
- **NASA Earth Data** — GIBS Blue Marble texture, VIIRS city lights, EPIC metadata, EONET natural events (mostly keyless)
- **FlightRadar24 API** — live aircraft positions in the current viewport (requires API token)
- **World Bank API** — macro indicators, population & governance (no key required)
- **U.S. Federal Reserve (FRED) & ECB** — policy rates (no key required)
- **U.S. EIA** — crude oil spot prices (requires a free API key)
- **Anthropic Claude** — the AI analyst layer (optional; graceful heuristic fallback)

## Getting started

```bash
# 1. (optional) configure API keys
cp .env.local.example .env.local
#    then add ANTHROPIC_API_KEY (AI analyst) and EIA_API_KEY (oil prices)

# 2. run the dev server
npm run dev
```

Open http://localhost:3000 and click a node on the globe.

> No Anthropic key? The app still runs — it falls back to a deterministic,
> evidence-based heuristic analyst built from the same World Bank data.

## Environment variables

| Variable | Required? | Powers | Get it |
| --- | --- | --- | --- |
| `EIA_API_KEY` | Optional | Crude oil spot prices (WTI/Brent) | [eia.gov/opendata/register](https://www.eia.gov/opendata/register.php) (free) |
| `ECONOMIST_CLIENT_ID` | Optional | Stellar Daily (Espresso-style briefs) | [developer.economist.com/docs](https://developer.economist.com/docs) — request via economistpro@economist.com |
| `ECONOMIST_CLIENT_SECRET` | Optional | Stellar Daily auth (JWT login) | same as above |
| `ANTHROPIC_API_KEY` | Optional | Claude AI analyst (else heuristic) | [console.anthropic.com](https://console.anthropic.com) |
| `ANTHROPIC_MODEL` | Optional | Override Claude model | default `claude-sonnet-4-5` |
| `NASA_API_KEY` | Optional | EPIC full-disk metadata (defaults to `DEMO_KEY`) | [api.nasa.gov](https://api.nasa.gov/) (free) |
| `FR24_API_KEY` | Optional | Live aircraft layer on the globe | [FlightRadar24 API](https://fr24api.flightradar24.com/docs/sandbox-environment) (sandbox or production token) |
| `GEE_SERVICE_ACCOUNT` | Optional | Google Earth Engine auth email | [Earth Engine access](https://developers.google.com/earth-engine/guides/access) |
| `GEE_PRIVATE_KEY` | Optional | GEE service account private key (JSON PEM) | same as above |
| `GEE_PROJECT_ID` | Optional | Google Cloud project for GEE | same as above |

### Stellar Daily — Economist API setup

1. Request B2B credentials from **economistpro@economist.com** (Economist Pro Operations).
2. Add `ECONOMIST_CLIENT_ID` and `ECONOMIST_CLIENT_SECRET` to `.env.local` (or Vercel env vars).
3. The app calls `POST /v1/auth/login` for a Bearer token, then `GET /v1/the-world-in-brief` for today's Espresso gobbets + chunks ([docs](https://developer.economist.com/docs/v1/the-world-in-brief)).
4. Token is cached server-side (~24h); brief is cached ~30 min.

**Rate-limit caveats:**

- **World Bank** (macro indicators, population, governance): no key, generous limits;
  responses are cached for 12h to stay well under any throttling.
- **FRED / ECB** (policy rates): no key; cached 6h.
- **EIA** (oil): free key required, **5,000 requests/hour**. Oil responses are cached
  6h and shared across all countries (oil is global), so usage stays minimal.
- **The Economist** (Stellar Daily): B2B API token cached ~24h; brief cached 30 min.
- EIA "daily" spot data is **1–3 days lagged** — each figure is labelled with the
  actual data date and is never presented as real-time.

## Deploy to Vercel (via GitHub)

This app is a standard Next.js project and deploys to Vercel with zero config.

### 1. Push to GitHub

```bash
git init
git add -A
git commit -m "Initial commit: Sovereign Oracle"
git branch -M main
# create an empty repo named "Sovereign-Oracle" at https://github.com/new
# (do NOT add a README), then:
git remote add origin https://github.com/<your-username>/Sovereign-Oracle.git
git push -u origin main
```

### 2. Import on Vercel

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. **Import** the `Sovereign-Oracle` repository.
3. Framework preset auto-detects **Next.js** — leave build/output settings as-is.
4. (Optional, to enable the Claude analyst) add Environment Variables:
   - `ANTHROPIC_API_KEY` = your key
   - `ANTHROPIC_MODEL` = `claude-sonnet-4-5` (optional override)
5. Click **Deploy**.

Every push to `main` now redeploys automatically.

### Notes

- The country API route sets `maxDuration = 60` so the parallel World Bank / Fed /
  ECB fetches plus the AI call never hit the default serverless timeout.
- `ANTHROPIC_API_KEY` is only read inside a server route handler, so it is never
  exposed to the browser.
- Node version is pinned via `.nvmrc` / `engines` (Node 20+).
- Globe textures load from the `unpkg` CDN; no extra setup required.

## How it works

| Layer | File |
| --- | --- |
| Country nodes (coords, ISO3, monetary bloc) | `src/lib/countries.ts` |
| World Bank data client (+ shared latest-value helper) | `src/lib/worldbank.ts` |
| Policy rates (FRED + ECB) | `src/lib/policyrates.ts` |
| Crude oil spot prices (EIA) | `src/lib/oil.ts` |
| Population (World Bank) | `src/lib/population.ts` |
| Governance / political environment (World Bank WGI) | `src/lib/governance.ts` |
| Stellar Daily (The Economist API + RSS fallback) | `src/lib/economist.ts` · `src/lib/news.ts` |
| Markets Daily ticker (Yahoo Finance) | `src/lib/markets.ts` |
| AI analyst (Claude + heuristic fallback) | `src/lib/analyst.ts` |
| API route (data + analysis) | `src/app/api/country/[code]/route.ts` |
| Heatmap metrics API | `src/app/api/world-metrics/route.ts` |
| Interactive 3D globe | `src/components/GlobeView.tsx` |
| Oracle Interstellar side-panel | `src/components/CountryPanel.tsx` |
| Console shell / HUD | `src/app/page.tsx` |

## Roadmap ideas

- Time-scrub to replay an indicator across years
- Compare mode (two nations side by side)
- Entity / relationship graph view
- Static UN World Urbanization Prospects (WUP) import for finer urban breakdowns
