# BASTION repository audit notes

Internal working notes for the master plan. Every statement below is taken from the checkout at commit `e1b5f83` (`e1b5f839e98f0ce502a25e1ffb18ab0e6656ab58`) on branch `main`, fetched from `origin/main` on 21 December 2026.

Audit date: 21 December 2026.
Repository: `https://github.com/jongurakuqi/bastion`
Package name / version: `bastion` / `0.1.0` (`package.json`).

Labels used later: **Built**, **Partial**, **Planned**, **Not found in codebase**.

---

## 1. Folder structure

Single Next.js application. No monorepo, no separate packages, no backend services.

```
bastion/
  AGENTS.md, CLAUDE.md          Next.js agent note only
  README.md                     Current Bastion product readme
  PROJECT.md                    Stale: describes earlier Stellar economic console
  package.json, package-lock.json
  next.config.ts, tsconfig.json, eslint.config.mjs, postcss.config.mjs
  vercel.json, .nvmrc, .gitignore
  docs/                         Product, hosting, and history notes (several stale)
  marketing/                    Showcase HTML, brand sheet, Chrome export scripts
  public/                       Static assets and data files
  public/data/                  hospitals.geojson, submarine-cables.json, who-gho-seed.json
  scripts/                      Hospital builder, leftover AIS probes, GitHub push helper
  src/app/                      Routes
  src/components/               UI
  src/lib/                      Domain modules
```

### Apps, packages, services, modules

| Kind | What exists | Path |
| --- | --- | --- |
| App | One Next.js App Router app | `src/app/` |
| Package | One npm package, `bastion` 0.1.0 | `package.json` |
| Backend service | None | Not found in codebase |
| API routes | None | No `src/app/api/` directory |
| Tests | None | No `*.test.*` or `*.spec.*` files; no `.github/` workflows |
| Simulation engine | SEIR-lite integrator | `src/lib/preparedness/world-state.ts` |
| Clock | Deterministic wall-clock to sim-time mapper | `src/lib/preparedness/sim-clock.ts` |
| Scenario data | 4 scenario builders, 8 regions, 8 hospitals, 4 supply nodes | `src/lib/preparedness/scenarios.ts` |
| Pathogen catalog | 20 profiles | `src/lib/preparedness/pathogens.ts` |
| City catalog | 16 major cities | `src/lib/preparedness/major-cities.ts` |
| WHO context | 11 static entries | `src/lib/preparedness/who-context.ts` |
| Map helpers | GeoJSON builders and city metrics | `src/lib/preparedness/map-features.ts` |
| Map style | MapLibre style and paints | `src/lib/preparedness/map-style.ts` |
| Types | Shared preparedness types | `src/lib/preparedness/types.ts` |
| Console UI | 13 preparedness components | `src/components/preparedness/` |
| Landing UI | Bastion landing page | `src/app/page.tsx` |
| Leftover institute site | AAPEI pages and components | `src/app/(site)/`, `src/components/aapex/`, `src/lib/aapex/content.ts` |
| Brand | Mark, logo, brand constants | `src/components/BastionMark.tsx`, `src/components/BastionLogo.tsx`, `src/lib/brand.ts` |

### Routes

| Route | File | Role |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Bastion landing page |
| `/console` | `src/app/console/page.tsx` | Preparedness console (`PreparednessShell`) |
| `/preparedness` | `src/app/preparedness/page.tsx` | Same console as `/console` |
| `/about` | `src/app/(site)/about/page.tsx` | AAPEI about page |
| `/research` | `src/app/(site)/research/page.tsx` | AAPEI research page |
| `/programs` | `src/app/(site)/programs/page.tsx` | AAPEI programs page |
| `/publications` | `src/app/(site)/publications/page.tsx` | AAPEI publications page |
| `/contact` | `src/app/(site)/contact/page.tsx` | AAPEI contact page |

The Bastion landing page links only to `/` and `/console` (`src/app/page.tsx`). AAPEI routes are still compiled. `SiteHeader` logo points at `/`, which is now the Bastion landing page (`src/components/aapex/SiteHeader.tsx`).

### Component counts

- Preparedness console components: 13 (`src/components/preparedness/*.tsx`)
- AAPEI site components: 9 (`src/components/aapex/*.tsx`)
- Brand components: 2 (`BastionMark.tsx`, `BastionLogo.tsx`)
- Total `.tsx` files under `src/components`: 24
- App `page.tsx` files: 8
- Lib modules: 11

`StatusBar.tsx` exists and shows MCM stock, but `PreparednessShell` imports `ConsoleStatusBar`, not `StatusBar`. `StatusBar` is unused by the live console.

