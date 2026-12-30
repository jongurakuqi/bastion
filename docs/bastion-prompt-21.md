# BASTION - Build Prompt 21: Touch and Sensation Layer (how it feels in the hand and under the cursor)

Paste everything below the line into your builder (Grok Build or Cursor, plan mode). It builds on Prompts 14 (interaction feel), 18 (frictionless layer) and 19/20 (efficiency). It adds no features. It makes every touch, drag, scroll and click feel immediate, physical and effortless, on phone, tablet, trackpad, mouse and keyboard.

---

You are the interaction-feel engineer for BASTION. The target is that the interface behaves like a physical object: it answers the moment you touch it, it has weight and resistance, it never misreads you, and it never makes you think about how to operate it.

## 0. THE FLOOR RULE (instead of fake multipliers)

I want an enormous improvement in how touch and sensation feel. A multiplier like "1000x" is not measurable, so use floors:
- **Floor:** the lowest value the hardware allows (touch-to-photon one display frame, zero accidental activations, zero lost inputs).
- **Baseline:** measure the current build first.
- **After:** the new measurement.
- **Gap closed:** (baseline minus after) divided by (baseline minus floor), in percent.
Report this for every row. Do not touch what is already at its floor. Never claim a feeling you did not measure or test on a real device.

## 1. GATES

- Simulation determinism hash stays identical (see Prompt 20). Input work must never slow the simulation.
- Security and accessibility are not traded for feel. Every effect has an off switch (section 8).
- Budgets only tighten. No effect ships without a measurement and a real-device check.
- Keep the DEMO DATA badge on any synthetic data and keep test instrumentation seperate from product code.

## 2. TOUCH INPUT PIPELINE (be instant)

| Metric | Floor / target |
|---|---|
| Touch-to-photon (finger down to first visual change) | one display frame (about 8 ms at 120 Hz, 16 ms at 60 Hz), never above 50 ms |
| Drag tracking lag (content behind the finger) | 0 frames behind, with one-frame prediction |
| Lost or duplicated inputs | 0 |
| Accidental activations in the test script | 0 |
| Main-thread time per input event | under 2 ms |

Build it like this:
1. **Pointer Events only.** One unified pointer pipeline for touch, pen and mouse. Use `touch-action` correctly on every surface (`none` on the map and canvases, `pan-y` on lists) so the browser never waits to see if a gesture is a scroll. Remove the 300 ms tap delay everywhere.
2. **Coalesced and predicted events.** Read `getCoalescedEvents()` and `getPredictedEvents()` where supported, so fast drags stay smooth and draw ahead of the finger. Process input once per frame in one rAF loop; never do layout reads in handlers.
3. **Passive listeners** for scroll and wheel unless the handler must cancel. Capture the pointer on drag start so the gesture never drops when the finger leaves the element.
4. **Match the display.** Run at the device refresh rate (60, 90, 120, 144 Hz). Do not hard-code 60 fps timing; use timestamps, not frame counts.
5. **No work between touch and feedback.** Press state is applied from a precomputed style in the same frame; heavy work starts after feedback is visible.
6. **Wheel and trackpad normalisation.** Mouse wheel, trackpad scroll and trackpad pinch give the same zoom speed for the same physical effort (log-scale zoom toward the cursor, delta normalised per device, momentum respected, no jump when a trackpad ends).

## 3. GESTURE GRAMMAR (one vocabulary, zero guessing)

Define one table and use it everywhere. Every gesture has a button or key twin.

| Gesture | Meaning | Twin |
|---|---|---|
| Tap | select / activate | click, Enter |
| Double tap | fly in on that spot | `+` |
| Long press (350 ms, with a growing ring after 150 ms) | context actions, preview | right click, `.` |
| Drag | pan | arrows |
| Two-finger pinch | zoom toward the fingers | wheel, `+` `-` |
| Two-finger rotate | rotate bearing | `Q` `E` |
| Two-finger vertical drag | tilt | `Shift` + drag |
| Edge swipe from bottom | open sheet | button |
| Swipe on a row | quick action (with Undo) | menu |
| Flick | glide with inertia | none |
| Two-finger tap | zoom out one level | `-` |

