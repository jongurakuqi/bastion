# BASTION - Crisis Wargame Simulation Platform

**Author:** Jon Gurakuqi  
**Place:** Munich, Germany  
**Date:** 21 December 2026  
**Document version:** 1.0  
**Product version:** 0.1.0 (`package.json`)  
**Source commit:** `e1b5f83` (`e1b5f839e98f0ce502a25e1ffb18ab0e6656ab58`)  
**Repository:** `https://github.com/jongurakuqi/bastion`

This document describes the Bastion codebase as it exists at the commit above. Claims cite file paths and, where useful, function or component names. Labels used throughout:

- **Built** - present and wired into the running product
- **Partial** - present in code, incomplete, unused, or weaker than nearby product copy
- **Planned** - named as future work in repository docs or comments, and not implemented
- **Not found in codebase** - searched for, and no implementation evidence found

The documentation request listed sections through the opening of Section IV and then ended. Sections I-IV follow that requested order. Later sections cover the map, interface, data, architecture, debt, and roadmap that a complete master plan needs, and that the repository audit was asked to locate.

Working audit notes: [`docs/_audit_notes.md`](./_audit_notes.md).

---

## Abstract

Bastion is a browser console for civilian pandemic preparedness drills. A user opens a dark MapLibre globe, watches an educational SEIR-lite outbreak move through eight metro regions, inspects hospital and ICU stress, and changes distancing, school closure, travel reduction, and a medical-countermeasure campaign rate. The repository holds twenty disease profiles, four scenarios, sixteen city-focus views, and a synthetic hospital sample of 3,872 points. The engine is deterministic and runs in the client. Scoring, budgets, agent behaviour, saved runs, run export, and a debrief are not in the current code. This plan records what the software does today, where each behaviour lives, and which gaps remain.

*(Abstract: 106 words.)*

---

## Summary

Bastion is a civilian pandemic preparedness simulator. The product name, tagline, and constraint text live in `src/lib/brand.ts` (`BRAND`) and `README.md`. The landing page title is "Bastion - Pandemic Preparedness Simulation Platform" (`src/app/page.tsx`).

**Who it is for.** The repository frames the product as education and policy rehearsal (`README.md`, `docs/SCOPE_STRATEGIC_FORCES.md`, comments in `src/lib/preparedness/types.ts` and `pathogens.ts`). Named user roles such as "public-health planner" or "student cohort" are **Not found in codebase**. The console is built for a desktop screen (`src/app/page.tsx` mobile note and `desktopOnly` launch controls).

**What it does today.**

- Serves a landing page at `/` and the console at `/console` and `/preparedness` (`src/app/page.tsx`, `src/app/console/page.tsx`, `src/app/preparedness/page.tsx`).
- Runs a deterministic quarter-day SEIR-lite model in eight metro regions (`snapshotAt` and `stepRegion` in `src/lib/preparedness/world-state.ts`).
- Offers twenty educational pathogen profiles (`PATHOGENS` in `src/lib/preparedness/pathogens.ts`) and four scenarios (`src/lib/preparedness/scenarios.ts`).
- Lets the user change four policy levers (`PolicyPanel`, `PolicyLevers` in `types.ts`).
- Draws incidence, scenario hospitals, a clustered global hospital sample, supply nodes, cities, and city mobility corridors on a 2D/3D MapLibre map (`PreparednessMap`, `map-style.ts`, `map-features.ts`).
- Shows live totals for infectious people, hospitalized people, and deaths (`ConsoleStatusBar`).
- Provides a New York hospital stress drill (`PreparednessShell.runStressDrill`).

**What comes next.** The current product is a live picture with levers. A decision drill in the fuller sense - objectives, scoring, resource costs, timed decisions, debrief, and export - is **Not found in codebase**. Those items belong on the roadmap in Section XII, labelled Planned only where a repository document already points that way, and otherwise labelled as gaps found by audit.

The git history in this repository starts on 2 June 2026. Commits from April 2026 are **Not found in codebase**. Bastion itself begins on 22 August 2026 with commit `7b92b71`, which replaced an ICBM wargame with the preparedness simulator.

---

## I. Purpose and vision

### I.1 The problem

Pandemic outcomes depend on the pathogen and on the choices people and institutions make while the outbreak is still unfolding. Distancing, school closure, travel limits, vaccination pace, and hospital capacity change the curve. Those choices are hard to rehearse on a live outbreak, because the cost of a late or poorly timed decision is paid in beds, deaths, and public trust.

Bastion addresses that rehearsal problem with a civilian drill console. The landing page states the intent directly: "Rehearse the outbreak before it happens. Model spread, stress-test hospitals, and try policy levers on a live 3D globe" (`src/app/page.tsx`). The engine comment states the same limit: parameters are "illustrative educational defaults - not clinical guidance" (`src/lib/preparedness/world-state.ts`).

The current software lets a user see how a lever changes a modelled curve. It does not yet force a scored decision under a clock, a budget, or a pass condition. Those drill mechanics are **Not found in codebase**.

### I.2 Target users and the decisions they can make today

The repository does not define personas, roles, or curricula. The decisions below are the ones the console actually exposes.

| User (inferred from product copy, not from a persona file) | Decision available in the console | Where |
| --- | --- | --- |
| Preparedness trainee or student | Pick a pathogen and a scenario, then watch spread and hospital stress | `PathogenTable`, `ScenarioPicker`, `PreparednessShell` |
| Policy rehearsal user | Change distancing, school closure, travel reduction, and campaign rate | `PolicyPanel`, `withPolicy` |
| Hospital-surge trainee | Run the stress drill and inspect bed and ICU occupancy | `runStressDrill`, hospital slideout in `PreparednessShell` |
| City-focus trainee | Fly into one of 16 cities and read local metrics and mobility corridors | `MAJOR_CITIES`, `CityDetailPanel`, `PreparednessMap.flyToCity` |
| Public reader | Read the landing page and launch the console | `src/app/page.tsx` |

A formal mapping from job title to decision rights is **Not found in codebase**.

### I.3 What makes Bastion different from a standard epidemic model

A standard compartment model usually returns a time series. Bastion wraps that series in an operational picture:

