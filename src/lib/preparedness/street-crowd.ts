/**
 * People on the sidewalk, one dot each, across the whole city.
 *
 * New York is the measured city. MIT City Form Lab (NYC Walks, 2026) puts
 * Midtown Manhattan at about 1,697 pedestrians per sidewalk segment per hour
 * on a weekday evening. A Manhattan street block is 20 to the mile (80.5 m).
 * At 1.35 m/s that is about 28 people on one block face at the same moment.
 *
 * Other cities use their own block size and a busy-sidewalk rate. Frankfurt's
 * Zeil and Munich's Kaufingerstraße are counted in the thousands per hour,
 * but that is one shopping street, so ordinary blocks stay quieter.
 *
 * Each person picks a place, walks the streets to it, pauses, and picks the
 * next. That keeps running when the camera moves and when you leave the city.
 * Zooming does not pick them up and drop them somewhere else.
 * Dots are not a tracker of real people.
 */

import {
  MAX_STEPS,
  PATTERN_COUNT,
  P_DEST,
  P_HOME,
  P_HOMEWARD,
  P_LINGER,
  P_MEET,
  stepA,
  stepB,
  stepCount,
  stepKind,
  stepPace,
} from "@/lib/hologram/patterns";
import { cityCenter, type MajorCity } from "./major-cities";

export type CrowdDistrict = {
  east: number;
  north: number;
  radiusM: number;
  spanM: number;
  bearing: number;
  weight: number;
};

export type StreetGrain = {
  id: string;
  lat: number;
  lng: number;
  radiusKm: number;
  bearingDeg: number;
  streetSpacingM: number;
  avenueSpacingM: number;
  peoplePerHour: number;
  walkMps: number;
  irregular: number;
  districts: CrowdDistrict[];
};

export const MAX_PEOPLE = 10000;

/**
 * Drawn people for a city. One person on the map stands for 180 residents, so
 * Munich's 1.8 million is 10,000 people. Smaller cities show fewer. The draw
 * cap is the ceiling.
 */
export function crowdHeadcount(population: number): number {
  if (population <= 0) return 1200;
  return Math.max(480, Math.min(MAX_PEOPLE, Math.round(population / 180)));
}

/** Residents represented by one drawn person. */
export function residentsPerPerson(population: number, shown: number): number {
  if (shown <= 0) return Math.max(1, population);
  return Math.max(1, Math.round(population / shown));
}

export function grainFor(city: MajorCity): StreetGrain {
  const center = cityCenter(city);
  const cos = Math.cos((center.lat * Math.PI) / 180);
  const metersPerLng = 111320 * Math.max(0.2, cos);
  const base = (city.streets.bearingDeg * Math.PI) / 180;
  const twist = city.streets.irregular * 14 * (Math.PI / 180);
  const mid = (city.districts.length - 1) / 2;
  return {
    id: city.id,
    lat: center.lat,
    lng: center.lng,
    radiusKm: city.radiusKm,
    bearingDeg: city.streets.bearingDeg,
    streetSpacingM: city.streets.streetSpacingM,
    avenueSpacingM: city.streets.avenueSpacingM,
    peoplePerHour: city.streets.peoplePerHour,
    walkMps: city.streets.walkMps,
    irregular: city.streets.irregular,
    districts: city.districts.map((d, i) => ({
      east: d.dLng * metersPerLng,
      north: d.dLat * 111320,
      radiusM: city.radiusKm * 1000 * 0.46,
      spanM: city.radiusKm * 1000 * 0.46,
      bearing: base + (i - mid) * twist,
      weight: d.weight,
    })),
  };
}

/** People per meter of sidewalk at the measured peak flow. */
export function peoplePerMeter(grain: StreetGrain): number {
  return grain.peoplePerHour / 3600 / grain.walkMps;
}

/**
 * Sidewalk crowd for one city. People stay in their district. Color changes
 * when someone passes within a few meters of a person who already has it,
 * and the red share tracks the city's infectious share from the drill.
 */
