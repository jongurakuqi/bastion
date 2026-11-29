# REPORT-13 - Living streets

The street sample is now a set of named agents. A replay with the same tile seed and the same hour puts each agent on the same spot. I have not seen Midtown, Munich or London on a screenshot in this run, so this report does not claim the three cities were checked on screen.

## What works

Checked by `node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/living-streets-check.ts` on 29 Nov 2026 (Europe/Berlin). `tsc --noEmit` exited 0.

On a synthetic tile of 30 routes and 16 people each (480 agents), one route standing in for a Midtown block:

| Clock | Outdoors | Indoors |
| --- | ---: | ---: |
| Weekday 08:30 | 439 | 41 |
| Weekday 01:00 | 82 | 398 |

- The second run at 08:30 matched every agent's name, mode and coordinates.
- Closing schools at 11:00 raised people walking on the school routes from 35 to 105. They are on the street instead of at the school door.
- One transmission pass recorded 16 events. The first line was `08:30 - Midtown - transmission, 19 min close contact with Vera Rahman, a nurse`. The same pass on a second crowd produced the same log. The roll is a hash of the tile seed and the ten-minute bucket, not `Math.random()`.
- New York local morning from the scenario clock (`2026-01-06`, longitude -74, about 13.4 h after midnight UTC) lands between 08:00 and 09:00, and the outdoor-share curve is above 0.5.

In the app, when the console is open and a city tile has loaded:

- Hover names the person, their role, and what they are doing.
- Click opens age, role, health, what they are doing, the next step, the day's timeline, people met in this ten-minute block, and the trace. The trace either names who passed it on or says the city infectious share seeded them and no person in the sample is the source.
- Follow asks `MapCamera.lookAt` to stay on that agent. Drag or wheel clears it. The hologram layer does not move the camera itself.
- A building card lists up to four named agents at that door. It says the people inside are still an estimate, and that the sample does not keep an entry log.
- A faint line is drawn between two outdoors agents when one of them is infectious and they are within about 3.4 m.
- "Show nurses" and "who infected this person" in Ask the map do not invent a person. The panel says the regional snapshot has no named people and to click someone on the street.
- Distancing widens the sidewalk offset and lowers the chance of a counted contact.
- Drivers and delivery riders stay on the street all day so 01:00 is thin but not empty. Drivers use the centreline. Everyone else is about 4 m to the side, further apart when distancing is on.
- People who are indoors are not drawn.

Sources and the assumptions are in `data/footfall_sources.json`.

## What is stubbed, and why

- Sidewalks are still an offset from the OpenStreetMap centreline. Mapped footways, crossings, plazas and subway entrances are not a separate graph. Building a real pedestrian graph per city tile is the right next step. It was not done here because the door-to-door road graph already existed and the missing piece was identity, schedule and a transmission you can read.
- Doors are still the street-facing edge of the footprint, stepped outside the wall. `entrance=*` tags are not read.
- There is no red-light wait and no avoidance beyond "two people in the same contact pair are not stacked on one log row".
- Taxis, buses and vans are driver and delivery agents at a higher speed. There is no vehicle mesh.
- The 1,000 day shapes from the pattern table are still printed as "Day shape". Where the person stands comes from the clock schedule in `src/lib/hologram/people.ts`, so the sentence and the dot can describe different habits. The schedule is the one the replay uses.
- While the scenario clock is paused, walkers creep along their current leg with wall-clock time so the street is not frozen. That creep is not part of the replay. `pose(hour, policy, 0)` is the deterministic position.
- No x-ray toggle, no lasso, no hotspot-lens shading, no infection-tree drawing beyond the two-hop sentence on the card, no mask marker, no micro-events, no moment-of-the-day replay, no 60-minute scrubber of its own. Scrubbing the scenario clock does move the schedule.
- Ask the map is not wired to the street sample. It says so, instead of answering from nothing.
- The crowd still steps on the main thread. The tile mesh is built in the worker. The sample is capped at 9,000 drawn agents. The scenario population is not reduced. The card says the street is a sample of the loaded tile.
- `docs/PLAN-05.md` is still absent, so there was no Tier 1 bubble to switch on.

## Performance

No fps, frame time or GPU memory was measured on screen in this run. I will not estimate them. The node check above is CPU-only and finishes in well under a second for 480 agents. A signed-in pass at street zoom in Midtown, Marienplatz and Oxford Circus is still required before anyone quotes a frame time.

## Screenshots

Not taken. `GET /console` on the local server returned 307 to the sign-in gate. The prompt's four hours in three cities need a signed-in session and a working WebGL view. Until those frames exist, treat the table above as a schedule check, not as proof the pixels are crowded.

## Next three steps

1. Sign in, open Midtown at street zoom, and save 08:30, 13:00, 18:00 and 01:00. Repeat for Marienplatz and Oxford Circus. If 08:30 is still an empty carriageway, the depth test or the route load is the bug, not the schedule.
2. Move `CityCrowd.update` into the tile worker and keep the draw buffer as the only main-thread cost.
3. Where OpenStreetMap has a footway or an `entrance=*`, use that instead of the centreline offset, and draw the hotspot lens from the contact log.
