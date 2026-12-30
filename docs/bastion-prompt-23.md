# BASTION - Build Prompt 23: Neural View Options, Open-World NPC Life, and Glitch Fixes (tabs, zoom, movement)

Paste everything below the line into your builder (Grok Build or Cursor, plan mode). It keeps the principal-engineer method of Prompt 22 and adds three outcomes: (A) a separate Options section for the Neural View, (B) open-world style novel behaviour patterns for the bots/NPCs, (C) a hunt and fix of every glitch around open tabs, zoom in/out and movement in every direction. Prompt 22 (full bug-class and performance checklists) stays in force as the base; do not repeat it, apply it.

---

## 0. ROLE AND RULES

You are a principal computer scientist and performance engineer. Work like a scientist: observe (reproduce and measure), hypothesise (at most 3 causes), isolate (bisect), fix (smallest change), prove (failing test now passes plus before/after number), guard (regression test or CI budget).

- Every finding has an ID, severity, evidence, root cause, fix, proof. No evidence, no finding.
- **Reproduce first.** Each reported glitch becomes a recorded, scripted repro (Playwright or a dev script) before any fix. A glitch you cannot reproduce is reported as "not reproduced", with what you tried.
- **Gates that never move:** simulation determinism hash `96977096c0d66d20bbcfcdb967db8457996a2d2eaf26c6adfd79aa2a731478c3` unchanged (NPC variety must come from the seeded random generator, so the same seed gives the same world); no security check weakened; no test weakened; budgets only tighten.
- Work on a git branch (for example `feature/prompt-23`), one change, one measurement, one commit.
- Say what was only tested in emulation and what needs a real device. Say what you guessed.
- Keep instrumentation seperate from product code. Keep the DEMO DATA badge on synthetic data.

## PART A. NEURAL VIEW: A SEPARATE OPTIONS SECTION

The Neural View (Prompts 17 and 17B) gets its own Options section, so the main view stays clean and calm and everything adjustable lives in one predictable place.

### A1. Where it lives
- A dedicated **Neural View > Options** panel (a bottom sheet on phones, a side panel on desktop), deep-linkable at `/neural/options`.
- Entry points: a gear icon in the Neural View bar, the command palette ("Neural options"), and the shortcut `O`. Esc closes and returns to exactly where the user was.
- It is **not** inside global Settings and it does not mix with the heatmap options. Each view owns its options with the same design pattern.

### A2. Groups (max 7, advanced collapsed)
1. **Lens and focus:** default lens (Performance, Load, Latency, Memory, Causality), which layers to show, focus on a stage, pin behaviour.
2. **Layout:** layer count (6 or 7), nodes per layer cap (8 to 16), density (Calm, Standard, Dense), 2D or 3D tilt, fit-to-screen, reset camera.
3. **Appearance:** palette (Periwinkle, Cividis colour-blind), line opacity floor and ceiling (floor can never be set so low that the mesh disappears), halo strength, label mode (on hover only, layer headers only, always on), output arrows on or off.
4. **Motion:** forward-pass wave speed (real or slowed for presentation), backpressure wave on or off, particles on, quality governor (Auto, Manual), Reduce motion.
5. **Data:** sample rate (1, 2, 4, 8 Hz), history window (1, 5, 15 minutes), grouping of partitions, show skip links (hover only, always, never), show only measured edges (always true, locked, explained).
6. **Thresholds:** per-stage time budgets, amber cap (default about 5 percent of nodes), alert behaviour (one at a time).
7. **Sensation and sound:** haptic and audio ticks for snap and threshold events (uses the tokens from Prompt 21), each with its own switch.

### A3. Presets, one tap
- **Calm** (default), **Analyst** (more detail, longer window), **Presenter** (slowed waves, bigger labels, hides dev info), **Low power** (2D, fewer edges, particles off, 2 Hz sampling).
- A "Modified" marker when the user leaves a preset, a one-tap "Reset to preset", and import/export of options as a small JSON file.