export class StreetCrowd {
  private cityId = "";
  private originLat = 0;
  private originLng = 0;
  private bearing = 0;
  private avenueM = 274;
  private streetM = 80.5;
  private irregular = 0.1;
  private radiusM = 8000;
  private perMeter = 0.17;
  private walk = 1.35;
  private span = 600;
  private count = 0;
  /** People who belong to the whole city. Zoom never removes them. */
  private residentCount = 0;
  private prevalence = 0;
  private reds = 0;
  private acc = 0;
  private lastMs = 0;
  private camLat = 0;
  private camLng = 0;
  private seq = 1;
  private districts: CrowdDistrict[] = [];
  private liveDistricts: CrowdDistrict[] = [];
  private readonly east = new Float64Array(MAX_PEOPLE);
  private readonly north = new Float64Array(MAX_PEOPLE);
  private readonly goalE = new Float32Array(MAX_PEOPLE);
  private readonly goalN = new Float32Array(MAX_PEOPLE);
  private readonly pause = new Float32Array(MAX_PEOPLE);
  private readonly age = new Float32Array(MAX_PEOPLE);
  private readonly infected = new Uint8Array(MAX_PEOPLE);
  private readonly districtOf = new Uint8Array(MAX_PEOPLE);
  private readonly pat = new Uint16Array(MAX_PEOPLE);
  private readonly psi = new Uint8Array(MAX_PEOPLE);
  private readonly pmet = new Uint8Array(MAX_PEOPLE);
  private readonly hold = new Float32Array(MAX_PEOPLE);
  private readonly homeE = new Float32Array(MAX_PEOPLE);
  private readonly homeN = new Float32Array(MAX_PEOPLE);
  private readonly mark = new Float32Array(MAX_PEOPLE);
  private simTime = 0;

  setClock(simTimeSec: number) {
    if (Number.isFinite(simTimeSec)) this.simTime = simTimeSec;
  }

  setPrevalence(prevalence: number) {
    this.prevalence = Math.max(0, Math.min(1, prevalence));
  }

  hasCity(): boolean {
    return this.cityId !== "" && this.count > 0;
  }

  /**
   * The city is filled once. People you can see stay put when the zoom
   * changes. A big move only adds people in the new streets.
   */
  configure(
    grain: StreetGrain,
    centerLat: number,
    centerLng: number,
    widthM: number,
    heightM: number,
    prevalence: number,
    population = 0
  ) {
    this.setPrevalence(prevalence);
    this.avenueM = grain.avenueSpacingM;
    this.streetM = grain.streetSpacingM;
    this.irregular = grain.irregular;
    this.radiusM = grain.radiusKm * 1000;
    this.perMeter = peoplePerMeter(grain) * 0.72;
    this.walk = grain.walkMps;
    this.bearing = (grain.bearingDeg * Math.PI) / 180;
    this.districts = grain.districts;
    this.originLat = grain.lat;
    this.originLng = grain.lng;
    this.liveDistricts = grain.districts.map((d) => ({ ...d, spanM: d.radiusM }));

    const cityM = grain.radiusKm * 1000 * 2;
    const w = Math.min(cityM, Math.max(220, widthM));
    const h = Math.min(cityM, Math.max(220, heightM));
    const span = Math.max(140, Math.min(w, h) / 2);
    const prevLat = this.camLat;
    const prevLng = this.camLng;
    const sameCity = this.cityId === grain.id && this.count > 0;
    this.camLat = centerLat;
    this.camLng = centerLng;

    if (!sameCity) {
      this.cityId = grain.id;
      this.span = span;
      this.count = 0;
      this.residentCount = 0;
      this.reds = 0;
      this.spawn(crowdHeadcount(population), centerLat, centerLng, this.radiusM, true);
      this.residentCount = this.count;
      this.fillLocal(centerLat, centerLng, span);
      this.seed(this.wantReds());
      return;
    }

    const moved = this.movedBetween(prevLat, prevLng, centerLat, centerLng, Math.max(span, this.span) * 0.85);
    const resized = Math.abs(span - this.span) / Math.max(this.span, 1) > 0.7;
    this.span = span;
    if (!moved && !resized) return;
    this.reconcile(centerLat, centerLng, span);
  }

private movedBetween(aLat: number, aLng: number, bLat: number, bLng: number, thresholdM: number): boolean {
    const dLat = (bLat - aLat) * 111320;
    const dLng = (bLng - aLng) * 111320 * Math.cos((bLat * Math.PI) / 180);
    return dLat * dLat + dLng * dLng > thresholdM * thresholdM;
  }

