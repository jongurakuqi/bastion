# PLAN-14 - Interaction feel

Status: IN PROGRESS. The shared layer is in the app. Phases are not all closed.
Source: bastion-prompt-14-interaction-feel.md. Audit date: 29 November 2026.

The player is always the responder. This plan is about how a control answers, not about pathogen behaviour.

## 1. Audit

| Surface | Today, before this pass | After this pass |
| --- | --- | --- |
| Gate pills | White buttons, 48px, scale 0.96 on press | Same press, now 80ms in and a spring back, opacity darken, no filter animation |
| Dashboard cards, tabs, pills | Hover colour, press scale from the global rule | Same global press. Undo toast window is 4s |
| Account rows | Text buttons, no shared timing | Global press only. Destructive delete still asks for the word DELETE |
| Console header | Scenario, clock, Play/Pause text, speed dropdown | Scenario and clock stay. Play and speed moved to the bottom bar |
| Map time panel | A second Play button and speed grid | Left in place as the panel copy. It is not the accent control |
| Status strip | Infectious, hospitalized, deaths. It sits top-right, not along the bottom | Unchanged |
| Policy | Range inputs and a checkbox. The change was immediate and silent | School closures are a spring switch. The toast offers Undo for 5s. The street change still waits for the next simulated morning |
| Layers | Buttons in the rail. The map layer appears with the next frame | Press feedback only. A fade of the map layer is not wired |
| Person card | Click opens the card. Follow is one button | Right-click, long-press, or More opens Follow, Trace, Pin, Share, Report |
| C3 Useful | Count updates in the same click | Count still updates immediately, with a selection tick and a small scale on the number |
| Keyboard | Space, 1-5, arrows pan the map, F flies to the next hotspot, Esc clears selection | Unchanged. Arrows stay on the camera. Hour steps are buttons on the now bar |
| iPhone app | No native project in this repo | Haptics call `navigator.vibrate` where a browser offers it. iOS Safari does not |
| Loading a scenario | Briefing opens, clock stays paused until Begin | Unchanged. No skeleton of the console |

## 2. Shared layer

| File | Job |
| --- | --- |
| `src/lib/ui/motion.ts` | 80, 160, 240, 360 ms, scale 0.96, ease-out, spring |
| `src/lib/ui/press.ts` | Haptic kinds. Never called from scroll |
| `src/lib/ui/toast.ts` | One bottom toast. 4s, or 5s when it can be undone |
| `src/lib/ui/contextMenu.ts` | Five person actions |
| `src/lib/ui/gestures.ts` | Swipe and long-press math. The map camera still owns map drags |
| `src/styles/motion.css` | Now bar, switch, toast, menu. Transform and opacity |
| `src/app/dev/interaction/page.tsx` | Review page for the states |

Global press stays in `src/app/holo.css` so every existing button gets it without a rewrite. It animates transform and opacity only.

## 3. What this pass does not claim

- One teal control on every screen. The now-bar play button is the console accent. Panels still use teal for an "on" row.
- A bottom bar on the dashboard, the gate, account, and C3. The console has it. The others keep their own chrome.
- Swipe between tabs, pull to refresh, and a timeline that follows a finger. The now sheet closes on a downward swipe. The map drag stays with the camera.
- Arrow keys stepping time. They pan the map, and that stays, because one controller owns the camera.
- Scenario-load skeletons, number roll for cases, and a recorded pass of the console, the phone, and C3.
- A native iPhone haptic engine.

## 4. Checks

`scripts/interaction-check.ts` checks the token numbers, reduced-motion cut, toast timing, swipe, long-press, menu length, and that the press rule scales to 0.96 without a filter animation.

The review page is `/dev/interaction`. A control is not done until that page, or the screen that owns it, has been pressed in a browser.
