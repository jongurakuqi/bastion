# PLAN-15 - Hologram humans

Status: phase 1 is built (`/dev/humans`, one generated mesh, the shared hologram material). Phases 2 to 6 are not started. The moving close-up view was fixed first.
Source: bastion-prompt-15-hologram-humans.md. Date: 29 November 2026.

`docs/PLAN-05.md` is not in the repo. Prompt 13's street agents are points with a heading tick. Prompt 14's motion tokens stay as they are. Population counts and the seeded crowd are unchanged.

## What was wrong on the close map

While the camera moved at street zoom, three things stacked:

1. Depth of field mixed a quarter-resolution blur into the sharp picture using a perspective depth formula. The city is drawn with logarithmic depth, so the mix was patches, and the patches slid as the camera moved.
2. The ground plate was 90% opaque, so the street map showed through the hologram grid. Two similar line patterns beat against each other during a pan.
3. Window bands and the 12 m dot field stayed on when they were thinner than a pixel, which crawls.

The composite now samples texel centres, leaves depth of field off, and keeps only a small bloom. The plate covers the map once a tile has arrived. Window bands and dots fade before they become a comb.

## Humanoids, not started

A recognisable person needs one parametric mesh, a hologram shader, clothing from role and season, and a LOD chain down to the existing dots. That is not in this change. Agents are still the street sample from Prompt 13. No SMPL body, no scanned person, no third-party rig.

Phases when that build starts:

1. `/dev/humans` with one generated mesh and the shared hologram material.
2. Clothing and items from the seed, with a demographic check.
3. Gait and illness on that mesh.
4. LOD cross-fade onto the existing agents.
5. Hover, portrait, follow, crowd lens.
6. Frame time at street zoom, reduced motion, licences in `assets/LICENCES.md`.

A phase is done only after Midtown, Marienplatz and Oxford Circus have been seen at 08:30, 13:00 and 18:00.