### A4. Behaviour rules (zero friction)
- **Live preview:** every change applies instantly to the real view behind the panel (the panel never covers more than 40 percent on desktop). No Apply button.
- **Undo:** each change can be undone with the 5 second Undo toast; Reset per group.
- **Search inside options** with fuzzy match; recently changed options at the top.
- **Remembered** per user and per scenario, synced across devices, and restored on reload.
- **Safe values only:** every option has a validated range; invalid values are impossible to enter, not rejected afterwards; a schema version with a migration function for future changes.
- **Honest labels:** options that cost performance show a small cost hint ("+0.4 ms GPU") measured live, so the user can choose knowingly.
- **No orphan options:** an option with no visible effect is removed.
- **Accessible:** fully keyboard operable, screen-reader labels, 44 px targets, follows Prompt 18 and 21 tokens.

### A5. Acceptance
- Schema test (every option has default, range, migration); round-trip export/import test; "reset equals fresh install" test.
- Option change to first changed frame under 100 ms; panel open under 120 ms.
- Visual regression of the panel in all presets, light and dark, three widths.
- The Options section adds under 1 percent to frame time while open and 0 when closed.

## PART B. OPEN-WORLD STYLE LIVING NPCs (novel patterns, never repeating)

Goal: a city that feels alive and unscripted, in the spirit of modern open-world games where ambient people have routines, notice the world, react to each other and to events, and rarely repeat themselves. Do not copy any game's characters, animations, dialogue, maps or assets, and do not imitate a specific title. Build original behaviour, and keep BASTION's purpose: a responder-side outbreak simulation. Behaviour must stay non-graphic and must never provide guidance on harming anyone.

Build on Prompt 5 (needs-driven utility AI, shared world state, correlation table), Prompt 6 (culture, names, mood), Prompt 13 (living streets) and Prompt 15 (hologram humans). This part adds the missing layer: **novelty, perception, memory and social reaction**.

### B1. The behaviour model
- **Atoms and compositions:** about 200 atomic behaviours (walk, queue, wait, greet, talk in a group, phone call, sit, shop, carry, check phone, help someone, hesitate, change route, look at, avoid, wash hands, put on a mask, cough, rest, rush) combined by a grammar of context, mood and role into at least 2,000 distinct, readable patterns. Each pattern is data (conditions, steps, duration, variants), not code, so more can be added without a rebuild.
- **Perception:** each agent senses by distance, line of sight and loudness (sees symptomatic people, hears alarms, notices queues, reads signs, receives news). Perception is cheap (spatial grid), staggered and level-of-detail based.
- **Memory:** short (what happened in the last minutes), medium (where I felt safe or unsafe today), and social (who I trust, my household). Memories decay and change future choices (an agent who saw a crowded clinic avoids it).
- **Social links:** households, coworkers, friends, neighbours, with influence strength. Rumours, habits and protective behaviour spread along these links (this feeds the heatmap and the transmission model, so the world and the numbers agree).
- **Routines with life:** each agent has a daily schedule with personal variation, disrupted by events, needs, mood and weather, and recovering afterwards.
- **Reactions to events:** alarms, closures, news, symptomatic people nearby, queues, a clinic opening. Reactions are graded and proportional (curious, cautious, avoiding, compliant, fatigued), never melodramatic, and shaped by culture, trust and mood.
- **Roles and personalities:** workers, students, caregivers, elders, commuters, vendors, tourists, health staff. Personality traits (cautious, social, rule-following, stressed) change the weights, so two neighbours in the same situation often choose differently.

### B2. Novelty engine (the "never the same twice" mechanism)
- **Anti-repeat memory:** each agent and each pattern has a cooldown; a pattern just seen by many visible agents is down-weighted (fatigue), so the street does not synchronise.
- **Weighted choice with seeded randomness:** variety without losing determinism; the same seed reproduces the same city.
- **Quirks:** small per-agent habits (route preference, pace, pause spots, gestures) that make individuals recognisable.
- **Rare moments:** a low-probability library of small stories (someone helps a stranger, a family waits for a result, a vendor changes hours) with strict rate limits, so rare stays rare.
- **Correlation check (Prompt 5):** variety must not break logic. A correlation test fails if behaviour contradicts world state (crowding at a closed place, normal commuting during a declared lockdown without a reason).

### B3. Performance (variety must be cheap)
- Level of detail: full behaviour near the camera, simplified routines mid-distance, statistical flows far away, with smooth hand-over (no popping, no teleporting).
- Staggered updates, time-sliced AI under **2 ms per frame**, data-oriented arrays, no per-agent allocations in steady state.
- Target: **5,000 visible agents at 60 fps** on a mid-range laptop, with the whole simulation inside its existing budget. Report the measured limit and the first thing that breaks.

