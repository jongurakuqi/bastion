/**
 * The street fixture: real Munich walking routes, exactly as the product's tile worker built
 * them from OpenStreetMap data, captured once from the running app (browser/capture.ts).
 * The headless meters replay the product's crowd code over these routes, so a rerun does not
 * need the network or a browser. The people on the routes are the product's synthetic sample.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import type { Frame } from "@/lib/hologram/city-engine";
import type { TileMesh } from "@/lib/hologram/types";

export const FIXTURE_FILE = new URL("../fixtures/munich-tiles.json", import.meta.url);

export type FixtureTile = {
  key: string;
  x: number;
  y: number;
  perRoute: number;
  frame: Frame;
  routePts: number[];
  routeOff: number[];
  routeMeta: number[];
  places: { name: string; x: number; y: number; cls: string }[];
};

/** One camera view captured from the page: the matrix the hologram draws with, and its focus. */
export type FixtureView = {
  name: "street" | "crowd";
  lng: number;
  lat: number;
  altitude: number;
  zoom: number;
  width: number;
  height: number;
  mvp: number[];
  focus: { x: number; y: number };
  camZ: number;
  /** Ground size of the viewport in metres, for the report. */
  groundM: { w: number; h: number };
  note: string;
};

export type Fixture = {
  label: string;
  capturedAt: string;
  source: string;
  scenario: { id: string; t0Utc: string; lng: number };
  city: { id: string; population: number; radiusKm: number; lat: number };
  tiles: FixtureTile[];
  views: FixtureView[];
};

export function loadFixture(): Fixture {
  if (!existsSync(FIXTURE_FILE)) {
    throw new Error("street fixture missing. Run tools/prompt-23/npc/run.sh --refresh-fixture with the dev server up.");
  }
  return JSON.parse(readFileSync(FIXTURE_FILE, "utf8")) as Fixture;
}

export function fixtureHash(f: Fixture): string {
  const h = createHash("sha256");
  for (const t of f.tiles) {
    h.update(t.key);
    h.update(Buffer.from(Int16Array.from(t.routePts).buffer));
    h.update(Buffer.from(Uint32Array.from(t.routeOff).buffer));
    h.update(Buffer.from(Float32Array.from(t.routeMeta).buffer));
  }
  return h.digest("hex");
}

/**
 * The part of a TileMesh the crowd reads. `seedShift` relabels the tile column, which is the
 * only thing the crowd derives its seed from (city-engine.ts:427), without touching the routes.
 */
export function meshOf(t: FixtureTile, seedShift = 0): TileMesh {
  const mesh = {
    key: seedShift === 0 ? t.key : `${t.key}+${seedShift}`,
    z: 14,
    x: t.x + seedShift,
    y: t.y,
    routePts: Int16Array.from(t.routePts),
    routeOff: Uint32Array.from(t.routeOff),
    routeMeta: Float32Array.from(t.routeMeta),
    places: t.places,
  };
  return mesh as unknown as TileMesh;
}
