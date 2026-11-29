You are extending BASTION, an existing outbreak-response wargame (dark ops-room UI, 3D globe, hologram city view). Status today: the population layer is still the old city-mobility / crowd layer. There is no gridded population, no zoom-dependent dot scale, no GPU-instanced dot layer and no worker-based simulation. Zooming sometimes freezes on a stale image, and the globe or city geometry sometimes breaks visually - mostly when zooming out, sometimes when zooming in.

Do the five workstreams below in order. Fix the camera and rendering foundation (A and B) before adding 200,000 dots on top of it (C). Keep the simulation engine seperate from rendering code. The scope stays the same as before: the player is always the responder, pathogen behaviour stays abstract.

## WORKSTREAM A - ONE CAMERA, ONE LOGIC (zoom in and out)

Goal: zoom and pan feel like one continuous, predictable motion from full globe to street level and back. Never stuck, never jumping.

Camera model:
- Exactly one camera controller owns the camera. Delete or route every other code path that moves the camera (scenario intros, click-to-focus, search, minimap) through this controller's API: flyTo(target, altitude, duration), zoomBy(delta, anchorScreenPoint), panBy(dx, dy), orbit(dHeading, dPitch), stop().
- The camera state is a small set of numbers: target lat/lon, altitude above ground, heading, pitch. Everything else (matrices, near/far planes, LOD level) is derived from that state every frame. No hidden state.
- Zoom is logarithmic in altitude: each wheel notch or pinch step changes altitude by a fixed percentage, so the speed feels the same at 20,000 km and at 200 m.
- Zoom toward the cursor (or pinch centre): the point under the pointer stays under the pointer while zooming.
- Pitch is tied to altitude: top-down at globe level, gradually tilting up to about 60 degrees at city level, never past 75 degrees. The user can override within those limits.
- Hard limits: minimum altitude 50 m above terrain or roof height, maximum altitude about 3 Earth radii. Approaching a limit eases out softly instead of hitting a wall.

Input handling:
- Wheel, trackpad and pinch events are accumulated per frame and applied once per frame. A burst of 40 wheel events must not queue 40 animations.
- Any new user input immediately cancels a running flyTo and continues from the current position. No animation ever fights the user.
- Inertia with damping after drag and fling, stopping cleanly below a small velocity threshold.
- Normalise trackpad vs. mouse wheel deltas so both feel the same on Mac and Windows.

Altitude bands and transitions:
- Define named bands on altitude: GLOBE, CONTINENT, COUNTRY, REGION, CITY, STREET. Every layer (labels, borders, dots scale, hologram fade) reads the current band and a 0-1 blend value from this one table.
- Use hysteresis on every band switch (switch in at X, switch back out at X plus 10 percent) so nothing flickers when the user hovers near a boundary.

Acceptance:
- Automated stress test: 500 random zoom, pan and flyTo actions including rapid wheel bursts and interruptions mid-flight. Pass if the camera never enters NaN, never goes below terrain, never stalls longer than 100 ms, and ends where the last input pointed.

## WORKSTREAM B - RENDER STABILITY (no frozen frames, no broken geometry)

Goal: whatever the user does, the screen always shows a correct, complete image.

Likely causes to check and fix, in this order:
- Depth precision: use a logarithmic depth buffer or reversed-Z, and recompute near and far planes every frame from altitude. This removes z-fighting, flickering coastlines and buildings that tear or vanish.
- Floating-point jitter at street level: render relative to the camera (subtract camera position on the CPU in double precision before sending to the GPU). Buildings and agents must not shake when the camera is close.
- Tile gaps on zoom: never discard a parent tile until all its child tiles are loaded and uploaded. While children load, keep drawing the parent. Same rule in reverse when zooming out. No holes, no blank patches, no grey frames.
- Request management: cancel tile and building requests that leave the view, cap concurrent requests, prioritise tiles nearest the screen centre.
- Main thread budget: no single task longer than 8 ms on the main thread. Move parsing, triangulation and simulation into web workers. If a frame is over budget, defer non-visible work - never skip drawing.
- Memory: an LRU cache for tiles and building meshes with a fixed GPU memory budget. Dispose geometries, textures and materials on eviction.
- WebGL context loss: listen for webglcontextlost and webglcontextrestored, rebuild resources and resume the scene without a page reload.
- Culling: frustum cull plus horizon cull on the globe, so far-side geometry never draws through the planet.

Acceptance:
- Run the Workstream A stress test with frame capture. Zero frames with missing tiles at the camera centre, zero z-fighting visible in screenshots of coastlines and adjacent buildings, no frame time above 33 ms.
- Show a small dev overlay (toggle with a key): fps, frame time, draw calls, GPU memory, tiles loading, current band.

## WORKSTREAM C - DOTS THAT REPRESENT REAL POPULATION

Goal: every dot stands for real people, placed where people really live, in believable numbers.

