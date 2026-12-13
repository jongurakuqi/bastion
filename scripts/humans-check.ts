/**
 * One light figure, the shared hologram material, and the three review streets.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/humans-check.ts
 */

import { readFileSync } from "node:fs";

import { projectPoint } from "../src/lib/hologram/geo";
import { hologramFlicker, FILL_FS, WIRE_FS } from "../src/lib/hologram/material";
import {
  FIGURE_EYE,
  FIGURE_HEIGHT_M,
  FIGURE_LOOK,
  FIGURE_PARTS,
  HUMAN_HOURS,
  HUMAN_PLACES,
  buildFigure,
  eyeOf,
  figureFrame,
  streetFigurePixels,
} from "../src/lib/hologram/figure";
import { MAJOR_CITIES } from "../src/lib/preparedness/major-cities";

const failures: string[] = [];
const check = (ok: boolean, label: string) => {
  if (!ok) failures.push(label);
};

const mesh = buildFigure();
const again = buildFigure();
const verts = mesh.verts.length / 4;
check(FIGURE_PARTS === 7, `parts ${FIGURE_PARTS}`);
check(verts === FIGURE_PARTS * 20, `verts ${verts}`);
check(mesh.ids.length === verts, "ids");
check(mesh.fill.length === FIGURE_PARTS * 30, `fill ${mesh.fill.length}`);
check(mesh.wire.length === FIGURE_PARTS * 24, `wire ${mesh.wire.length}`);
check(mesh.verts.every((n, i) => n === again.verts[i]), "mesh is stable");

let maxZ = 0;
let minZ = Infinity;
let maxAbsX = 0;
let maxAbsY = 0;
for (let i = 0; i < verts; i++) {
  const x = mesh.verts[i * 4]!;
  const y = mesh.verts[i * 4 + 1]!;
  const z = mesh.verts[i * 4 + 2]!;
  const nk = mesh.verts[i * 4 + 3]!;
  if (z > maxZ) maxZ = z;
  if (z < minZ) minZ = z;
  maxAbsX = Math.max(maxAbsX, Math.abs(x));
  maxAbsY = Math.max(maxAbsY, Math.abs(y));
  if (nk < 0 || nk > 62 || !Number.isInteger(nk)) failures.push(`normal ${nk}`);
}
check(minZ === 0, `feet ${minZ}`);
check(maxZ / 16 === FIGURE_HEIGHT_M, `height ${maxZ / 16}`);
check(maxAbsX < 0.4 && maxAbsX > 0.2, `width ${maxAbsX}`);
check(maxAbsY < 0.2 && maxAbsY > 0.05, `depth ${maxAbsY}`);
for (const index of mesh.fill) {
  if (index >= verts) failures.push(`fill index ${index}`);
}
for (const index of mesh.wire) {
  if (index >= verts) failures.push(`wire index ${index}`);
}

const nyc = MAJOR_CITIES.find((city) => city.id === "city_nyc");
const midtown = nyc?.districts.find((district) => district.id === "midtown");
const muc = MAJOR_CITIES.find((city) => city.id === "city_muc");
check(HUMAN_PLACES.length === 3, "three places");
check(HUMAN_PLACES[0]?.name === "Midtown", "midtown name");
check(
  !!nyc && !!midtown && HUMAN_PLACES[0]?.lng === nyc.position.lng + midtown.dLng && HUMAN_PLACES[0]?.lat === nyc.position.lat + midtown.dLat,
  "midtown is the sim district"
);
check(!!muc && HUMAN_PLACES[1]?.lng === muc.position.lng && HUMAN_PLACES[1]?.lat === muc.position.lat, "marienplatz is the munich anchor");
check(HUMAN_PLACES[1]?.name === "Marienplatz", "marienplatz name");
check(Math.abs((HUMAN_PLACES[2]?.lat ?? 0) - 51.51542) < 1e-6 && Math.abs((HUMAN_PLACES[2]?.lng ?? 0) + 0.14188) < 1e-6, "oxford circus");
check(HUMAN_HOURS.map((hour) => hour.hour).join(",") === "8.5,13,18", "hours");
check(HUMAN_HOURS.map((hour) => hour.label).join(",") === "08:30,13:00,18:00", "hour labels");

check(hologramFlicker({ reduceMotion: true, flicker: true }) === 0, "reduced motion cuts flicker");
check(hologramFlicker({ reduceMotion: false, flicker: true }) === 1, "flicker on");
check(hologramFlicker({ reduceMotion: false, flicker: false }) === 0.18, "faint scan");
check(FILL_FS.includes("0.10, 0.32, 0.95") && FILL_FS.includes("fres"), "fill is the city fresnel");
check(WIRE_FS.includes("0.55, 0.88, 1.0"), "wire is the city edge");

const layer = readFileSync(new URL("../src/components/preparedness/HologramCityLayer.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/app/dev/humans/page.tsx", import.meta.url), "utf8");
check(layer.includes('from "@/lib/hologram/material"'), "city imports the shared material");
check(!layer.includes("const FILL_FS") && !layer.includes("0.10, 0.32, 0.95"), "city does not keep a second fill shader");
check(page.includes("setFigure"), "figure is drawn in the city pass");
check(!page.includes("HologramFigureLayer"), "no second map layer");
check(page.includes("new MapCamera"), "page uses the camera controller");
check(page.includes(", 0);"), "place changes land immediately");
check(!page.includes("transition:"), "page adds no timing");
check(!page.includes("orbit(") && !page.includes("panBy("), "page does not drive the camera by hand");

const frame = figureFrame(300 / 800);
const eye = eyeOf(frame);
check(!!eye && Math.hypot(eye.x - FIGURE_EYE.x, eye.y - FIGURE_EYE.y, eye.z - FIGURE_EYE.z) < 1e-3, `eye ${eye ? `${eye.x},${eye.y},${eye.z}` : "none"}`);
const chest = projectPoint(frame, FIGURE_LOOK.x, FIGURE_LOOK.y, FIGURE_LOOK.z, 300, 800);
const head = projectPoint(frame, 0, 0, FIGURE_HEIGHT_M, 300, 800);
const feet = projectPoint(frame, 0, 0, 0, 300, 800);
check(!!chest && Math.abs(chest.x - 150) < 30 && Math.abs(chest.y - 400) < 80, `chest ${chest?.x},${chest?.y}`);
check(!!head && head.y > 0 && head.y < 800, `head ${head?.y}`);
check(!!feet && feet.y > 0 && feet.y < 800, `feet ${feet?.y}`);

const pixels = streetFigurePixels(800);
check(pixels > 8 && pixels < 40, `street pixels ${pixels.toFixed(1)} outside the expected band`);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(
  JSON.stringify({
    ok: true,
    parts: FIGURE_PARTS,
    verts,
    tris: mesh.fill.length / 3,
    heightM: FIGURE_HEIGHT_M,
    streetPxAt800: Number(pixels.toFixed(1)),
    places: HUMAN_PLACES.map((place) => place.name),
    hours: HUMAN_HOURS.map((hour) => hour.label),
  })
);
