# BASTION - Build Prompt 26: Two Modes in One App (Water Satellite Imagery + Simulation with 3D Buildings)

Paste everything below the line into your builder (Grok Build or Cursor, plan mode). This supersedes the "separate product" idea of Prompt 25 for how the feature ships: it ships **inside BASTION as two modes**. Keep the shared-package split from Prompt 25 Phase A (map engine, tokens, components, geo-data) because it keeps the code clean, but there is one app, one login, one map, one camera.

Reference images (save into `docs/reference/` first): `bastion-current.png` (the existing BASTION map screen), and a desktop screenshot of the satellite-mode mock `satellite-mode-mock.png` (take it on a laptop, not a phone). Build the new modes in the existing visual style: same dark command-centre look, same panel layout, same map engine, same compass and zoom widget, same bottom bar.

---

You are the lead engineer for BASTION. Add two modes that share the same map, camera, timeline and region:
1. **Satellite mode (Water):** an imagery instrument. Find, view, analyse and compare satellite scenes, with water as the first and main theme.
2. **Simulation mode (3D buildings):** the existing outbreak simulation, now with 3D buildings at city zoom and with flood water that changes risk.

All content is illustrative. BASTION never claims to predict real outbreaks and never gives medical advice. Responder-side scope only (Prompt 3 guardrails).

## 0. RULES AND GATES

- **Honesty about data.** Every image and derived layer shows source, sensor, acquisition date, resolution and processing level. Derived layers are labelled "Derived, not ground truth" with a method sheet that lists known failure cases. Estimated values (building heights without a tag, flood depth from a terrain model) are labelled "Estimated".
- **Open data first, licence gate.** Before any source ships, add it to `docs/LICENCES.md` with licence, attribution text and confirmation that commercial use is allowed. Flag anything uncertain (for example, check whether a given platform such as Google Earth Engine allows commercial use under your plan; do not assume). Keep OpenStreetMap-derived data seperate and attributed (ODbL rules).
- **No secrets in the browser.** Provider tokens live on a server-side proxy with rate limits and caching.
- **Verifiable citations only.** Any historical or scientific claim (the flagship scenario, disease parameters) must carry a real, checkable source link. If you cannot verify a source, mark it "unverified" in the UI and in code, and tell me. Never invent a citation.
- **Privacy and responsible use.** Public imagery at 10 m or coarser; no feature that identifies, tracks or targets people or private property. Simulation agents are synthetic. Building-level colours show simulated aggregate exposure, never real health data.
- **Gates that never move:** the simulation determinism hash `96977096c0d66d20bbcfcdb967db8457996a2d2eaf26c6adfd79aa2a731478c3` stays unchanged for existing scenarios (water effects apply only to scenarios that use a water pack); no security check weakened; budgets only tighten.
- Work on a branch (for example `feature/two-modes`), one change, one measurement, one commit. State what was tested only in emulation. Keep instrumentation seperate from product code. Keep the DEMO DATA badge on synthetic data.

## 1. WHAT STAYS THE SAME (from `bastion-current.png`)
Top bar (BASTION wordmark, clock and Pause, speed, search, LAYERS VIEW REGIONS HOSPITALS POLICY, BRIEFING, SCENARIOS, SETTINGS, KEYS), left panels (Map layers, Pathogens, Legend), People chip, Ask the map box, LIVE strip, compass and zoom widget with 2D/3D toggle, minimap, bottom bar with altitude ring, T+ clock and day counter. Do not redesign these. Add the new mode to them.

## 2. THE MODE SWITCH
- A segmented control **SATELLITE | SIMULATION** in the top bar, next to the clock. Keyboard `M` toggles. The choice is remembered per user and per scenario and is part of the shareable URL.
- Switching modes keeps the camera position, altitude, selected region, and time link (section 5), and cross-fades in under 200 ms. No reload, no lost state.
- **Accent colour tells you where you are:** blue accent in Satellite mode, the existing mint accent in Simulation mode. Everything else keeps the tokens of Prompt 18.
- Panels adapt per mode (see sections 3 and 4). Panel contents change, positions do not.
- **Phone layout (Prompt 21 rules):** panels become bottom sheets with snap points, the band chips become a scrolling row, the timeline becomes a compact scrubber, the tools rail becomes a bottom toolbar. Nothing overlaps at 320 px and up. In 3D globe view panels collapse to the edges so they never cover the Earth.

## 3. SATELLITE MODE (WATER)