- The outbreak is drawn on a globe, and city focus drops the camera to street-level zoom (`PreparednessMap`, `CITY_ZOOM = 11.2`).
- Hospital stress is a first-class layer, with bed and ICU readouts for eight scenario campuses (`hospitalStates`, hospital slideout).
- Policy levers sit next to the map, and a lever change redraws the current snapshot (`onPolicyChange`, `pushSnapshot`).
- WHO-aligned teaching blurbs appear for pathogens that carry a `whoContextId` (`who-context.ts`, map slideout in `PreparednessShell`).

The model itself remains a small educational SEIR-lite integrator. It is not a calibrated national forecast, and the repository says so (`README.md` section "Data, and what it is not").

Product constraints already written into the repo: civilian preparedness only; no biological warfare scenarios; no weaponization; no attack planning; no clinical decision support (`docs/SCOPE_STRATEGIC_FORCES.md`, `README.md`).

---

## II. How a simulation runs

### II.1 Walkthrough from the user's point of view

This walkthrough follows the live console in `PreparednessShell`.

**1. Setup.** The user opens `/` and chooses Launch console, which goes to `/console` (`src/app/page.tsx`). `/preparedness` loads the same shell. On first paint the shell builds `demoImportationWave()`, applies the COVID-19 profile, and starts the clock playing at scale `21600` (six hours of simulated time per wall-clock second) (`PreparednessShell` initial state, `DEFAULT_PATHOGEN_ID`, `createClock`).

The map opens in 3D, centred at longitude 10, latitude 25, zoom 1.5 (`PreparednessMap` constructor). Default layers are incidence, hospitals, supplies, cities, and mobility, all on (`DEFAULT_LAYERS` in `PreparednessShell`).

**2. Choose the outbreak.** In the pathogen rail the user stars one profile as the primary SEIR driver (`PathogenTable.onSetActive`, `PreparednessShell.setActivePathogen`). That action copies `beta`, `sigma`, `gamma`, and `ifr` onto the scenario (`applyPathogenToScenario`) and seeks the clock to 0. Toggle switches on other pathogens change only the switch state. They do not change the map or the integrator (`pathogenEnabled` in `PreparednessShell`).

In the Scenarios slideout the user can load importation wave, hospital surge, policy drill, or sandbox (`ScenarioPicker`). A pick keeps the active pathogen, clears selections, and seeks to 0 (`handlePickScenario`).

**3. Decision turns.** There is no turn structure, no decision deadline, and no locked choice. The user may move policy levers at any time (`PolicyPanel`, `onPolicyChange`). Time can be paused, reset, or scaled (`TimeControl`). This is a continuous run with live lever edits. Discrete turns are **Not found in codebase**.

**4. Feedback.** While the clock plays, the shell advances sim time (`advance` in `sim-clock.ts`), asks `snapshotAt` for the world at that time, and pushes the snapshot to the map (`pushSnapshot`). Region dots change colour and size with infectious count (`REGION_HEAT_PAINT`). Scenario hospitals change colour with stress (`HOSPITAL_PAINT`). The status bar shows sim time, pathogen name, infectious, hospitalized, and deaths (`ConsoleStatusBar`). The user can open Regions or Hospitals lists, click a map feature, or fly into a city (`CityDetailPanel`).

**5. Scoring.** No score is computed or shown. **Not found in codebase.**

**6. Debrief.** No after-action review, comparison of two runs, or written findings screen. **Not found in codebase.**

**7. Export.** No download of a run, CSV, or after-action report. **Not found in codebase.** Showcase images and a PDF exist for marketing (`docs/showcase/`, `marketing/export.mjs`). Those files document the product. They are not a simulation export.

**Stress drill path.** Run stress drill loads the hospital-surge scenario with the active pathogen, enables incidence, hospitals, cities, and mobility, selects New York, opens the map slideout, restarts at day 0, plays at one simulated day per second, and flies to New York (`PreparednessShell.runStressDrill`).

### II.2 Scenarios, cities, pathogens, and time horizons

#### Scenarios

All four scenarios share the same eight regions, eight hospitals, and four supply nodes (`baseScenario` in `src/lib/preparedness/scenarios.ts`). Before a pathogen is applied, the shared SEIR defaults are beta 0.45, sigma 0.2, gamma 0.12, ifr 0.004.

| Id | Name | Seeds | Starting policy | Builder |
| --- | --- | --- | --- | --- |
| `import_wave` | Importation wave - multi-city | Singapore day 0, 220 exposed; London day 2, 180; New York day 4, 200 | distancing 0.15, schools open, travel reduction 0.05, campaign 0.0005 / day | `demoImportationWave` |
| `hospital_surge` | Hospital surge stress test | New York day 0, 4,500 exposed | distancing 0.2, schools open, travel reduction 0.1, campaign 0.001 / day | `demoHospitalSurge` |
| `policy_drill` | Policy drill - strong NPIs + campaign | Paris day 0, 60; Berlin day 2, 40 | distancing 0.7, schools closed, travel reduction 0.55, campaign 0.008 / day | `demoPolicyDrill` |
| `sandbox` | Sandbox - no active seeds | none | all levers 0 or false | `blankPreparedness` |

The sandbox description says the user can "add seeds via scenario picker presets" (`blankPreparedness`). The picker has no seed editor (`ScenarioPicker`). Seed editing is **Not found in codebase**.

#### SEIR regions

| Id | Name | Country | Population | Connectivity | Source |
| --- | --- | --- | --- | --- | --- |
| nyc | New York Metro | USA | 19,000,000 | 0.95 | `REGIONS` in `scenarios.ts` |
| lon | London | GBR | 14,000,000 | 0.92 | same |
| par | Paris | FRA | 12,000,000 | 0.88 | same |
| ber | Berlin | DEU | 6,000,000 | 0.80 | same |
| sgp | Singapore | SGP | 5,900,000 | 0.97 | same |
| nbo | Nairobi | KEN | 5,000,000 | 0.70 | same |
| sao | Sao Paulo | BRA | 22,000,000 | 0.85 | same |
| tyo | Tokyo | JPN | 37,000,000 | 0.90 | same |

