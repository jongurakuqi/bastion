# Prompt 23, Phase 0: street people baseline

Status: IN PROGRESS. This file is written as the work goes, so a cut-off loses nothing. Sections marked "pending" have no numbers yet.

Scope: measure the street people of the current build against the Prompt 23 section B4 meters. No product code was changed. Nothing is fixed here. All people are DEMO DATA (a synthetic sample on real OpenStreetMap routes).

Rerun everything: `tools/prompt-23/npc/run.sh` (pending, see section 7).

## 1. What exists today (inventory)

There are three separate "people" systems. They do not share state.

| System | Code | Where it shows | What decides behaviour |
| --- | --- | --- | --- |
| Hologram street people (`CityCrowd`) | `src/lib/hologram/city-engine.ts:352`, `src/lib/hologram/people.ts:102` | Street level, on real streets. These are the people a player sees when zoomed in. | `poseAtHour` (people.ts:102-190): a closed-form function of the clock hour, the weekday flag, one fixed random number `u`, the role, the pace, the route length and the school-closed flag. |
| Flat-map sidewalk dots (`StreetCrowd`) | `src/lib/preparedness/street-crowd.ts:115`, `src/components/preparedness/StreetCrowdLayer.ts` | Flat map from zoom 11.15, faded out by the hologram between zoom 10.4 and 12.2 (StreetCrowdLayer.ts:234). Invisible at street level, but still stepped every frame (StreetCrowdLayer.ts:217-220). | `step` (street-crowd.ts:405-456) walks each dot through one of the 1,000 day patterns of `patterns.ts` on a synthetic grid. |
| Needs agents (`src/lib/agents/`) | `model.ts`, `utility.ts`, `world.ts`, `links.ts` | People panel only (`PeoplePanel.tsx`). Never placed on a street. | Utility choice over 7 needs and 21 activities, with a shared world and a link table. |

The rest of this file is about the first system unless it says otherwise, because it is the only one visible at street level.

### 1.1 Hologram street people, in detail

- Count and placement: `addTile` (city-engine.ts:381-465) puts `perRoute` people on every route of a loaded tile. Routes are walking paths between two doors, built by the tile worker (`src/lib/hologram/tile.worker.ts`) with A-star over the OpenStreetMap road graph. `perRoute` is 8 to 24 (`streetSample`, city-engine.ts:78). Only the sharpest tile level gets people (HologramCityLayer.ts:1140-1145).
- Bound for life: a person never leaves the one route it was created on (`t.route[i]`, city-engine.ts:436). Home door and destination door are the two ends of that route.
- Roles: 10 (`ROLES`, people.ts:10): office, shop, student, teacher, nurse, retiree, child, night, delivery, driver. `roleFor` (people.ts:43-54) makes every 16th person a driver and every 16th a delivery rider by index, the rest by a hash and by the destination kind.
- Behaviours: 8 drawn behaviours plus "indoors". 12 different sentences on the person card. The branches, in the order the code tests them:
  1. Driving loop (people.ts:118-129): on the route all day, position is `hour * pace` wrapped around the route length, so the car jumps from the far door back to the home door at the end of every lap.
  2. Delivery loop (same branch, slower).
  3. Night shift walk (people.ts:131-141): out from 19:00 to 06:30, one slow pass along the route.
  4. On the street because school is closed (people.ts:143-154): school roles, 08:00 to 15:00 on weekdays, one slow pass toward the school door.
  5. Out for lunch (people.ts:165-175): 28 percent of non-retirees, 12:06 to 13:24.
  6. Indoors at home (not drawn).
  7. Walking to the destination.
  8. Standing at the destination door (drawn as a point 6 to 16 m before the route end, city-engine.ts:765).
  9. Walking home.
- Day pattern: leave at `7.1 + u * 1.4` (07:06 to 08:30), walk the route once, stay `7.5 + u * 1.2` hours, walk back once (people.ts:156-160). Retirees leave at 10:12 to 11:00 and stay 2.5 hours. Weekends: leave 10:00 to 11:36, stay 2 to 4 hours. The same `u` sets departure and stay, so the two are not independent.
- The "1,000 day patterns": each person gets a pattern id (`t.pat[i] = (seed + i * 17) % 1000`, city-engine.ts:443). The id is read in exactly one place, the card text (city-engine.ts:824). It does not move anyone. The 1,000 patterns drive only the flat-map dots.
- Second motion source, "parade" (city-engine.ts:538-564): every frame, the frame time is added to `this.parade` (city-engine.ts:513, always, also while the clock runs). Every walker except drivers is then pushed along its route by a triangle wave of `parade * speed`, folding at `max(12 m, 35 percent of the route)`. This is wall-clock time, not scenario time. On the way back the person moves backwards while the heading tick still points forward (`t.dir` is not flipped).
- Standing people do not move at all (`spot`, city-engine.ts:750-775, has no time term for mode 2).
- Perception: none. No agent reads another agent's position or state to decide anything.
- Memory: none that changes behaviour. `met` (city-engine.ts:338) keeps up to three ids of people stood next to, for the card text only.
- Social links: none. No households, coworkers or friends.
- Personality: none. `u`, role and pace are the only per-person values.
- Reaction to policy: only `schoolClosed` reaches `poseAtHour`. `distancing` widens the sidewalk offset (city-engine.ts:764) and slows the parade (city-engine.ts:555). `travelReduction` is not read by any street-people code. `mobilityFactor` (city-engine.ts:66) and `streetShare` (city-engine.ts:93) have no callers.
- Link to the transmission numbers: one way only, model to street. `assignStates` (city-engine.ts:482-498) colours people from the city's infected shares. `spread` (city-engine.ts:615-648) runs once per ten simulated minutes, marks a healthy person next to an infectious one as infected with a hash roll, and writes a log line. Nothing flows back: street contacts do not change the model's numbers. Infection state does not change behaviour.

