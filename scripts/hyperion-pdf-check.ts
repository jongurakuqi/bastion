/**
 * Hull geometry and SAR zoom checks for the Hyperion PDF pass.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/hyperion-pdf-check.ts
 */

import { vesselHullRing } from "../src/lib/hyperion/vessel-hull";
import { restyleRadarPixels } from "../src/lib/satellite/radar-look";
import { radarDateForView, radarTileLooksPresent, tileXY } from "../src/lib/gibs/radar-view";
import { SAR_ZOOM, sarZoomActive } from "../src/lib/satellite/sar-zoom";
import { hyperionCrumb, hyperionZoomBand } from "../src/lib/hyperion/view-label";
import type { VesselRow } from "../src/lib/hyperion/catalog";

const failures: string[] = [];
const ok = (pass: boolean, label: string) => {
  if (!pass) failures.push(label);
};

const ship: VesselRow = {
  id: "check-1",
  name: "Check hull",
  category: "container",
  mmsi: "000000000",
  imo: null,
  speedKn: 12,
  course: 90,
  lat: 53.54,
  lon: 9.97,
  seenAt: null,
  lengthM: 294,
  beamM: 42,
};

const ring = vesselHullRing(ship);
ok(ring.length === 10, "hull ring closes");
ok(ring[0]![0] === ring[ring.length - 1]![0] && ring[0]![1] === ring[ring.length - 1]![1], "hull ring is closed");

const lons = ring.map((point) => point[0]);
const lats = ring.map((point) => point[1]);
const eastWest = Math.max(...lons) - Math.min(...lons);
const northSouth = Math.max(...lats) - Math.min(...lats);
ok(eastWest > northSouth, "eastbound hull is longer east-west than north-south");

ok(SAR_ZOOM === 9, "SAR starts at zoom 9");
ok(!sarZoomActive(8.9), "zoomed-out view stays on the Simulation map");
ok(sarZoomActive(9), "SAR opens at the zoom threshold");

const hamburg = tileXY(9.97, 53.54, 10);
ok(hamburg.z === 10 && hamburg.x === 540 && hamburg.y === 331, "Hamburg zoom 10 tile is stable");
ok(!radarTileLooksPresent(334), "empty radar tiles stay out of the scene");
ok(radarTileLooksPresent(209374), "a real radar tile counts as a picture");
ok(typeof radarDateForView === "function", "radar date picker stays available");
ok(hyperionZoomBand(2.2, true) === "Globe", "globe band");
ok(hyperionZoomBand(4.2, false) === "Overview", "overview band");
ok(hyperionZoomBand(10, false) === "City zoom", "city zoom band");
ok(hyperionCrumb("Hamburg", 10, false) === "Hyperion / Hamburg / City zoom", "search crumb");

function speckleTile(): { pixels: Uint8ClampedArray; width: number; height: number } {
  const width = 16;
  const height = 16;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const water = y < 6;
      const base = water ? 28 : 150;
      const noise = ((x * 17 + y * 31) % 9) * 12;
      const value = Math.max(0, Math.min(255, base + noise - 40));
      pixels[i] = value;
      pixels[i + 1] = value;
      pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  return { pixels, width, height };
}

function localVariance(pixels: Uint8ClampedArray, width: number, height: number): number {
  let acc = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const centre = pixels[(y * width + x) * 4] ?? 0;
      let sum = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const value = pixels[((y + dy) * width + (x + dx)) * 4] ?? 0;
          sum += (value - centre) * (value - centre);
        }
      }
      acc += sum / 9;
      n += 1;
    }
  }
  return acc / n;
}

const raw = speckleTile();
const clean = speckleTile();
const rawBefore = raw.pixels[4] ?? 0;
restyleRadarPixels(raw.pixels, raw.width, raw.height, "raw");
restyleRadarPixels(clean.pixels, clean.width, clean.height, "clean");
ok((raw.pixels[4] ?? 0) === rawBefore, "raw radar keeps the source pixels");
ok(localVariance(clean.pixels, clean.width, clean.height) < localVariance(raw.pixels, raw.width, raw.height), "clean radar is quieter than raw speckle");
ok((clean.pixels[4] ?? 255) < 20, "clean radar keeps water dark");
ok((clean.pixels[(12 * 16 + 8) * 4] ?? 0) > 36, "clean radar keeps land visible");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("hyperion pdf checks passed");
