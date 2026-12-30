# BASTION - Build Prompt 17: Neural View (live simulation performance network)

Paste everything below the line into your builder (Grok Build). Save it in the repo as docs/bastion-prompt-17.md and let the agent read it from there.

---

You are extending BASTION, an outbreak-response wargame (dark ops-room UI, 3D globe, hologram city view, population dots, heatmap, one camera controller, motion tokens, calm visual palette from Prompts 04, 14 and 16). Build a new dedicated section called "Neural View": a living node-and-link network, in the style of a layered neural network diagram (input layer, hidden layers, output layer), that shows how the simulation performs in real time.

Be honest in the UI and docs: this is a visual metaphor for the simulation pipeline, not a literal neural network. Tooltips and the README call it the "system network". It is observer-only: watching it must never slow the simulation.

## 0. SHOW ME FIRST (demo harness and proof)

- Build /dev/systems, a demo page with synthetic metrics (a seeded load pattern with spikes and a slow worker), and a permanent "DEMO DATA" badge. Real data only appears in the real section.
- A "Tour" button runs about 60 seconds: full network, focus on a node, show the bottleneck path, switch lenses, scrub back in time, return to live.
- After every phase give me: the command or link to open it, screenshots (2D and 3D tilt, each lens) and a 20 to 30 second screen recording. A phase with no screenshots is not finished.
- Report every error that occured while recording. Do not hide it.

## 1. WHAT THE NETWORK SHOWS

Layers, left to right, like the reference diagram:

- Input layer: scenario data, player decisions and policies, population grid, external feeds.
- Hidden layer 1 (Agents): behaviour engine, movement, contact events, infection progression, per tier.
- Hidden layer 2 (Models): transmission, hospital capacity, policy effects, information and rumours, economy.
- Hidden layer 3 (Aggregation): grid aggregation, heat texture, dots, hologram city tiles.
- Output layer: renderer (fps), KPIs (deaths averted, bed stress, trust), scoring, audio and UI events.

Every node is a real module or worker, registered in a metrics registry. The view never hard-codes nodes.

Encoding:

- Node size = work per tick (items per second). Ring = share of its time budget used. Badge = queue depth.
- Edge thickness = throughput. Particle speed = rate. Particle spacing = latency. Dashed edge = backpressure. Break marks = dropped frames.
- Health uses the calm ramp: quiet indigo and violet = healthy, amber = near budget, pale gold with one soft ring = over budget. No green or red anywhere in this section.

## 2. DATA CONTRACT (real data only)

- Typed metrics registry. Per node: tickMs (p50 and p95), budgetMs, itemsPerSec, queueDepth, memoryMB, errorCount. Per edge: msgsPerSec, bytesPerSec, latencyMs, dropped.
- Sampler runs in a worker at 4 Hz, writes into ring buffers (10 minutes of history at 1 second resolution), and passes data to the view through a shared buffer or low-rate messages.
- Overhead: instrumentation under 0.3 ms per simulation tick. With the section closed the sampler drops to 1 Hz.
- A node without instrumentation shows a hatched "no signal" state. Never invent numbers.
- Reconciliation test: the sum of node tick times matches the measured tick time within 5 percent.

## 3. VISUALS (it should look alive, and calm)

- Deterministic layered layout as in the reference. Default 2D, with a tilt into 3D (orbit and depth fog). Nodes are instanced soft-glass shapes in the hologram family; edges are thin low-alpha lines plus GPU particle streams.
- Pulse travel: when a simulation tick completes, a light pulse runs input to output along the edges at a speed that reflects real latency. Toggle on and off.
- Critical path: the longest-latency chain through the network glows gently and is labelled, for example "Bottleneck: Contact events adds 3.2 ms".
- Lenses (chip row): Performance, Load, Latency, Memory, Causality. The Causality lens shows the model's own links (policy to mobility to contacts to incidence to hospital load to trust to compliance), with edge strength and delay read from the correlation table in Prompt 05. Read-only.
- Reduce motion: no particles, pulses or tilt animation; values and static shapes only.

