/**
 * Shared shapes for the hologram city: what the tile worker produces and what the renderer and
 * the city engine consume. Pure data, no DOM, no GL.
 *
 * Coordinates: every tile is a z14 OpenMapTiles tile. x and y are tile units (0..4096, y grows
 * south, matching Web Mercator), heights are metres. The renderer maps these to one local metric
 * frame; nothing in here knows about the camera.
 */

export const TILE_ZOOM = 14;
export const TILE_EXTENT = 4096;

/** What a building is. Only the tagged kinds get their own colour. */
export const KIND = {
  building: 0,
  hospital: 1,
  school: 2,
  station: 3,
  airport: 4,
  /** Block generated from population density where OpenStreetMap has no footprint. */
  generated: 5,
} as const;
export type BuildingKind = (typeof KIND)[keyof typeof KIND];

export const KIND_LABEL: Record<number, string> = {
  0: "Building",
  1: "Hospital",
  2: "School",
  3: "Station",
  4: "Airport",
  5: "Generated block",
};

/** Line classes, in the `cls` slot of the line vertices. */
export const LINE = {
  motorway: 1,
  primary: 2,
  secondary: 3,
  minor: 4,
  path: 5,
  rail: 6,
  waterway: 7,
  shore: 8,
  runway: 9,
} as const;

/** Fill classes for flat ground polygons. */
export const FILL = {
  water: 1,
  park: 2,
  /** Hospital / school / university grounds. */
  campus: 3,
  apron: 4,
} as const;

/** Floats per building in `bInfo`. */
export const B_STRIDE = 9;
export const B = {
  id: 0,
  kind: 1,
  height: 2,
  minHeight: 3,
  area: 4,
  cx: 5,
  cy: 6,
  radius: 7,
  name: 8,
} as const;

/** Floats per route in `routeMeta`. */
export const R_STRIDE = 4;

export type PlaceLabel = { name: string; x: number; y: number; cls: string };
export type PoiLabel = { kind: number; name: string; x: number; y: number };

export type TileMesh = {
  key: string;
  z: number;
  x: number;
  y: number;
  /** 0 = every building, 1 = no sheds and houses, 2 = large blocks only, boxes. */
  lod: number;
  empty: boolean;
  /** Real OpenStreetMap footprints in the tile before any generated blocks. */
  realBuildings: number;
  generated: number;

  // Buildings: interleaved Int16 x4 per vertex (x, y, height*16, kind*64 + normal).
  bVerts: Int16Array;
  /** One float per vertex: the building's global id, for highlight. */
  bIds: Float32Array;
  bFill: Uint32Array;
  bWire: Uint32Array;
  bCount: number;
  bInfo: Float32Array;
  /** Outer ring of every building for picking, x/y pairs. */
  bRing: Int16Array;
  bRingOff: Uint32Array;
  names: string[];

  // Flat ground: Int16 x4 per vertex (x, y, class, 0).
  gVerts: Int16Array;
  gFill: Uint32Array;
  lVerts: Int16Array;

  pois: PoiLabel[];
  places: PlaceLabel[];

  // Street routes for people: x/y pairs, offsets per route, and [homeIdx, destIdx, metres, destKind].
  routePts: Int16Array;
  routeOff: Uint32Array;
  routeMeta: Float32Array;
};

export type TileRequest = {
  type: "tile";
  id: number;
  template: string;
  z: number;
  x: number;
  y: number;
  lod: number;
  /** First global building id for this tile. */
  idBase: number;
  /** People per km2 near this tile, from the density model. Drives generated blocks. */
  density: number;
  /** Tile centre latitude, for metres per tile unit. */
  lat: number;
  routes: number;
};

export type WorkerReply =
  | { type: "tile"; id: number; mesh: TileMesh }
  | { type: "error"; id: number; message: string }
  | { type: "template"; template: string };