- Placement: seed from a gridded population dataset (WorldPop or GHSL), preprocessed offline into a quadtree of population tiles. No country centroids. Dense in cities, empty over deserts, ice and ocean.
- Scale: one dot = N people, N tied to the altitude bands from Workstream A (exp. 1,000,000 at GLOBE, 10,000 at COUNTRY, 100 at CITY, 1 at STREET). A small legend always shows "1 dot = 10,000 people".
- Conservation: dots in a country times N must equal its real population within 2 percent at every band. Splitting and merging while zooming must never create or destroy people or infections - counts by infection state are carried through every split and merge. Add a unit test that zooms through all bands and asserts totals.
- Smooth splitting: when N changes, child dots grow out of the parent position over about 300 ms and parents fade, instead of popping.
- Movement - rule-based agents:
  - City level: home to work or school in the morning, back in the evening, less movement at night and on weekends.
  - Between cities: gravity model along real road and rail corridors.
  - Between countries: air routes weighted by passenger volume (OpenFlights or similar), drawn as thin arcs.
  - Behaviour reacts to the simulation: movement drops under restrictions, seriously ill agents stop travelling, people avoid high-incidence districts once awareness rises.
- Infection travels with agents: a region is only seeded when an infected agent actually arrives.
- Infection colours: neutral dim white-blue, green = lightly infected, red = seriously infected, grey = recovered, dark marker = dead. Green agents progress to red at a rate set by the scenario severity parameter.
- Engine: simulation runs in a web worker on typed arrays at a fixed tick rate, independent of frame rate. The renderer interpolates between ticks.
- Rendering: GPU-instanced points, positions streamed through a shared buffer. Target 60 fps with at least 200,000 visible dots on a mid-range laptop GPU.

## WORKSTREAM D - VISUAL CALM (hologram and map palette)

Goal: the hologram should look precise, not loud. The user must be able to look at it for an hour without eye strain. Reference: a dark navigation map where the base is quiet and only the important things carry colour.

Principles:
- The base is quiet: buildings, roads and land sit in low-luminance, low-saturation tones. Colour and brightness are reserved for data and interaction (infection states, selected objects, alerts).
- One accent at a time: the hologram has one base hue (desaturated blue-violet). Saturated colour appears only where it means something.
- Contrast follows importance, never decoration.

Concrete settings for the hologram city view:
- Building fill: translucent, opacity about 0.10 to 0.18, saturation reduced by roughly half compared to today.
- Edge wireframe: thin, opacity about 0.35, brighter only on the selected building or on hover.
- Fresnel edge glow: subtle, peak brightness well below the infection colours so data always stands out over geometry.
- Bloom: high threshold and low intensity - only true highlights (selected building, red agents, alerts) bloom. Buildings themselves do not.
- Scanlines and flicker: very faint, slow, and off by default for flicker. A setting "Reduce motion" removes both.
- Ground grid: dim, fading out with distance; drop the red-orange grid intensity so it does not compete with red infection markers. Use a neutral grey-blue grid instead.
- Roads: thin mid-grey lines, slightly brighter for major roads. Parks and water as barely tinted dark areas.
- Depth: distant buildings fade toward the background colour (atmospheric fade) so the near field reads clearly.
- Keep brightness consistent across the zoom transition from map style to hologram style - no flash of brightness while cross-fading.
- Cards and panels: dark surfaces, soft corners, readable type, no glow on text.

Acceptance:
- Contrast check: infection colours must have at least 3:1 contrast against the hologram buildings behind them; buildings must stay below that against the background.
- Side-by-side screenshots before and after at GLOBE, COUNTRY, CITY and STREET bands.

## WORKSTREAM E - CLARITY REFERENCE (dark navigation map with AI results)

Reference: a dark navigation map with a muted charcoal base, thin low-contrast street lines, barely tinted parks and water, and only a few warm-coloured round pins on top. A short AI command chip floats over the map ("Show me nearby restaurants"), and a card list slides in at the bottom right with a name, rating line, thumbnail and a one-line AI summary per result. Everything reads in one glance because the base stays quiet and the pins carry the meaning. Translate it to BASTION:

- Map base at CITY and STREET bands follows the same rule: charcoal ground, thin grey streets, major roads slightly brighter, no coloured fills except water and parks at very low tint.
- Pins: rounded drop-shaped markers with one clear glyph (hospital cross, airport, school, supply depot, lab). One warm accent colour for the active category, neutral grey for the rest. Pins never overlap labels; cluster them when crowded and split on zoom.
- Command chip: a single floating field, "Ask the map", for plain-language queries such as "Show hospitals near the outbreak" or "Which districts are over 80 percent bed occupancy". The map flies there through the camera controller from Workstream A, drops matching pins and opens the result list.
- Result cards: bottom-right list, max 30 percent of screen width, each card with name, type, one key number (beds free, doses in stock, cases), and a one-line summary generated from simulation data. Hover a card highlights its pin, click flies to it.
- Labels: dark halo around text, sentence case, size by importance, hidden when they would collide.
- Same soft corners, same dark surfaces and same muted tones across chip, cards and pins, so the interface feels like one product.

Acceptance:
- Screenshot at CITY band next to the reference: base tones comparable in brightness, pins the only saturated elements besides infection colours.

## DELIVERY
After each workstream, state what works, what is stubbed, measured fps and frame time at each band, results of the stress test, and the current lines-of-code count. Do not move to the next workstream untill the acceptance checks of the current one pass.