`findNearestCity` is exported from `major-cities.ts` and is not called from `src/`.

---

## 2. Tech stack and versions

From `package.json` and resolved versions in `package-lock.json` (lockfileVersion 3):

| Package | Declared | Locked |
| --- | --- | --- |
| next | 16.2.6 | 16.2.6 |
| react | 19.2.4 | 19.2.4 |
| react-dom | 19.2.4 | 19.2.4 |
| maplibre-gl | ^5.24.0 | 5.24.0 |
| react-globe.gl | ^2.38.0 | 2.38.0 |
| satellite.js | 6.0.2 | 6.0.2 |
| three | ^0.184.0 | 0.184.0 |
| @anthropic-ai/sdk | ^0.100.1 | 0.100.1 |
| tailwindcss | ^4 | 4.3.0 |
| @tailwindcss/postcss | ^4 | 4.3.0 |
| typescript | ^5 | 5.9.3 |
| eslint | ^9 | 9.39.4 |
| eslint-config-next | 16.2.6 | 16.2.6 |

Runtime and tooling:

- Node engines: `>=20.0.0` (`package.json`)
- `.nvmrc`: `22`
- Language: TypeScript, `strict: true` (`tsconfig.json`)
- Styling: Tailwind CSS v4 plus large custom CSS (`src/app/globals.css`, 4855 lines)
- Map: MapLibre GL, globe and mercator projections (`PreparednessMap.tsx`, `map-style.ts`)
- Deploy config: `vercel.json` (`framework: nextjs`, `buildCommand: npm run build`)
- Scripts: `dev`, `build` (`next build --webpack`), `start`, `lint`. No `test` script.
- Fonts: Geist and Geist Mono in root layout; Instrument Serif and Source Sans 3 on AAPEI layout

Declared but unused in current `src/` (no import found):

- `@anthropic-ai/sdk`
- `react-globe.gl`
- `satellite.js`
- `three`

`next.config.ts` still lists `optimizePackageImports` for `three` and `react-globe.gl`, and remote image hosts `unpkg.com`, `api.nasa.gov`, `gibs.earthdata.nasa.gov`. Those hosts are leftovers from earlier products.

No `.env` or `.env.local.example` is present. `.gitignore` ignores `.env*`.

---

## 3. Git timeline

- Total commits on `main`: 19
- Sole author in `git shortlog`: Jon Gurakuqi (19 commits). Several Bastion-era commit bodies also carry `Co-authored-by: Cursor <cursoragent@cursor.com>`.
- Remote branches: only `main`
- Earliest commit in this repository: `032d49c`, 2 June 2026, 16:15:37 +0200, "Add supply chain chokepoint console with AIS corridor views."
- Latest commit: `e1b5f83`, 1 November 2026, 10:54:50 +0100, "Document Bastion with the showcase pictures and the battlement mark."
- Commits dated April 2026: **Not found in codebase**. The user brief said work started in April 2026. Git history in this repository begins on 2 June 2026.
- Commits in September 2026: 0
- Commits in December 2026: 0
- Last product commit is 1 November 2026. No later commits exist on `main` as of this audit.

### Commits per month

| Month | Commits |
| --- | --- |
| 2026-04 | 0 (not found) |
| 2026-05 | 0 (not found) |
| 2026-06 | 4 |
| 2026-07 | 3 |
| 2026-08 | 9 |
| 2026-09 | 0 |
| 2026-10 | 2 |
| 2026-11 | 1 |
| 2026-12 | 0 |

### Full commit list

| Hash | Date | Subject |
| --- | --- | --- |
| `032d49c` | 2026-06-02 | Add supply chain chokepoint console with AIS corridor views. |
| `f09bc36` | 2026-06-02 | Update GitHub push script to use dugite when Xcode CLT is missing. |
| `48e25b6` | 2026-06-02 | Point default GitHub remote at Sovereign-Oracle-Platform. |
| `e1efd8c` | 2026-06-02 | Simplify Nexus satellites, dedupe AI assessments, and merge CelesTrak catalog. |
| `f375c0a` | 2026-07-16 | Ship Stellar console gate, live AIS stack, and transparent wordmark favicon. |
| `f3a95cc` | 2026-07-16 | Use Axiom global AIS for instant dense map dots and matte overview styling. |
| `2b4b1c0` | 2026-07-16 | Fix vessel layer paint typing for production build. |
| `077afde` | 2026-08-16 | Pivot main to Strategic Forces ICBM simulator; freeze maritime on branch. |
| `9711161` | 2026-08-18 | Document Cursor Origin hosting for maritime and strategic-forces repos. |
| `0f070ec` | 2026-08-18 | Mark Origin pushes complete and link codebase URLs in README. |
| `11275c4` | 2026-08-18 | Enforce hard Origin/Vercel separation between maritime and ICBM. |
| `6226698` | 2026-08-18 | Clarify Origin and Vercel product isolation in platform split docs. |
| `8718705` | 2026-08-19 | Document Environment A→B pattern inheritance without mixing Origin homes. |
| `7b92b71` | 2026-08-22 | Replace ICBM wargame with civilian pandemic preparedness simulator. |
| `166cfc8` | 2026-08-22 | Mirror Maritime console chrome for pandemic preparedness Environment B. |
| `522c622` | 2026-08-22 | Rebrand Environment B as Bastion and add WHO pathogen, hospital, and map layers. |
| `862b060` | 2026-10-05 | Add city focus drills and make the Bastion sim incremental. |
| `202b475` | 2026-10-31 | Bastion landing page, brand kit, and LinkedIn showcase export |
| `e1b5f83` | 2026-11-01 | Document Bastion with the showcase pictures and the battlement mark. |

