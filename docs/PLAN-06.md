# PLAN-06 - Interaction patterns: calibration, identity, collective behaviour, media, interface integrity

Status: PROPOSED, awaiting approval. No code written.
Sources: `NPC - Interaction Patterns (1).pdf` (build prompt 06, 7 pages), `Bastion_Screenshots_Jon_Gurakuqi.pdf` (13 screenshots of the console as it runs today).
Audit date: 27 November 2026. Shared findings and decisions D1 to D10 are in [ROADMAP.md](./ROADMAP.md).

Player role and scope: the player is always the responder. Everything in this plan models people, institutions and information around an outbreak. Pathogen behaviour stays a set of abstract game parameters and this plan adds none.

## 1. Audit

### 1.1 What prompt 06 builds on, and what is here

Prompt 06 says prompt 05 "established exact population accounting, three simulation tiers with lossless promotion and demotion, the interaction pattern grammar, personas, the novelty engine and contact events", and that these may only be changed through their published interfaces. The text of prompt 05 was not supplied and is not in the repository.

| Prompt 05 item | Found in the repository | Evidence |
| --- | --- | --- |
| Exact population accounting | Partly | `src/lib/population/counts.ts` splits integer counts by largest remainder; `scripts/population-stress.ts` passes (totals match after split and merge, a country stays within 2 percent of its population at every band). `src/lib/agents/model.ts` conserves people and infections when one dot is split and merged; `scripts/agents-model-check.ts` passes |
| Three simulation tiers | No | There are three separate people renderers: grid dots (`PopulationLayer.ts` with `sim.worker.ts`), the hologram crowd (`city-engine.ts`) and the street crowd (`street-crowd.ts`). They do not hand people to each other |
| Lossless promotion and demotion | No | No match for promote or demote in simulation code |
| Interaction pattern grammar | No | `src/lib/hologram/patterns.ts` holds 1,000 day patterns. By its own header they are one template with different paces, meetings and stays, not a grammar |
| Personas | No | `src/lib/agents/model.ts` has traits (age band, job, health, trust and others) held as counts per dot. There are no named personas |
| Novelty engine | No | No match |
| Contact events | No | No match. Infection is a regional SEIR integration in `src/lib/preparedness/world-state.ts` |
| Published interfaces for the above | No | Nothing to publish yet |

Consequence: prompt 06 cannot be executed as written, because the contracts it forbids me to change do not exist. Section 6 gives the two ways forward. This is ROADMAP decision D2.

What does exist and will be reused: `src/lib/agents/world.ts` and `links.ts` (shared world state, 28 links, 22 applied), `model.ts` (traits and count-conserving dots), `utility.ts` (7 needs, 21 activities, a decision with a plain-language reason). All three checks pass today. None of it is wired into the map or the SEIR worker; it runs only inside the People panel.

### 1.2 Engineering standards in prompt 06, against today

| Standard | Required | Today |
| --- | --- | --- |
| Reproducibility | Same seed, scenario version, data-snapshot version and action sequence give bit-identical output; run manifest | Four `Math.random()` calls in simulation code (`city-engine.ts` lines 474 and 674, `street-crowd.ts` lines 576 and 587). Scenario start time comes from `new Date()` in `scenarios.ts`. No seed input, no manifest |
| Provenance | Every parameter has a source; a parameter without one fails the build | No provenance field anywhere. Link strengths in `links.ts` are stated in the file as drill defaults, not fitted values |
| Auditability | An "Explain" action for any agent or building | The People panel explains six sampled agents. Nothing on the map can be explained |
| Testing | Unit, property and integration tests | Five standalone check scripts, all passing. No runner |
| CI | Type check, lint, tests, determinism hash, provenance check, performance gate at 10 percent | None. No `.github/` directory |
| Observability | Frame time, worker tick time, counts | A debug HUD (`RenderHud.ts`) behind `?debug` |
| Data registry | One registry, versioned dataset files, build scripts under `tools/` | Data sits in `public/data/` without versions. Build scripts sit in `scripts/`. No `data/` or `tools/` directory |
| Security | Server-side proxy for any language-model API, cost ceiling, deterministic fallback | No server code exists. `@anthropic-ai/sdk` is installed and never imported |
| Heavy work in workers | Required by the project rule | The grid dots run in a worker. The hologram crowd and the street crowd are stepped on the main thread (`HologramCityLayer.ts` line 1534, `StreetCrowdLayer.ts` line 72) |

