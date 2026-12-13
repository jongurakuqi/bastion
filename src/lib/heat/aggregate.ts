/**
 * Bin dot cells into one geodesic grid per altitude band.
 * The work is a pure function so a worker can run it off the main thread.
 * No drawing.
 */

import { BANDS, type BandId } from "../camera/rig";
import { BAND_RESOLUTION } from "./bands";
import { areaM2, cellAt, cellIsPentagon, parentOf } from "./cells";
import {
  HEAT_MODES,
  INCIDENCE_WINDOW_DAYS,
  latestLagged,
  sumWindow,
} from "./modes";
import {
  HEAT_MODE_IDS,
  type CellMode,
  type DotCell,
  type HeatBandResult,
  type HeatCell,
  type HeatGrid,
  type HeatModeId,
  type HeatView,
} from "./types";

export type HeatRequest = {
  type: "aggregate";
  seed: number;
  view: HeatView;
  samples: DotCell[];
};

type Prepared = {
  lng: number;
  lat: number;
  population: number;
  neutral: number;
  light: number;
  serious: number;
  recovered: number;
  dead: number;
  reportedInfected: number;
  reportedInfectedMissing: boolean;
  trueNew7: number;
  trueNew7Missing: boolean;
  reportedNew7: number;
  reportedNew7Missing: boolean;
  truePrev7: number;
  truePrev7Missing: boolean;
  reportedPrev7: number;
  reportedPrev7Missing: boolean;
  trueHosp: number;
  trueHospMissing: boolean;
  reportedHosp: number;
  reportedHospMissing: boolean;
  beds: number;
  trueContacts: number;
  trueContactsMissing: boolean;
  reportedContacts: number;
  reportedContactsMissing: boolean;
  trueMobility: number;
  trueMobilityMissing: boolean;
  reportedMobility: number;
  reportedMobilityMissing: boolean;
  covered: number;
  coveredMissing: boolean;
};

type Acc = Prepared & { areaM2: number };

const INCIDENCE_DELAY = HEAT_MODES.incidence.reportingDelayDays;
const HOSPITAL_DELAY = HEAT_MODES.hospital.reportingDelayDays;
const CONTACT_DELAY = HEAT_MODES.contact.reportingDelayDays;
const MOBILITY_DELAY = HEAT_MODES.mobility.reportingDelayDays;

function windowPair(
  series: readonly number[] | undefined,
  delay: number,
): { current: number; previous: number; currentMissing: boolean; previousMissing: boolean } {
  const current = sumWindow(series, delay, INCIDENCE_WINDOW_DAYS);
  const previous = sumWindow(series, delay + INCIDENCE_WINDOW_DAYS, INCIDENCE_WINDOW_DAYS);
  return {
    current: current ?? 0,
    previous: previous ?? 0,
    currentMissing: current == null,
    previousMissing: previous == null,
  };
}