  private camMeters(lat: number, lng: number): [number, number] {
    const cos = Math.cos((this.originLat * Math.PI) / 180);
    return [
      (lng - this.originLng) * 111320 * Math.max(0.2, cos),
      (lat - this.originLat) * 111320,
    ];
  }

  private targetCount(span: number): number {
    const side = span * 2;
    const sidewalk = 2 * (side / this.streetM) * side + 2 * (side / this.avenueM) * side;
    return Math.max(80, Math.min(MAX_PEOPLE, Math.round(sidewalk * this.perMeter)));
  }

  private fillLocal(lat: number, lng: number, span: number) {
    const want = Math.max(this.residentCount, this.targetCount(span));
    const room = Math.min(MAX_PEOPLE, want) - this.count;
    if (room > 0) this.spawn(room, lat, lng, span, false);
  }

  /** Drop only the extra people who have left the view. Residents stay. */
  private reconcile(lat: number, lng: number, span: number) {
    const [camE, camN] = this.camMeters(lat, lng);
    const keep = span * 1.35;
    let w = this.residentCount;
    for (let i = this.residentCount; i < this.count; i++) {
      const de = this.east[i]! - camE;
      const dn = this.north[i]! - camN;
      if (de * de + dn * dn > keep * keep) continue;
      this.copyPerson(i, w);
      w++;
    }
    this.count = w;
    this.recountReds();
    this.fillLocal(lat, lng, span);
  }

  private recountReds() {
    let reds = 0;
    for (let i = 0; i < this.count; i++) if (this.infected[i]) reds++;
    this.reds = reds;
  }

  private copyPerson(from: number, to: number) {
    if (from === to) return;
    this.east[to] = this.east[from]!;
    this.north[to] = this.north[from]!;
    this.goalE[to] = this.goalE[from]!;
    this.goalN[to] = this.goalN[from]!;
    this.pause[to] = this.pause[from]!;
    this.age[to] = this.age[from]!;
    this.infected[to] = this.infected[from]!;
    this.districtOf[to] = this.districtOf[from]!;
    this.pat[to] = this.pat[from]!;
    this.psi[to] = this.psi[from]!;
    this.pmet[to] = this.pmet[from]!;
    this.hold[to] = this.hold[from]!;
    this.homeE[to] = this.homeE[from]!;
    this.homeN[to] = this.homeN[from]!;
    this.mark[to] = this.mark[from]!;
  }

  private spawn(n: number, lat: number, lng: number, span: number, citywide: boolean) {
    const [camE, camN] = this.camMeters(lat, lng);
    const districts = this.liveDistricts;
    if (districts.length === 0) return;
    for (let k = 0; k < n && this.count < MAX_PEOPLE; k++) {
      const i = this.count;
      this.seq++;
      const di = this.pickDistrict(i, camE, camN, span, citywide);
      const d = districts[di]!;
      const spot = this.pointOnStreet(d, this.seq + i * 17);
      this.east[i] = spot[0];
      this.north[i] = spot[1];
      this.districtOf[i] = di;
      this.infected[i] = 0;
      this.age[i] = citywide ? 8 : 0;
      this.pause[i] = 0;
      this.pat[i] = (this.seq + i * 17) % PATTERN_COUNT;
      this.psi[i] = 0;
      this.pmet[i] = 0;
      this.hold[i] = 0;
      this.homeE[i] = spot[0];
      this.homeN[i] = spot[1];
      this.mark[i] = -1;
      this.chooseGoal(i);
      this.count++;
    }
  }