### 1.2 What is seeded and what is not

| Input | Seeded by | Finding |
| --- | --- | --- |
| Who is on a route, role, pace, `u`, name | Tile coordinates only: `seed = mesh.x * 7919 + mesh.y * 104729` (city-engine.ts:427) | The run seed in the URL (`seed=527D-C525`) is never read by any street-people code. Every run of every scenario shows the same people on the same street. |
| Where a person is along the route | Scenario clock hour (seeded, replayable) plus `parade` (wall-clock frame time, city-engine.ts:513) | Position depends on how long the page has been open and on the frame rate (frame time is clamped at 0.05 s, HologramCityLayer.ts:1654). |
| Street infections (`spread`) | Hash of tile seed, pair and time bucket (city-engine.ts:636) | The roll is seeded, but who stands next to whom is not (parade), and it depends on which tiles are loaded at that moment. |
| Flat-map dots (`StreetCrowd`) | Nothing. `unit()` is a sine hash of a global counter `seq` (street-crowd.ts:298, 371, 623) | `Math.random()` at street-crowd.ts:576 and 587. `performance.now()` drives the step (StreetCrowdLayer.ts:106, 218). Spawn order depends on camera moves. Not replayable. |
| Needs agents | `createWorld(seed = 1)` (world.ts:121) | No unseeded source found by the scan. |

`Math.random`, `Date.now`, `performance.now` and `new Date()` were searched for in every file listed above by `tools/prompt-23/npc/inventory.ts`; the hits are in `docs/audit/prompt-23/data/npc-inventory.json`.

### 1.3 The clock the street people see

The scenario clock is not what reaches the crowd. `clockSec` is `lastUploadRef.current?.snap.time` (PreparednessMap.tsx:461), and that snapshot is only replaced when the integrator has taken a new step (PreparednessMap.tsx:722-725). A step is 0.25 days (`DT_DAYS`, world-state.ts:20). So the street people are told the time once every 6 simulated hours. In Munich the hours they see are near 00:46, 06:46, 12:46 and 18:46 plus the overshoot of one push. The morning walk to work (07:06 to 08:30) and the walk home (14:36 to 17:20) fall between those moments. Measured numbers for this are in section 4 (pending).

### 1.4 The two panel sentences

- "Each person follows one of 1,000 day patterns: who they stop for, and how many hours they stay home." (BuildingCard.tsx:75, and CityDetailPanel.tsx:133 says "They walk one of 1,000 day patterns".) For the flat-map dots this is what the code does. For the hologram street people, the ones the building card sits next to, it is not: the pattern id is a label, nobody stops for anyone, and hours at home come from `u`, not from the pattern.
- "A share of residents stays on the street at every hour. The rest are home at night, and walk to work or school in the morning." (`placeRule`, city-engine.ts:113.) Partly true in the code: drivers and delivery riders (2 in 16) are out at every hour, night staff from 19:00 to 06:30. Measured shares by hour are in section 4 (pending).

## 2. What "pattern" means in these measurements

Today's street people have no pattern objects to count, so the meters need a definition. It is stated here once and used everywhere.

- **Activity**: the branch of `poseAtHour` that applies to a person at a moment. 8 drawn activities exist (list in 1.1).
- **Pattern**: the tuple (activity, route, direction). Route is the tile key plus the route index. Direction is +1 toward the destination door, -1 toward home. Two people show the same pattern when they do the same thing on the same street in the same direction.
- **Repeating within 60 s** (headline reading): a visible person whose pattern is shown, at that moment or at any moment of the previous 60 s, by at least one other person visible in the same view. This is the reading that matches what Prompt 23 section B2 is after: a pattern "just seen" should not be seen again.
- Other readings are reported next to the headline so the number cannot hide anything: the same with role added (stricter), activity only (coarser), a person returning to a pattern it left within 60 s, a person walking back over ground it covered within 60 s (the parade), and a person that did not move for the whole 60 s.
- **Street**, for the diversity score: one route.
- Pace, door offset and departure minute are continuous parameters of a pattern, not separate patterns.

Why this definition and not a finer one: anything finer (adding pace or position) makes every person unique by construction and the meter reads 0 for any crowd, including a crowd of identical walkers one metre apart. Anything coarser (activity only) reads near 100 for any crowd with 8 activities. The tuple is the smallest thing a viewer would call "the same thing on the same street".

## 3. Baseline against the Prompt 23 targets

Pending. Filled in as each run ends.

## 4. Results as they come in

(appended below)