These eight regions are the only populations inside the integrator. Combined population: 120,900,000.

#### Major cities (map focus)

Sixteen cities are listed in `MAJOR_CITIES` (`src/lib/preparedness/major-cities.ts`). Eight carry a `scenarioRegionId` and read SEIR state from that region. Eight have no SEIR region; their local numbers are a population-and-mobility proxy (`computeCityMetrics` in `map-features.ts`).

| City | Country code | Population | Mobility index | Linked SEIR region |
| --- | --- | --- | --- | --- |
| New York | USA | 19,000,000 | 0.95 | nyc |
| London | GBR | 14,000,000 | 0.92 | lon |
| Paris | FRA | 12,000,000 | 0.88 | par |
| Berlin | DEU | 6,000,000 | 0.80 | ber |
| Singapore | SGP | 5,900,000 | 0.97 | sgp |
| Nairobi | KEN | 5,000,000 | 0.70 | nbo |
| Sao Paulo | BRA | 22,000,000 | 0.85 | sao |
| Tokyo | JPN | 37,000,000 | 0.90 | tyo |
| Delhi | IND | 32,000,000 | 0.88 | none |
| Shanghai | CHN | 28,000,000 | 0.90 | none |
| Lagos | NGA | 21,000,000 | 0.82 | none |
| Mexico City | MEX | 22,000,000 | 0.84 | none |
| Cairo | EGY | 22,000,000 | 0.78 | none |
| Sydney | AUS | 5,300,000 | 0.76 | none |
| Istanbul | TUR | 16,000,000 | 0.83 | none |
| Johannesburg | ZAF | 5,600,000 | 0.72 | none |

#### Pathogens

Twenty profiles, default `covid19` (`PATHOGENS`, `DEFAULT_PATHOGEN_ID` in `pathogens.ts`). File comment: ballpark public-literature ranges for teaching only.

| Id | Name | Category | R0 range | CFR ballpark | beta | sigma | gamma | ifr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| covid19 | COVID-19 (SARS-CoV-2) | respiratory | 1.5-5 | 0.005 | 0.45 | 0.25 | 0.14 | 0.004 |
| influenza_seasonal | Seasonal influenza | respiratory | 1.1-1.8 | 0.001 | 0.32 | 0.4 | 0.25 | 0.001 |
| influenza_pandemic | Pandemic influenza (illustrative) | respiratory | 1.5-2.5 | 0.01 | 0.5 | 0.35 | 0.2 | 0.01 |
| measles | Measles | vaccine_preventable | 12-18 | 0.002 | 1.2 | 0.12 | 0.14 | 0.002 |
| pertussis | Pertussis (whooping cough) | vaccine_preventable | 5-17 | 0.004 | 0.7 | 0.1 | 0.08 | 0.004 |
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
| plague | Plague (Yersinia pestis) | historical | 0.5-3 | 0.1 | 0.3 | 0.2 | 0.15 | 0.1 |

Historical names are disease profiles only. The catalog comment states that smallpox and anthrax appear as historical or naturally occurring profiles (`pathogens.ts`).

#### Time horizons

No scenario stores a duration. The clock runs until the user pauses or resets (`sim-clock.ts`, `TimeControl`). A maximum day, end condition, or campaign calendar is **Not found in codebase**.

| Control | Sim seconds per wall second | UI label | Source |
| --- | --- | --- | --- |
| 60 | 60 | 1m/s | `TimeControl` `SCALES` |
| 900 | 900 | 15m/s | same |
| 3600 | 3600 | 1h/s | same |
| 21600 | 21600 | Fast | same; also the console default in `PreparednessShell` |
| 86400 | 86400 | Very Fast | same; also the stress-drill scale |

`TimeScale` also allows 1, 15, and 300 (`types.ts`). Those three values are not offered in `TimeControl`.

Display format is `D{day} HH:MM` after the first day, otherwise `HH:MM:SS` (`formatSimTime`).

---

## III. The simulation engine

### III.1 Disease model

The engine is an SEIR-lite model with deaths counted beside the compartments. Implementation: `stepRegion` in `src/lib/preparedness/world-state.ts`. Comment on the file: "SEIR-lite epidemic step for civilian preparedness drills."

Compartments and side counters on `RegionState` (`types.ts`):

- `S` susceptible
- `E` exposed
- `I` infectious
- `R` recovered (campaign coverage also enters R)
- `deaths` cumulative deaths
- `hospitalized` current illustrative bed demand
- `incidence` progressions out of E on the latest step

**Time step.** `DT_DAYS = 0.25`. One integrator step is a quarter of a day. Sim time `t` is in seconds from scenario start. Day is `t / 86400`. The target step count is `max(1, ceil(day / 0.25))` (`stepsForDay`). At `t = 0` the first snapshot already includes one step.

**Equations, written as the code computes them, for one region and one step of length `dt = 0.25` day:**

Let `N = max(1, S + E + I + R)`.

1. Seed, if this calendar day has a seed and `S` is larger than the seed size:  
   `S := S - seed`, `E := E + seed`.

2. Campaign:  
   `vax = clamp(campaignRate, 0, 1) * S * dt`  
   `S := S - vax`, `R := R + vax`.

3. Flows:  
   `newInf  = (beta_eff * S * I / N) * dt`  
   `newProg = sigma * E * dt`  
   `newRec  = gamma * I * dt`  
   `newDeath = ifr * newRec`

4. Update:  
   `S := max(0, S - newInf)`  
   `E := max(0, E + newInf - newProg)`  
   `I := max(0, I + newProg - newRec)`  
   `R := max(0, R + newRec - newDeath)`  
   `deaths := deaths + newDeath`

5. Hospital demand:  
   `hospitalized = min(I * 0.12, population * 0.004)`

6. Reported incidence: `incidence = newProg`

Deaths leave `R`, so `N` shrinks as deaths accumulate. There is no separate dead compartment inside `N`.

This is forward Euler on a quarter-day step. A higher-order integrator is **Not found in codebase**.

**Effective beta** (`effectiveBeta`), computed once per region when the scenario is prepared:

