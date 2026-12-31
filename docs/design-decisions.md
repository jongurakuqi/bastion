# Design decisions

## 2026-12-31 Prompt 35 Phase A

- Optical tiles are rendered on the BASTION server from public Sentinel-2 visual COGs. A third-party tiler was rejected because the browser and the proxy would then depend on a host outside the allow-list.
- `geotiff` 3.0.5 was added so the server can read those COGs. No other new dependency was added. JPEG output uses the existing `jpeg-js` package.
- Scene choice uses an Earth Search point search at the tile centre, then the lowest cloud cover in the five-day window. A bounding-box search was rejected after it returned a scene that did not cover Amsterdam.
- Pixels are copied from the nearest 10 m source pixel. Sharpening and invented detail are rejected.
- Sentinel-2 tiles stop at zoom 14, the native 10 m limit. Zoom 15 and above is rejected by the proxy.
- NAIP stays disabled. Its licence and available years were not verified in this phase.
- The licensed 30 cm slot stays empty.
- Vantor Open Data is absent unless `LICENCE_MODE=noncommercial`. Even then Phase A does not download those tiles. The build check fails if the default provider list can reach that path.
- GIBS remains the globe and continent optical source. This phase does not change the Satellite screen.
- The working branch is `cursor/satellite-optical-phase-a-e6cd`, started from the Prompt 30 water map. The prompt asked for `feature/satellite-optical-layer`.
