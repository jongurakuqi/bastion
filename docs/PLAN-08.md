# PLAN-08 - Command dashboard: the entry screen

Status: PROPOSED, awaiting approval. No code written.
Source: `Bastion_Command_Dashboard.pdf` (interface specification, 10 pages, 9 states).
Audit date: 27 November 2026. Shared findings and decisions D1 to D10 are in [ROADMAP.md](./ROADMAP.md).

The build prompt for this screen (prompt 08, "entry flow") was not supplied. Prompt 09 refers to it. This plan is written from the interface specification alone, so anything the specification does not show is listed in section 9 as a question and is not assumed.

Player role and scope: the player is always the responder. A scenario card describes an outbreak to respond to. Pathogen behaviour stays a small set of abstract parameters taken from published epidemiology.

## 1. Audit

| Area | Today |
| --- | --- |
| Entry | `/` is a public landing page (`src/app/page.tsx`, 166 lines) with one action, "Launch console", going to `/console` |
| Choosing a scenario | `ScenarioPicker.tsx` (141 lines) inside the console: one text box filtering `name` and `description`. No tabs, no filters, no cards with metadata, no preview |
| Catalogue | `src/lib/preparedness/catalog.ts` builds 270 drills from eight metros, three seed sizes, three opening postures and a follow-on. Its header says "None of them is a historical outbreak, and none claims a real case count". The picker repeats that sentence to the player |
| Scenario shape | `Scenario` in `types.ts`: id, name, description, start time, four SEIR rates, regions, hospitals, supplies, seeds, policy, optional briefing. No year, category, era, region tag, pathogen link, transmission model, difficulty, play time, verification status or sources |
| Pathogen profiles | `pathogens.ts`: 20 profiles with an R0 range, a fatality figure and SEIR rates. The file calls them "ballpark public-literature ranges for teaching only". No citation per figure |
| Model | `world-state.ts`: regional SEIR in quarter-day steps, deterministic for a given scenario object, with checkpoints. Reusable for the baseline projection |
| Saved runs, recent runs, resume | None. Nothing about a run is stored. The only stored data is interface preferences in `localStorage` |
| Seed | No run seed. Four `Math.random()` calls in crowd code and a wall-clock start time (ROADMAP finding 3) |
| State in the address | Only `?debug` |
| Globe | The console uses MapLibre with a globe projection, driven by the single camera controller. `react-globe.gl` and `three` are installed and never imported. `public/data/geo/countries-110.json` (172 KB) holds simplified country outlines |
| Sound | No audio code and no audio files |
| Theme, header | Dark only. The wordmark header specified in PLAN-07 does not exist yet |

Consequence: the dashboard is a new route. Three things underneath it have to exist first: scenario metadata with sources, a seeded reproducible run, and somewhere to keep runs.

## 2. What the specification shows

Nine states. Each row is something to build and a browser test to write.

| # | State | Behaviour |
| --- | --- | --- |
| 1 | Default | Header "B A S T I O N" and "COMMAND DASHBOARD", scenario count and number shown, sound state with key hint, region and profile. Five tabs with counts: Featured, Historical, Hypothetical, Saved, Recent. Card grid on the left, "00 SPATIAL PREVIEW" on the right |
| 2 | Resume | A strip above the tabs when an unfinished run exists: scenario name, "Day n of m", seed, time saved, "CONTINUE RUN" |
| 3 | Search | Matches title, place and pathogen as the user types |
| 4 | Filters | Category, era, region, pathogen, transmission, difficulty, play time. Sort control |
| 5 | Hover | Hovering a card previews it on the globe. Moving quickly across cards must not queue globe flights |
| 6 | Selected | "LOCKED ON" a scenario. Importation routes drawn as amber dashed arcs. Parameter tiles: R0, incubation, infectious period, fatality |
| 7 | Point exposure | For a point-exposure scenario: a case-onset curve from a log-normal incubation model, and no routes |
| 8 | Baseline projection | "BASELINE PROJECTION - NO INTERVENTIONS": peak day, peak infectious share, attack rate, with the footnote that it is a fully mixed SEIR model with parameters from published ranges, illustrative, before any player action. "OPEN BRIEFING" |
| 9 | Sound | Off by default. Key M toggles. Layered score. Separate levels, saved per device and per account |

Globe controls: drag to rotate with inertia, plus and minus, double-click or a button to recenter, markers on the far side hidden. Legend: scenario, selected, importation route.