### Product eras visible in this history

1. **June-July 2026 - Stellar maritime / economic console.** AIS, chokepoints, satellites, AI assessments. Current tree no longer contains that application code. `PROJECT.md` and `docs/DEVELOPMENT_HISTORY.md` still describe it.
2. **16 August 2026 - ICBM wargame.** `077afde` removed the maritime console from `main` (213 files, 5384 insertions, 30109 deletions) and shipped a nuclear ballistic wargame. Maritime was documented as frozen on another branch. That maritime branch is **not present** on `origin` of this GitHub repository.
3. **22 August 2026 - Bastion begins.** `7b92b71` deleted `src/lib/wargame/` and `src/components/wargame/` and added the preparedness simulator. Same day: console chrome (`166cfc8`) and Bastion rebrand plus pathogen, hospital, and WHO layers (`522c622`).
4. **5 October 2026 - City drills and incremental sim.** `862b060`.
5. **31 October - 1 November 2026 - Landing, brand, showcase docs.** `202b475`, `e1b5f83`.

Bastion-era commits on `main`: 6 (`7b92b71` through `e1b5f83`).

---

## 4. Lines of code and inventory

Counted with a filesystem walk, excluding `.git` and `node_modules`. `node_modules` was not installed in this environment.

| Extension | Files | Lines |
| --- | --- | --- |
| `.tsx` | 34 | 3370 |
| `.ts` | 12 | 2141 |
| `.css` | 3 | 5309 |
| `.mjs` | 8 | 637 |
| `.md` | 11 | 964 |
| `.json` | 7 | 7654 (includes lockfile and data) |
| `.geojson` | 1 | 1 (minified) |
| `.html` | 2 | 256 |
| `.sh` | 1 | 43 |

Source under `src/` (`.ts`, `.tsx`, `.css`): 48 files, 10803 lines. Most of that CSS is `src/app/globals.css` (4855 lines).

Preparedness library: 9 files, 1916 lines (`src/lib/preparedness/`).

| Inventory item | Count | Evidence |
| --- | --- | --- |
| React components | 24 | `src/components/**/*.tsx` |
| App routes (`page.tsx`) | 8 | listed above |
| API routes | 0 | no `api` directory |
| Tests | 0 | no test files, no test script |
| CI workflows | 0 | no `.github/` |
| Pathogen profiles | 20 | `PATHOGENS` in `pathogens.ts` |
| Scenarios | 4 | `scenarios.ts` and `ScenarioPicker.tsx` |
| SEIR regions | 8 | `REGIONS` in `scenarios.ts` |
| Scenario hospitals | 8 | `HOSPITALS` in `scenarios.ts` |
| Supply nodes | 4 | `SUPPLIES` in `scenarios.ts` |
| Major cities | 16 | `MAJOR_CITIES` in `major-cities.ts` |
| Cities linked to a SEIR region | 8 | `scenarioRegionId` present |
| Cities without a SEIR region | 8 | Delhi, Shanghai, Lagos, Mexico City, Cairo, Sydney, Istanbul, Johannesburg |
| Global hospital sample points | 3872 | `public/data/hospitals.geojson` metadata `count` |
| Metro anchors used to build that sample | 159 | `scripts/build-hospitals.mjs` |
| WHO context entries in TS | 11 | `WHO_CONTEXT` in `who-context.ts` |
| Submarine cable features | 717 | `public/data/submarine-cables.json` |
| TODO / FIXME / HACK / XXX | 0 | ripgrep over the repo |

---

## 5. Where the major systems live

