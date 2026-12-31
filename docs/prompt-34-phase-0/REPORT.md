# Prompt 34 Phase 0

Baseline audit only. No product look, layout, or behaviour was changed. Stop here until the owner says next.

## What this phase did

- Saved the current Satellite styles on `cursor/satellite-styles-before-pro-design-e6cd`.
- Measured the current build in production mode on localhost.
- Captured Satellite at 320, 375, 414, 768, and 1440 px, including Layers, Scenes, and the phone half sheet.
- Captured Simulation at 375, 768, and 1440 px as the freeze baseline.
- Inventoried CSS colours, type, radii, shadows, and z-index.
- Wrote a scorecard skeleton. After and gap closed stay empty.

## Limits

- `docs/prompts/32` is not in the repository. The Prompt 32 text previously pasted into this conversation ends at "Security: no check is removed, no key requirement". Part A Phase 0 follows the Prompt 34 phase table and the floor rule from that fragment.
- `docs/reference/satellite-water-look.png` is not in the repository.
- Measurements are headless Chrome on this machine. No physical phone.
- Touch-to-photon, long tasks, CPU profile, and a 30 minute heap were not measured.
- The cloud branch is `cursor/pro-design-total-feel-e6cd`. The prompt asked for `feature/pro-design-and-total-feel`.

## Determinism

48 ticks, 27,979 cells, sha256 `96977096c0d66d20bbcfcdb967db8457996a2d2eaf26c6adfd79aa2a731478c3`.

## Performance baseline

Production `next start` on localhost:3001, signed-in local session.

| Metric | Floor | Baseline | After | Gap closed |
|---|---|---|---|---|
| Gate first paint | 0 ms | 148 ms | | |
| Gate TTFB | one local response | 11 ms | | |
| Satellite warm first paint | 0 ms | 612 ms | | |
| Satellite warm requests | | 70 | | |
| Satellite warm transfer | 0 bytes for unneeded work | 3,543,268 bytes | | |
| Satellite duplicate requests | 0 | 4 | | |
| Satellite tile requests | | 18 | | |
| Simulation warm first paint | 0 ms | 568 ms | | |
| Mode switch | one frame | 219 ms | | |
| Satellite heap | | 241.2 MB | | |
| Simulation heap | | 367.2 MB | | |
| Console errors during the audit | 0 | 0 | | |

Warm means a reload in the same signed-in browser, not a cold cache. The 3.5 MB transfer includes map tiles.

## Design baseline

Satellite CSS currently uses 13 hex colours, font sizes 9, 10, 11, and 12 px, radii 0 and 8 px, and z-index tokens only. `modes.css` still has raw z-index values 2, 4, 5, 6, 246, 540, and 560.

Live Satellite at 1440 px, panel open: 29 colours, 10 font sizes from 7 px to 16 px, 72 text items, map share 58 percent. Prompt 34 asks for at least 70 percent imagery on desktop.

Shell today: rail 56 px, panel 320 px, timeline 96 px on desktop and 64 px on phone, phone header 52 px. There is no footer line.

Contrast of the current Satellite text pairs is above 4.5 to 1. See `contrast.json`.

Honesty labels present in the audit: Near-live, data-age badge, Derived not ground truth. At 1.8 s the 1440 default audit still read SAR-style display. The screenshot taken immediately after shows Radar view.

## Ten worst feel problems

1. Opening the console still requires the scenario briefing. On a 375 px phone the Begin scenario button sits under the phone dock.
2. Satellite mode switch took 219 ms.
3. Satellite warm first paint was 612 ms, and the warm load made 70 requests.
4. The warm Satellite load transferred 3,543,268 bytes, including 18 tile requests.
5. 51 of 65 visible Satellite controls at 1440 px are under 44 px. The mode switch is 26 px tall.
6. Phone timeline bars are 18 by 16 px.
7. The phone sheet overlaps the illustrative-region card at 320, 375, and 414 px.
8. Mode switch is an extra decision on every visit, and the control is a text pair rather than a two-icon toggle.
9. Simulation heap after the warm load was 367.2 MB. Satellite heap was 241.2 MB.
10. Four requests repeated on the warm Satellite load. Geo label and country files also repeat across console reloads.

## Ten worst design problems

1. Satellite still shows Simulation chrome: Music, Layers, View, Regions, Hospitals, Policy, Briefing, Scenarios, Settings, Help.
2. The map is not the hero at 1440 px. Map share with the panel open is 58 percent.
3. Phone Satellite overlaps: the sheet covers the region card, and the right nav sits on the sheet and the age badge.
4. Header collisions: at 320 and 375 the clock crowds the wordmark. At 768 the scenario name runs into BASTION.
5. Shell sizes do not match Prompt 34: panel 320 px, timeline 96 px, no 24 px footer, no command bar.
6. Type is off the five-size scale. Live Satellite uses 7, 8, 8.5, 9, 10, 14, and 16 px as well as 11 and 12.
7. Timeline bars and many header controls are below a 44 px hit area, and the bars are the date control.
8. The layer panel is an on/off list. It has no visibility eye, legend swatch, opacity, or source line.
9. The scene catalogue is a paragraph, not a dense list of scenes.
10. Raw z-index values remain in `modes.css`, and Simulation chrome still uses the older teal and amber header buttons inside Satellite.

## Screenshots

Satellite default: `sat-default-320.png`, `sat-default-375.png`, `sat-default-414.png`, `sat-default-768.png`, `sat-default-1440.png`.

Simulation freeze baseline: `sim-375.png`, `sim-768.png`, `sim-1440.png`.

## Next

Phase 1 starts only after the owner says next. Phase 0 does not change the product.