```
dist   = 1 - 0.55 * clamp(distancing, 0, 1)
school = 0.85 if schools are closed, else 1
travel = 1 - 0.4 * clamp(travelReduction, 0, 1)
conn   = 0.7 + 0.3 * connectivity
beta_eff = scenario.beta * dist * school * travel * conn
```

**Independence of regions.** Each region steps on its own. Infection does not move from Singapore to London inside the integrator. Cross-border arrival is represented only by the scenario seed list (`scenario.seeds`). Connectivity scales local beta. A travel network, gravity model, or air-traffic matrix is **Not found in codebase**.

**Seed timing detail.** Seeds are indexed by `floor(day)`. `stepRegion` applies the seed on every quarter-day step of that calendar day while `S > seed`. A seed day contains four steps. A listed `initialExposed` of 220 can therefore enter E up to four times on that day. There is no once-only flag.

**Hospital allocation** (`hospitalStates`):

- Demand in a region is split across that region's scenario hospitals in proportion to beds.
- `occupiedBeds = min(beds, load)`
- `occupiedIcu = min(icuBeds, load * 0.25)`
- `stress = clamp(load / beds, 0, 1)`

ICU load does not change deaths or transmission.

**Supply display value** (`snapshotAt`):

```
supplyUnits = max(0, supplyBase - infectious * 0.02 * max(0, day))
```

`supplyBase` is the sum of the four scenario stocks, 7,700,000. Stock does not enter `stepRegion`. Campaign rate does not subtract stock.

**Cache.** `snapshotAt` keeps a `WeakMap` cache per scenario object, advances only the new steps, and stores checkpoints every 64 steps (`CHECKPOINT_EVERY`). Seeking backward restores the latest checkpoint at or before the target and replays forward (`integrateTo`). Commit `862b060` describes this incremental cache.

### III.2 Parameters, values, and source files

#### Integrator constants

| Parameter | Value | Source |
| --- | --- | --- |
| Seconds per day | 86400 | `SEC_PER_DAY` in `world-state.ts` |
| Step length | 0.25 day | `DT_DAYS` in `world-state.ts` |
| Checkpoint interval | 64 steps | `CHECKPOINT_EVERY` in `world-state.ts` |
| Distancing effect | up to 55% beta reduction | `effectiveBeta` |
| School closure effect | beta multiplier 0.85 | `effectiveBeta` |
| Travel reduction effect | up to 40% beta reduction | `effectiveBeta` |
| Connectivity mix | `0.7 + 0.3 * connectivity` | `effectiveBeta` |
| Hospitalization fraction of I | 0.12 | `stepRegion` |
| Hospitalization cap | 0.004 of region population | `stepRegion` |
| ICU share of hospital load | 0.25 | `hospitalStates` |
| Supply burn coefficient | 0.02 | `snapshotAt` |

#### Scenario hospitals

| Id | Name | Region | Beds | ICU beds | Source |
| --- | --- | --- | --- | --- | --- |
| h_nyc_1 | Metro General (illustrative) | nyc | 1200 | 180 | `HOSPITALS` in `scenarios.ts` |
| h_lon_1 | Thames University Hospital (illustrative) | lon | 900 | 140 | same |
| h_par_1 | Seine Academic Medical (illustrative) | par | 850 | 120 | same |
| h_sgp_1 | Harbour Medical Centre (illustrative) | sgp | 700 | 110 | same |
| h_nbo_1 | Rift Valley Teaching Hospital (illustrative) | nbo | 500 | 60 | same |
| h_sao_1 | Paulista Central (illustrative) | sao | 1100 | 150 | same |
| h_tyo_1 | Kanto Regional Medical (illustrative) | tyo | 1400 | 200 | same |
| h_ber_1 | Spree Clinical Campus (illustrative) | ber | 750 | 100 | same |

Total scenario beds: 7,400. Total scenario ICU beds: 1,060.

#### Supply nodes

| Id | Name | Kind | Stock | Source |
| --- | --- | --- | --- | --- |
| s_eu | EU MCM Logistics Hub (illustrative) | hub | 2,000,000 | `SUPPLIES` in `scenarios.ts` |
| s_us | Atlantic Strategic Stockpile (illustrative) | warehouse | 3,500,000 | same |
| s_as | Asia-Pacific Response Cache (illustrative) | hub | 1,800,000 | same |
| s_af | East Africa Clinic Cache (illustrative) | clinic_cache | 400,000 | same |

#### Pathogen SEIR values

See the pathogen table in Section II.2. Source: `PATHOGENS[].seir` in `pathogens.ts`. `r0Range` and `cfrBallpark` are displayed in `PathogenTable`. The integrator uses `beta`, `sigma`, `gamma`, and `ifr` only (`applyPathogenToScenario`).

#### Clock defaults

| Parameter | Value | Source |
| --- | --- | --- |
| `createClock` default scale | 3600 | `sim-clock.ts` |
| Console initial scale | 21600 | `PreparednessShell` |
| Console initial playing | true | `PreparednessShell` |
| HUD refresh | 250 ms | `HUD_INTERVAL_MS` |
| Map push throttle while playing | 90 ms | frame loop in `PreparednessShell` |

### III.3 Agent or behaviour layer

An agent model is **Not found in codebase**. There are no person-level agents, no belief state, no fear variable, and no compliance variable.

What exists instead:

| Piece | What it represents | Effect on the epidemic | Source |
| --- | --- | --- | --- |
| Region | One metro population with S/E/I/R | Full SEIR step | `Region`, `stepRegion` |
| Region connectivity | Travel or trade intensity, 0-1 | Scales local beta | `Region.connectivity`, `effectiveBeta` |
| Policy levers | Population-level NPI and campaign settings | Scale beta or move S to R | `PolicyLevers`, `stepRegion` |
| City mobility index | Display and proxy weight | Draws corridors; scales unlinked-city metrics | `MajorCity.mobilityIndex`, `computeCityMetrics` |
| District weights | Illustrative hubs inside a city | Draw corridor flow | `CityDistrict`, `cityMobilityToGeoJson` |

Belief versus reality is **Not found in codebase**. The console shows the integrator state directly. There is no delayed reporting, no under-ascertainment, and no separate "believed" case count.