### 3.1 Layout
- **Left rail** (icons): Scene catalogue, Layers, Measure, Area of interest (AOI), Swipe compare.
- **Left panel:** Scenes (compact rows: date, sensor, clear-sky bar, cloud percent) or Layers, depending on the rail.
- **Top centre chips:** True colour, SAR VV, Water index, **Water focus**.
- **Right panel (Inspector):** selected scene (sensor, product, date in UTC, resolution, cloud), analysis (flood area in km squared, towns exposed, water points affected), AOI results, measure result, pixel readout (class, bands, MNDWI, VV in dB), and the permanent line "Derived, not ground truth".
- **Bottom: acquisition timeline.** One bar per available scene across the date range, coloured by sensor, bar height = clear-sky fraction, selected bar outlined, click to load, arrow keys to step, play for a timelapse. Axis labels in dates.
- **Map furniture:** scale bar, north arrow, "illustrative region" or real region label, attribution strip with the sources currently shown.

### 3.2 Water focus view (the grey and blue look)
A calm mode that strips colour from the land and paints water solid blue, so water is the only thing that pops. Technically a **water mask** over a greyscale base (panchromatic-style grey from true colour or SAR). Variants in the same chip: **Mask** (binary blue) and **Index** (blue depth follows the water index). It is the default look on projectors and phones. The method sheet states what it hides: shadows and dark surfaces can read as water in optical data; small features under about 0.1 ha are unreliable at 10 m.

### 3.3 Tools
Measure (geodesic distance, area), AOI (draw a rectangle or polygon, or upload GeoJSON; results show area, flooded area and percent), Swipe compare (before and after, draggable divider, labels), Pixel inspector, Stretch and histogram, Timelapse export, Bookmarks and saved views, Safe band-math box (validated parser, no `eval`), Export (PNG with scale bar and legend, GeoTIFF of the AOI, GeoJSON, PDF report with sources and limitations).

### 3.4 Layers (group "Water", each toggleable)
1. **Permanent water:** JRC Global Surface Water, occurrence above 75 percent. Calm dark blue.
2. **Water now:** Sentinel-2 MNDWI = (B3 - B11) / (B3 + B11), default threshold 0, adjustable, with cloud, shadow and snow masked using the scene classification layer. Minimum mapping unit note.
3. **Flood extent:** water now minus permanent water, or the Copernicus Global Flood Monitoring product where available, or your own Sentinel-1 water mask (scene-adaptive VV threshold such as Otsu, speckle filtering), method documented. Bright cyan with a thin outline. Never uses infection colours.
4. **Standing water persistence:** consecutive scenes in which a pixel stays water (duration classes), with the scene-gap caveat.
5. **Water points:** wells, treatment plants, pumping stations from OSM. Amber ring when inside flood extent, labelled "possible exposure" (a mapped point inside a flood polygon does not prove it is out of service).
6. **Exposure boxes:** amber outline where floodwater overlaps built-up area, labelled "possible exposure".
7. **Population exposure (optional):** an open population grid with source and year shown, estimate with uncertainty.
Each legend row reads, for example: "Flood extent - Sentinel-1 - 2025-xx-xx - derived - 10 m".

### 3.5 Data and pipeline (two lanes, one UI)
- **Live lane:** server-side STAC search (for example Microsoft Planetary Computer, Element 84 Earth Search, or Copernicus Data Space Ecosystem) and a dynamic tile service (TiTiler or rio-tiler) reading Cloud Optimized GeoTIFFs. Cache tiles and searches, retry with backoff, degrade to cached tiles with a quiet "Provider slow" state. Read each provider's terms on rate limits and commercial use first.
- **Packaged lane (offline):** preprocess the scenario region into PMTiles or COG packs with per-day water masks and a manifest (sources, dates, method, licence, hashes). Simulation mode uses only packs, never live calls. Store per-day masks so the flood animates by simulation day.
- **GPU band maths:** upload reflectance bands as textures and compute composites, stretch, indices and the Water focus look in a fragment shader, so switching a chip or dragging a stretch handle needs no network request and takes one frame. Heavy work (area statistics, Otsu, change detection, timelapse render) runs in workers.
- Write `docs/DATA_SOURCES.md`: for every source, what it is, resolution, revisit time, access method, licence, attribution, known limits, verified from the provider's own documentation (say "unverified" where you cannot).

## 4. SIMULATION MODE WITH 3D BUILDINGS