### Simulation engine - Built (educational SEIR-lite)

File: `src/lib/preparedness/world-state.ts`

- Entry: `snapshotAt(scenario, t)`
- Policy copy: `withPolicy(scenario, policy)`
- Step size: `DT_DAYS = 0.25` (quarter day)
- Seconds per day: `SEC_PER_DAY = 86400`
- Checkpoint interval: `CHECKPOINT_EVERY = 64`
- Per-scenario cache: `WeakMap<Scenario, IntegratorCache>`
- Region step: `stepRegion`
- Hospital allocation: `hospitalStates`
- Effective transmission: `effectiveBeta`

Clock: `src/lib/preparedness/sim-clock.ts` (`createClock`, `advance`, `setPlaying`, `setScale`, `seek`, `formatSimTime`).

Types: `src/lib/preparedness/types.ts`.

There is no separate agent engine, no network solver between regions, and no stochastic sampler.

### Disease model equations (as implemented)

For each region, each quarter-day step, `stepRegion` does:

1. Optional seed: if `floor(day)` matches a seed day and `S > seed`, move `seed` people from S to E.
2. Campaign: `vax = clamp01(campaignRate) * S * dtDays`; move `vax` from S to R.
3. Force of infection (Euler):
   - `newInf = (beta * S * I) / N * dtDays`
   - `newProg = sigma * E * dtDays`
   - `newRec = gamma * I * dtDays`
   - `newDeath = ifr * newRec`
4. Update:
   - `S := max(0, S - newInf)`
   - `E := max(0, E + newInf - newProg)`
   - `I := max(0, I + newProg - newRec)`
   - `R := max(0, R + newRec - newDeath)`
   - `deaths := deaths + newDeath`
5. Hospital demand: `hospitalized = min(I * 0.12, population * 0.004)`
6. Incidence reported as `newProg` (progressions out of E in that step)

`N = max(1, S + E + I + R)`. Deaths are removed from R, so N shrinks as deaths accumulate. Deaths are not a separate compartment in N.

`effectiveBeta`:

```
dist   = 1 - 0.55 * clamp01(distancing)
school = schoolClosed ? 0.85 : 1
travel = 1 - 0.4 * clamp01(travelReduction)
conn   = 0.7 + 0.3 * connectivity
beta   = base * dist * school * travel * conn
```

Beta is computed once in `prepare()` from the scenario policy. Regions do not exchange infection during the run. Connectivity only scales local beta. README wording "across connected regions" is stronger than the code.

### Seed application behaviour

Seeds are stored by `floor(day)` in `prepare()`. `stepRegion` applies the seed on every quarter-day step whose `floor(day)` matches, as long as `S > seed`. With `DT_DAYS = 0.25`, a seed day contains four steps (day offsets 0.00, 0.25, 0.50, 0.75). A seed of 220 exposed can therefore be applied up to four times on that calendar day. There is no "already applied" flag.

At `t = 0`, `stepsForDay(0)` returns `max(1, ceil(0)) = 1`, so the first snapshot already includes one step.

### Hospital and supply model

`hospitalStates`:

- Regional hospitalized demand is split across scenario hospitals in proportion to beds.
- `occupiedBeds = min(beds, load)`
- `occupiedIcu = min(icuBeds, load * 0.25)`
- `stress = clamp01(load / beds)`

ICU occupancy does not change deaths, transmission, or a fail state.

Supply:

- Base stock is the sum of `scenario.supplies[].stock` (`prepare`).
- `supplyUnits = max(0, supplyBase - infectious * 0.02 * max(0, day))`
- Campaign rate does not consume stock.
- Stock does not feed back into the SEIR step.
- Live console status bar (`ConsoleStatusBar`) does not display supply units or recovered totals. Those fields are computed in `snapshotAt`. The unused `StatusBar` would have shown MCM stock.

Scenario hospital bed totals (`scenarios.ts`):

| Hospital | Region | Beds | ICU |
| --- | --- | --- | --- |
| Metro General (illustrative) | nyc | 1200 | 180 |
| Thames University Hospital (illustrative) | lon | 900 | 140 |
| Seine Academic Medical (illustrative) | par | 850 | 120 |
| Harbour Medical Centre (illustrative) | sgp | 700 | 110 |
| Rift Valley Teaching Hospital (illustrative) | nbo | 500 | 60 |
| Paulista Central (illustrative) | sao | 1100 | 150 |
| Kanto Regional Medical (illustrative) | tyo | 1400 | 200 |
| Spree Clinical Campus (illustrative) | ber | 750 | 100 |

