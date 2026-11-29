# DIAG-13 - Why a street could look empty, and why a click taught nothing

Written before the living-streets change, from the code that was on `main`. No new screenshot of Midtown was taken in this pass: `/console` redirects to the sign-in gate (HTTP 307), and a headless WebGL capture of the hologram has not been reliable in this environment. Counts below are from the code, then checked with `scripts/living-streets-check.ts` after the change.

## What was already there

`docs/PLAN-05.md` is not in the repository. There is no module named "Tier 1 detail bubble". Two crowd systems exist, and they are not the same people:

- `CityCrowd` in `src/lib/hologram/city-engine.ts` is the hologram sample. The tile worker builds walking routes on the OpenStreetMap road graph, from an estimated door to an estimated door. The crowd draws that sample as points once the hologram has faded in (zoom about 10.4 to 12.2).
- `src/lib/agents/` is a separate drill mix used by the people panel. Those agents are not placed on sidewalks.
- `StreetCrowdLayer` draws a second sidewalk field on the flat map and fades out as the hologram fades in.

So the streets were not an unimplemented feature. They were a sample, and the sample was easy to misread.

## Why it still failed the three tests

1. Alive. People were drawn, but only as 3.2 to 7.2 pixel points, depth-tested against building extrusions, at 3.4 m above the road. Anyone counted as "home" was still pushed onto the sidewalk at the door, so night and noon could look like a clot on the facade or like nothing if the roof won the depth test. `streetShare` never went below 0.4, so the schedule could not make 01:00 thin. A viewport could hold up to 9,000 points. That is hundreds of people when the routes have loaded. It is not "every resident", and the old comment in the engine said so.

2. True. A click opened a card with health, a place name, a day-pattern sentence, and the line "not a tracked individual". No name, age, role, next step, or people met. Position was integrated with frame time and `Math.random()` decided infections, so the same seed did not put the same person at the same door on a second run.

3. Meaningful. A meeting could turn someone lightly infected, and then the fact was gone. There was no city log, no named source, and no line on the map. "Ask the map" answered hospitals, depots and districts only.

## Time of day

`activityAt` uses the scenario clock and longitude. Exercise time zero is `2026-01-06T00:00:00Z`. In New York that is about 19:00 local, an evening peak, not 08:30. The morning peak in the old curve sits near 08:06. None of that was visible on the person card.

## What this run did not pretend

Sidewalks were the road centreline plus a 2.8 m visual offset. Doors were the footprint edge nearest a street node, not `entrance=*` tags. There were no signals, no vehicles, and no worker for the crowd step. The crowd still steps on the main thread.