function prepare(sample: DotCell): Prepared | null {
  if (!Number.isFinite(sample.lng) || !Number.isFinite(sample.lat) || !Number.isFinite(sample.population)) return null;
  if (sample.lat < -90 || sample.lat > 90 || !(sample.population > 0)) return null;
  const truth = windowPair(sample.newCasesByDay, 0);
  const reported = windowPair(sample.newCasesByDay, INCIDENCE_DELAY);
  const reportedInfected = latestLagged(sample.infectedByDay, HEAT_MODES.prevalence.reportingDelayDays);
  const trueHosp = latestLagged(sample.hospitalisedByDay, 0);
  const reportedHosp = latestLagged(sample.hospitalisedByDay, HOSPITAL_DELAY);
  const trueContacts = latestLagged(sample.contactsByDay, 0);
  const reportedContacts = latestLagged(sample.contactsByDay, CONTACT_DELAY);
  const trueMobility = latestLagged(sample.mobilityByDay, 0);
  const reportedMobility = latestLagged(sample.mobilityByDay, MOBILITY_DELAY);
  return {
    lng: sample.lng,
    lat: sample.lat,
    population: sample.population,
    neutral: sample.neutral,
    light: sample.light,
    serious: sample.serious,
    recovered: sample.recovered,
    dead: sample.dead,
    reportedInfected: reportedInfected ?? 0,
    reportedInfectedMissing: reportedInfected == null,
    trueNew7: truth.current,
    trueNew7Missing: truth.currentMissing,
    reportedNew7: reported.current,
    reportedNew7Missing: reported.currentMissing,
    truePrev7: truth.previous,
    truePrev7Missing: truth.previousMissing,
    reportedPrev7: reported.previous,
    reportedPrev7Missing: reported.previousMissing,
    trueHosp: trueHosp ?? 0,
    trueHospMissing: trueHosp == null,
    reportedHosp: reportedHosp ?? 0,
    reportedHospMissing: reportedHosp == null,
    beds: sample.beds ?? 0,
    trueContacts: trueContacts ?? 0,
    trueContactsMissing: trueContacts == null,
    reportedContacts: reportedContacts ?? 0,
    reportedContactsMissing: reportedContacts == null,
    trueMobility: trueMobility ?? 0,
    trueMobilityMissing: trueMobility == null,
    reportedMobility: reportedMobility ?? 0,
    reportedMobilityMissing: reportedMobility == null,
    covered: sample.covered ?? 0,
    coveredMissing: sample.covered == null,
  };
}

function add(bin: Acc, sample: Prepared) {
  bin.population += sample.population;
  bin.neutral += sample.neutral;
  bin.light += sample.light;
  bin.serious += sample.serious;
  bin.recovered += sample.recovered;
  bin.dead += sample.dead;
  bin.reportedInfected += sample.reportedInfected;
  bin.reportedInfectedMissing = bin.reportedInfectedMissing || sample.reportedInfectedMissing;
  bin.trueNew7 += sample.trueNew7;
  bin.trueNew7Missing = bin.trueNew7Missing || sample.trueNew7Missing;
  bin.reportedNew7 += sample.reportedNew7;
  bin.reportedNew7Missing = bin.reportedNew7Missing || sample.reportedNew7Missing;
  bin.truePrev7 += sample.truePrev7;
  bin.truePrev7Missing = bin.truePrev7Missing || sample.truePrev7Missing;
  bin.reportedPrev7 += sample.reportedPrev7;
  bin.reportedPrev7Missing = bin.reportedPrev7Missing || sample.reportedPrev7Missing;
  bin.trueHosp += sample.trueHosp;
  bin.trueHospMissing = bin.trueHospMissing || sample.trueHospMissing;
  bin.reportedHosp += sample.reportedHosp;
  bin.reportedHospMissing = bin.reportedHospMissing || sample.reportedHospMissing;
  bin.beds += sample.beds;
  bin.trueContacts += sample.trueContacts;
  bin.trueContactsMissing = bin.trueContactsMissing || sample.trueContactsMissing;
  bin.reportedContacts += sample.reportedContacts;
  bin.reportedContactsMissing = bin.reportedContactsMissing || sample.reportedContactsMissing;
  bin.trueMobility += sample.trueMobility;
  bin.trueMobilityMissing = bin.trueMobilityMissing || sample.trueMobilityMissing;
  bin.reportedMobility += sample.reportedMobility;
  bin.reportedMobilityMissing = bin.reportedMobilityMissing || sample.reportedMobilityMissing;
  bin.covered += sample.covered;
  bin.coveredMissing = bin.coveredMissing || sample.coveredMissing;
}

