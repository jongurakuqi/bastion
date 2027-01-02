# Design decisions

## 2027-01-01 Hyperion follows the Seldon PDF notes

- The console wordmark is the name only: SELDON.
- Zoomed-out Hyperion keeps the Simulation map. SAR appears from zoom 9, restyled to a clean grey picture, with coasts, streets, and labels still drawn.
- A reported ship is drawn as an oriented hull. No ship is drawn while AIS is unloaded.
- Request view or image can save the current view, open Sentinel-1 radar, open Sentinel-2 optical, or record a closer-image request. Licensed 0.5 m imagery stays closed.
- Zoomed-in SAR uses one scene date for the whole view. Empty tiles stay transparent so the Simulation map remains, and zooming out removes the radar and optical layers. Zooming back in returns to clean radar. Optical stays only for the current close view.
- Sentinel-2 tiles are PNG. Black nodata and pixels outside the scene stay transparent. Optical sits above the land fill, so those gaps show the Bastion map.
- Phone portrait keeps the place summary on the map. Turning the phone sideways uses the tablet console.
- The public home page is the Seldon landing page. Sign-in stays at `/sign-in`.
- Network, place, and chokepoint summaries follow the PDF labels. Counts stay at zero or blank while AIS is unloaded.
- `/sources` lists what Hyperion can show. `/dev/hyperion` opens the developer view on the map.
- The operator radar picture is cleaned: speckle is quieted, water stays dark, and Bastion streets stay on top. Raw radar, with interference visible, is only in the developer view.
- Filter-gate counts stay empty. This build does not run a ship detector, and no clutter candidate is invented.

## 2027-01-01 Satellite map matches Bastion

- Satellite mode uses the Bastion map, accent, and console.
- Zoomed-out views stay on that map. SAR appears only at zoom 9 and closer, in both 2D and 3D.
- The zoomed-in SAR picture is Sentinel-1 radar through the existing GIBS proxy. Empty tiles fall back through the previous 12 days, then stay transparent so the Bastion map remains.
- Vantor Open Data stays closed. Its licence is CC BY-NC 4.0, and Vantor does not publish SAR. Commercial Vantor imagery stays unavailable until a written contract exists.

## 2027-01-01 Phone, tablet, and desktop layout

- Phone layout opens only on a narrow portrait screen.
- Turning the phone sideways uses the tablet layout: the console panels and tabs stay, and the phone dock stays closed.
- Desktop keeps the existing console. The phone dock does not open there.
- The shared rule lives in `src/lib/ui/viewport-layout.ts`.

## 2027-01-01 Prompt 39 Phase 0

- The licence audit is the first deliverable. No SNAP code and no Vantor imagery were added.
- SNAP, snap-engine, snap-desktop, snap-installer, and the Sentinel-1 Toolbox licence files are GNU GPL v3. The app will not link or copy that code. Any later use is a separate program on our servers, and a lawyer confirms that before the first paid customer.
- ICEYE microwave-toolbox is GNU GPL v3. It stays out of the app. Reference only.
- The Maxar Python SDK and maxar-portal-java are MIT. That licence covers the SDK code only. It does not grant imagery rights. Neither SDK is installed in this phase.
- maxar-geospatial-platform-java has no licence file. A licence name in pom.xml is not a licence file. That repository is blocked.
- maxar-portal has no licence file. It is blocked.
- Copernicus Sentinel data are free, full, and open, including commercial use, with the notice "Contains modified Copernicus Sentinel data".
- Capella and ICEYE open data are CC BY 4.0. Umbra's AWS registry says CC BY 4.0. Each dataset is checked again before paid use.
- Vantor Open Data is CC BY-NC 4.0 and blocked in production. Commercial Vantor imagery stays unavailable until a written contract exists.
- `tools/check-licences.ts` fails CI and the production build on a GPL or AGPL production dependency, or on a blocked import under `src/`.
- Credits live in `NOTICE` and on `/sources`. The console layout is unchanged.
- The working branch is `cursor/snap-vantor-provider-e6cd`. The prompt asked for `feature/snap-vantor-provider`.

## 2027-01-01 Hyperion console reuse

- Hyperion keeps the Bastion console: header, mode icons, search, tabs, left panels, legend, navigation, and status bar.
- Tables and tabs change context. People becomes Ships, Pathogens becomes Vessels, Regions becomes Chokepoints, Hospitals becomes Ports.
- The accent shifts to maritime green. Simulation keeps the mint accent and the outbreak tables.
- Ports and chokepoints are drawn from `src/data/places.ts`.
- Ship rows stay empty. Axiom Overwatch now refuses raw positions, and this build has no AIS key. No vessel position is invented.

## 2027-01-01 Prompt 37 Phase A

- Satellite mode now uses the `hyperion` UI profile. The water shell stays in the tree and is not rendered.
- GIBS imagery is not loaded in this mode. NASA does not publish vessel positions.
- Places live in `src/data/places.ts`: 12 chokepoints and 20 ports.
- The branch is `cursor/kal-el-hyperion-phase-a-e6cd`. The prompt asked for `feature/kal-el-hyperion`.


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
