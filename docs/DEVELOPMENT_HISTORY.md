# Stellar — Development History

This document records the major product and engineering work completed on **Stellar — Global Economic Console** through June 2026. It complements [README.md](../README.md) (user guide) and [PROJECT.md](../PROJECT.md) (technical reference).

**Live demo:** [stellar.vercel.app](https://stellar.vercel.app)  
**Local dev:** `npm run dev` → [http://localhost:3000](http://localhost:3000)

---

## Table of contents

1. [Product summary](#product-summary)
2. [Maritime & corridor expansion](#maritime--corridor-expansion)
3. [UI & console chrome](#ui--console-chrome)
4. [Country map & interaction](#country-map--interaction)
5. [Economic assessment & World Bank data](#economic-assessment--world-bank-data)
6. [Wording & branding cleanup](#wording--branding-cleanup)
7. [Developer experience](#developer-experience)
8. [Key files changed](#key-files-changed)
9. [Known issues & ops notes](#known-issues--ops-notes)

---

## Product summary

**Stellar** is a dark **3D global economic console** built with Next.js 16, MapLibre GL (globe projection), and open data APIs. Users spin an interactive globe, monitor maritime chokepoints and major ports, tap countries for macro dossiers, and optionally layer earthquakes, satellites, vessels, and news.

Primary entry points:

| Route | Purpose |
|-------|---------|
| `/` | Main console (globe + nexus + country panel) |
| `/console` | Alternate console shell |
| `/` (site) | AAPEI institute marketing pages |

---

## Maritime & corridor expansion

### Chokepoints added

Beyond the original five (Hormuz, Malacca, Suez, Panama, Bab el-Mandeb), these strategic corridors were added:

| ID | Name |
|----|------|
| `danish` | Danish Straits |
| `good_hope` | Cape of Good Hope |
| `gibraltar` | Strait of Gibraltar |
| `turkish` | Turkish Straits |

### Major ports added

| ID | Name |
|----|------|
| `new_york` | New York |
| `hong_kong` | Hong Kong |
| `port_klang` | Port Klang |
| `tangier` | Tangier (Tanger Med) |

Busan and other hubs were already present. Port definitions live in `src/lib/ports.ts`; chokepoints in `src/lib/chokepoints.ts`.

### Related updates

- Corridor maps: `ChokepointCorridorMap.tsx`, `PortCorridorMap.tsx`, `corridor-map-utils.ts`
- Supply-chain analyst prompts: `supply-chain-analyst.ts`, `port-supply-chain.ts`
- Climate/maritime integration where applicable: `src/lib/climate/index.ts`

---

## UI & console chrome

### Port toolbar aligned with chokepoints

The **PORTS** bar was restyled to match **CHOKEPOINTS**:

- Same height (`h-8`), padding, and full-width layout
- Full port names with status badges (NORMAL / WATCH / ALERT)
- Smaller, subtler styling was reverted per user preference for visual parity

**Files:** `src/components/PortBoard.tsx`, `src/app/globals.css` (`.port-board`, `.port-cell`)

### Country panel layout (June 2026)

Fixed **misplaced numbers** in the right-hand assessment drawer:

- **Economic Assessment** uses a stable **2×2 grid** (label above value)
- **Macro Indicators** use a **3-column grid**: label | sparkline | value
- Sparklines reduced to 64×28px so values stay aligned in the ~440px panel
- `tabular-nums` for consistent numeric alignment

**File:** `src/components/CountryPanel.tsx` (`TradeStat`, `MacroMetricRow`, `Sparkline`)

### Mobile drawer

Country/port panel height reduced from `78dvh` to ~`58dvh` so more of the map remains visible when a country is selected.

---

## Country map & interaction

### Problem: duplicate country names

Country names appeared **twice** because:

1. CARTO Dark Matter basemap draws `place_country_1` / `place_country_2`
2. A custom `country-labels` MapLibre layer also drew names (sometimes with wrong fonts)

### Solution (current behavior)

**Dark basemap (default):**

- CARTO basemap country labels are **shown** (native typography, good placement)
- Custom **text layer removed** on dark mode to avoid duplicates
- Invisible **`country-labels-hit`** circles + **click handlers on CARTO layers** open the economic panel
- `mousedown` / `touchstart` `preventDefault` on label hits so globe drag doesn’t swallow taps

**Satellite basemap:**

- Custom `country-labels` symbol layer with **CARTO-compatible fonts** (`Montserrat Medium`, etc.)
- Glyphs URL added to `satelliteRasterStyle()` in `osiris-map-config.ts`

**Deduping:**

- One label per ISO3 in `buildCountryLabelPoints()` (largest polygon wins)
- `iso3FromCartoName()` maps CARTO `name_en` → ISO3 for clicks

**Files:**

- `src/lib/country-labels.ts`
- `src/lib/osiris-map-config.ts` (`hideBasemapCountryLabels` — no longer called on dark style)
- `src/lib/map-country-intent.ts` (drag threshold so pan ≠ country pick)
- `src/components/FlatMapView.tsx`

### Country selection UX

- Tap **country name** → economic assessment panel (no auto street view)
- Tap same country again → closes panel
- Zoomed-in tap on country **fill** (≥3.5 zoom) also works
- Selected country highlighted via MapLibre `feature-state` on `countries` source
- Hint copy: *“Drag to spin · tap a country name for assessment”*

---

## Economic assessment & World Bank data

### Nation / Economics Assessment panel

Filled with **World Bank Open Data** plus optional enrichments:

| Block | Source |
|-------|--------|
| GDP total, exports, imports, trade balance | World Bank (`NY.GDP.MKTP.CD`, `NE.EXP.GNFS.CD`, `NE.IMP.GNFS.CD`) |
| Macro table (growth, inflation, unemployment, debt, FDI, etc.) | World Bank indicators in `worldbank.ts` |
| Top trading partners | UN Comtrade (preview API or keyed) |
| Policy rates | FRED / ECB |
| Governance | World Bank WGI |
| Natural resources / rare earth proxies | World Bank |
| AI assessment | Anthropic Claude (heuristic fallback without key) |

### Critical bug fix: empty World Bank series

**Symptom:** All macro values showed `—`; API returned empty `series` arrays.

**Cause:** `fetchIndicatorBatch()` used semicolon-separated indicators **without** the World Bank `source` parameter — the API returns `"Invalid value"` for that URL shape.

**Fix:** `getCountrySnapshot()` now fetches each indicator in **parallel** via `fetchIndicator()`. Results are cached with `unstable_cache` (60s revalidate).

**Additional:** `getLatestIndicators()` falls back to per-indicator fetches when batch partial-fails.

**Files:** `src/lib/worldbank.ts`, `src/app/api/country/[code]/route.ts`

### Panel loading strategy (fast path)

1. **`phase=macro`** — World Bank snapshot + policy rates (~1–3s warm)
2. Panel renders immediately with macro + trade totals from snapshot
3. **`phase=core`** + **`phase=enrich`** run in **background** (120s budget)
4. Background failures show a **small warning**, not a full-panel “Connection timed out”
5. Enrich uses **`prefer=heuristic`** first for fast AI text

**File:** `src/components/CountryPanel.tsx`

### Comtrade

- Partner flows fetched **sequentially by year** (2023→2020) to reduce timeout pressure
- Trade totals always prefer World Bank; Comtrade adds partner breakdown when available

**File:** `src/lib/trade.ts`

---

## Wording & branding cleanup

Removed “intelligence / intel” from user-facing copy (user request):

| Before | After |
|--------|-------|
| ConflictIntelCard | ConflictDetailCard |
| EarthquakeIntelCard | EarthquakeDetailCard |
| `conflict-intel-*` CSS | `conflict-detail-*` |
| news_intel URL param | `news_feed` (legacy alias kept) |
| satelliteIntel | `modisSatellite` (internal) |

**Kept:** `INTELSAT` in satellite catalog matching only (proper noun).

---

## Developer experience

### Next.js dev indicator

Red **“N · Issues”** badge (bottom-left) is the Next.js dev tools overlay, not app UI.

**Fix:** `devIndicators: false` in `next.config.ts`. Restart dev server after changing.

### ERR_CONNECTION_REFUSED on localhost:3000

Means **no process is listening on port 3000** — almost always because `npm run dev` is not running or was stopped.

```bash
cd stellar
npm install
npm run dev
# → http://localhost:3000
```

Keep the terminal open while using the app.

### Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind v4
- MapLibre GL with `globe` projection for 3D
- Primary map component: `FlatMapView.tsx` via `GlobeNexusSlot.tsx`

---

## Key files changed

| Area | Primary paths |
|------|----------------|
| Main shell | `src/app/page.tsx`, `src/app/console/page.tsx` |
| Map / countries | `src/components/FlatMapView.tsx`, `src/lib/country-labels.ts` |
| Country panel | `src/components/CountryPanel.tsx` |
| World Bank | `src/lib/worldbank.ts` |
| Trade / Comtrade | `src/lib/trade.ts` |
| Country API | `src/app/api/country/[code]/route.ts` |
| Maritime | `src/lib/ports.ts`, `src/lib/chokepoints.ts`, `src/lib/maritime-snapshot.ts` |
| Console chrome | `src/components/ConsoleChrome.tsx`, `ChokepointBoard.tsx`, `PortBoard.tsx` |
| Config | `next.config.ts`, `src/lib/osiris-map-config.ts` |

---

## Known issues & ops notes

1. **First API load after code change** can be slow in dev (Next.js compiles routes). Subsequent loads use WB cache.
2. **Comtrade preview API** may rate-limit; partner table may be empty while WB totals still show.
3. **Git / GitHub push** on macOS requires Xcode Command Line Tools (`xcode-select --install`) for `git` and `gh`.
4. **EIA / Economist / Claude / AIS** sections degrade gracefully when API keys are missing (see `.env.local.example`).

---

## Session changelog (condensed)

| Date | Change |
|------|--------|
| Early Jun 2026 | Maritime ports & chokepoints expansion; port toolbar styling |
| Mid Jun 2026 | Removed intel wording; World Bank GDP/trade indicators; Nation Assessment panel |
| Mid Jun 2026 | Country label dedupe; tap-to-assess; drag guard; panel-on-tap (no auto street) |
| Mid Jun 2026 | Restored CARTO labels on dark map; fixed invisible custom labels (font stack) |
| Mid Jun 2026 | Fixed WB batch API bug; fast macro load; panel layout alignment |
| Mid Jun 2026 | `devIndicators: false`; documentation & GitHub setup |

---

*Maintained as part of the Stellar project. For setup and deploy, see [README.md](../README.md) and [GITHUB_SETUP.md](./GITHUB_SETUP.md).*
