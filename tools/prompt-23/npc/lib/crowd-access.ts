/**
 * Read-only access to the product's hologram crowd (`CityCrowd`). The per-agent arrays are
 * private in TypeScript but plain fields at run time, so the meters read them from outside
 * and the product file stays untouched. If a field is renamed this module fails loudly.
 */

import type { Activity, CityCrowd, Frame, MovePolicy } from "@/lib/hologram/city-engine";
import type { DayPose } from "@/lib/hologram/people";

export type TileView = {
  key: string;
  frame: Frame;
  pts: Int16Array;
  off: Uint32Array;
  len: Float32Array;
  destKind: Uint8Array;
  n: number;
  route: Uint16Array;
  s: Float32Array;
  dir: Int8Array;
  mode: Uint8Array;
  speed: Float32Array;
  u: Float32Array;
  state: Uint8Array;
  pat: Uint16Array;
  role: Uint8Array;
  infector: Int16Array;
  seed: number;
};

type Spot = { x: number; y: number; heading: number };

type Inner = {
  tiles: Map<string, TileView>;
  parade: number;
  spot(t: TileView, i: number): Spot;
  poseOf(t: TileView, i: number, act: Activity, policy: MovePolicy): DayPose;
};

const FIELDS: (keyof TileView)[] = ["key", "frame", "pts", "off", "len", "destKind", "n", "route", "s", "dir", "mode", "speed", "u", "state", "pat", "role", "infector", "seed"];

function inner(crowd: CityCrowd): Inner {
  const c = crowd as unknown as Inner;
  if (!(c.tiles instanceof Map) || typeof c.spot !== "function" || typeof c.poseOf !== "function") {
    throw new Error("CityCrowd internals changed: tiles, spot or poseOf is missing. A later phase should expose a dev hook instead.");
  }
  return c;
}

export function tilesOf(crowd: CityCrowd): TileView[] {
  const list = [...inner(crowd).tiles.values()];
  for (const t of list) for (const f of FIELDS) if (t[f] === undefined) throw new Error(`CityCrowd tile field "${f}" is missing`);
  return list;
}

export function spotOf(crowd: CityCrowd, t: TileView, i: number): Spot {
  return inner(crowd).spot(t, i);
}

export function poseOf(crowd: CityCrowd, t: TileView, i: number, act: Activity, policy: MovePolicy): DayPose {
  return inner(crowd).poseOf(t, i, act, policy);
}

export function paradeOf(crowd: CityCrowd): number {
  return inner(crowd).parade;
}
