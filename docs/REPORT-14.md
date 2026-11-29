# REPORT-14 - Interaction feel

Date: 29 November 2026, Europe/Berlin.

## What works

- One motion set: 80, 160, 240 and 360 ms. Press is scale 0.96 plus a slight fade, in 80 ms, released on a spring. Reduced motion removes the movement.
- The review page at `/dev/interaction` shows the play control, the switch, the speed chips, the toast, and the person menu.
- The console bottom bar stays above the briefing. Play scales on press and the icon changes in the same click. Space still pauses.
- Closing schools shows "Schools closed from day N" with Undo at once. Undo puts the switch back.
- C3 Useful counts up on the click and the button scales while it is held.
- `scripts/interaction-check.ts` passed. `tsc --noEmit` passed.

## What is not done

- No native iPhone app, so haptics only fire where the browser exposes vibration. iOS Safari does not.
- Arrow keys still pan the map. Hour steps are buttons on the now bar.
- Layers do not fade. Scenario load has no skeleton. Case numbers do not roll.
- The map time panel still has its own play control.
- No screen recording.

## Measured

On the review page, pointer-down to the next frame was 1.7 ms. The play button read transform scale 0.96 while held. The same scale showed on the console play button and on C3 Useful.