Compliance and fear are **Not found in codebase**. Distancing is a direct lever. The model does not reduce distancing when fear falls, and it does not raise distancing when deaths rise.

Mobility in the city view is a drawing. `cityMobilityToGeoJson` builds a ring, spokes to the city centre, and a few chords. Corridor `flow` is district weight times city mobility index. Those lines do not feed `stepRegion`. The city panel footnote states that corridors are an educational metaphor and are not tracking of real people (`CityDetailPanel`).

Unlinked-city proxy, used when `scenarioRegionId` is absent (`computeCityMetrics`):

```
share = (city.population / worldPop) * city.mobilityIndex
infectious   = round(worldInfectious * share * 0.35)
hospitalized = round(worldHospitalized * share * 0.35)
deaths       = round(worldDeaths * share * 0.35)
incidence    = infectious / (city.population / 100_000)
```

If the city has no scenario hospitals, beds fall back to `round(population / 400)` and occupied beds to `round(hospitalized * 0.4)`.

### III.4 Policy levers

| Lever | Variable affected | Size of effect | Cost | File |
| --- | --- | --- | --- | --- |
| Distancing (0-1) | `beta_eff` | multiplier `1 - 0.55 * distancing` | No cost in code | `effectiveBeta` in `world-state.ts`; slider in `PolicyPanel.tsx` |
| School closed (boolean) | `beta_eff` | multiplier 0.85 when true | No cost in code | same |
| Travel reduction (0-1) | `beta_eff` | multiplier `1 - 0.4 * travelReduction` | No cost in code | same |
| Campaign rate (fraction of S per day) | flow from S to R | `clamp(campaignRate, 0, 1) * S * dt` each step | Does not consume MCM stock | `stepRegion`; slider in `PolicyPanel.tsx` |
| Region connectivity (not a user lever) | `beta_eff` | multiplier `0.7 + 0.3 * connectivity` | none | `effectiveBeta`; values in `scenarios.ts` |

UI ranges (`PolicyPanel`):

- Distancing slider: 0 to 100 percent
- Travel reduction slider: 0 to 100 percent
- Campaign slider: 0 to 20, stored as value / 1000, so 0 to 0.02 per day
- School closures: checkbox

A lever change calls `withPolicy`, which returns a new scenario object. The clock is left where it is (`onPolicyChange`). Because the integrator cache is keyed by object identity, the engine rebuilds from day 0 under the new policy and then samples the current clock time. A mid-run change therefore recomputes the earlier days as if the new policy had been in force from the start.

### III.5 Randomness, seeds, and reproducibility

The epidemic path is deterministic. `world-state.ts` contains no random number generator. The same scenario contents and the same sim time produce the same compartments.

Reproducibility caveats that the code does create:

- Scenario builders stamp `t0Utc` with `new Date().toISOString()` (`baseScenario`). The integrator and the clock do not read `t0Utc`.
- Policy and pathogen updates allocate new scenario objects, which drop the previous cache.
- Pathogen changes and scenario picks reset the clock to 0. Policy changes do not.
- The hospital sample generator uses `mulberry32(20260822)` (`scripts/build-hospitals.mjs`). That seed affects decorative map points, not SEIR state.

A user-facing seed control, a run identifier, or a saved replay file is **Not found in codebase**.

### III.6 Where the parameters come from

The repository is explicit that the numbers are teaching values.

- Pathogen file: "ballpark public-literature ranges for teaching only - not clinical guidance, not operational forecasting" (`pathogens.ts`).
- Engine file: "illustrative educational defaults" (`world-state.ts`).
- Hospital demand comment: "illustrative surge visibility" (`stepRegion`).
- Scenario hospitals and supplies: names include "(illustrative)" (`scenarios.ts`).
- WHO module: "approximate teaching snapshots - not live surveillance and not clinical guidance" (`who-context.ts`).
- Global hospitals: "Synthetic metro-anchored sample" and "not a verified OSM id" (`scripts/build-hospitals.mjs`, GeoJSON feature `note`).
- README: disease numbers are "ballpark figures from the public literature, for teaching."

A table that cites a paper, author, year, or DOI for each beta, sigma, gamma, ifr, bed count, or policy multiplier is **Not found in codebase**. Region populations, connectivity values, policy multipliers, hospitalization fractions, ICU share, and supply burn are hardcoded estimates or placeholders. They should be read as drill settings.

---

## IV. The decision and scoring layer

### IV.1 Objectives

A stated objective, mission brief, or win condition for a scenario is **Not found in codebase**. Scenario descriptions talk about practice: hospital surge, MCM logistics, and comparing containment (`scenarios.ts`). Those sentences are labels. The engine does not test them.

### IV.2 Scoring scale

A score, grade, star rating, or numeric performance index for a Bastion run is **Not found in codebase**. The only "scoring" string in `src/` is AAPEI copy about an "Atlantic Expression Index" (`src/lib/aapex/content.ts`), which is leftover institute text and is not part of the preparedness engine.

### IV.3 Pass and fail conditions

Pass and fail thresholds are **Not found in codebase**. The city panel colours hospital stress for display (`stressLabel` in `CityDetailPanel`):

| Stress | Label |
| --- | --- |
| >= 0.85 | Critical surge |
| >= 0.60 | Elevated |
| >= 0.35 | Moderate |
| below 0.35 | Stable |

The hospital list uses colour cuts at 85 percent and 60 percent (`PreparednessShell` hospital rows). These are display bands. They do not end the run.

### IV.4 Resources and how each is consumed

| Resource | Exists? | Starting value | How it is consumed | Feedback into SEIR | Source |
| --- | --- | --- | --- | --- | --- |
| Budget | Not found in codebase | - | - | - | - |
| Scenario hospital beds | Built | 7,400 across 8 campuses | Occupied beds = min(beds, allocated demand) | None. Stress is a readout | `HOSPITALS`, `hospitalStates` |
| Scenario ICU beds | Built | 1,060 across 8 campuses | Occupied ICU = min(icuBeds, load * 0.25) | None | same |
| MCM stock | Partial | 7,700,000 abstract units | Display burn: `infectious * 0.02 * day` | None. Campaign does not spend stock | `SUPPLIES`, `snapshotAt` |
| Policy capacity | Partial | levers start at scenario defaults | Levers change beta or campaign flow | Yes, through beta and S-to-R | `PolicyLevers`, `effectiveBeta`, `stepRegion` |
| Time | Built | clock starts at 0 and runs on | Wall time * scale | Indirect, by advancing the integrator | `sim-clock.ts` |