Card fields: title, year, place, category, verification status, transmission model, difficulty, play time.

Tab, filters and selection are held in the address, so a link reopens the same view.

## 3. Target design

```
/                     landing, public, unchanged apart from its button target
/dashboard            new. Static shell, client state from the address
/console?s=<id>&seed= existing console, started from "OPEN BRIEFING" or "CONTINUE RUN"

src/lib/scenarios/
  meta.ts             ScenarioMeta type and schema
  registry.ts         authored scenarios + the 270 generated drills, one list
  sources.ts          source records and the provenance check
  search.ts           index over title, place, pathogen; filter predicates
  projection.ts       baseline SEIR and point-exposure curve, pure functions
src/lib/runs/
  store.ts            saved and recent runs, resume record (local first, account later)
src/lib/dashboard/
  url-state.ts        tab, query, filters, selection <-> address
  globe.ts            orthographic projection, great-circle arcs, far-side test, inertia
  sound.ts            Web Audio graph, layers, levels, mute
src/components/dashboard/
  DashboardShell, ResumeStrip, Tabs, SearchBox, FilterBar, ScenarioCard,
  PreviewGlobe, ParameterTiles, ProjectionChart, OnsetChart, SoundControl
```

Proposed decisions, to be recorded as ADRs in phase 1:

| # | Decision | Proposal | Alternative and why not first choice |
| --- | --- | --- | --- |
| A | Preview globe renderer | A small canvas globe: orthographic projection of `countries-110.json`, markers and arcs drawn directly. Far-side hiding and inertia are a few lines of arithmetic, and the dashboard does not load MapLibre | A second MapLibre instance in globe mode: reuses styling, but adds the heaviest library to the first screen and needs its own camera owner beside the console's. `react-globe.gl` with `three`: heavier still, and both are due for removal in ROADMAP phase 0 |
| B | Where runs are stored | Local first (IndexedDB), behind one interface. When PLAN-07 phase 2 exists, the same interface writes to the account and merges local runs on first sign-in | Account only: forces sign-in before a first run, which breaks the frictionless rule |
| C | Is the dashboard behind sign-in | No. Anyone can browse and start a run. Saved, Recent and Resume work locally and follow the account once there is one | Gate it: simpler, but adds friction that buys no security |
| D | In-console picker | Kept as a quick switcher, reading the same registry, so there is one catalogue | Remove it: forces a round trip to the dashboard |

The console camera controller is not touched. The preview globe is a separate drawing with its own small state and never moves the console camera.

## 4. Data contracts

**ScenarioMeta** (proposal):

```ts
type ScenarioMeta = {
  id: string;
  title: string;
  year: number;
  places: { name: string; lat: number; lng: number }[];
  category: "historical" | "hypothetical";
  verification: "confirmed" | "exercise";
  transmission: "contagious" | "point_exposure";
  pathogenId: string;
  difficulty: "medium" | "hard" | "expert";
  playMinutes: [number, number];
  featured: boolean;
  routes: { from: number; to: number }[];
  parameters: Sourced<{ r0: number; incubationDays: number; infectiousDays: number; fatality: number }>;
  sources: SourceRef[];
  version: number;
};
```

The enumerations list only the values visible in the specification. If the specification intends more (an easier difficulty, other verification states), that is question Q4.

**Sourced value and source record.** The same shape as PLAN-06 section 5: `{ value, unit, source, retrieved }`, with `source` pointing at a record holding author or body, title, year, and a locator (DOI or URL). One provenance check serves both plans.

**Run record.** `{ runId, scenarioId, scenarioVersion, seed, day, totalDays, savedAt, manifest }`. The manifest is the one defined in ROADMAP phase 0 and PLAN-06 section 5. The resume strip is drawn from the newest unfinished run record and nothing else.

**Address state.** `?tab=historical&q=ebola&era=2000s&region=africa&difficulty=hard&sel=<id>`. Unknown keys are ignored, invalid values fall back to defaults, and the back button steps through selections.

**Projection.** `baseline(parameters, days) -> { series, peakDay, peakShare, attackRate }` and `onsetCurve(incubation, days) -> series`. Pure and deterministic, so they can be tested against closed forms.

## 5. Historical scenarios, verification status and sources

This section is ROADMAP decision D7. It needs your explicit answer, because it reverses a statement the product makes today.