  private pickDistrict(i: number, camE: number, camN: number, span: number, citywide: boolean): number {
    const districts = this.liveDistricts;
    if (citywide) {
      let sum = 0;
      for (const d of districts) sum += d.weight;
      let r = unit(i * 9 + this.seq) * (sum || 1);
      for (let d = 0; d < districts.length; d++) {
        r -= districts[d]!.weight;
        if (r <= 0) return d;
      }
      return districts.length - 1;
    }
    const near: number[] = [];
    const reach = span * 1.15;
    for (let d = 0; d < districts.length; d++) {
      const dx = districts[d]!.east - camE;
      const dy = districts[d]!.north - camN;
      if (dx * dx + dy * dy <= (districts[d]!.radiusM + reach) ** 2) near.push(d);
    }
    const pool = near.length > 0 ? near : districts.map((_, idx) => idx);
    return pool[Math.floor(unit(i * 5 + this.seq) * pool.length) % pool.length]!;
  }

  /** A spot on a sidewalk, inside the district. */
  private pointOnStreet(d: CrowdDistrict, salt: number): [number, number] {
    const avenue = unit(salt) < 0.5;
    const spacing = avenue ? this.avenueM : this.streetM;
    const line = Math.round((unit(salt + 3) - 0.5) * ((d.spanM * 2) / spacing));
    const along = (unit(salt + 7) - 0.5) * d.spanM * 2;
    const side = (unit(salt + 11) < 0.5 ? 1 : -1) * (5 + unit(salt + 13) * 4);
    const wobble = (unit(salt + 19) - 0.5) * this.irregular * spacing * 0.45;
    const across = line * spacing + side + wobble;
    const aveE = Math.sin(d.bearing);
    const aveN = Math.cos(d.bearing);
    const stE = Math.cos(d.bearing);
    const stN = -Math.sin(d.bearing);
    let e = d.east + (avenue ? stE * across + aveE * along : aveE * across + stE * along);
    let n = d.north + (avenue ? stN * across + aveN * along : aveN * across + stN * along);
    const r = Math.hypot(e, n);
    const limit = this.radiusM * 0.98;
    if (r > limit && r > 0) {
      e *= limit / r;
      n *= limit / r;
    }
    return [e, n];
  }

  /** Next place this person is going. Sometimes another district, then a pause. */
  private chooseGoal(i: number) {
    const districts = this.liveDistricts;
    if (districts.length === 0) return;
    this.seq++;
    let di = this.districtOf[i] ?? 0;
    if (unit(i * 13 + this.seq) < 0.22) {
      di = Math.floor(unit(i * 3 + this.seq) * districts.length) % districts.length;
    }
    const d = districts[di] ?? districts[0]!;
    this.districtOf[i] = di;
    const spot = this.pointOnStreet(d, this.seq + i * 29);
    this.goalE[i] = spot[0];
    this.goalN[i] = spot[1];
  }

  private wantReds(): number {
    if (this.prevalence <= 0 || this.count === 0) return 0;
    return Math.min(this.count, Math.round(this.count * this.prevalence));
  }

  /** First cases sit near the middle of the city, then walk into the people around them. */
  private seed(want: number) {
    if (want <= this.reds) return;
    const order: number[] = [];
    for (let i = 0; i < this.count; i++) if (!this.infected[i]) order.push(i);
    order.sort((a, b) => {
      const da = this.east[a]! * this.east[a]! + this.north[a]! * this.north[a]!;
      const db = this.east[b]! * this.east[b]! + this.north[b]! * this.north[b]!;
      return da - db;
    });
    for (const i of order) {
      if (this.reds >= want) break;
      this.infected[i] = 1;
      this.reds++;
    }
  }