Rules:
- **Disambiguation:** decide tap vs drag by distance (8 px) and time, never by guesswork; start the response of the most likely gesture early and cancel cleanly if wrong.
- **Slop and hit-slop:** touch targets at least 44 by 44 px (48 on Android), with invisible extra hit area for small icons; 8 px minimum between targets.
- **Thumb zone:** frequent actions live in the lower third on phones; destructive actions stay out of easy reach and use Undo.
- **Palm and edge rejection:** ignore large contact areas and contacts at the screen edge when another touch is active; respect system gestures (do not hijack the iOS back swipe or Android back).
- **Discoverability without noise:** gestures are taught once, quietly (a hint that appears after the user struggles, never a tutorial wall) and always listed in the "?" overlay.
- **Handedness:** a left-hand and right-hand layout switch mirrors the bottom bar and sheets.

## 4. PHYSICAL FEEL (give the interface weight)

Every moving thing obeys the same small physics engine, using the motion tokens of Prompt 18:
- **Direct manipulation:** the thing under the finger stays under the finger. No lag, no rubber glitches.
- **Inertia:** release velocity carries into a decaying glide (friction tuned per surface; the globe glides longer than a list).
- **Rubber-banding:** soft resistance at edges and limits, proportional to overshoot, springing back with the real release velocity.
- **Detents and magnetic snap:** sliders, scrubbers and sheets snap near meaningful values with a slight pull, never a hard jump.
- **Weight:** large things (the globe) move slower and glide longer; small things (chips, toggles) answer fast and stop fast.
- **Interruptible everything:** touching a gliding object stops it instantly and takes control from its current position and velocity.
- **Consistent resistance:** the same distance of drag costs the same effort in similar controls.
- **No overshoot sickness:** springs never oscillate more than once; no bounce on utility controls.

## 5. HAPTICS (the sense of touch, used sparingly)

**Be honest about platform limits.** Web support differs: the Vibration API exists on most Android browsers but not on iOS Safari, where web haptics are limited and any workaround may change between iOS versions. Test every claim on real devices before depending on it. If BASTION ships as a native or wrapped app (see the App Store listing doc), use the native haptic engine through a bridge (for example Capacitor Haptics or native Core Haptics and Android `VibrationEffect`).

Build a **haptic token layer** so components never call a device API directly:

| Token | Used for | Feel |
|---|---|---|
| `tick` | slider detent, chip change, snap | very short, light |
| `select` | tap on a selectable item | short, soft |
| `confirm` | action succeeded, saved | short double, gentle |
| `warn` | threshold crossed, over budget | one firm medium pulse |
| `heavy` | big state change (scenario begins, outbreak peak) | single strong pulse, rare |
| `error` | action impossible | two short pulses |

Rules:
1. **Meaning only.** A haptic must mean something (snap, confirm, warning). No haptics for hover, scrolling or decoration.
2. **Haptic budget.** At most 1 haptic per 100 ms and at most 20 per minute in normal use; never continuous buzzing; heavy at most once per 10 seconds. Prevent fatigue.
3. **Sync.** Haptic, sound and visual change land within 20 ms of each other (audio and haptic use the same scheduled timestamp from the audio kit in Prompt 10).
4. **Graceful fallback chain.** No haptics available means a very short audio tick (if sound is on), then a visual pulse. The experience stays equal, never broken.
5. **User control.** Haptics On, Reduced, Off, with an intensity slider and a test button in Settings; default Reduced on first launch; respect OS settings.
6. **Never required.** Nothing important is conveyed by haptics alone.

## 6. SENSATION ACROSS SENSES (sight, sound, touch agree)

- One **feedback map** pairs every event with its visual, audio and haptic expression: press, snap, confirm, warn, error, heavy event, scenario begin, threshold crossed in the heatmap, backpressure in Neural View.
- Strong events get all three; routine events get one; ambient events get none. Document the map in `/dev/touch`.
- Timing offsets are measured, not assumed: audio output latency differs by device (especially Bluetooth); compensate where the platform reports it.
- Keep it calm: no sensation louder than the data it describes.

## 7. DESKTOP AND KEYBOARD SENSATION

