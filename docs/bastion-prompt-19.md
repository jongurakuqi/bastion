# BASTION - Build Prompt 19: Total Efficiency and Zero-Friction Pass (whole system)

Paste everything below the line into your builder (Grok Build, plan mode). Prompt 18 covers interaction, motion and design system. This prompt covers everything underneath and around it: startup, runtime, memory, network, build, test, onboarding and daily flow. It adds no features. It removes waste, waiting, decisions and steps.

---

You are the performance and flow engineer for BASTION. The ambition is simple: the software should cost the user as little time, effort and thought as physically possible, and cost the machine as little as possible.

## 0. RULES OF THIS PASS

- **Zero is a direction, not a number you can claim.** Nobody can prove "0 percent cognitive load". So define zero in measurable terms (section 8) and push every metric to its floor. Report the real numbers, never a slogan.
- **Baseline first, proof last.** Measure the current state (Phase 0), change one thing at a time, re-measure. No change ships without a before/after number.
- **Biggest wins first.** Rank every finding by (time saved x how often it happens). Fix the top of the list first.
- **Never trade correctness for speed.** Simulation results must stay bit-identical for the same seed unless I approve a change. Add a determinism test and run it after every optimisation.
- **Never trade security for speed.** Security from the earlier prompts stays. Make it invisible, not weaker (section 10).
- **Delete before optimise.** The fastest code is code that does not run. Remove dead code, unused dependencies, duplicate work and unneeded features flags before tuning anything.
- **Observer-safe.** Instrumentation must cost under 1 percent of frame time and can be switched off.

## 1. FULL-SYSTEM AUDIT (Phase 0 deliverable)

Profile and list, with numbers:
- **Startup:** time to first paint, to interactive, to first scenario running (cold and warm).
- **Runtime:** CPU per subsystem (simulation tick, agents, rendering, UI, audio, workers), GPU per pass, main-thread long tasks, frame-time percentiles.
- **Memory:** heap size over a 30 minute session, GC pauses, leaks (retained objects after leaving a scenario), GPU memory.
- **Network:** requests per screen, bytes per screen, duplicate fetches, cache hit rate, time to first byte.
- **Bundle:** size per route, unused code, duplicate packages, biggest 20 modules.
- **Build and dev loop:** cold build, incremental build, hot reload, test suite time, CI time.
- **Flow:** every step a new user needs from opening the app to a running scenario, and every step an expert needs for the 10 most common tasks.
- **Waste list:** top 20 findings ranked by (time saved x frequency).

## 2. STARTUP AND LOADING (feel instant)

| Metric | Budget |
|---|---|
| First paint (shell visible) | under 600 ms warm, under 1.2 s cold |
| Interactive | under 1.5 s warm, under 3 s cold |
| Last scenario resumed | under 2 s |
| Route change | under 100 ms perceived |

- Split code per surface (globe, hologram, heatmap, Neural View, dashboard); load on intent (hover, focus, idle), not on demand.
- Ship the smallest first screen: shell, then data, then heavy 3D. Never block the shell on 3D assets.
- Compress everything: Brotli for text, KTX2 for textures, meshopt or Draco for geometry, subset fonts, SVG optimised, audio streamed.
- Cache aggressively: content-hashed assets, service worker with stale-while-revalidate, persistent tile and data cache, resume from the last session state.
- Preconnect, preload the critical path, and prefetch the likely next scenario.
- Remove render-blocking work. Hydrate only what is visible.

## 3. RUNTIME EFFICIENCY (do less work per frame)

1. **Zero allocation in the hot loop.** No object, array or closure created per frame or per agent per tick. Pools and typed arrays only. Verify with an allocation profiler: zero allocations per frame in steady state.
2. **Data-oriented simulation.** Structure of arrays, contiguous memory, no per-agent objects in the hot path, branch-light loops, fixed time step with interpolation.
3. **Parallelise.** Partition the world spatially across workers; use SharedArrayBuffer where available; keep the main thread for input and drawing only. Consider WebAssembly with SIMD or GPU compute for the hottest loops, only if the profile proves it.
4. **Level of detail everywhere.** Agents, dots, labels, heat cells and network edges all degrade gracefully with distance, size and importance. Update far things less often (tiered tick rates).
5. **Cull and batch.** Frustum and occlusion culling, instancing, one draw call per layer where possible, texture atlases, persistent GPU buffers updated by range.
6. **Compute once, reuse.** Memoise derived data; cache spatial indices; invalidate precisely, never globally.
7. **Adaptive quality governor.** A single controller watches frame time and steps quality down and up (particles, shadows, bloom, resolution scale, tick rate of far agents) with hysteresis, announces changes in the dev overlay, never flickers.
8. **Idle and hidden tabs.** Pause rendering and ambient animation when the tab is hidden; throttle simulation to a low-power tick unless the user chose background running.
9. **Battery and thermal.** On battery or a hot device, lower the quality ceiling automatically and tell the user once, quietly.

Targets: 60 fps at 200,000 dots on a mid-range laptop; simulation tick under its existing budget with at least 30 percent headroom; main-thread work under 6 ms per frame; no GC pause over 4 ms.

## 4. MEMORY

- Hard cap per subsystem, with a memory panel in the dev overlay.
- Free GPU and CPU resources on leaving a scenario; prove with a heap snapshot diff (retained growth under 2 percent after 20 scenario switches).
- Stream big datasets in chunks; keep only the visible time window in memory; compress history ring buffers.