Supply stocks: EU hub 2,000,000; US warehouse 3,500,000; Asia-Pacific hub 1,800,000; East Africa clinic cache 400,000. Sum = 7,700,000.

### Scenario and pathogen data

Default scenario on console load: `demoImportationWave()` with pathogen `covid19` (`PreparednessShell` initial state, `DEFAULT_PATHOGEN_ID`).

Default clock: playing, scale `21600` (6 hours of sim time per wall second). `createClock` itself defaults to `3600` if called with no scale; the shell overrides that.

`baseScenario` SEIR defaults before a pathogen is applied: beta 0.45, sigma 0.2, gamma 0.12, ifr 0.004. Console load immediately applies the active pathogen via `applyPathogenToScenario`.

`t0Utc` is set to `new Date().toISOString()` when a scenario is built. The clock and integrator do not read `t0Utc`.

Sandbox description says "add seeds via scenario picker presets." The picker has no seed editor. Sandbox seeds are an empty array.

### Scenarios

| Id | Builder | Seeds | Starting policy |
| --- | --- | --- | --- |
| `import_wave` | `demoImportationWave` | Singapore day 0, 220 exposed; London day 2, 180; New York day 4, 200 | distancing 0.15, schools open, travel 0.05, campaign 0.0005 |
| `hospital_surge` | `demoHospitalSurge` | New York day 0, 4500 exposed | distancing 0.2, schools open, travel 0.1, campaign 0.001 |
| `policy_drill` | `demoPolicyDrill` | Paris day 0, 60; Berlin day 2, 40 | distancing 0.7, schools closed, travel 0.55, campaign 0.008 |
| `sandbox` | `blankPreparedness` | none | all levers 0 / false |

Stress drill (`PreparednessShell.runStressDrill`): loads hospital surge with the active pathogen, turns on incidence, hospitals, cities, mobility, selects region `nyc`, opens the map slideout, seeks to 0, plays, sets scale `86400`, flies to `city_nyc`.

### Regions

| Id | Name | Country | Population | Connectivity |
| --- | --- | --- | --- | --- |
| nyc | New York Metro | USA | 19,000,000 | 0.95 |
| lon | London | GBR | 14,000,000 | 0.92 |
| par | Paris | FRA | 12,000,000 | 0.88 |
| ber | Berlin | DEU | 6,000,000 | 0.80 |
| sgp | Singapore | SGP | 5,900,000 | 0.97 |
| nbo | Nairobi | KEN | 5,000,000 | 0.70 |
| sao | Sao Paulo | BRA | 22,000,000 | 0.85 |
| tyo | Tokyo | JPN | 37,000,000 | 0.90 |

World population of the eight regions: 120,900,000.

### Pathogens

All 20 profiles are in `src/lib/preparedness/pathogens.ts`. Parameters are described in that file as "ballpark public-literature ranges for teaching only." No citation table maps each number to a paper.

| Id | Name | Category | R0 range | CFR ballpark | beta | sigma | gamma | ifr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| covid19 | COVID-19 (SARS-CoV-2) | respiratory | 1.5-5 | 0.005 | 0.45 | 0.25 | 0.14 | 0.004 |
| influenza_seasonal | Seasonal influenza | respiratory | 1.1-1.8 | 0.001 | 0.32 | 0.4 | 0.25 | 0.001 |
| influenza_pandemic | Pandemic influenza (illustrative) | respiratory | 1.5-2.5 | 0.01 | 0.5 | 0.35 | 0.2 | 0.01 |
| measles | Measles | vaccine_preventable | 12-18 | 0.002 | 1.2 | 0.12 | 0.14 | 0.002 |
| pertussis | Pertussis | vaccine_preventable | 5-17 | 0.004 | 0.7 | 0.1 | 0.08 | 0.004 |
| polio | Poliomyelitis | vaccine_preventable | 5-7 | 0.05 | 0.55 | 0.1 | 0.1 | 0.02 |
| ebola | Ebola virus disease | hemorrhagic | 1.5-2.5 | 0.5 | 0.35 | 0.12 | 0.1 | 0.4 |
| marburg | Marburg virus disease | hemorrhagic | 1.2-1.8 | 0.5 | 0.28 | 0.12 | 0.1 | 0.45 |
| cholera | Cholera | enteric | 1.5-4 | 0.01 | 0.4 | 0.5 | 0.3 | 0.01 |
| typhoid | Typhoid fever | enteric | 1.5-3 | 0.01 | 0.3 | 0.14 | 0.08 | 0.01 |
| tuberculosis | Tuberculosis | mycobacterial | 0.5-2 | 0.15 | 0.18 | 0.02 | 0.01 | 0.12 |
| meningococcal | Meningococcal disease | vaccine_preventable | 1.2-1.5 | 0.1 | 0.25 | 0.25 | 0.2 | 0.08 |
| yellow_fever | Yellow fever | vector_borne | 1.5-5 | 0.2 | 0.4 | 0.2 | 0.14 | 0.15 |
| dengue | Dengue | vector_borne | 1.5-4 | 0.01 | 0.38 | 0.2 | 0.14 | 0.005 |
| malaria | Malaria | vector_borne | 1-3 | 0.003 | 0.22 | 0.08 | 0.05 | 0.003 |
| mpox | Mpox | respiratory | 1.1-2.5 | 0.001 | 0.28 | 0.12 | 0.08 | 0.001 |
| rsv | RSV | respiratory | 1.5-3 | 0.002 | 0.4 | 0.25 | 0.18 | 0.002 |
| smallpox | Smallpox (historical) | historical | 3.5-6 | 0.3 | 0.55 | 0.1 | 0.08 | 0.3 |
| anthrax | Anthrax (natural / zoonotic) | historical | 0-0.1 | 0.2 | 0.02 | 0.2 | 0.1 | 0.2 |
| plague | Plague | historical | 0.5-3 | 0.1 | 0.3 | 0.2 | 0.15 | 0.1 |