**What the specification asks for.** Twelve featured cards. Three are hypothetical drills dated 2027: Singapore Importation Drill, Munich Winter Surge, London Mass-Gathering Drill. Nine are real outbreaks marked "Confirmed": SARS in Toronto (2003), West Africa Ebola (2014), Sverdlovsk Anthrax Release (1979), H1N1 Emergence (2009), 1918 Influenza Autumn Wave, Measles in Samoa (2019), COVID-19 in Lombardy (2020), Cholera in Haiti (2010), Pneumonic Plague in Madagascar (2017).

**What the product says today.** The catalogue header, the picker and the README say no scenario is a historical outbreak and none claims a real case count.

**Rules I will hold to if you accept D7:**

1. **Nothing historical is entered from memory.** Every date, place, parameter and count shown on a historical card or in its briefing comes from a published source that is recorded with the scenario: WHO situation reports and Disease Outbreak News, national public health agencies, peer-reviewed papers. I have not retrieved these sources yet and I am not presenting any historical figure in this plan as verified. The titles and years above are copied from your specification.
2. **"Confirmed" has a definition.** A scenario is `confirmed` only when every displayed value has a source record and the provenance check passes. A historical scenario that is not fully sourced ships as hidden, not as "Confirmed".
3. **The parameter tiles in the specification are design values.** R0 3.2, incubation 4.0 days, infectious 7.1 days and fatality 0.4 percent appear on the mock. They are treated as placeholders until the selected scenario's own sourced values replace them.
4. **Ranges, not false precision.** Where the literature gives a range, the card shows the range and the model uses a stated point within it.
5. **A historical scenario is a starting condition, not a replay.** Once the player acts, the run diverges from history. The briefing says so, and no screen presents model output as the historical record.
6. **Sverdlovsk stays on the responder's side.** The card is a point-exposure scenario about recognising a common-source outbreak, finding cases, distributing prophylaxis and absorbing hospital surge. It uses the published case-onset pattern and an incubation distribution only. Nothing about the agent, quantities, release or dispersion is modelled, parameterised or described, and no routes are drawn, exactly as the specification's state 7 shows.
7. **Respect for the events.** These outbreaks killed people, some of them recently. Copy stays factual, with no score framing on real death counts.

**The 20 existing pathogen profiles** carry no citations. Under the provenance rule they either gain sources or are labelled as illustrative. That work is in phase 1.

**Cost.** Sourcing nine scenarios properly is research, not typing. It is the least certain part of the estimate in section 8 and is called out there.

## 6. Risks, and things I must report

| # | Item | Risk | Proposal |
| --- | --- | --- | --- |
| R1 | Prompt 08 missing | The plan may miss behaviour the prompt defines (onboarding, first-run, empty states) | Decision D2. Questions in section 9 |
| R2 | Historical accuracy | A wrong figure on a card marked "Confirmed" damages trust in the whole product | Section 5 rules, enforced by a build check |
| R3 | The attack rate on the mock | The mock shows R0 3.2, incubation 4.0 days, infectious 7.1 days, with peak infectious 20 percent on day 84 and an attack rate of 85 percent. I ran a fully mixed SEIR model with those values on 27 November 2026: seeded with 1 infectious person per 100,000 it peaks at 20.3 percent on day 84, which matches the mock, but the attack rate is 95.3 percent, which is also what the final-size relation gives for R0 3.2. So two of the three figures on the mock agree with the model and the 85 percent does not. The built panel will show the computed value | Confirm the panel should show what the model computes. If 85 percent was intended, it implies a different model (not fully mixed) and the footnote would have to change. Question Q5 |
| R4 | Tab counts | The header reads "270 scenarios" while the tabs show Featured 12, Historical 9, Hypothetical 3, Saved 2, Recent 2. The 270 generated drills are all hypothetical, so the counts do not add up as drawn | Question Q3 |
| R5 | The score | "Original, licensed" music has to be commissioned or licensed by you (D8). I can build the engine, not supply the music | Engine ships silent, with layer slots and levels working, proven with test tones that are never shipped |
| R6 | Autoplay rules | Browsers block audio until the user acts | Sound starts only from "ENABLE SOUND" or the M key, which matches the specification's off-by-default |
| R7 | Resume needs reproducible runs | A seed on the strip is a promise that the run can be reopened exactly | Depends on ROADMAP phase 0 item 6. The strip is not built before the determinism test passes |
| R8 | Sign-in dependency | Saved and Recent "per account" need PLAN-07 phase 2 | Local-first store (decision B) so this plan is not blocked, with the merge tested when accounts exist |
| R9 | Play time | "6-12 min" is shown per card. Nothing measures it today | Derived from scenario length and default clock speed, shown as an estimate, replaced by measured medians once runs are recorded |