## 4. MOVEMENT AND INTERACTION

- Pan, zoom toward the cursor (logarithmic), orbit. Fit-to-screen with F. Uses the same gesture layer and motion tokens as the rest of BASTION.
- Drag a node: edges follow with soft physics, and the node springs back (critically damped) unless pinned.
- Click or double-click a node: focus mode dims the rest, highlights upstream and downstream paths, and opens a sheet with sparklines, p50 and p95, and the top three contributors. Esc leaves focus.
- Hover: a card with value and trend. Secondary actions appear on hover, or behind long-press on touch.
- Rectangle select: group statistics.
- "Why is it slow?" button: plain-language summary of the top three bottlenecks, with numbers.
- Time: scrub the last 10 minutes. A LIVE pill returns to now. Markers on the timeline for policy changes, quality step-downs, long pauses and worker restarts.
- Compare: ghost overlay of the previous run's p95 per node.
- Search with /, jump to any node.

## 5. SPOTIFY-STYLE INTERACTION PATTERNS (same rules as Prompt 16, section 7)

Patterns only, no Spotify look, green or icons.

- Persistent bottom bar: current lens, LIVE or paused, fps, tick ms, play and pause for replay. Click expands it into the control sheet; swipe down or Esc collapses it.
- Scrollable chip row for lenses, selected chip filled, snapping to edges.
- Progress-bar scrubber: click to seek, draggable thumb that grows on hover, time tooltip, arrows step one second, Shift plus arrow steps ten.
- Hover reveals actions; context menu on right-click or long-press (Focus path, Pin, Compare, Copy metrics).
- Saved views shelf (camera, lens, time) that restores with a camera fly-to; pinned nodes in the same shelf, reorderable, with Undo.
- Bottom sheets with snap points (peek, half, full); shared-element transition from node to detail view.
- Optimistic actions with a 5 second Undo toast; skeletons at final size, no layout shift; press feedback scaling to about 0.97 within 50 ms; low-saturation header tint from the active lens.
- Keyboard: Space play and pause, Left and Right seek, Shift plus arrows seek ten, 1-5 lenses, / search, F fit, L jump to live, Esc close. Every gesture has a visible button twin.
- Motion tokens 120, 200, 320 and 600 ms; animate only transform and opacity.

## 6. PERFORMANCE OF THE VIEW ITSELF

- 60 fps with 300 nodes, 2,000 edges and 20,000 particles on a mid-range laptop. Under 1.5 ms GPU and under 1 ms main thread per frame.
- Automatic quality steps (particles off, then flat 2D) before fps drops below 50, announced in the dev overlay. Recovery after WebGL context loss. Fixed memory budget.
- The section is lazy-loaded and costs nothing while closed.

## 7. TESTS AND ACCEPTANCE

- Unit tests: registry and schema validation, ring buffer, deterministic layout, reconciliation.
- Overhead test: simulation tick time with the view open versus closed differs by less than 3 percent.
- Visual regression screenshots of every lens in 2D and 3D.
- Accessibility: every node reachable with Tab and arrow keys, a screen-reader summary of the current bottleneck, text contrast at least 4.5:1, nothing encoded by colour alone (shape, hatch and labels too).
- Stress test: 500 random pan, zoom, drag and scrub actions with no frame over 33 ms.

## 8. PHASES (stop and report after each, with screenshots and a recording)

0. Demo harness at /dev/systems.
1. Metrics registry, sampler, ring buffers, tests.
2. Static layered layout, nodes and edges rendering.
3. Live particles, health encoding, critical path.
4. Pan, zoom, orbit, drag, focus mode.
5. Spotify-style layer: bottom bar, chips, scrubber, sheets, saved views, toasts.
6. Causality lens, replay markers, compare.
7. Accessibility, performance tuning, showcase recording, README.

## DELIVERY

After each phase report: what works, what is stubbed, measured view cost (GPU and main thread), simulation overhead, test results, and lines of code added. Do not start the next phase untill the current phase's tests pass. If a target cannot be met, do not lower it silently: quantify the gap and propose options.