### 4.1 Building data
- Sources (verify licences, then choose): OpenStreetMap buildings (ODbL), Overture Maps buildings, Microsoft building footprints, Google Open Buildings where available. Prefer one primary source per region to avoid duplicates; deduplicate when merging.
- Heights: use the `height` or `building:levels` tag when present. Otherwise estimate from footprint area, land use and neighbours, and mark those buildings "Estimated height" in the info card. Never present estimated heights as measured.
- Preprocess offline into vector tiles (PMTiles) per scenario region with attributes: id, footprint, height, height source, use (residential, commercial, health, school, other) where known. Strip personal data. Keep files small and cached.

### 4.2 Rendering
- Extruded buildings appear from city zoom (about 15 and up), fading in smoothly with zoom (no popping), with soft ambient lighting, a restrained palette in the calm style, and consistent day-night with the clock if the existing hologram view already has it.
- Technique: MapLibre fill-extrusion for up to a moderate count, or instanced meshes with LOD for dense cities. Level of detail: full footprint and height near the camera, simplified blocks mid-distance, none far away. Frustum culling, one draw call per tile batch, no per-building objects on the main thread.
- Buildings must sit exactly on the footprints and align with streets, tiles and the flood layer at every zoom (alignment test in section 9). Depth precision must hold at street level (render relative to camera, log or reversed-Z).
- It must work with the existing hologram city view (Prompts 3, 13, 15): buildings, streets, and hologram humans share one coordinate system and one set of tiles.

### 4.3 What 3D buildings show in the simulation
- **Aggregate exposure tint** per building or block: a calm single-hue ramp (Ember Glass from Prompt 16) for simulated infection pressure; never green or red for heat. Tooltip: building, use, height (and whether estimated), simulated aggregate exposure with "synthetic".
- **Flood in 3D:** a translucent water surface over terrain at the simulated water level, buildings partly tinted below it. Flood depth is estimated from a free terrain model (for example Copernicus DEM GLO-30), clearly labelled "Estimated depth, coarse terrain model". It cannot resolve street-level flow; say so in the info sheet.
- **Critical places:** hospitals, clinics, oral-rehydration centres, treatment plants, pumping stations and camps as clear icons above the roofs; icons change state when flooded or offline.
- **Warning ring** where floodwater meets dense population (dashed amber ring), as in the mock.
- **Agents and streets** from Prompts 13, 15 and 23 live between the buildings; agents avoid flooded streets and reroute (use the water pack mask), and queue at clinics and water points.
- **Selection:** click a building to open a compact card (use, height, estimated or measured, simulated exposure history sparkline). Hover highlights it. Cutaway or floor-slice view is optional and a later phase.

### 4.4 Link water to disease (scenario logic)
- Add the illustrative pathogen profile **Cholera (illustrative)** to the Pathogens panel, using published parameter ranges with references in code comments (verifiable links only). Add water-linked effects to the existing dengue profile via standing-water persistence.
- Raise local transmission where population cells overlap flood extent or a disabled water point; raise mosquito-borne risk where standing water persists for several days.
- Player actions: deploy water purification, repair water points, set up oral rehydration centres, run oral cholera vaccination, evacuate or relocate camps. Each action changes water-linked risk, has a cost, a delay and a visible effect.
- These effects apply only to scenarios that load a water pack, so existing scenarios and the determinism hash are untouched.
- Counters always label **"detected cases"** and **"estimated infections"** separately, with the detection fraction shown, so they never look contradictory.

### 4.5 Ask the map (water)
The existing box answers questions such as "Where is floodwater touching dense population?" and "Which water points are offline?" using only loaded layer data and the simulation state. Every answer cites the layer, source and date, says "not available in the loaded layers" when it cannot answer, and never gives medical advice.

## 5. THE BRIDGE BETWEEN THE MODES
- **Linked time:** each simulation day maps to the nearest satellite acquisition (shown in the bottom bar as "linked to scene Jun 14"). Stepping the simulation day highlights the matching scene; selecting a scene in Satellite mode proposes the matching day.
- **Evidence to simulation:** the button "Use as scenario input" in Satellite mode exports a versioned **Water Pack** (manifest + tiles). Simulation mode imports it as the "Water" layer group, rejecting packs with missing source, date or licence fields.
- **Simulation to evidence:** in Simulation mode, "Show satellite evidence" jumps to Satellite mode at the same place and the matching scene.
- **One camera, one selection:** selecting a town in one mode selects it in the other.