## 2. Capability 5 as it stands today: who draws on the screen

Capability 5 asks for one interface layout manager that owns every screen-space element. Today there are many owners.

### 2.1 Inventory

| Element | File | How it is placed |
| --- | --- | --- |
| Floating panels (People, Legend, layers and others) | `HoloPanel.tsx` | Own registry. A new panel steps left, then down, up to 24 tries; a coverage cap folds the oldest untouched panel |
| Building labels and selection ring | `HologramOverlay.ts` | Hand-built DOM nodes, capped at 14 labels, no test against each other or against panels |
| Ask the map pins and answer card | `AskMap.tsx` | Projects map points itself |
| Building card, country card | `BuildingCard.tsx`, `CountryCard.tsx` | Fixed positions |
| Hospital cluster bubbles | `HospitalClusterLayer.ts` | Projects map points itself |
| Street crowd | `StreetCrowdLayer.ts` | Own projection |
| Navigation widget, minimap, telemetry bar, mission bar, time control, status bars | `NavWidget.tsx`, `MiniMap.tsx`, `TelemetryBar.tsx`, `MissionBar.tsx`, `TimeControl.tsx`, `StatusBar.tsx`, `ConsoleStatusBar.tsx` | CSS positions |
| City detail panel, briefing overlay, shortcuts overlay, settings | `CityDetailPanel.tsx`, `BriefingOverlay.tsx`, `ShortcutsOverlay.tsx`, `SettingsPanel.tsx` | CSS positions |
| Map labels | MapLibre style (`geo-style.ts`, `map-style.ts`) | MapLibre collision engine, which knows nothing about the DOM elements above |

Stacking order is spread over 67 `z-index` rules in `globals.css` and 4 in `holo.css`.

### 2.2 What can be kept

`HoloPanel.tsx` already has a registry, an overlap test and a "last touched wins" rule. That is the seed of a layout manager, but it only knows about panels. The camera stress test (`scripts/camera-stress.ts`, 500 actions) is the model for the validation run this capability asks for.

### 2.3 Evidence from the screenshots

These are what the 13 screenshots show. Each one becomes a named regression test in phase 1.

| # | Observed | Cause, as far as the code shows | Test |
| --- | --- | --- | --- |
| S1 | At narrow widths the header collapses: wordmark, clock, search and tabs overlap | Header items are absolutely positioned with no breakpoint below desktop width | Header has no overlapping boxes from 360 px to 2560 px |
| S2 | Map Layers panel sits on top of the People panel | Both are `HoloPanel` with `pinned`, and pinned panels are excluded from giving way | No two managed rectangles intersect |
| S3 | Mobile view (412 by 915): People, Pathogens, a country card and the navigation widget all overlap | No small-screen layout exists | On screens under 600 px wide, at most one panel is open and the rest are in a dock |
| S4 | Dozens of school labels stacked on each other in a city view | Labels are not tested against each other | Zero label-label intersections; lower priority labels are dropped, not stacked |
| S5 | A country card titled "Libya" is open while the view is London | Cards have no lifecycle; nothing closes a card when its subject leaves the view or the band changes | Card closes within 1.5 s of its anchor leaving the screen, and on band change |
| S6 | Attribution text overlaps the clock | Map attribution is outside any layout | Attribution has a reserved slot |
| S7 | "1 Issue" badge bottom-left | Next.js development overlay. The underlying error was not captured in the screenshot | Console error count is zero during the validation run |
| S8 | Hologram buildings blown out to white at 3D CITY zoom in New York | Rendering, not layout. Belongs to prompt 04 workstream WS5 (colour fix), which is unfinished | Out of scope here, listed so it is not lost |
| S9 | Ask the map answers "Where is Munich?" with "Nothing in this scenario matches that." | `ask-map.ts` searches scenario entities only, not places | Out of scope here; belongs to prompt 04 item E |

S8 and S9 are real defects but are not part of prompt 06. I will not fold them into this plan silently. They are covered by ROADMAP decision D10.

## 3. Affected modules

Changed only through their existing exports unless stated.