`ConsoleStatusBar` shows infectious, hospitalized, and deaths. It does not show MCM stock or recovered totals. `snapshotAt` still computes `totals.supplyUnits` and `totals.recovered`. The unused component `StatusBar` would have shown MCM stock (`src/components/preparedness/StatusBar.tsx`). Live MCM readout: **Partial**.

Global hospital sample points carry a `beds` property (`public/data/hospitals.geojson`). `hospitalStates` uses only `scenario.hospitals`. Sample beds do not enter surge math.

### IV.5 What a decision currently changes

A policy decision changes the next snapshot the user sees. It does not spend a budget, does not consume stock, and does not produce a score. Because of the cache behaviour in Section III.4, the snapshot after a lever change is the history recomputed under the new lever, sampled at the current clock time.

That is the whole decision layer in the current code.

---

## V. Map and geospatial picture

**Status: Built**, with decorative layers that do not drive the epidemic.

### V.1 Map stack

- Library: MapLibre GL 5.24.0 (`package-lock.json`, import in `PreparednessMap.tsx`).
- Style: `PREPAREDNESS_STYLE` in `map-style.ts`. Raster basemap is Esri World Dark Gray Canvas. Country labels come from MapLibre demotiles. A comment records that CARTO raster tiles now require an API key.
- Projection: 3D mode uses globe below zoom 5.5 and mercator at or above that zoom. 2D mode uses mercator (`applyViewProjection`).
- City focus switches to mercator and flies to zoom 11.2, with pitch 48 and bearing 12 in 3D (`flyToCity`).

### V.2 Layers

| Layer id | Content | Driven by SEIR? | Source |
| --- | --- | --- | --- |
| Incidence heat | 8 region centroids | Yes, infectious count | `regionsToGeoJson`, `REGION_HEAT_PAINT` |
| Scenario hospitals | 8 campuses | Yes, stress and occupied beds | `hospitalsToGeoJson`, `HOSPITAL_PAINT` |
| Global hospitals | 3,872 clustered points | No | `/data/hospitals.geojson`, `GLOBAL_HOSPITAL_PAINT` |
| Supplies | 4 nodes | No. Stock on the feature is the starting stock | `suppliesToGeoJson`, `SUPPLY_PAINT` |
| Cities | 16 hotspots | Focus styling only | `citiesToGeoJson`, `CITY_PAINT` |
| Mobility | District hubs and corridors for the focused city | No | `cityMobilityToGeoJson` |

While a run advances, region and hospital geometry stay put. Live numbers are written with `setFeatureState` so MapLibre can recolour dots without rebuilding tiles (`applyLiveState` in `PreparednessMap`). A new scenario object triggers a GeoJSON `setData` upload.

Global hospitals load only after city dots have painted (`armGlobalHospitals`). The hospital slideout footnote states that the map sample is about 3.8k points and that drill stress markers are scenario campuses only (`PreparednessShell`).

### V.3 Hospital sample honesty

`scripts/build-hospitals.mjs` places synthetic points around 159 metro anchors with a seeded PRNG. The committed file reports `count: 3872` and `generated: 2026-08-22` (`public/data/hospitals.geojson` metadata). README states that this is a metro-anchored sample and is not a claim that every hospital on Earth is in the file.

### V.4 Unused geospatial files

- `public/data/submarine-cables.json`: 717 features. No import in current `src/`. **Partial** leftover data.
- `public/data/who-gho-seed.json`: teaching seed with a leading block comment, so it is not strict JSON. No import in current `src/`. Live blurbs come from `who-context.ts`. **Partial**.

### V.5 Mobility dash animation

`map-style.ts` comments that corridor dashes are "animated dash applied at runtime." Current `PreparednessMap.tsx` does not update dash paint. The style sets a static `line-dasharray` of `[0, 1.5, 2]`. Runtime dash animation: **Not found in current map component**. Commit `862b060` recorded a change to a fixed pattern set.

---

## VI. User interface

**Status: Built** for the console and landing page. **Partial** for leftover AAPEI pages.

### VI.1 Landing page

`src/app/page.tsx` presents the product, four capability cards (Spread, Capacity, Policy, Cities), a three-step start list, and links to `/console`. Desktop launch controls are hidden on small screens. A mobile note tells the user to open Bastion on a desktop.

### VI.2 Console layout

`PreparednessShell` composes:

- Full-bleed map
- Header with Bastion mark and tagline (`ConsoleChrome`, `BRAND.tagline`)
- Left rail: map layers (`LayerRail`) and pathogen catalog (`PathogenTable`)
- Right tool strip: Layers, Map, Regions, Hospitals, Policy, Scenarios (`ToolStrip`)
- Slideouts for those tools
- City detail panel
- Bottom status bar with LIVE, Zulu clock, sim time, and three totals (`ConsoleStatusBar`)

UI lineage is documented as Maritime console chrome reused for preparedness (`docs/PATTERN_INHERITANCE.md`). CSS class names such as `osiris-layer-rail` and `stellar-console-header` remain (`globals.css`, `ConsoleChrome`).

### VI.3 Map tools

The Map slideout holds 2D/3D toggle, play/pause, reset, stress drill, time scale, the 16-city focus list, and a WHO blurb when the active pathogen has context (`PreparednessShell`).

### VI.4 Inspection

- Region pick opens the Regions slideout and flies to the region (`onMapRegionPick`).
- Scenario hospital pick opens the Hospitals slideout (`onMapHospitalPick`).
- Global hospital cluster click expands the cluster (`PreparednessMap` click handler).
- City pick flies to the city and opens `CityDetailPanel` (`focusCity`).

### VI.5 Leftover institute site