### B4. Measurable variety (so "novel" is proven, not claimed)
- **Repetition meter:** share of visible agents repeating the same pattern within 60 seconds. Target under 2 percent.
- **Diversity score:** entropy of patterns in view per street per minute, with a minimum.
- **Synchronisation check:** no more than 3 neighbours doing the identical thing at the identical moment unless a real cause exists (a traffic light, an alarm).
- **Coverage:** how many of the 2,000 patterns appeared in a 1-hour run; list patterns never triggered and why.
- **Explainability:** `/dev/npc` lets me click any agent and see "why did it do that?" (needs, mood, memory, perception, the chosen pattern and its runner-ups).
- **Believability review:** record a 3 minute street clip and a 3 minute crowd clip for me to judge, with the repetition meter overlaid.

### B5. Be honest
A big studio team builds that level of ambient life over years. Say clearly what this system achieves in a browser sim, what it cannot match, and where the next investment would pay most. Do not claim parity with any commercial game.

## PART C. GLITCH HUNT AND FIX: OPEN TABS, ZOOM IN/OUT, MOVEMENT IN EVERY DIRECTION

### C1. Open tabs (both meanings)

**Browser tabs and windows (the app open several times):**
- Use `BroadcastChannel` and Web Locks (or a leader election) so exactly **one tab runs the heavy simulation, audio and workers**; other tabs of the same session become light viewers or show "This scenario is open in another tab: Take over". Taking over transfers state cleanly with no lost or duplicated ticks.
- **Background throttling:** hidden tabs get clamped timers and stopped animation frames. On `visibilitychange` pause rendering and audio, and on return resume without a jump: clamp the time step (no spiral of death), catch up in bounded chunks or fast-forward deterministically, and never replay a flood of queued events.
- **Shared state:** autosave collisions, localStorage/IndexedDB conflicts, auth token refresh in two tabs, duplicate WebSocket or fetch loops, and duplicate workers must all be prevented; add tests that open 3 tabs.
- **Page lifecycle:** handle `pagehide`, `pageshow` (back/forward cache restore), freeze and resume, tab discard and reload, device sleep and wake, and WebGL context loss in one tab without affecting others.
- **Window changes:** resize, orientation change, moving between monitors with different pixel ratios (DPR change), fullscreen enter and exit, and browser zoom (Ctrl +/-) must leave the canvas sharp, correctly sized and the layout intact.
- **Memory per tab:** report heap and GPU memory per tab, with a cap and a graceful lower-quality mode when several tabs exist.

**In-app tabs and panels (switching inside BASTION):**
- Switching keeps scroll position, selection, camera, lens and form state; no remount flash, no full re-fetch; heavy tabs are prepared on intent (hover or focus).
- Tab switch under 100 ms; no memory growth after 100 switches; keyboard navigation with roving focus; deep links restore the right tab.
- Hidden panels do no per-frame work (no hidden canvases drawing).

### C2. Zoom in and zoom out (every input, every altitude)
Fix and test: wheel, trackpad pinch, touch pinch, keyboard (`+` `-`), buttons, double tap/click, two-finger tap, programmatic fly-to.
- **Cursor lock:** the geographic point under the cursor or pinch centre stays within **1 pixel** of its screen position during zoom (the "zoom toward cursor" invariant), at every altitude band.
- **Limits:** soft stops at minimum and maximum with a rubber-band feel; no creeping drift; no zoom past the street level or beyond the whole-globe view.
- **Consistency:** the same physical effort gives the same zoom speed across mouse, trackpad and touch; no sudden speed change when a device sends bigger deltas; no jump when momentum ends.
- **Band transitions** (GLOBE, CONTINENT, COUNTRY, REGION, CITY, STREET): hysteresis so labels, tiles, dots and the heatmap never flicker or pop when the zoom hovers near a boundary; the parent tile stays until children load.
- **Stress cases:** spamming zoom in/out for 30 seconds, zooming while panning, zooming during a fly-to (interrupt and retarget smoothly), zooming while a panel opens, zooming with a third finger touching, zooming while the tab regains focus.
- **Precision:** at street level, render relative to the camera and use log/reversed-Z depth so there is no jitter, z-fighting or wobble.
- **Browser zoom** and high-DPI must not change map behaviour.