| Module | Change |
| --- | --- |
| `src/components/preparedness/HoloPanel.tsx` | Placement and coverage logic move into the layout manager. The component keeps its props |
| `HologramOverlay.ts`, `AskMap.tsx`, `BuildingCard.tsx`, `CountryCard.tsx`, `CityDetailPanel.tsx`, `HospitalClusterLayer.ts`, `Legend.tsx`, `NavWidget.tsx`, `MiniMap.tsx`, `TelemetryBar.tsx`, `MissionBar.tsx`, `PeoplePanel.tsx` | Each registers its rectangle and priority with the layout manager and reads its position back. None keeps its own placement rule |
| `src/app/globals.css`, `src/app/holo.css` | The 71 `z-index` rules are replaced by one ordered layer scale |
| `src/lib/hologram/city-engine.ts`, `src/lib/preparedness/street-crowd.ts` | `Math.random()` replaced by the seeded source; local avoidance replaces the current pass-through movement; stepping moves to a worker |
| `src/lib/hologram/patterns.ts` | Kept as a fallback set. The new pattern grammar generates the patterns that count toward the 3,000 target |
| `src/lib/agents/world.ts`, `links.ts` | The five collective-state variables are added as derived keys. Existing keys and their tests are unchanged |
| `src/lib/agents/model.ts`, `utility.ts` | Read culture-pack values where they hold drill defaults today |
| `src/lib/preparedness/scenarios.ts`, `catalog.ts` | Take a seed and a scenario version; stop reading the wall clock |
| `src/lib/ui/prefs.ts` | Stores the pinned-card dock and the media language toggle |

Not touched: `src/lib/camera/rig.ts` and `src/components/preparedness/map-camera.ts`. The layout manager reads the camera band and viewport; it never moves the camera. The interface must never block camera motion, which is tested.

## 4. New modules

| Path | Purpose |
| --- | --- |
| `src/lib/layout/manager.ts` | The single owner of screen-space rectangles. Pure logic, no DOM, so it runs under the test runner |
| `src/lib/layout/priority.ts` | The priority table: who yields to whom |
| `src/lib/layout/cards.ts` | Card lifecycle state machine: open, pinned, docked, closing, closed, with "Reopen last" |
| `src/components/preparedness/CardDock.tsx` | Side dock for pinned cards |
| `src/lib/sim/random.ts` | One seeded random source, split by stream so adding a consumer does not shift the others |
| `src/lib/sim/manifest.ts` | Run manifest: seed, scenario version, data-snapshot version, action sequence, code version, output hash |
| `src/lib/sim/avoidance.ts` | Reciprocal collision avoidance on typed arrays, run in the crowd worker |
| `src/lib/data/registry.ts` | The one data registry: dataset id, version, file, licence, source, retrieval date |
| `data/culture/<country>/<city>.json`, `data/culture/<country>/_national.json` | Calibration packs with inheritance: city overrides nation, nation overrides global default |
| `src/lib/culture/pack.ts` | Loads, validates and resolves a pack |
| `src/lib/identity/names.ts` | Name generation with a uniqueness guarantee |
| `src/lib/collective/state.ts` | The five latent variables and their asymmetric update |
| `src/lib/patterns/grammar.ts` | Pattern grammar, structural signature, conditional patterns |
| `src/lib/media/outlets.ts`, `grammar.ts`, `feed.ts` | Fictional outlets, headline grammar, the feed and its effect on collective state |
| `src/components/preparedness/MediaTicker.tsx`, `SensitivityPanel.tsx`, `ExplainCard.tsx` | Ticker, sensitivity analysis, "Explain" |
| `tools/` | Dataset build scripts and the provenance check. Existing `scripts/build-*.{mjs,ts}` move here |
| `docs/METHODOLOGY.md` | Phase 6 deliverable |

## 5. Data contracts

Shapes are proposals for review. Field names are settled in phase 1 of each capability and then frozen behind a schema version.

**Sourced value.** Every calibrated number is `{ value, unit, source, retrieved, note? }`. `source` is a citation to a published dataset or paper. The provenance check fails the build when a value has no source. Where no published figure exists, the value is marked `"source": "assumption"` with a written reason, and assumptions are counted in every phase report. I will not present an assumption as a measurement.

**Culture pack** (`data/culture/<country>/<city>.json`):

```json
{
  "schema": 1,
  "id": "de/munich",
  "inherits": "de/_national",
  "dataVersion": "2026-11",
  "timeUse": { "workStart": { "value": 0, "unit": "hour", "source": "", "retrieved": "" } },
  "household": {},
  "mobility": {},
  "institutions": {},
  "names": { "given": "ref", "family": "ref" }
}
```