Pathogen table toggles (`pathogenEnabled`) only change switch UI. They do not change the map or the integrator. Only `activePathogenId` changes SEIR parameters, and changing it seeks the clock to 0.

WHO context keys exist for covid19, influenza, measles, polio, ebola, cholera, tuberculosis, yellow_fever, dengue, malaria. Other pathogens have no `whoContextId`.

### Time horizons

No scenario duration and no automatic stop. The clock runs until the user pauses or resets.

UI scales (`TimeControl.tsx`): 60 (1m/s), 900 (15m/s), 3600 (1h/s), 21600 (Fast, 6h/s), 86400 (Very Fast, 1 day/s).

Type `TimeScale` also allows 1, 15, and 300. Those values are not offered in the UI.

### Agent or behaviour layer - Not found in codebase

No agent objects, belief state, compliance model, fear model, or individual mobility simulation.

Closest existing pieces:

- Region `connectivity` scales beta (`effectiveBeta`).
- City `mobilityIndex` and district weights drive drawn corridors (`cityMobilityToGeoJson`) and the unlinked-city metric proxy (`computeCityMetrics`).
- Comment in `types.ts` on supply stock: "not agents."
- `docs/DUAL_ENVIRONMENT.md`: "Not bioweapon, warfare, agents, weaponization, or attack planning."

City mobility corridors are an educational drawing. They do not feed the SEIR step.

Unlinked city metrics (`computeCityMetrics`): if the city has no `scenarioRegionId`, infectious / hospitalized / deaths are scaled from world totals by `(city.population / worldPop) * mobilityIndex * 0.35`. Incidence is then `infectious / (population / 100_000)`. Hospital beds fall back to `round(population / 400)` and occupied beds to `round(hospitalized * 0.4)` when the city has no scenario hospitals.

Linked cities use the matching region state. `nearestRegionId` is computed but the linked flag requires `city.scenarioRegionId`.

### Scoring, objectives, pass/fail, budget - Not found in codebase

No score, grade, objective, win/fail condition, budget, or debrief module.

Resources that do exist:

- Hospital beds and ICU beds on the 8 scenario hospitals
- Abstract MCM stock on 4 supply nodes
- Policy levers with no cost attached

Hospital stress is displayed. It is not scored.

### Randomness, seeds, reproducibility

The epidemic integrator is deterministic. Same scenario object contents and same `t` produce the same compartments, given the current code path. There is no RNG in `world-state.ts`.

Caveats:

- Cache is keyed by scenario object identity. `withPolicy` and `applyPathogenToScenario` return new objects, so the integrator rebuilds from day 0.
- Policy changes do **not** seek the clock to 0 (`PreparednessShell.onPolicyChange`). The run is recomputed from day 0 under the new policy, then sampled at the current clock time. A mid-run lever change rewrites the past of that run.
- Pathogen changes and scenario picks do seek to 0.
- `t0Utc` changes every time a scenario builder runs, but it is unused by the sim.
- Hospital sample generation uses `mulberry32(20260822)` in `scripts/build-hospitals.mjs`. That seed affects map decoration, not the epidemic.
- Marketing Chrome driver uses `Math.random()` for a debug port (`marketing/chrome.mjs`). Unrelated to the sim.

### Map and geospatial - Built

