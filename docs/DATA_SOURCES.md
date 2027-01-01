# Data sources

Checked 2026-12-31.

## NASA GIBS / EOSDIS

- What: pre-rendered satellite browse tiles from NASA Global Imagery Browse Services.
- Access: WMTS GetCapabilities and REST tiles on `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/`. The browser calls only the BASTION proxy at `/api/tiles/gibs/...`.
- Projection: EPSG:3857. Tile matrix set and maximum zoom are read from GetCapabilities.
- Time: daily layers are calendar-day composites. The badge says Daily composite and shows the chosen date and its age.
- Starting chips: one MODIS true-colour daily layer, one VIIRS true-colour daily layer, and a static Blue Marble base. The identifiers are chosen from the capabilities document. A family member is used only after a sample tile contains a picture.
- Resolution: native maximum zoom comes from the layer's `GoogleMapsCompatible_LevelN` matrix. Past that zoom the map stretches the tile and shows the source detail limit.
- Attribution: Imagery: NASA GIBS / EOSDIS. GIBS asks for this acknowledgement: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)."
- Licence: the GIBS API documentation, checked 2026-12-31 at https://nasa-gibs.github.io/gibs-api-docs/, says NASA promotes full and open sharing of data and asks for the acknowledgement above. The Earthdata data-use policy pages returned HTTP 403 from this environment, so commercial-use terms are unverified. Do not treat that as a confirmed commercial licence.
- Known limits: a capabilities default date can still return an empty tile. Clouds and missing swaths stay as the provider drew them. Daily composites are not a timed observation. This imagery is not ground truth, not a prediction, and not medical guidance.

## Sentinel-1 radar via NASA GIBS

- What: OPERA radiometric terrain corrected Sentinel-1 backscatter, layer `OPERA_L2_Radiometric_Terrain_Corrected_SAR_Sentinel-1`.
- Why this layer: checked 2026-12-31. Live GIBS capabilities list this Sentinel-1 layer. NISAR browse tiles were sparse false-colour swaths and were not used as the default. No separate global radar mosaic was served as map tiles, so globe to country views still use this scene layer where a tile has a picture, and the dark styled basemap where it does not.
- Access: same server proxy as the other GIBS tiles. The browser never calls GIBS directly. Tile matrix `GoogleMapsCompatible_Level12`, PNG.
- Tile check: 2026-12-31. A Netherlands tile for 2026-12-28 returned a picture. The catalogue probe chose 2026-12-31 after a tile larger than 2000 bytes was returned. Empty swaths stay transparent.
- Display: the proxy tile is restyled in the browser to dark grey land and near-black water. The badge says Radar view only after a picture tile from this layer has loaded. Otherwise it says SAR-style display.
- Resolution: native detail is about 10 m. Past zoom 12 the map shows "Source detail limit: about 10 m".
- Licence: same GIBS terms as above, checked 2026-12-31. Commercial-use terms remain unverified. Attribution: Imagery: NASA GIBS / EOSDIS.
- Honesty: this is a near-live radar scene, not a live feed, not ground truth, and not a prediction. No vessel, vehicle, or person detection.

## Sentinel-2 L2A optical

- What: true-colour Sentinel-2 Level-2A scenes from Element 84 Earth Search, visual COG `TCI`.
- Access: the server searches `https://earth-search.aws.element84.com/v1/search` and reads the public COG. The browser calls only `/api/tiles/optical/sentinel-2/...`.
- Checked: 2026-12-31. An Amsterdam tile at zoom 12 used scene `S2B_31UFU_20261227_0_L2A`, cloud cover about 32 percent, acquired 2026-12-27. A black strip on that tile is source nodata at the granule edge, not a filled gap.
- Resolution: 10 m. The proxy rejects zoom above 14.
- Licence: Copernicus Sentinel data are free and open, including commercial use, with the notice "Contains modified Copernicus Sentinel data [Year]". The legal notice was read again on 2027-01-01.
- Not enabled: NAIP, until licence and years are verified. The licensed slot stays empty. Vantor Open Data is CC BY-NC 4.0 and stays closed in production. See `docs/licence-audit.md`. Credits are on `/sources`.