The zero and empty strings above are placeholders for the shape, not values. Real values are entered only with their source.

**Identity.** `nameOf(cityId, personIndex, seed) -> { given, family }`. Deterministic, no stored table of people. Guarantee: for a city of N people, the name space is at least 5 N (the capacity check in the prompt), and the mapping is a bijection onto the first N slots, so duplicates are impossible by construction and not merely unlikely.

**Collective state.** Five values in 0 to 1 per region: perceived risk, institutional trust, restriction fatigue, social solidarity, interpersonal suspicion. Update is asymmetric (trust falls faster than it recovers; fear rises faster than it fades) with hysteresis thresholds. All rates are sourced values.

**Pattern.** A sequence of steps, each `{ activity, place type, duration range, company, condition? }`. Two patterns are structurally distinct when their signatures differ, where the signature is the ordered list of (activity, place type, company class) with durations bucketed. Parameter-only variants do not count. A pattern is conditional when at least one step carries a condition on collective state.

**Media item.** `{ id, outletId, day, template, slots, tone, effect }`. Outlets are fictional and listed in one file. Every surface that shows an item carries the label "Simulated media environment" and the label cannot be turned off.

**Run manifest.** `{ seed, scenarioVersion, dataVersion, codeVersion, actions[], outputHash }`. Shared with PLAN-08 (Resume strip) and PLAN-09 (exports).

**Layout request.** `{ id, kind, priority, anchor?, size, pinned }` in, `{ x, y, visible, docked }` out.

## 6. Migration steps

Two routes, depending on ROADMAP decision D2.

**Route A - prompt 05 is supplied (recommended).** Build prompt 05 first under its own plan. PLAN-06 phases 2 to 5 then attach to its published interfaces as prompt 06 intends.

**Route B - prompt 05 is not supplied.** I write `docs/CONTRACTS-05.md`, a minimal statement of the five things prompt 06 depends on (accounting, tiers, grammar, personas, contact events), reconstructed from the one sentence in prompt 06 and from the code that exists. You approve it before any phase that depends on it. This is a reconstruction and will be labelled as one.

Phase 1 depends on neither route. It needs no prompt 05 contract and can start as soon as ROADMAP phase 0 is done.

Steps common to both:

1. ROADMAP phase 0: commit, test runner, CI, lint to zero, seeded random source and run manifest.
2. Move dataset build scripts to `tools/`, put datasets under `data/` with versions, register them.
3. Introduce the layout manager beside the current code, move one element at a time, delete the old placement rule only when its regression test passes.
4. Move crowd stepping into a worker before adding avoidance, so the frame budget is measured before and after.
5. Add collective state as derived keys in the existing world table, one link at a time, each with an ablation test in the style of `scripts/agents-world-check.ts`.

## 7. Risks, and constraints I must report

| # | Item | Risk | Proposal |
| --- | --- | --- | --- |
| R1 | Prompt 05 missing | The largest phases are planned against contracts nobody has seen | Decision D2, routes A and B above |
| R2 | Validation "within 10 percent of time-use surveys" | Needs real survey tables (for example the Harmonised European Time Use Survey for Germany, the UK Time Use Survey). I have not retrieved them and cannot confirm what granularity is published for Munich or Greater London specifically | Phase 2 starts with a data availability report. Where only national figures exist, the city pack inherits them and says so. I will not invent city figures |
| R3 | Unique full names for every resident | Real name-frequency lists have licences, and generated names can coincide with real people | Use openly licensed frequency lists, record the licence, and state in `METHODOLOGY.md` that names are synthetic and any match is coincidence. This is the "design choice" the prompt asks to be documented |
| R4 | 3,000 structurally distinct patterns, 300 conditional | Easy to reach by counting near-duplicates. The 1,000 patterns in the repository today would count as very few under the signature rule | The signature definition in section 5 is fixed before generation. The count is reported by the test, not by me |
| R5 | Synthetic media | Could be mistaken for real reporting or name real organisations | Fictional outlets only, permanent label, a blocklist test against real outlet names, no real people named |
| R6 | Optional language-model mode | Needs server code and a key. No server code exists until PLAN-07 | Template grammar is the shipped baseline. The model mode stays off behind a flag until PLAN-07 phase 2 exists, then goes through a server proxy with a cost ceiling and falls back to the grammar |
| R7 | Frame budget | Avoidance plus layout on every frame can break the 60 fps target | Avoidance in the worker on typed arrays; layout solved only when a rectangle changes, never per frame. Performance gate at 10 percent in CI |
| R8 | Parquet export | Needs a writer library, which adds weight | CSV first. Parquet loaded on demand only when the user asks for it. Library chosen and recorded in phase 4 |
| R9 | The project rule | `.cursor/rules/bastion.mdc` still makes prompt 04 the source of truth, with WS5 unfinished and WS3, WS4, WS6 not started | Decision D10. I will not start this plan while the rule says otherwise |