- `PreparednessMap.tsx`: MapLibre map, sources, layers, click picking, fly-to, feature-state updates
- `map-style.ts`: Esri World Dark Gray Canvas raster, MapLibre demotiles country labels, paint expressions
- `map-features.ts`: GeoJSON for regions, hospitals, supplies, cities, mobility
- `major-cities.ts`: city coordinates, districts, haversine helper
- Global hospitals loaded from `/data/hospitals.geojson` after city dots paint (`armGlobalHospitals`)
- City zoom `CITY_ZOOM = 11.2`; globe/mercator switch at zoom `5.5`
- Default view: center `[10, 25]`, zoom `1.5`, 3D mode
- `?debug` on the console exposes `window.__map`

Global hospital points are synthetic. `build-hospitals.mjs` says coordinates are "synthetic placements around known metro centroids" and names are illustrative. Beds on those points are random in the generator and are not used by `hospitalStates`.

`public/data/submarine-cables.json` (717 features) is not imported by current `src/`.

`public/data/who-gho-seed.json` is a comment-prefixed JSON file. It is not valid raw JSON (leading block comment). It is not imported by current `src/`. Live WHO blurbs come from `who-context.ts`.

Basemap comment in `map-style.ts`: CARTO raster tiles now require an API key, so the style uses Esri.

Mobility line paint comment says dashes are "animated dash applied at runtime." Current `PreparednessMap.tsx` does not call `setPaintProperty` for dash animation. Static `line-dasharray` is `[0, 1.5, 2]` in `map-style.ts`. Commit `862b060` said a dash animation existed and was changed to a fixed pattern set. Runtime animation: **Not found in current map component**.

### AI or search - Not found in current product code

- No search UI
- No Anthropic import in `src/`
- `@anthropic-ai/sdk` remains in `package.json` from the earlier Stellar console (`PROJECT.md` describes a Claude country analyst that is no longer in the tree)
- Pathogen table is a catalog list, not a search index

### UI - Built

Console composition in `PreparednessShell.tsx`:

- Full-bleed `PreparednessMap`
- `ConsoleChrome` header
- Left stack: `LayerRail`, `PathogenTable`
- Right `ToolStrip`: Layers, Map, Regions, Hospitals, Policy, Scenarios
- Slideouts for map/time/WHO, regions, hospitals, policy, scenarios
- `CityDetailPanel` when a city is focused
- `ConsoleStatusBar`: LIVE, Zulu clock, day label, infectious, hospitalized, deaths
- HUD refresh 4 Hz (`HUD_INTERVAL_MS = 250`); map push about every 90 ms while playing
- Paused console stops the animation frame loop

Landing page (`src/app/page.tsx`): hero, four feature cards (Spread, Capacity, Policy, Cities), three-step start list, desktop-oriented console launch. Mobile note tells the user to open Bastion on a desktop.

Policy panel controls:

- Distancing slider 0-100%
- Travel reduction slider 0-100%
- MCM campaign slider 0-20 (value/1000, so 0 to 0.02 per day)
- School closures checkbox

City stress labels in `CityDetailPanel.stressLabel`: >= 0.85 Critical surge; >= 0.6 Elevated; >= 0.35 Moderate; else Stable. Hospital list colours: >= 85% red, >= 60% amber, else teal.

### Export and debrief

