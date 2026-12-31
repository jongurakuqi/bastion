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