Targets are not lowered silently. If a target cannot be met, the phase report says which, by how much, and why.

## 8. Test strategy

| Layer | Scope |
| --- | --- |
| Unit | Layout solver, card state machine, pack inheritance, name bijection, collective-state update, signature function, headline grammar |
| Property | No two managed rectangles intersect for random inputs; split and merge conserve counts; a name is never issued twice; a headline is never repeated in a run |
| Determinism | Same manifest gives the same output hash, checked in CI on two runs |
| Provenance | Build fails when a calibrated value has no source |
| Layout validation | The run the prompt defines: 500 mixed operations (pan, zoom, band change, select, pin, resize, open and close) with zero overlaps and zero orphaned cards, plus regression tests S1 to S7 |
| Calibration | Each pack against its survey tables, tolerance 10 percent, per activity and hour band |
| Identity | Zero duplicates across the full population of Munich and of Greater London; capacity factor at least 5 |
| Patterns | At least 3,000 distinct signatures, at least 300 conditional, each conditional pattern shown to fire in a run |
| Media | No real outlet name, label present on every surface, feedback into state bounded |
| Performance | Frame time and worker tick per band, before and after, gate at 10 percent |
| Existing | The five current check scripts keep passing throughout |

## 9. Phases and estimates

Working days of build, excluding your review. Estimates, to be replaced by actuals in each phase report.

| Phase | Content | Depends on | Estimate |
| --- | --- | --- | --- |
| 1 | Interface layout manager, card lifecycle, pinned dock, "Reopen last", three floating cards at most, collision avoidance for crowds, the 500-operation validation, regression tests S1 to S7 | ROADMAP phase 0 | 8 to 11 |
| 2 | Data registry, culture packs with inheritance, complete packs for Munich and Greater London, national fallbacks, calibration validation | Phase 0; data availability report | 8 to 11 |
| 3 | Identity generation, capacity check, zero-duplicate proof for both cities | Phase 2 (name lists live in the packs) | 5 to 7 |
| 4 | Collective state, asymmetric update with hysteresis, pattern grammar, 3,000 patterns with 300 conditional, sensitivity panel, CSV and Parquet export | Prompt 05 contracts (route A or B) | 10 to 14 |
| 5 | Synthetic media layer, ticker at CITY and STREET, feedback into collective state, optional model mode behind a flag | Phase 4 | 6 to 9 |
| 6 | `docs/METHODOLOGY.md`: every model, every parameter with its source, every assumption, known limits | All | 3 to 4 |
| | Total | | 40 to 56 |

Each phase ends with the report the prompt and the project rule define: what works, what is stubbed, fps and frame time per band, test results with output, lines of code, targets missed if any. Then a halt.

## 10. The frictionless rule in this plan

| Principle | Acceptance check |
| --- | --- |
| Remember, do not ask twice | Pinned cards, dock contents, panel layout and the media language toggle survive a reload |
| Recognise, do not re-type | Ask the map keeps its last queries |
| Undo over confirm | "Reopen last" restores an auto-closed card with its previous position |
| Optimistic and instant | A card opens within 100 ms; layout never blocks a camera move, shown by the camera stress test passing with the layout manager active |
| Never lose work | The run manifest is written on every action, so a closed tab can be replayed to the same state |
| Friction only when it buys security | Not applicable to this plan |

## 11. What I need from you before phase 1

1. Decision D2: supply prompt 05, or approve route B.
2. Decision D10: where prompt 04 workstreams WS3 to WS6 sit relative to this plan, so the project rule can be updated.
3. Approval of this plan, or changes to it.