Simulation export: **Not found in codebase**.
After-action debrief: **Not found in codebase**.
Marketing export of showcase images and PDF: **Built** (`marketing/export.mjs`, outputs already in `docs/showcase/`). That script expects macOS Chrome at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`.

---

## 6. Policy levers

| Lever | Variable affected | Size of effect | Cost | File |
| --- | --- | --- | --- | --- |
| Distancing | `effectiveBeta` | multiplier `1 - 0.55 * distancing` | No cost in code | `world-state.ts` `effectiveBeta`; UI `PolicyPanel.tsx` |
| School closed | `effectiveBeta` | multiplier 0.85 when true | No cost in code | same |
| Travel reduction | `effectiveBeta` | multiplier `1 - 0.4 * travelReduction` | No cost in code | same |
| Campaign rate | S to R flow | `clamp01(campaignRate) * S * dtDays` each step | Does not consume MCM stock | `world-state.ts` `stepRegion` |
| Connectivity | `effectiveBeta` | multiplier `0.7 + 0.3 * connectivity` | Not a user lever | `world-state.ts`; values in `scenarios.ts` |

Maximum combined NPI effect if distancing=1, schools closed, travel reduction=1, connectivity=0: `0.45 * 0.85 * 0.6 * 0.7 = 0.16065` of base beta. At connectivity 1 the connectivity factor is 1.0.

---

## 7. Parameter provenance

Honest statement from the code comments:

- Pathogen SEIR values: "ballpark public-literature ranges" / "educational defaults" (`pathogens.ts`). No per-parameter citation.
- Scenario hospital names and capacities: marked "(illustrative)" (`scenarios.ts`).
- Region populations and connectivity: hardcoded in `scenarios.ts`, no source field.
- Hospital demand fractions 0.12 and 0.004: comments say "illustrative surge visibility" (`world-state.ts`).
- ICU share 0.25: hardcoded, no comment source.
- Supply burn `infectious * 0.02 * day`: hardcoded.
- Policy multipliers 0.55, 0.85, 0.4: hardcoded.
- WHO stats: "approximate teaching snapshots" (`who-context.ts`).
- Global hospitals: synthetic sample (`build-hospitals.mjs`, GeoJSON metadata).
- City populations and district offsets: "public approximate centroids" / "educational mobility metaphor" (`major-cities.ts`).

Literature citations with paper titles, authors, or DOIs: **Not found in codebase**.

---

## 8. TODO, FIXME, HACK, commented-out code, technical debt

Search for `TODO`, `FIXME`, `HACK`, `XXX`, `@ts-ignore`, `@ts-expect-error` in source and docs: **no matches**.

Debt found by reading the tree, not by those markers:

1. Stale docs: `PROJECT.md`, `docs/DEVELOPMENT_HISTORY.md`, `docs/GITHUB_SETUP.md` still describe Stellar. `docs/PLATFORM_SPLIT.md` still mixes ICBM and maritime hosting language.
2. Leftover AAPEI site under `src/app/(site)/` with fictional institute copy (`src/lib/aapex/content.ts`). Contact form acknowledges locally and does not send (`ContactForm.tsx`).
3. Unused dependencies: Anthropic SDK, react-globe.gl, satellite.js, three.
4. Unused UI: `StatusBar.tsx`. Live bar omits MCM stock and recovered.
5. Unused data: `submarine-cables.json`; `who-gho-seed.json` unused and not strict JSON.
6. Unused helpers: `findNearestCity`.
7. Leftover AIS scripts: `scripts/check-ais-health.mjs`, `probe-aisstream-raw.mjs`, `probe-aisstream-zone.mjs`.
8. Leftover CSS class names: `osiris-*`, `stellar-console-*`, `wg-status` (`globals.css`, components). `globals.css` still contains maritime mobile-sheet rules.
9. No tests, no CI.
10. Regions do not transmit to each other.
11. Seed events can re-apply on every quarter-day step of the seed day.
12. Policy changes recompute history under the new policy.
13. Campaign does not consume stock; stock does not affect outcomes.
14. Global hospital layer is decorative relative to surge math.
15. Eight cities have no SEIR region; their numbers are a population proxy.
16. Pathogen toggles do not affect the simulation.
17. Sandbox copy promises seed editing that does not exist.
18. `t0Utc` unused.
19. Mobility dash animation claimed in comments, not implemented in current map code.
20. README live URL `stellar-strategic-forces.vercel.app`; `layout.tsx` metadataBase uses the same host. `PROJECT.md` still cites `stellar.vercel.app`.
21. `docs/SCOPE_STRATEGIC_FORCES.md` still uses the old filename.
22. Marketing export is macOS-Chrome specific.
23. No authentication, no saved runs, no multiplayer, no instructor mode.
24. Console is desktop-oriented (`src/app/page.tsx` mobile note; landing CTAs use `desktopOnly`).

---

## 9. What the product does today, in one paragraph

A user opens `/`, launches `/console`, and sees a dark MapLibre globe already running the importation-wave scenario with COVID-19 parameters. They can change pathogen, scenario, policy levers, time scale, and map layers; inspect regions, scenario hospitals, and 16 cities; and run a New York hospital-stress drill. The engine advances a deterministic quarter-day SEIR-lite model independently in eight metro regions, paints incidence and hospital stress, and shows live totals. There is no score, no budget, no debrief, no export of a run, no agent population, and no server API.

## 10. Scope statements already in the repo

`docs/SCOPE_STRATEGIC_FORCES.md` and `README.md` state that Bastion is a civilian preparedness simulator, not for weapons, attack planning, or synthesis, and not clinical guidance. Pathogen and engine files repeat that framing. This audit treats those statements as product constraints already present in the repository.

## 11. Request outline note

The documentation request listed sections through the start of "IV. THE DECISION AND SCORING LAYER" and then ended. The master plan follows the requested order for the sections that were specified, then continues with the remaining systems the audit was asked to locate: map, AI/search, UI, architecture, debt, and a roadmap labelled from codebase evidence.