## 6. FLAGSHIP SCENARIO: "Cholera after the flood"
- Choose one real region with a documented flood and a published cholera response. Present candidates to me first, each with verifiable links to the flood record and the response report, and wait for my choice. Do not pick or cite from memory.
- Brief it like a real exercise: situation, objectives, resources, timeline. Mark it illustrative.
- After-action review: what each decision changed in the simulation, plus a comparison with the historical response, with cited, verified sources and an honest statement of where the simulation cannot match the record.

## 7. QUALITY
- Remove or fix the red "1 Issue" dev badge in release builds, and fix the cause.
- Make outbreak spread clearly visible (incidence heat from Prompt 16), with the calm palette.
- Text readable on a projector and on a phone: body at least 14 px, 4.5:1 contrast, minimum touch target 44 px, text scale to 200 percent.
- Colour-blind safe index and heat palettes, reduced motion, keyboard parity, screen-reader names, English and German strings.
- No dev badges or console errors in release builds.

## 8. PERFORMANCE BUDGETS (all water layers on, 3D buildings on)
| Metric | Target |
|---|---|
| Frame rate | 60 fps, no frame over 20 ms |
| Main-thread work per frame | under 6 ms |
| 3D buildings visible | 200,000 at 60 fps on a mid-range laptop (report the measured limit) |
| First tile after choosing a scene | under 800 ms |
| Scene search | under 1.5 s |
| Chip, stretch or Water focus change | one frame, no network |
| Mode switch | under 200 ms |
| Memory (3 scenes plus city) | under 800 MB, evict old tiles |
| Tile cache hit rate on repeat view | at least 90 percent |
Report "gap closed" per metric against the Phase 0 baseline; if a target is missed, quantify the gap and give options. Never lower a target silently.

## 9. TESTS AND ACCEPTANCE
- **Side-by-side visual test:** the new Satellite mode next to `satellite-mode-mock.png`, and Simulation mode next to `bastion-current.png`, same aspect ratio. Same family, same panel positions, same type and tokens.
- **Index and mask maths** unit tests against known pixel values; cloud mask on sample scenes; band-math parser rejects unsafe input.
- **Alignment tests:** building footprints, imagery, flood mask, streets and labels coincide within 1 pixel at five zoom levels; imagery from different sensors registers within one pixel in compare view (report offsets otherwise).
- **Geometry tests:** geodesic area and distance against known values; antimeridian and pole safety.
- **Pack contract tests:** valid packs import, invalid packs are rejected with a clear message.
- **Honesty tests:** every layer shows source and date; every estimated value is labelled; "Derived, not ground truth" present; licence file entry exists for each source.
- **Determinism:** existing scenarios keep the hash; a water scenario with the same seed reproduces identically.
- **Phone tests:** 320, 375, 414 px widths, no overlap, all panels usable as sheets.
- Playwright and visual regression for both modes, both themes, both languages; performance budgets enforced in CI.

## 10. PHASES (stop and show me after A, after C and after E)
A. **Shell and switch.** Mode switch, per-mode panel skeletons, shared camera and selection, phone layout, empty states. BASTION behaviour unchanged. Screenshots at desktop and phone width. Stop and wait for my "next".
B. **Satellite basics.** STAC search, tile service, scene catalogue, acquisition timeline, true colour and SAR, data panel, licence gate documents.
C. **Water layers and tools.** All layers in 3.4, Water focus view, GPU band maths, measure, AOI, compare, pixel inspector, method sheets. Real scenes of one real region. Stop and show me, with a recording.
D. **3D buildings.** Data pipeline, rendering, LOD, exposure tint, hologram integration, performance report.
E. **Water in the simulation.** Water pack import, flood in 3D, disease links, player actions, warning rings, counters, Ask the map. Stop and show me.
F. **Bridge and flagship scenario** after I choose the region (section 6), after-action review.
G. **Polish, accessibility, German strings, performance and visual regression, final report** with data sources README, licence summary, screenshots of 2D and 3D in both modes, and a recording.

## DELIVERY
After each phase report: what works, what is stubbed, what data is real versus fixture, view cost (GPU and main thread), network cost, tests, lines of code, the determinism result, plus screenshots and a short recording. Prefer deleting code over adding it. Do not begin the next phase untill the current one passes. If a target or a data source cannot meet its licence or accuracy needs, do not hide it: quantify the gap and recomend the best option.