function emptyAcc(area: number): Acc {
  return {
    areaM2: area,
    lng: 0,
    lat: 0,
    population: 0,
    neutral: 0,
    light: 0,
    serious: 0,
    recovered: 0,
    dead: 0,
    reportedInfected: 0,
    reportedInfectedMissing: false,
    trueNew7: 0,
    trueNew7Missing: false,
    reportedNew7: 0,
    reportedNew7Missing: false,
    truePrev7: 0,
    truePrev7Missing: false,
    reportedPrev7: 0,
    reportedPrev7Missing: false,
    trueHosp: 0,
    trueHospMissing: false,
    reportedHosp: 0,
    reportedHospMissing: false,
    beds: 0,
    trueContacts: 0,
    trueContactsMissing: false,
    reportedContacts: 0,
    reportedContactsMissing: false,
    trueMobility: 0,
    trueMobilityMissing: false,
    reportedMobility: 0,
    reportedMobilityMissing: false,
    covered: 0,
    coveredMissing: false,
  };
}

function per100k(cases: number, population: number, missing: boolean): number | null {
  if (missing || !(population > 0)) return null;
  return (cases / population) * 100_000;
}

function share(part: number, whole: number, missing: boolean): number | null {
  if (missing || !(whole > 0)) return null;
  return part / whole;
}

function countFor(
  view: HeatView,
  truth: number,
  truthMissing: boolean,
  reported: number,
  reportedMissing: boolean,
): { count: number; missing: boolean } {
  switch (view) {
    case "review":
      return { count: truth, missing: truthMissing };
    case "reported":
      return { count: reported, missing: reportedMissing };
    default: {
      const exhaustive: never = view;
      throw new Error(`view ${String(exhaustive)}`);
    }
  }
}

function rateFor(id: HeatModeId, acc: Acc, view: HeatView): number | null {
  switch (id) {
    case "incidence": {
      const picked = countFor(view, acc.trueNew7, acc.trueNew7Missing, acc.reportedNew7, acc.reportedNew7Missing);
      return per100k(picked.count, acc.population, picked.missing);
    }
    case "prevalence": {
      const infected = acc.light + acc.serious;
      const picked = countFor(view, infected, false, acc.reportedInfected, acc.reportedInfectedMissing);
      return share(picked.count, acc.population, picked.missing);
    }
    case "growth": {
      const current = countFor(view, acc.trueNew7, acc.trueNew7Missing, acc.reportedNew7, acc.reportedNew7Missing);
      const previous = countFor(view, acc.truePrev7, acc.truePrev7Missing, acc.reportedPrev7, acc.reportedPrev7Missing);
      if (current.missing || previous.missing || !(previous.count > 0)) return null;
      return current.count / previous.count;
    }
    case "hospital": {
      const picked = countFor(view, acc.trueHosp, acc.trueHospMissing, acc.reportedHosp, acc.reportedHospMissing);
      if (picked.missing || !(acc.beds > 0)) return null;
      return picked.count / acc.beds;
    }
    case "contact": {
      const picked = countFor(view, acc.trueContacts, acc.trueContactsMissing, acc.reportedContacts, acc.reportedContactsMissing);
      return share(picked.count, acc.population, picked.missing);
    }
    case "mobility": {
      const picked = countFor(view, acc.trueMobility, acc.trueMobilityMissing, acc.reportedMobility, acc.reportedMobilityMissing);
      return share(picked.count, acc.population, picked.missing);
    }
    case "coverage":
      return share(acc.covered, acc.population, acc.coveredMissing);
    case "gap": {
      if (acc.trueNew7Missing || acc.reportedNew7Missing) return null;
      const truth = per100k(acc.trueNew7, acc.population, false);
      const reported = per100k(acc.reportedNew7, acc.population, false);
      if (truth == null || reported == null) return null;
      return truth - reported;
    }
    default: {
      const exhaustive: never = id;
      throw new Error(`mode ${String(exhaustive)}`);
    }
  }
}