  step(nowMs: number) {
    if (this.count === 0) {
      this.lastMs = nowMs;
      return;
    }
    const raw = this.lastMs === 0 ? 0.016 : Math.max(0, (nowMs - this.lastMs) / 1000);
    this.lastMs = nowMs;
    const dt = Math.min(0.12, raw);
    for (let i = 0; i < this.count; i++) {
      this.age[i] = Math.min(30, (this.age[i] ?? 0) + dt);
      const pat = this.pat[i] ?? 0;
      const si = this.psi[i] ?? 0;
      const o = pat * MAX_STEPS + si;
      const kind = stepKind[o] || P_HOME;
      const pace = stepPace[o] || 1;
      if ((this.hold[i] ?? 0) > 0) {
        this.hold[i] = Math.max(0, this.hold[i]! - dt);
        if (this.hold[i]! <= 0 && (kind === P_MEET || kind === P_LINGER)) {
          if (kind === P_LINGER) this.advance(i);
          else {
            this.pmet[i] = (this.pmet[i] ?? 0) + 1;
            if (this.pmet[i]! >= (stepA[o] ?? 1)) this.advance(i);
          }
        }
        continue;
      }
      const goingHome = kind === P_HOME || kind === P_HOMEWARD;
      const gx = goingHome ? this.homeE[i]! : (this.goalE[i] ?? this.homeE[i]!);
      const gy = goingHome ? this.homeN[i]! : (this.goalN[i] ?? this.homeN[i]!);
      const de = gx - this.east[i]!;
      const dn = gy - this.north[i]!;
      const dist = Math.hypot(de, dn);
      if ((kind === P_HOME || kind === P_DEST) && dist < 18) {
        if (this.mark[i]! < 0) this.mark[i] = this.simTime;
        const hours = stepA[o] ?? (kind === P_HOME ? 8 : 1);
        if (hours <= 0 || this.simTime - this.mark[i]! >= hours * 3600) this.advance(i);
        continue;
      }
      if (dist < 16) {
        if (kind === P_MEET) this.hold[i] = Math.max(0.4, stepB[o] ?? 6);
        else if (kind === P_LINGER) this.hold[i] = Math.max(0.4, stepB[o] ?? 12);
        else this.advance(i);
        continue;
      }
      this.walkGrid(i, de, dn, dist, this.walk * Math.max(0.2, pace) * dt);
    }
    this.acc += dt;
    if (this.acc < 0.18) return;
    this.acc = 0;
    this.meetPass();
    this.transmit();
  }

  /** Next beat of this person's day. Pattern 0 meets two people, lingers, and stays home eight hours. */
  private advance(i: number) {
    const n = stepCount[this.pat[i]!] || 1;
    const next = ((this.psi[i] ?? 0) + 1) % n;
    this.psi[i] = next;
    this.pmet[i] = 0;
    this.hold[i] = 0;
    this.mark[i] = -1;
    const kind = stepKind[(this.pat[i] ?? 0) * MAX_STEPS + next];
    if (kind === P_HOME || kind === P_HOMEWARD) {
      this.goalE[i] = this.homeE[i]!;
      this.goalN[i] = this.homeN[i]!;
      return;
    }
    this.chooseGoal(i);
  }

  /** Stay on the avenue and street axes, so a person does not cut through the block. */
  private walkGrid(i: number, de: number, dn: number, dist: number, stepM: number) {
    const d = this.liveDistricts[this.districtOf[i]!] ?? this.liveDistricts[0];
    const bearing = d?.bearing ?? this.bearing;
    const aveE = Math.sin(bearing);
    const aveN = Math.cos(bearing);
    const stE = Math.cos(bearing);
    const stN = -Math.sin(bearing);
    const alongAve = de * aveE + dn * aveN;
    const alongSt = de * stE + dn * stN;
    let mx: number;
    let my: number;
    if (Math.abs(alongAve) >= Math.abs(alongSt)) {
      const s = Math.sign(alongAve) || 1;
      mx = aveE * s;
      my = aveN * s;
    } else {
      const s = Math.sign(alongSt) || 1;
      mx = stE * s;
      my = stN * s;
    }
    const move = Math.min(dist, stepM);
    this.east[i] = this.east[i]! + mx * move;
    this.north[i] = this.north[i]! + my * move;
  }

