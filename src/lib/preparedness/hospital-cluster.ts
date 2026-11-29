/**
 * Zoom-level cluster hierarchy for the global hospital sample.
 *
 * Runs in a Web Worker (see hospital-cluster.worker.ts). The main thread only ever
 * receives finished typed arrays, so a 3.9k-point sample never blocks input.
 *
 * Levels 0..MAX_LEVEL merge points that sit within RADIUS_PX of each other at that
 * zoom (same idea as supercluster). Level RAW_LEVEL holds every point on its own.
 * Every item remembers its parent one level up, which is what lets the renderer
 * animate a cluster splitting on zoom-in and merging on zoom-out.
 */

export const MAX_LEVEL = 12;
export const RAW_LEVEL = MAX_LEVEL + 1;
/** Merge distance in CSS pixels at the level's own zoom. */
export const RADIUS_PX = 46;
const WORLD_PX = 512;

export type ClusterPoint = {
  id: string;
  name: string;
  city: string;
  beds: number;
  lng: number;
  lat: number;
};

export type ClusterLevel = {
  /** Mercator 0..1, top-left origin. */
  x: Float32Array;
  y: Float32Array;
  count: Uint32Array;
  beds: Float32Array;
  /** Index into `names` of the city that has the most members in this cluster. */
  city: Uint16Array;
  /** Index of this item's cluster one level coarser (itself at level 0). */
  parent: Uint32Array;
  /** Index into `ids` for single-hospital items, -1 for real clusters. */
  point: Int32Array;
};

export type ClusterIndex = {
  levels: ClusterLevel[];
  names: string[];
  ids: string[];
  hospitalNames: string[];
};

export function lngToMercX(lng: number): number {
  return (lng + 180) / 360;
}

export function latToMercY(lat: number): number {
  const s = Math.sin((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}

export function mercXToLng(x: number): number {
  return x * 360 - 180;
}

export function mercYToLat(y: number): number {
  const n = Math.PI - 2 * Math.PI * y;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export function buildClusterIndex(points: ClusterPoint[]): ClusterIndex {
  const n = points.length;
  const names: string[] = [];
  const nameIdx = new Map<string, number>();
  const ids: string[] = new Array(n);
  const hospitalNames: string[] = new Array(n);

  const raw: ClusterLevel = {
    x: new Float32Array(n),
    y: new Float32Array(n),
    count: new Uint32Array(n),
    beds: new Float32Array(n),
    city: new Uint16Array(n),
    parent: new Uint32Array(n),
    point: new Int32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    let c = nameIdx.get(p.city);
    if (c === undefined) {
      c = names.length;
      names.push(p.city);
      nameIdx.set(p.city, c);
    }
    ids[i] = p.id;
    hospitalNames[i] = p.name;
    raw.x[i] = lngToMercX(p.lng);
    raw.y[i] = latToMercY(p.lat);
    raw.count[i] = 1;
    raw.beds[i] = p.beds;
    raw.city[i] = c;
    raw.point[i] = i;
  }

  const levels: ClusterLevel[] = new Array(RAW_LEVEL + 1);
  levels[RAW_LEVEL] = raw;

  for (let z = MAX_LEVEL; z >= 0; z--) {
    const finer = levels[z + 1]!;
    const m = finer.x.length;
    const r = RADIUS_PX / (WORLD_PX * 2 ** z);
    const cell = r;
    const grid = new Map<number, number[]>();
    const key = (cx: number, cy: number) => cx * 73856093 + cy * 19349663;
    for (let i = 0; i < m; i++) {
      const cx = Math.floor(finer.x[i]! / cell);
      const cy = Math.floor(finer.y[i]! / cell);
      const k = key(cx, cy);
      const bucket = grid.get(k);
      if (bucket) bucket.push(i);
      else grid.set(k, [i]);
    }

    // Bigger clusters claim neighbours first so the picture stays stable.
    const order = new Uint32Array(m);
    for (let i = 0; i < m; i++) order[i] = i;
    order.sort((a, b) => finer.count[b]! - finer.count[a]! || a - b);

    const taken = new Uint8Array(m);
    /** Last seed that looked at an item, so a hash collision never counts it twice. */
    const stamp = new Uint32Array(m);
    const parentOf = new Uint32Array(m);
    const xs: number[] = [];
    const ys: number[] = [];
    const counts: number[] = [];
    const bedsSum: number[] = [];
    const cityOf: number[] = [];
    const pointOf: number[] = [];
    const r2 = r * r;

    for (let oi = 0; oi < m; oi++) {
      const i = order[oi]!;
      if (taken[i]) continue;
      const cx = Math.floor(finer.x[i]! / cell);
      const cy = Math.floor(finer.y[i]! / cell);
      let wx = 0;
      let wy = 0;
      let wc = 0;
      let wb = 0;
      const cityVotes = new Map<number, number>();
      const members: number[] = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(key(cx + dx, cy + dy));
          if (!bucket) continue;
          for (const j of bucket) {
            if (taken[j] || stamp[j] === oi + 1) continue;
            stamp[j] = oi + 1;
            const ddx = finer.x[j]! - finer.x[i]!;
            const ddy = finer.y[j]! - finer.y[i]!;
            if (ddx * ddx + ddy * ddy > r2) continue;
            members.push(j);
          }
        }
      }
      for (const j of members) {
        taken[j] = 1;
        const c = finer.count[j]!;
        wx += finer.x[j]! * c;
        wy += finer.y[j]! * c;
        wc += c;
        wb += finer.beds[j]!;
        cityVotes.set(finer.city[j]!, (cityVotes.get(finer.city[j]!) ?? 0) + c);
      }
      const idx = xs.length;
      for (const j of members) parentOf[j] = idx;
      xs.push(wx / wc);
      ys.push(wy / wc);
      counts.push(wc);
      bedsSum.push(wb);
      let bestCity = finer.city[i]!;
      let bestVotes = -1;
      for (const [c, v] of cityVotes) {
        if (v > bestVotes) {
          bestVotes = v;
          bestCity = c;
        }
      }
      cityOf.push(bestCity);
      // A "cluster" of one stays a single hospital all the way up.
      pointOf.push(wc === 1 ? finer.point[members[0]!]! : -1);
    }

    const len = xs.length;
    levels[z] = {
      x: Float32Array.from(xs),
      y: Float32Array.from(ys),
      count: Uint32Array.from(counts),
      beds: Float32Array.from(bedsSum),
      city: Uint16Array.from(cityOf),
      parent: new Uint32Array(len),
      point: Int32Array.from(pointOf),
    };
    // The finer level's parents point into this one.
    finer.parent = parentOf;
  }
  // Level 0 has nothing coarser: every item is its own parent.
  const top = levels[0]!;
  for (let i = 0; i < top.parent.length; i++) top.parent[i] = i;

  return { levels, names, ids, hospitalNames };
}

/** Transferable buffers of an index, for postMessage. */
export function indexBuffers(index: ClusterIndex): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  for (const l of index.levels) {
    out.push(
      l.x.buffer as ArrayBuffer,
      l.y.buffer as ArrayBuffer,
      l.count.buffer as ArrayBuffer,
      l.beds.buffer as ArrayBuffer,
      l.city.buffer as ArrayBuffer,
      l.parent.buffer as ArrayBuffer,
      l.point.buffer as ArrayBuffer
    );
  }
  return out;
}