### C3. Movement in every direction
Fix and test: drag, touch drag, arrow keys, WASD, orbit/rotate, tilt, fly-to, inertia glide.
- **All 8 pan directions and the 8 in-between angles (16 total):** displacement direction correct within **1 degree**; speed within **5 percent** of expected; same screen-space speed regardless of zoom level; **no direction bias** (left feels like right, up like down).
- **Diagonals:** key combinations are normalised (a diagonal is not faster by 41 percent); opposite keys cancel; releasing a key while the window is blurred never leaves the camera moving ("stuck key"): clear all input state on blur, pointer cancel and visibility change.
- **Globe topology:** crossing the **antimeridian** wraps smoothly; crossing or approaching the **poles** causes no flip, spin or gimbal lock (use quaternions, clamp tilt, define north-up reset); pole and equator both pan sensibly.
- **Orbit and tilt:** azimuth wraps without jumps; elevation has soft limits; roll is locked unless asked; the pivot is the point under the cursor or the screen centre, consistently.
- **Time independence:** movement is frame-rate independent (same distance at 30, 60 and 144 fps); a long frame never teleports the camera (clamp delta time).
- **Inertia:** release velocity carries on, decays predictably, stops instantly when touched, and never continues after focus is lost.
- **Interrupts:** moving during a fly-to retargets smoothly from the current position and velocity; Esc stops all motion.
- **Bounds and rubber band** at map limits; **Reduce motion** replaces glide with short fades but never breaks control.
- **Camera invariants checked every frame in dev:** no NaN or Infinity, latitude in range, altitude in range, orientation unit-length, no sudden change over a threshold per frame. A violation logs a stack trace and the last 60 inputs.

### C4. Tests (automated, in CI)
- **Movement matrix:** 16 directions x 6 altitude bands x 3 input types (mouse, touch, keyboard): move for 1 second and assert direction, speed, smoothness (no jitter in the second derivative) and no teleport.
- **Zoom matrix:** 6 inputs x 6 bands: cursor-lock error under 1 px; zoom out then in returns to the same view within 1 pixel.
- **Fuzz:** 10,000 random input steps (including blur, resize, tab hide and show, context loss) with zero exceptions and always-valid camera.
- **Multi-tab test:** 3 tabs, simulate hide and show, take-over, token refresh, autosave; assert one runner, no duplicate work, no lost state.
- **Soak:** 1 hour of random interaction with flat memory and no frame over 25 ms at p99.
- **Visual regression** for the Options panel, zoom band transitions and a hologram street.

## PART D. SPEED (apply Prompt 22 sections B1 to B4 and the targets table)

Run the static, dynamic and race-detection tooling from Prompt 22. Targets stay: 60 fps with no frame over 20 ms, main thread under 6 ms per frame, zero long tasks in normal use, INP p75 under 100 ms, heap growth under 2 percent over 20 scenario switches, GC pause under 4 ms. Report "gap closed" per metric. If a target is missed, quantify the gap and give options. Never lower a target silently.

## PHASES (stop and show me after Phase 0 and Phase 3)

0. **Reproduce and baseline.** Branch, tooling, scripted repros for every glitch in Part C, the movement and zoom matrices run against the current build, the multi-tab test, a repetition meter on the current NPCs. Write `docs/audit/prompt-23-findings.md` ranked by pain. Change no product code. Stop and wait for my "next".
1. **Camera glitches:** zoom and movement fixes from C2 and C3 with the invariant checker and matrices in CI.
2. **Tabs and lifecycle:** C1 complete.
3. **Neural View Options section:** Part A complete. Stop and show me.
4. **NPC novelty engine:** B1 and B2 on a small district first, then the repetition and diversity meters.
5. **NPC scale and performance:** LOD, time-slicing, the 5,000 agent target, `/dev/npc` explainability.
6. **Speed pass** (Part D) and the fuzz and soak tests.
7. **Final report:** every finding with status, scorecard with gap closed, tests added, recordings (zoom, movement, tabs, Options, street and crowd clips).

## DELIVERY
After each phase report: findings fixed (ID, evidence, proof), findings still open with reasons, before/after numbers, tests added, the determinism result, lines removed and added, and what was checked only in emulation. Prefer deleting code over adding it. Do not begin the next phase untill the current one passes. If something I asked for conflicts with correctness, security, accessibility or the responder-side scope of BASTION, tell me, quantify it and recomend the safest option.