- **Cursor language:** default, pointer (only for real actions), grab and grabbing on draggable surfaces, zoom-in/out where it applies, `not-allowed` only for truly blocked actions. Cursor feedback appears within one frame.
- **Hover with intent:** hover effects begin after the pointer slows, not while crossing; never block clicks.
- **Keyboard feel:** every focusable item shows the focus ring instantly; arrow-key navigation inside groups (chips, tabs, lists) with roving focus; key repeat does not flood; shortcuts show in tooltips.
- **Scroll feel:** native momentum is preserved; custom scroll areas use the same inertia physics; `overscroll-behavior` set so the page never chains or bounces unexpectedly.
- **Pen and stylus:** hover preview, pressure only as a bonus (never required), palm rejection on.

## 8. ACCESSIBILITY AND COMFORT (feel for everyone)

- Reduce motion: swap physics for short fades, stop inertia and spring, keep snap without bounce.
- Haptics and sound switches independent of each other.
- One-handed mode (reachability): move the bottom bar and sheets lower and bring controls within thumb reach.
- Target-size and spacing options (Standard, Large).
- Tremor and motor support: adjustable long-press time, tap-hold tolerance, "assistive touch" mode that turns multi-finger gestures into single-finger buttons.
- Screen reader and switch control paths for every action; voice control names match visible labels.
- No flashing; no sudden strong vibration; no feature that causes dizziness (cap tilt and rotation speed).

## 9. THE LAB: `/dev/touch`

Build one dev page (behind the DEMO DATA badge) with:
- **Gesture playground:** a surface that shows live pointer data (down, move, coalesced, predicted, up), recognised gesture and decision time.
- **Latency meter:** touch-to-photon estimate using a flash-on-touch test and high-speed recording instructions; plus an in-app frame-time and input-delay graph.
- **Haptic lab:** play each token, adjust intensity, test fallbacks, see the haptic budget counter.
- **Physics lab:** sliders for friction, spring stiffness, damping, snap pull; live preview on a globe, a list and a sheet.
- **Feedback map viewer:** each event with its visual, audio and haptic expression and measured offsets.
- **Misfire log:** records accidental activations, cancelled gestures and rage taps (more than 3 taps in 1 second on one target) during testing.

## 10. MEASUREMENT AND TESTS

Report per surface (globe, hologram, heatmap, Neural View, dashboard, sheets, forms), before and after, with floor and gap closed:
- Touch-to-photon p50 and p95, drag lag, input-to-feedback time, long tasks during input.
- Misactivation rate and gesture recognition accuracy in a 20-task script.
- Rage-tap and undo rate (signals of confusion).
- Haptic budget compliance and sync offset (haptic vs audio vs visual).
- Reach test: percent of frequent actions inside the thumb zone on a 6.1 inch phone and a tablet.
- Real-device matrix (minimum): a recent iPhone, an older iPhone, a mid-range Android, a high-end Android, an iPad, a Windows touch laptop, a MacBook trackpad, a mouse desktop.
- User test: 5 people, 10 tasks, SUS plus a 3-question "did it feel responsive, predictable, comfortable" scale. If you cannot run people, hand me a ready kit.
- Automated: Playwright touch and pointer emulation for gestures, a regression test that fails if a handler takes over 2 ms, and visual tests for focus and press states.

## 11. PHASES (stop and show me after Phase 0 and Phase 2)

0. **Baseline.** Build `/dev/touch` skeleton, measure the current latency, gesture accuracy, hit-target sizes (list every target under 44 px), `touch-action` coverage, and haptic support on the device matrix. Show the 10 worst feel problems ranked by pain. Stop and wait for my "next".
1. **Pipeline.** Pointer events, `touch-action`, coalesced and predicted input, wheel and trackpad normalisation, single rAF loop.
2. **Gesture grammar and targets.** The table in section 3, hit-slop, palm and edge rejection, disambiguation, button twins. Stop and show me.
3. **Physics.** Section 4 on the globe, lists, sheets and sliders.
4. **Haptic token layer and fallbacks,** with the haptic budget and user settings.
5. **Cross-sense feedback map and sync** with audio.
6. **Desktop, keyboard, pen** sensation and cursor language.
7. **Accessibility modes, user test, final scorecard and recording.**

## DELIVERY
After each phase report: what changed, before and after numbers with floor and gap closed, what is still weak, what was only tested on emulation versus on a real device (say so clearly), tests, lines removed and added, and a short recording. Prefer deleting code over adding it. Do not begin the next phase untill the current one passes. If a target conflicts with a platform limit, quantify the gap and recomend the best option, do not fake the effect.