  /** A meeting is two people within a few metres. The pause is long enough to see. */
  private meetPass() {
    const cell = 8;
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < this.count; i++) {
      const key = (Math.floor(this.east[i]! / cell) * 73856093) ^ (Math.floor(this.north[i]! / cell) * 19349663);
      const list = buckets.get(key);
      if (list) list.push(i);
      else buckets.set(key, [i]);
    }
    for (let i = 0; i < this.count; i++) {
      if ((this.hold[i] ?? 0) > 0) continue;
      const o = (this.pat[i] ?? 0) * MAX_STEPS + (this.psi[i] ?? 0);
      if (stepKind[o] !== P_MEET || (stepA[o] ?? 0) <= 0) continue;
      const ix = Math.floor(this.east[i]! / cell);
      const iy = Math.floor(this.north[i]! / cell);
      let near = false;
      for (let dx = -1; dx <= 1 && !near; dx++) {
        for (let dy = -1; dy <= 1 && !near; dy++) {
          const list = buckets.get(((ix + dx) * 73856093) ^ ((iy + dy) * 19349663));
          if (!list) continue;
          for (const j of list) {
            if (j === i) continue;
            const ex = this.east[i]! - this.east[j]!;
            const ny = this.north[i]! - this.north[j]!;
            if (ex * ex + ny * ny <= 8 * 8) {
              near = true;
              break;
            }
          }
        }
      }
      if (near) this.hold[i] = Math.max(0.4, stepB[o] ?? 6);
    }
  }

  private transmit() {
    const want = this.wantReds();
    if (this.reds === 0 && want > 0) this.seed(Math.min(want, 6));
    else if (want > this.reds + 12) this.seed(want);

    const cell = 16;
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < this.count; i++) {
      if (!this.infected[i]) continue;
      const key = (Math.floor(this.east[i]! / cell) * 73856093) ^ (Math.floor(this.north[i]! / cell) * 19349663);
      const list = buckets.get(key);
      if (list) list.push(i);
      else buckets.set(key, [i]);
    }

    const deficit = want - this.reds;
    const pCatch = deficit > 0 ? Math.min(0.92, 0.22 + deficit / 14) : 0;
    if (pCatch > 0) {
      const reach = 9;
      for (let i = 0; i < this.count; i++) {
        if (this.reds >= want) break;
        if (this.infected[i]) continue;
        const ix = Math.floor(this.east[i]! / cell);
        const iy = Math.floor(this.north[i]! / cell);
        let hit = false;
        for (let dx = -1; dx <= 1 && !hit; dx++) {
          for (let dy = -1; dy <= 1 && !hit; dy++) {
            const list = buckets.get(((ix + dx) * 73856093) ^ ((iy + dy) * 19349663));
            if (!list) continue;
            for (const j of list) {
              const ex = this.east[i]! - this.east[j]!;
              const ny = this.north[i]! - this.north[j]!;
              if (ex * ex + ny * ny <= reach * reach) {
                hit = true;
                break;
              }
            }
          }
        }
        if (hit && Math.random() < pCatch) {
          this.infected[i] = 1;
          this.reds++;
        }
      }
    }

    if (this.reds > want) {
      const extra = this.reds - want;
      const pClear = Math.min(0.45, extra / Math.max(1, this.reds));
      for (let i = 0; i < this.count && this.reds > want; i++) {
        if (this.infected[i] && Math.random() < pClear) {
          this.infected[i] = 0;
          this.reds--;
        }
      }
    }
  }

  /**
   * Writes longitude, latitude, infection, and fade for people near the camera.
   * Everyone else keeps walking; they are just not drawn.
   */
  write(out: Float32Array, camLat: number, camLng: number, padM: number): number {
    const [camE, camN] = this.camMeters(camLat, camLng);
    const pad = padM * padM;
    const cos = Math.cos((this.originLat * Math.PI) / 180);
    const mLat = 1 / 111320;
    const mLng = 1 / (111320 * Math.max(0.2, cos));
    let w = 0;
    for (let i = 0; i < this.count; i++) {
      const e = this.east[i]!;
      const north = this.north[i]!;
      const de = e - camE;
      const dn = north - camN;
      if (de * de + dn * dn > pad) continue;
      const o = w * 4;
      out[o] = this.originLng + e * mLng;
      out[o + 1] = this.originLat + north * mLat;
      out[o + 2] = this.infected[i]!;
      out[o + 3] = Math.min(1, (this.age[i] ?? 0) / 0.45);
      w++;
    }
    return w;
  }
}

function unit(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