function paint(id: HeatModeId, acc: Acc, view: HeatView): CellMode {
  const mode = HEAT_MODES[id];
  if (mode.reviewOnly && view !== "review") {
    return { value: null, uncertain: false, empty: false, suppressed: true };
  }
  const raw = rateFor(id, acc, view);
  if (raw == null || !Number.isFinite(raw)) {
    return { value: null, uncertain: false, empty: true, suppressed: false };
  }
  const magnitude = mode.ramp === "diverging" ? Math.abs(raw) : raw;
  if (magnitude <= mode.emptyAtOrBelow) {
    return { value: null, uncertain: false, empty: true, suppressed: false };
  }
  const sparse =
    acc.population < mode.minPopulation || (mode.minBeds != null && acc.beds < mode.minBeds);
  if (sparse) return { value: null, uncertain: true, empty: false, suppressed: false };
  return { value: raw, uncertain: false, empty: false, suppressed: false };
}

function paintAll(acc: Acc, view: HeatView): Record<HeatModeId, CellMode> {
  const modes = {} as Record<HeatModeId, CellMode>;
  for (const id of HEAT_MODE_IDS) modes[id] = paint(id, acc, view);
  return modes;
}

function toCell(id: string, acc: Acc, view: HeatView): HeatCell {
  const infected = acc.light + acc.serious;
  const illness = infected + acc.recovered + acc.dead;
  const area = acc.areaM2;
  return {
    id,
    areaM2: area,
    population: acc.population,
    infected,
    illness,
    neutral: acc.neutral,
    light: acc.light,
    serious: acc.serious,
    recovered: acc.recovered,
    dead: acc.dead,
    populationDensity: acc.population / area,
    infectionDensity: infected / area,
    illnessDensity: illness / area,
    newCases7: acc.trueNew7Missing ? 0 : acc.trueNew7,
    newCasesDensity: acc.trueNew7Missing ? 0 : acc.trueNew7 / area,
    modes: paintAll(acc, view),
  };
}

type Placed = { sample: Prepared; street: string };

/**
 * Street cells are the points' own hexes. Every coarser band is the H3 parent
 * of those street cells, so a count stays in one branch of the hierarchy.
 * H3's parent is not always the hex that contains the same point: near a face
 * edge the containing cell and the index parent can disagree. Rollup follows
 * the index, which is what a cross-fade between resolutions has to blend.
 */
function binPlaced(placed: Placed[], band: BandId, view: HeatView): HeatBandResult {
  const resolution = BAND_RESOLUTION[band];
  const streetRes = BAND_RESOLUTION.STREET;
  const t0 = performance.now();
  const bins = new Map<string, Acc>();
  for (const item of placed) {
    const id = resolution === streetRes ? item.street : parentOf(item.street, resolution);
    let bin = bins.get(id);
    if (!bin) {
      bin = emptyAcc(areaM2(id));
      bins.set(id, bin);
    }
    add(bin, item.sample);
  }
  const cells: HeatCell[] = [];
  for (const [id, acc] of bins) cells.push(toCell(id, acc, view));
  cells.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { band, resolution, ms: performance.now() - t0, cells };
}

function illnessOf(sample: DotCell): number {
  return sample.light + sample.serious + sample.recovered + sample.dead;
}

/**
 * Aggregate `samples` at every altitude band.
 * The same samples and the same view always return the same cells.
 * `seed` is recorded for the caller. Placement does not use randomness.
 */
export function aggregateHeat(request: HeatRequest): HeatGrid {
  const placed: Placed[] = [];
  let droppedPopulation = 0;
  let droppedIllness = 0;
  for (const sample of request.samples) {
    const row = prepare(sample);
    const street = row ? cellAt(row.lat, row.lng, BAND_RESOLUTION.STREET) : null;
    if (!row || !street) {
      droppedPopulation += Number.isFinite(sample.population) ? sample.population : 0;
      droppedIllness += illnessOf(sample);
      continue;
    }
    placed.push({ sample: row, street });
  }
  const bands = {} as Record<BandId, HeatBandResult>;
  for (const band of BANDS) bands[band] = binPlaced(placed, band, request.view);
  return {
    seed: request.seed,
    view: request.view,
    bands,
    droppedPopulation,
    droppedIllness,
  };
}