## 5. NETWORK AND DATA

- Delta sync, not full sync. Batch small requests. Compress payloads. One round trip per screen where possible.
- Local-first: the app works offline for everything that does not need live news; sync later, resolve conflicts without asking the user.
- Retry with backoff, silently; surface a problem only when action is needed.
- Remove duplicate and unused requests found in the audit.

## 6. BUILD, TEST AND DEV LOOP (friction for the builders)

| Metric | Budget |
|---|---|
| Hot reload | under 300 ms |
| Incremental build | under 5 s |
| Unit test suite | under 60 s, parallel |
| CI full pipeline | under 10 min |
| New developer to running app | one command, under 5 min |

- Remove unused dependencies and dead code; pin and dedupe packages.
- Cache builds and tests; run only affected tests locally, everything in CI.
- One `make dev` (or equivalent) command, a clear README, a seeded demo database, working defaults.
- Performance budgets live in CI: any pull request that breaks a budget fails with a readable diff.

## 7. ZERO-FRICTION FLOWS (for the people using BASTION)

1. **No setup.** First launch drops the user into a guided, running scenario in under 30 seconds. Account creation is deferred until it has real value (save, share, sync) and uses passkeys with no password typing (Prompt 9).
2. **Continue where you left off.** Reopening restores scenario, time, camera, lens, selection and panel layout exactly.
3. **Autosave everything,** silently, with versions. The user never presses Save.
4. **Never ask twice.** Any information entered once is remembered and reused across scenarios and devices.
5. **Anticipate.** Offer one "next best action" at the right moment (for example "Hospital stress is rising in Region 3: open the heatmap?"), never a list of ten options.
6. **One thing at a time.** A single attention queue ranks what needs the user; everything else waits quietly. No competing alerts.
7. **Self-healing.** Failed loads retry, corrupted caches rebuild, lost WebGL contexts recover, with at most a one-line note. Errors that cannot be fixed give one clear action.
8. **Repeat detection.** If a user does the same sequence three times, offer to turn it into a shortcut, macro or default. Never do it silently.
9. **Smart defaults from context.** Pick the right lens, mode and zoom for the current scenario phase automatically, with an obvious way to override.
10. **Keyboard and gesture parity.** Everything reachable by mouse, touch, keyboard and the command palette, with identical results.

## 8. HOW TO MEASURE "ZERO" (proxies, since cognitive load cannot be read directly)

Report these per surface and per task, before and after:
- **Decisions on the happy path:** count of choices the user must make. Target: as low as possible, ideally 0 for the default route.
- **Steps and time to first useful action,** and to completion of the 10 common tasks.
- **Waiting:** total seconds per session the user sees a loader, skeleton or frozen frame. Target: under 1 second per 10 minutes.
- **Re-entry:** times the user types or selects something the system already knows. Target: 0.
- **Dead ends and unexplained states:** count. Target: 0.
- **Error rate and recovery time** in a scripted 5-task run with 5 test users.
- **Subjective load:** NASA-TLX (short form) and SUS after the run, 5 people minimum, before and after.
- **First-click test:** for 10 questions ("where would you start the heatmap?"), at least 90 percent first-click success.
- **Squint and 3-second tests** from Prompts 17B and 18.

## 9. AUTOMATION AND OBSERVABILITY

- `/dev/efficiency`: a live dashboard of every metric above, with history, budgets and regressions highlighted.
- Performance tests in CI with trend lines; a regression of more than 5 percent on any budget blocks the merge.
- Privacy-safe, opt-in field telemetry (real user timings only, no personal data) so budgets reflect real machines.
- A weekly automated report to me: what got faster, what got slower, top 5 waste items (reuse the daily automation system from Prompt 11).

## 10. SECURITY WITHOUT FRICTION

- Passkeys and device biometrics instead of passwords; session refresh in the background; step-up checks only for sensitive actions (export, delete, share outside).
- Security headers, input validation, dependency scanning and secret scanning run in CI and cost the user nothing.
- Make the safe path the easy path: least-privilege defaults, no scary warnings for normal use.
- Record every security change with a test that proves it works and does not slow a budget.

## 11. PHASES (stop and show me after Phase 0 and Phase 3)

0. **Audit and baseline.** Section 1 in full, plus `/dev/efficiency` skeleton. Show the ranked waste list with numbers. Stop and wait for my "next".
1. **Quick wins.** Delete dead code and unused dependencies; fix duplicate work, duplicate requests, leaks; compression and caching. Re-measure.
2. **Startup and loading.** Section 2 complete.
3. **Runtime and memory.** Sections 3 and 4, with the determinism test and allocation proof. Stop and show me.
4. **Network and offline.** Section 5.
5. **Build and dev loop.** Section 6 and CI budgets.
6. **Zero-friction flows.** Section 7 and the user test from section 8.
7. **Final scorecard,** side-by-side recording, written summary of every number, before and after.

## DELIVERY
After each phase report: what changed, before and after numbers, what is still weak, tests (including determinism), lines of code removed and added, and a short recording. Prefer deleting code over adding it. Do not begin the next phase untill the current one passes. If a target is missed, quantify the gap and propose options, do not lower it silently. Keep the instrumentation seperate from the product code, and keep the DEMO DATA badge on any synthetic data. If a speed gain would hurt correctness, security or accessibility, tell me and recomend the safest option.