Routes `/about`, `/research`, `/programs`, `/publications`, and `/contact` still render the Apex Atlantic Policy Institute site (`src/app/(site)/`, `src/lib/aapex/content.ts`). The Bastion landing page does not link to those routes. `SiteHeader` sends the logo to `/`, which is now the Bastion landing page. The contact form acknowledges locally and does not send mail (`ContactForm`). This site is **Partial** leftover product surface.

### VI.6 Brand

The mark is a teal battlement (`BastionMark`, `public/bastion-mark.svg`). Brand files live in `docs/brand/`. Showcase pictures live in `docs/showcase/` and `marketing/shots/`.

---

## VII. Data, search, and AI

### VII.1 Data files used by the console

| Data | Location | Used by |
| --- | --- | --- |
| Pathogen catalog | `src/lib/preparedness/pathogens.ts` | Pathogen rail, SEIR parameters |
| Scenarios, regions, hospitals, supplies | `src/lib/preparedness/scenarios.ts` | Integrator and map |
| Major cities | `src/lib/preparedness/major-cities.ts` | City layer and focus |
| WHO teaching context | `src/lib/preparedness/who-context.ts` | Map slideout blurb |
| Global hospital sample | `public/data/hospitals.geojson` | Clustered hospital layer |

Live WHO GHO fetch is intentionally absent. `who-context.ts` says the public GHO API needs no key and is awkward for browser CORS, so the module ships a static seed. `docs/PLATFORM_SPLIT.md` lists live GHO OData in-browser as a non-goal.

### VII.2 Search

A search box, geocoder, or pathogen search index is **Not found in codebase**. The pathogen rail is a grouped list.

### VII.3 AI

Current `src/` contains no Anthropic import and no analyst panel. `@anthropic-ai/sdk` remains in `package.json` at locked version 0.100.1. `PROJECT.md` describes a Claude country analyst from the earlier Stellar console. That feature is **Not found in the current source tree**. AI assessment of a Bastion run is **Not found in codebase**.

### VII.4 Other unused declared libraries

`react-globe.gl`, `satellite.js`, and `three` are declared and locked, and unused by current `src/`. `next.config.ts` still optimizes imports for `three` and `react-globe.gl`.

---

## VIII. Architecture and operations

### VIII.1 Runtime shape

Bastion is a client-side Next.js 16 application.

```
Browser
  Landing page (/)
  Console (/console, /preparedness)
    PreparednessShell
      sim-clock  -> simTimeSec
      snapshotAt -> WorldSnapshot
      PreparednessMap <- GeoJSON + feature-state
Static files
  /data/hospitals.geojson
  basemap tiles from Esri and MapLibre demotiles
```

There is no application server logic beyond Next.js page serving. API routes: **Not found in codebase**. Database: **Not found in codebase**. Authentication: **Not found in codebase**.

### VIII.2 State ownership

- Scenario, selections, layers, and pathogen choice: React state in `PreparednessShell`.
- Clock: `clockRef`, advanced in `requestAnimationFrame` while playing.
- Integrator cache: module-level `WeakMap` in `world-state.ts`.
- Map instance and upload queue: refs inside `PreparednessMap`.

Paused console: the frame loop is not running (`PreparednessShell` effect on `playing`).

### VIII.3 Build and deploy

- Install and run: `npm install`, `npm run dev` (`README.md`).
- Production build: `npm run build` (`next build --webpack`).
- Lint: `npm run lint`.
- Hosting config: `vercel.json`.
- README live URL: `https://stellar-strategic-forces.vercel.app`. Root layout `metadataBase` uses the same host (`src/app/layout.tsx`).
- Node: engines `>=20`, `.nvmrc` `22`.

Origin and Vercel split notes remain in `docs/PLATFORM_SPLIT.md`, `docs/DUAL_ENVIRONMENT.md`, and `docs/ORIGIN_HOSTING.md`. Several of those files still describe the earlier maritime and ICBM split. Treat them as historical hosting notes. Current GitHub remote for this checkout is `jongurakuqi/bastion`.

### VIII.4 Development history in this repository

| Period | What `main` contained | Evidence |
| --- | --- | --- |
| 2 June 2026 - July 2026 | Stellar maritime / economic console | commits `032d49c` through `2b4b1c0`; stale `PROJECT.md` |
| 16 August 2026 | ICBM wargame on `main` | `077afde` |
| 22 August 2026 | Preparedness simulator, then Bastion name | `7b92b71`, `166cfc8`, `522c622` |
| 5 October 2026 | City drills and incremental integrator | `862b060` |
| 31 October - 1 November 2026 | Landing page, brand, showcase docs | `202b475`, `e1b5f83` |

Commit counts: June 4, July 3, August 9, September 0, October 2, November 1, December 0. April 2026 commits: **Not found in codebase**. Total commits on `main`: 19. Author of record: Jon Gurakuqi.

---

## IX. Quality, tests, and technical debt

### IX.1 Tests and CI

Automated tests: **Not found in codebase**. Test script: **Not found in codebase**. GitHub Actions workflows: **Not found in codebase**. The only quality script is ESLint (`package.json` `lint`).

### IX.2 Markers

Search for TODO, FIXME, HACK, and XXX found no matches. Debt is unmarked.

### IX.3 Debt register

