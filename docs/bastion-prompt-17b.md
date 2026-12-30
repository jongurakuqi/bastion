# BASTION - Build Prompt 17B: Neural View, make it look like a neural network

Paste everything below the line into your builder (Grok Build). It corrects the look of Prompt 17. Everything else in Prompt 17 (lenses, bottom bar, scrubber, demo page, honesty rules, tests) stays.

---

The Phase 0 and 1 result of the Neural View looks like scattered dots with a few dashed lines. That is not what I asked for. I want it to read as a neural network at first glance, like the reference image: strict columns of identical nodes, and a dense web of lines between neighbouring columns.

## 1. WHAT IS WRONG TODAY (from the 2D Performance screenshot)

- About 25 nodes in total, at irregular heights, so no column structure is visible.
- Nodes have different sizes, which looks like a bubble chart, not neurons.
- Only a handful of lines, mostly dashed, so there is no mesh.
- Long text labels sit on top of the plot and add clutter.
- A stray "Unwired probe" node and uneven spacing make it feel unfinished.

## 2. TARGET LOOK

Reference: a classic layered neural network diagram (input layer, hidden layers, output layer with arrows leaving it), made modern, dark, calm and alive.

- Strict columns: 6 or 7 layers, evenly spaced, each labelled above in the reference style ("Input", "Hidden 1 - Agents", "Hidden 2 - Contacts", and so on).
- Uniform neurons: every node is the same diameter. Each layer holds 8 to 16 nodes, evenly spaced and vertically centred around the same axis. Load is shown by brightness and a soft halo, never by size.
- Dense mesh: every node is linked to the nodes of the next layer that it really exchanges data with. Thin straight lines, additive blending, opacity from the measured weight. Strong links are brighter, weak links stay faint but visible, so the whole area reads as a woven web like the reference.
- Output arrows: short arrows leave the last layer, as in the reference, labelled with the main outputs (frame, KPIs, score, audio).
- Forward pass: every simulation tick, a wave of brightness travels left to right, layer by layer, at a speed that reflects the real stage latency. Nodes flash in proportion to their load, and the lines they send through glow with their weight as the wave passes.
- Backpressure wave: where a queue is filling up, a faint amber wave travels right to left. Label it "backpressure", never "backpropagation".
- Isolate on hover: hovering or focusing a node dims everything except its incoming and outgoing lines, as in TensorFlow Playground. Click pins that focus.
- Semantic zoom: zooming into a node opens its inner network (for example Contact events: its partitions and pattern families), with a breadcrumb to go back.
- 3D tilt: layers become planes in depth, with orbit, depth fog and thin filament lines. Bloom only on moving pulses, never on the mesh itself.
- Labels on demand: only layer headers are always visible. Node names appear on hover, focus or deep zoom. Nothing sits on top of the mesh.
- Calm palette (Prompt 16 rules): neurons in soft glass periwinkle, lines in pale lavender at 6 to 35 percent opacity, healthy = indigo and violet, near budget = amber, over budget = pale gold with one soft ring. No green or red.

## 3. HONEST DATA MODEL (so the dense mesh is real, not decoration)

- A node is a real unit of work inside a stage: a worker, a shard, a spatial partition of the simulation (grid region), an agent tier, a queue or a tile batch. Each stage is split into its real parallel units. If a stage has fewer than 8, group its work into spatial partitions. If the engine is not partitioned yet, tell me and propose a partitioning, do not pad the diagram.
- An edge is a measured exchange between a unit in layer k and a unit in layer k+1: messages per second, bytes per second, latency, drops. The set of edges is the exchange matrix. No measured value, no line.
- Never create random lines for looks. The /dev/systems demo may synthesise a matrix, under the permanent DEMO DATA badge.
- Tooltip example: "Contact events, partition 7: 3.2 ms p95. To Transmission partition 3: 1,240 msg/s, 0.8 ms."
- Missing instrumentation shows a hatched "no signal" node, as before.

## 4. LAYOUT RULES

- Deterministic layout from the registry: layer x-positions evenly spaced, node y-positions evenly spaced within a layer, the whole network auto-fitted with equal margins. Same input, same picture.
- Layer order follows real data flow. Edges only run between neighbouring layers, plus a few clearly marked skip links drawn as faint arcs.
- Remove "Unwired probe" and any node that is not in the registry.

## 5. PERFORMANCE

- Target: 7 layers of up to 16 nodes (112 nodes), up to about 1,600 edges and 20,000 particles at 60 fps on a mid-range laptop. Under 1.5 ms GPU and under 1 ms main thread.
- Draw all edges as one instanced line mesh, with weights in a buffer updated at 4 Hz and interpolated each frame. Draw nodes as one instanced mesh. No per-edge DOM or per-node React state.
- Quality steps if fps drops below 50: particles off, then fewer faint edges (lowest weights first), then flat 2D. Announce it in the dev overlay.

## 6. ACCEPTANCE

- Three-second test: put a screenshot next to the reference at the same aspect ratio. Without a caption it must read as a neural network. Show me both side by side.
- Layout tests: all nodes share one diameter; column spacing is equal; row spacing inside a layer is equal; nothing overlaps at fit-to-screen.
- Honesty tests: every drawn edge has a measured value in the matrix; every node exists in the registry.
- All acceptance checks from Prompt 17 still apply.

## 7. PHASES (stop and show me after A)

A. New layout and static mesh with uniform nodes and the demo matrix. Screenshot side by side with the reference. Stop and wait for my "next".
B. Wire the real exchange matrix and weights; "no signal" states.
C. Forward pass wave, backpressure wave, health encoding.
D. Hover isolation, pinning, semantic zoom.
E. 3D tilt, depth fog, polish, performance tuning, recording.

## DELIVERY

After each phase report: what works, what is stubbed, view cost (GPU and main thread), simulation overhead, tests, lines of code, plus screenshots and a short recording. Do not start the next phase untill the current phase passes. If a target cannot be met, do not lower it silently: quantify the gap and propose options. Keep the sources seperate from the demo data.