export type HeatSummary = {
  type: "grid";
  seed: number;
  view: HeatView;
  fingerprint: string;
  population: number;
  illness: number;
  infected: number;
  integratedPopulation: number;
  integratedIllness: number;
  integratedInfected: number;
  integratedNewCases: number;
  bandMs: Record<BandId, number>;
  cellCounts: Record<BandId, number>;
  areaRatio: Record<BandId, number>;
  pentagons: Record<BandId, number>;
  computeMs: number;
  droppedPopulation: number;
  droppedIllness: number;
};

function integrate(cells: HeatCell[], density: (cell: HeatCell) => number): number {
  let sum = 0;
  for (const cell of cells) sum += density(cell) * cell.areaM2;
  return sum;
}

export function heatFingerprint(grid: HeatGrid): string {
  let hash = 2166136261;
  const view = new DataView(new ArrayBuffer(8));
  const mix = (n: number) => {
    hash = Math.imul(hash ^ n, 16777619) >>> 0;
  };
  const mixFloat = (n: number) => {
    view.setFloat64(0, Number.isFinite(n) ? n : Number.NaN);
    mix(view.getUint32(0));
    mix(view.getUint32(4));
  };
  const mixStr = (text: string) => {
    for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
  };
  mixStr(grid.view);
  for (const band of BANDS) {
    mixStr(band);
    for (const cell of grid.bands[band].cells) {
      mixStr(cell.id);
      mixFloat(cell.population);
      mixFloat(cell.infected);
      mixFloat(cell.illness);
      mixFloat(cell.newCases7);
      for (const id of HEAT_MODE_IDS) {
        const mode = cell.modes[id];
        mixFloat(mode.value ?? Number.NaN);
        mix(mode.uncertain ? 1 : 0);
        mix(mode.empty ? 1 : 0);
        mix(mode.suppressed ? 1 : 0);
      }
    }
  }
  return hash.toString(16);
}

/** Integrals use density times area, the conservation identity. */
export function summarize(grid: HeatGrid): HeatSummary {
  const globe = grid.bands.GLOBE.cells;
  const bandMs = {} as Record<BandId, number>;
  const cellCounts = {} as Record<BandId, number>;
  const areaRatio = {} as Record<BandId, number>;
  const pentagons = {} as Record<BandId, number>;
  for (const band of BANDS) {
    const cells = grid.bands[band].cells;
    bandMs[band] = grid.bands[band].ms;
    cellCounts[band] = cells.length;
    let min = Infinity;
    let max = 0;
    let pentagon = 0;
    for (const cell of cells) {
      if (cell.areaM2 < min) min = cell.areaM2;
      if (cell.areaM2 > max) max = cell.areaM2;
      if (cellIsPentagon(cell.id)) pentagon += 1;
    }
    areaRatio[band] = cells.length > 0 && min > 0 ? max / min : 1;
    pentagons[band] = pentagon;
  }
  return {
    type: "grid",
    seed: grid.seed,
    view: grid.view,
    fingerprint: heatFingerprint(grid),
    population: globe.reduce((sum, cell) => sum + cell.population, 0),
    illness: globe.reduce((sum, cell) => sum + cell.illness, 0),
    infected: globe.reduce((sum, cell) => sum + cell.infected, 0),
    integratedPopulation: integrate(globe, (cell) => cell.populationDensity),
    integratedIllness: integrate(globe, (cell) => cell.illnessDensity),
    integratedInfected: integrate(globe, (cell) => cell.infectionDensity),
    integratedNewCases: integrate(globe, (cell) => cell.newCasesDensity),
    bandMs,
    cellCounts,
    areaRatio,
    pentagons,
    computeMs: 0,
    droppedPopulation: grid.droppedPopulation,
    droppedIllness: grid.droppedIllness,
  };
}

export function onHeatMessage(request: HeatRequest): HeatSummary {
  const t0 = performance.now();
  const summary = summarize(aggregateHeat(request));
  summary.computeMs = performance.now() - t0;
  return summary;
}