## 7. Test strategy

| Layer | Scope |
| --- | --- |
| Unit | Address state round trip; search and each filter; globe projection, far-side test and arc geometry; inertia decay; projection functions |
| Model | Baseline projection checked against the final-size relation and against `world-state.ts` for a single region; onset curve integrates to one; both deterministic |
| Provenance | Build fails when a `confirmed` scenario has a displayed value without a source record |
| Browser | One test per state in section 2. Hover across 20 cards in one second leaves the globe on the last card with no queued motion. Reload and a pasted link restore tab, filters and selection. Resume opens the console at the saved day with the saved seed |
| Sound | Off on first load; M toggles; levels persist per device; nothing plays before a user action |
| Accessibility | Tabs, cards and filters by keyboard; the globe has a text alternative listing place and routes; reduced motion stops inertia and rotation; contrast in dark and light; axe clean |
| Performance | Dashboard interactive without loading MapLibre; first card response within 100 ms; globe at 60 fps while dragging on the test machine, with frame time reported |
| Existing | The five current check scripts and the console keep working; the in-console picker reads the same registry |

## 8. Phases and estimates

Working days of build, excluding your review. Estimates, to be replaced by actuals in each phase report.

| Phase | Content | Depends on | Estimate |
| --- | --- | --- | --- |
| 1 | Scenario metadata and registry, source records and provenance check, the three hypothetical featured scenarios, metadata for the 270 drills, run store with local persistence | ROADMAP phase 0 (seed and manifest) | 3 to 4 |
| 2 | Dashboard route and shell: header, tabs with counts, search, filters, sort, cards, state in the address, resume strip, Saved and Recent | Phase 1; PLAN-07 theme tokens if they exist, otherwise local tokens moved later | 3 to 4 |
| 3 | Preview globe: markers, hover preview without queued motion, selection lock, importation arcs, drag with inertia, zoom, recenter, far-side hiding, legend | Phase 2 | 3 to 4 |
| 4 | Parameter tiles, baseline projection, point-exposure onset curve, hand-off to the briefing and the console | Phase 3 | 2 |
| 5 | Sound engine and controls, accessibility pass, performance pass, acceptance run across all nine states | Phase 4 | 1 to 2 |
| | Total | | 12 to 16 |

Not inside this estimate: researching and sourcing the nine historical scenarios (section 5). I estimate 1 to 2 days per scenario done properly, 9 to 18 days in total, and I hold that figure loosely until the first one is done. The dashboard can ship with the three hypothetical scenarios and the 270 drills while historical ones are added one at a time as each passes the provenance check.

Each phase ends with a report: what works, what is stubbed, test results with output, frame time, lines of code. Then a halt.

## 9. Questions

| # | Question | My default if you do not answer |
| --- | --- | --- |
| Q1 | Supply prompt 08, or confirm the interface specification is the whole requirement | Treat the specification as the whole requirement |
| Q2 | Does `/dashboard` replace `/` for signed-in users, or sit beside it | Beside it; the landing page button goes to the dashboard |
| Q3 | Where do the 270 generated drills appear, given Hypothetical shows 3 | Authored scenarios first in each tab; generated drills reachable by search and by an "All drills" filter; the header count is the true total |
| Q4 | Are there difficulty or verification values beyond those drawn | Only the drawn ones |
| Q5 | Baseline projection: show the computed attack rate (95.3 percent for the mock's values) or change the model to one that gives 85 percent | Show the computed value from the fully mixed model, as the footnote on the mock describes |
| Q6 | Decision D7, historical scenarios under the rules in section 5 | Not started without your yes |
| Q7 | Decision D8, the score | Engine ships silent |

## 10. The frictionless rule in this plan

| Principle | Acceptance check |
| --- | --- |
| Remember, do not ask twice | Tab, filters, sort, selection, globe orientation and sound levels return after reload and on another signed-in device |
| Recognise, do not re-type | `/` focuses search; a pasted link restores the exact view; recent searches offered |
| Undo over confirm | Removing a saved scenario shows a 10-second undo and no confirmation dialog |
| Optimistic and instant | Card hover and selection respond within 100 ms; hover never queues globe motion |
| Never lose work | A run autosaves; the resume strip returns to the saved day and seed after a closed tab or an expired session |
| Friction only when it buys security | No sign-in wall on browsing or starting a run |
