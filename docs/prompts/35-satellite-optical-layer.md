# BASTION Prompt 35 - Satellite mode: Optical layer and a living-globe feel

Run AFTER Prompt 29 Phase A (stuck zoom) and Prompt 30 (water analysis, radar look). Simulation mode stays frozen: zero screenshot diff, determinism hash 96977096c0d66d20bbcfcdb967db8457996a2d2eaf26c6adfd79aa2a731478c3 must not change. All changes are scoped by data-mode="satellite".

## 0. What the living-globe feel means

Copy the ideas, never a brand: imagery is the hero; one camera from space to street; every image is dated, sourced, and measured; change over time is a first-class tool. Do not use another product's name, logo, wordmark, colours, or imagery. Original design only.

## 1. The honest data rule

Free global imagery cannot look like 30 cm commercial imagery. The product must never fake it.

| Source | Detail | Coverage | Licence note |
|---|---|---|---|
| NASA GIBS MODIS/VIIRS true colour | 250 m and coarser | Global, daily | Free, read GetCapabilities |
| Sentinel-2 L2A (Earth Search STAC, COGs) | 10 m | Global, about 5 days | Free, commercial OK with acknowledgement |
| Landsat C2 | 30 m | Global | Public domain |
| NAIP aerial | about 1 m | US only | Verify licence and years before shipping |
| Open Data Program, very high resolution | very high | Disaster events only | CC BY-NC 4.0, non-commercial |
| Paid commercial (30 cm class) | 30 cm | Anywhere | Contract needed, later |

Rules:

1. Provider interface OpticalProvider { id, resolutionM, coverage, licence, getTiles(), getAcquisitionDate() }. Default providers: GIBS (globe and continent), Sentinel-2 (region and city), NAIP where it exists. A licensed slot stays empty and gated.
2. The chip always shows the real resolution. Over-zoom shows "Beyond source detail" and fades to a soft upscale with the chip turned amber. Never sharpen or hallucinate detail.
3. Non-commercial open-data tiles load only if LICENCE_MODE=noncommercial. Otherwise the layer is hidden and the code path is not reachable. Add a build check.
4. No keys in the browser. Tiles go through the existing server proxy with allow-list and cache.

## 2. Two layers, one Satellite mode

Water (radar look) stays the Prompt 30 behaviour. Optical is clean true colour, with water analysis drawn on top as a thin teal overlay. Compare is a swipe slider. Switching layer keeps camera, date, and area. No reload, 220 ms crossfade, opacity only.

## 3. The living-globe feel

One camera controller. Source switches at band edges with a crossfade. Globe uses a true-colour base. Footprints at region and below. Two timeline lanes: Radar (S1) and Optical (S2). A 24 px readout bar. Click-and-hold shows coordinates. Right-click copies them.

## 4. Look tokens

Background #0B0F14, panel #10161D at 94 percent opacity, hairline #1E2833. Text #D7DEE6, muted #7C8A99. Accent teal #3FD0C9, amber #F2B544. Satellite blue #8DB4FF for the mode icon only. 12 px minimum, sentence case. Radius 6, no shadows, no panel gradients. Motion 90/140/220/320 ms, transform and opacity only.

## 5. Content

The Prompt 30 blocklist stays. Say "near-live" and always show data age. Detections say "possible exposure" with confidence. The panel says "Derived, not ground truth". No vessel or vehicle detection. Free-tier imagery is never described as high resolution.

## 6. Phases

- A. Provider layer and proxy. STOP.
- B. Layer switch and Compare. STOP.
- C. Globe feel. STOP.
- D. Resolution honesty. STOP.
- E. Overlay. STOP.
- F. Regression.

## 7. Acceptance

1. At city zoom with Sentinel-2 the chip reads 10 m and nothing looks fake sharp.
2. Nothing in the build can fetch non-commercial open data unless the flag is on.
3. Zoom from globe to street and back never sticks.
4. Every image on screen shows source, resolution, and date.
5. Simulation mode identical to before.

## Delivery

Run one phase at a time and show screenshots before moving on. Keep this file until the whole program is done.