| Item | Status | Evidence |
| --- | --- | --- |
| Regions do not transmit to each other | Built limitation | `stepRegion` has no inter-region flow |
| Seed can apply on every quarter-day step of the seed day | Built behaviour | `stepRegion` seed block |
| Policy change recomputes history | Built behaviour | `withPolicy` + `WeakMap` cache; clock not reset |
| Campaign does not spend MCM stock | Partial logistics | `stepRegion` vs `snapshotAt` supply formula |
| MCM stock not shown on live status bar | Partial | `ConsoleStatusBar` vs unused `StatusBar` |
| Global hospitals decorative for surge | Partial | `hospitalStates` uses scenario hospitals only |
| Eight cities use a metric proxy | Partial | `computeCityMetrics` |
| Pathogen toggles do not affect the sim | Partial | `pathogenEnabled` |
| Sandbox seed editing missing | Partial | `blankPreparedness` description vs `ScenarioPicker` |
| `t0Utc` unused | Partial | set in `baseScenario`, unread by clock and engine |
| Mobility dash animation | Not found in current map component | comment in `map-style.ts` |
| No scoring, budget, debrief, export | Not found in codebase | Section IV |
| No agent / belief / compliance layer | Not found in codebase | Section III.3 |
| No tests | Not found in codebase | no test files |
| Stale Stellar docs | Partial | `PROJECT.md`, `docs/DEVELOPMENT_HISTORY.md` |
| Leftover AAPEI site | Partial | `src/app/(site)/` |
| Unused dependencies | Partial | `package.json` vs `src/` imports |
| Leftover AIS scripts | Partial | `scripts/check-ais-health.mjs` and probe scripts |
| Unused data files | Partial | submarine cables; who-gho-seed |
| Unused `findNearestCity` | Partial | exported, never called from `src/` |
| Desktop-first console | Built constraint | landing page mobile note |

---

## X. Safety and product constraints already in the repository

These constraints are written into the current product files and should stay attached to any later drill design.

- Civilian preparedness and training only (`README.md`, `src/app/page.tsx` footer).
- Educational models, not medical guidance (`README.md`, `world-state.ts`, `pathogens.ts`).
- No biological warfare scenarios, weaponization, attack planning, or synthesis (`docs/SCOPE_STRATEGIC_FORCES.md`, catalog comments).
- Historical pathogen names are profiles only (`pathogens.ts`, `README.md`).
- Hospital sample is not a complete facility inventory (`README.md`, `build-hospitals.mjs`).
- City corridors are not tracking of real people (`major-cities.ts`, `CityDetailPanel`).

---

## XI. Inventory snapshot

| Item | Count |
| --- | --- |
| npm packages in this repo | 1 (`bastion`) |
| App routes | 8 |
| API routes | 0 |
| Tests | 0 |
| Preparedness components | 13 |
| AAPEI components | 9 |
| Brand components | 2 |
| Preparedness lib modules | 9 |
| Pathogens | 20 |
| Scenarios | 4 |
| SEIR regions | 8 |
| Scenario hospitals | 8 |
| Supply nodes | 4 |
| Major cities | 16 |
| Global hospital sample points | 3,872 |
| WHO context entries | 11 |
| Commits on `main` | 19 |
| Bastion-era commits | 6 |

Source lines under `src/` (TypeScript, TSX, and CSS): 10,803 across 48 files, of which `globals.css` is 4,855 lines. Preparedness library: 1,916 lines.

---

## XII. Roadmap

Roadmap items below are gaps found by audit. They are labelled **Planned** only when a repository document already names the work. Otherwise they are labelled as gaps: **Not found in codebase**, with the reason they matter to a decision drill.

### XII.1 Make the current drill honest and testable

These items repair behaviour that the current console already presents to the user.

1. Apply each seed event once, on the first step of its calendar day. **Gap.** Current code can re-apply the seed on each quarter-day step (`stepRegion`).
2. Apply a policy change from the current sim time forward, and keep the history already run. **Gap.** Current `withPolicy` rebuilds from day 0.
3. Show MCM stock and recovered totals on the live status bar, or remove the unused `StatusBar`. **Gap.**
4. Either spend stock when the campaign runs, or stop describing stock as a consumed resource. **Gap.**
5. Add unit tests for `stepRegion`, `effectiveBeta`, `snapshotAt`, seed timing, and policy application. **Gap.** No tests exist today.
6. Add a CI workflow that runs lint and those tests. **Gap.**

### XII.2 Complete the decision drill

These items are required if Bastion is to be a crisis wargame in the sense of scored decisions. None of them is implemented.

1. Scenario objectives and a scoring scale. **Not found in codebase.**
2. Pass and fail conditions tied to deaths, unmet hospital demand, or stock-out. **Not found in codebase.**
3. A budget or political cost for each lever. **Not found in codebase.**
4. Discrete decision turns, or a documented continuous-command mode with a recorded timeline of lever changes. **Not found in codebase.**
5. Debrief: compare the chosen path with a baseline path. **Not found in codebase.**
6. Export of the run timeline, lever log, and totals. **Not found in codebase.**

### XII.3 Deepen the model only as far as the drill needs

1. Inter-region importation during the run, if scenarios are meant to show spread "across connected regions" as the README currently says. **Gap.** Today only seed events create cases in a new region.
2. Optional delayed observation, so the user sees a believed picture that can differ from integrator truth. **Not found in codebase.**
3. Link the eight unlinked cities to SEIR regions, or label the proxy more prominently in the city list. **Partial** today.
4. Replace synthetic hospital points with a documented open extract when a larger static file is acceptable. The hospital builder comment already names healthsites.io / OSM as the preferred later source (`scripts/build-hospitals.mjs`). That replacement is **Planned** in the sense of a written preference, and **Not found** as a committed extract.

### XII.4 Clean the repository around the product

1. Retire or isolate the AAPEI routes. **Gap.**
2. Update or archive stale Stellar and ICBM hosting docs. **Gap.**
3. Remove unused dependencies and leftover AIS scripts. **Gap.**
4. Remove unused data files, or wire them if they are meant to be layers. **Gap.**
5. Rename leftover `osiris` / `stellar` CSS classes when a visual pass is scheduled. **Gap.** Cosmetic.

### XII.5 What should stay out of scope

The repository already refuses biological warfare, weaponization, attack planning, synthesis, and clinical authority claims (`docs/SCOPE_STRATEGIC_FORCES.md`). Later scoring and debrief work should stay inside civilian preparedness drills.

---

## XIII. Document control

| Field | Value |
| --- | --- |
| Document | BASTION - Crisis Wargame Simulation Platform |
| Version | 1.0 |
| Date | 21 December 2026 |
| Author | Jon Gurakuqi, Munich, Germany |
| Basis | Repository audit of commit `e1b5f83` |
| Companion notes | `docs/_audit_notes.md` |
| Next review trigger | Any change to `world-state.ts`, `scenarios.ts`, `pathogens.ts`, or `PreparednessShell.tsx` |

End of master plan.
