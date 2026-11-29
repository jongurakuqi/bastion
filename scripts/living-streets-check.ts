/**
 * Same seed, same hour, same door. Also checks the morning is crowded and the night is thin.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/living-streets-check.ts
 */

import { CityCrowd, activityAt, streetShare, type MovePolicy } from "../src/lib/hologram/city-engine";
import { KIND, type TileMesh } from "../src/lib/hologram/types";

const ROUTES = 30;
const PER = 16;

function mesh(): TileMesh {
  const pts: number[] = [];
  const off: number[] = [0];
  const meta: number[] = [];
  for (let r = 0; r < ROUTES; r++) {
    const y = r * 36;
    pts.push(0, y, 480, y);
    off.push(pts.length / 2);
    const kind = r % 7 === 0 ? KIND.school : r % 7 === 1 ? KIND.hospital : KIND.building;
    meta.push(0, r, 480, kind);
  }
  return {
    key: "14/4824/6160",
    x: 4824,
    y: 6160,
    routePts: Int16Array.from(pts),
    routeOff: Uint32Array.from(off),
    routeMeta: Float32Array.from(meta),
    places: [{ x: 200, y: 400, name: "Midtown" }],
  } as TileMesh;
}

const policy: MovePolicy = { distancing: 0, travelReduction: 0, schoolClosed: false };
const closed: MovePolicy = { ...policy, schoolClosed: true };

function crowd() {
  const c = new CityCrowd();
  c.addTile(mesh(), { offX: 0, offY: 0, unit: 1 }, 8.5, false, PER);
  return c;
}

function act(hour: number) {
  return { ...activityAt(hour * 3600, "2026-01-06T00:00:00Z", 0), hour };
}

function count(c: CityCrowd) {
  let out = 0;
  let home = 0;
  for (let i = 0; i < ROUTES * PER; i++) {
    const row = c.sample("14/4824/6160", i);
    if (!row) throw new Error(`missing agent ${i}`);
    if (row.mode === 0) home++;
    else out++;
  }
  return { out, home };
}

const morning = crowd();
morning.pose(act(8.5), policy, 0);
const night = crowd();
night.pose(act(1), policy, 0);
const again = crowd();
again.pose(act(8.5), policy, 0);

const am = count(morning);
const pm = count(night);
if (am.out < 200) throw new Error(`08:30 outdoors ${am.out}, wanted at least 200`);
if (pm.out >= am.out) throw new Error(`01:00 outdoors ${pm.out} is not thinner than 08:30 ${am.out}`);
if (pm.out < 8) throw new Error(`01:00 outdoors ${pm.out}, the night should not be empty`);

for (let i = 0; i < ROUTES * PER; i++) {
  const a = morning.sample("14/4824/6160", i)!;
  const b = again.sample("14/4824/6160", i)!;
  if (a.x !== b.x || a.y !== b.y || a.mode !== b.mode || a.name !== b.name) {
    throw new Error(`agent ${i} moved between replays`);
  }
}

const openSchool = crowd();
openSchool.pose(act(11), policy, 0);
const shutSchool = crowd();
shutSchool.pose(act(11), closed, 0);
let openWalk = 0;
let shutWalk = 0;
for (let i = 0; i < ROUTES * PER; i++) {
  if (i % PER !== 0 && Math.floor(i / PER) % 7 !== 0) continue;
  if (openSchool.sample("14/4824/6160", i)!.mode === 1) openWalk++;
  if (shutSchool.sample("14/4824/6160", i)!.mode === 1) shutWalk++;
}
if (shutWalk <= openWalk) throw new Error(`closed schools did not put more people on the street (${shutWalk} vs ${openWalk})`);

morning.setShares({ light: 0.4, serious: 0.05, recovered: 0.02, dead: 0, stress: 0.3 });
morning.pose(act(8.5), policy, 0);
morning.update(0.016, act(8.5), policy, 8.5 * 3600);
const lines = morning.lines();
if (lines.length < 1) throw new Error("no transmission was recorded at the doors");
const replay = crowd();
replay.setShares({ light: 0.4, serious: 0.05, recovered: 0.02, dead: 0, stress: 0.3 });
replay.pose(act(8.5), policy, 0);
replay.update(0.016, act(8.5), policy, 8.5 * 3600);
const againLines = replay.lines();
if (againLines.join("|") !== lines.join("|")) throw new Error("transmission log was not deterministic");

const nyc = activityAt(13.43 * 3600, "2026-01-06T00:00:00Z", -74);
const flow = streetShare(nyc.flow);
if (nyc.hour < 8 || nyc.hour > 9) throw new Error(`New York morning hour resolved to ${nyc.hour}`);
if (flow < 0.5) throw new Error(`morning flow share ${flow} is too thin`);

console.log(`08:30 out ${am.out} home ${am.home}`);
console.log(`01:00 out ${pm.out} home ${pm.home}`);
console.log(`school walk open ${openWalk} closed ${shutWalk}`);
console.log(`transmissions ${lines.length}`);
console.log(lines[0]);
console.log("living streets check ok");
