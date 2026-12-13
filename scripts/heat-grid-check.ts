/**
 * Phase 1 heat grid. Conservation at every band, determinism for one seed,
 * and the mode hooks the later renderer will read. No drawing.
 */

import { readFileSync } from "node:fs";
import { Worker } from "node:worker_threads";

import { cellArea, getHexagonAreaAvg, getPentagons, getResolution } from "h3-js";

import { BANDS, BAND_TOP, MAX_ALT, MIN_ALT } from "../src/lib/camera/rig.ts";
import { BAND_RESOLUTION, crossFadeWeights } from "../src/lib/heat/bands.ts";
import { aggregateHeat, heatFingerprint, type HeatRequest, type HeatSummary } from "../src/lib/heat/aggregate.ts";
import { parentOf } from "../src/lib/heat/cells.ts";
import { hashUnit, samplesFromDots } from "../src/lib/heat/from-dots.ts";
import { HEAT_LAYER, HEAT_MODES, percentile, resolveScale, stepRelativeScale, sumWindow } from "../src/lib/heat/modes.ts";
import { HEAT_MODE_IDS, type DotCell, type HeatCell } from "../src/lib/heat/types.ts";

const TOLERANCE = 0.01;
const failures: string[] = [];

function fail(message: string) {
  failures.push(message);
}

function close(got: number | null, expected: number, label: string) {
  if (got == null || !Number.isFinite(got) || Math.abs(got - expected) > 1e-6) {
    fail(`${label} ${String(got)} != ${expected}`);
  }
}

function relErr(got: number, expected: number): number {
  if (expected === 0) return got === 0 ? 0 : Infinity;
  return Math.abs(got - expected) / Math.abs(expected);
}

function integrate(cells: HeatCell[], density: (cell: HeatCell) => number): number {
  let sum = 0;
  for (const cell of cells) sum += density(cell) * cell.areaM2;
  return sum;
}

function checkModes() {
  if (HEAT_LAYER.defaultScale !== "fixed") fail("default scale is not fixed");
  if (HEAT_LAYER.relativePercentile !== 0.98) fail("relative percentile");
  if (HEAT_LAYER.relativeMaxChangePerSec !== 0.05) fail("relative cap");
  if (HEAT_MODE_IDS.length !== 8) fail("mode count");
  for (const id of HEAT_MODE_IDS) {
    const mode = HEAT_MODES[id];
    if (mode.id !== id || !mode.name || !mode.unit || !mode.source) fail(`${id} identity`);
    if (mode.contours.length < 3) fail(`${id} contours`);
    if (mode.scale !== "fixed" && mode.scale !== "relative") fail(`${id} scale`);
    if (mode.ramp !== "sequential" && mode.ramp !== "diverging") fail(`${id} ramp`);
    const text = JSON.stringify(mode);
    if (text.includes("#")) fail(`${id} carries a colour`);
  }
  if (HEAT_MODES.gap.reviewOnly !== true) fail("gap is not review only");
  if (HEAT_MODES.incidence.reviewOnly || HEAT_MODES.prevalence.reviewOnly) fail("epidemic mode hidden by default");
  if (HEAT_MODES.contact.scale !== "relative" || HEAT_MODES.mobility.scale !== "relative") fail("relative modes");
  if (HEAT_MODES.incidence.scale !== "fixed" || HEAT_MODES.growth.scale !== "fixed") fail("fixed modes");
  if (HEAT_MODES.growth.center !== 1 || HEAT_MODES.growth.ramp !== "diverging") fail("growth ramp");
  const below = HEAT_MODES.growth.contours.some((value) => value < 1);
  const above = HEAT_MODES.growth.contours.some((value) => value > 1);
  if (!below || !above) fail("growth contours do not straddle 1");
  if (!HEAT_MODES.gap.contours.some((value) => value < 0) || !HEAT_MODES.gap.contours.some((value) => value > 0)) {
    fail("gap contours");
  }
  if (HEAT_MODES.incidence.reportingDelayDays !== 3) fail("incidence delay");
  if (HEAT_MODES.hospital.reportingDelayDays !== 2) fail("hospital delay");
  if (HEAT_MODES.incidence.windowDays !== 7) fail("incidence window");
}

function checkScale() {
  close(stepRelativeScale(100, 200, 1), 105, "relative up");
  close(stepRelativeScale(100, 1, 1), 100 / 1.05, "relative down");
  close(stepRelativeScale(null, 40, 1), 40, "relative first");
  close(stepRelativeScale(100, 200, 0), 100, "relative held");
  let ceiling = 100;
  for (let step = 0; step < 10; step++) {
    const next = stepRelativeScale(ceiling, 1000, 0.1);
    if (next > ceiling * 1.05 ** 0.1 * (1 + 1e-9)) fail("relative step exceeded 5 percent");
    ceiling = next;
  }
  const coloured = Array.from({ length: 100 }, (_, i) => i + 1);
  if (percentile(coloured, 0.98) !== 98) fail("98th percentile");
  const fixed = resolveScale(HEAT_MODES.incidence, coloured, 10, 1);
  if (fixed.scale !== "fixed" || fixed.max !== 500) fail("fixed domain");
  const relative = resolveScale(HEAT_MODES.contact, coloured, 10, 1);
  close(relative.max, 10.5, "relative domain");
  const forced = resolveScale(HEAT_MODES.incidence, coloured, 10, 1, "relative");
  if (forced.scale !== "relative") fail("scale override");
}

function checkCrossFade() {
  const weightsAt = (altitude: number) => crossFadeWeights(altitude);
  const sum = (altitude: number) => weightsAt(altitude).reduce((total, item) => total + item.weight, 0);
  close(sum(MIN_ALT), 1, "fade floor");
  close(sum(BAND_TOP.STREET), 1, "fade street top");
  close(sum(MAX_ALT), 1, "fade ceiling");
  const streetTop = weightsAt(BAND_TOP.STREET);
  if (streetTop.length !== 2) fail("street boundary should mix two resolutions");
  for (const item of streetTop) close(item.weight, 0.5, `street boundary ${item.band}`);
  const street = streetTop.find((item) => item.band === "STREET");
  const city = streetTop.find((item) => item.band === "CITY");
  if (!street || !city || street.resolution !== 9 || city.resolution !== 7) fail("street boundary resolutions");
  const justAbove = weightsAt(BAND_TOP.STREET + 2);
  const streetAbove = justAbove.find((item) => item.band === "STREET");
  const cityAbove = justAbove.find((item) => item.band === "CITY");
  if (!streetAbove || !cityAbove || streetAbove.weight < 0.45 || cityAbove.weight < 0.45) {
    fail("fade is discontinuous just above the street top");
  }
  const mid = Math.exp((Math.log(BAND_TOP.STREET) + Math.log(BAND_TOP.CITY)) / 2);
  const middle = weightsAt(mid);
  if (middle.length !== 1 || middle[0]?.band !== "CITY" || middle[0].weight !== 1) fail("city mid-band");
  if (weightsAt(MIN_ALT).some((item) => item.band !== "STREET")) fail("street floor");
  if (weightsAt(MAX_ALT).some((item) => item.band !== "GLOBE")) fail("globe ceiling");
  let alt = MIN_ALT;
  while (alt < MAX_ALT) {
    const weights = weightsAt(alt);
    const total = weights.reduce((sumWeights, item) => sumWeights + item.weight, 0);
    if (Math.abs(total - 1) > 1e-9 || weights.length < 1 || weights.length > 2) fail(`fade ${alt}`);
    if (weights.length === 2) {
      const gap = Math.abs(BANDS.indexOf(weights[0]!.band) - BANDS.indexOf(weights[1]!.band));
      if (gap !== 1) fail(`fade neighbours ${alt}`);
    }
    for (const item of weights) {
      if (item.resolution !== BAND_RESOLUTION[item.band] || item.weight < 0) fail(`fade weight ${item.band}`);
    }
    alt *= 1.08;
  }
}

function days(count: number, valueAt: (index: number) => number): number[] {
  return Array.from({ length: count }, (_, index) => valueAt(index));
}

function fixture(): DotCell[] {
  const series = days(20, (index) => index + 1);
  const measured: DotCell = {
    lng: 0,
    lat: 0,
    population: 100_000,
    neutral: 99_980,
    light: 20,
    serious: 0,
    recovered: 0,
    dead: 0,
    newCasesByDay: series,
    infectedByDay: series,
    hospitalisedByDay: [10, 20, 30, 40, 80],
    beds: 100,
    contactsByDay: [100, 200, 300, 400, 500, 600],
    mobilityByDay: [1000, 2000, 5000],
    covered: 40_000,
  };
  const uncertain: DotCell = {
    lng: 30,
    lat: 10,
    population: 100,
    neutral: 90,
    light: 10,
    serious: 0,
    recovered: 0,
    dead: 0,
    newCasesByDay: days(20, () => 1),
    infectedByDay: days(20, () => 10),
  };
  const empty: DotCell = {
    lng: -40,
    lat: -20,
    population: 50_000,
    neutral: 50_000,
    light: 0,
    serious: 0,
    recovered: 0,
    dead: 0,
    newCasesByDay: days(20, () => 0),
    infectedByDay: days(20, () => 0),
    hospitalisedByDay: days(5, () => 0),
    beds: 40,
  };
  const quiet: DotCell = {
    lng: 50,
    lat: -30,
    population: 80,
    neutral: 80,
    light: 0,
    serious: 0,
    recovered: 0,
    dead: 0,
    newCasesByDay: days(20, () => 0),
  };
  const left: DotCell = {
    lng: 12.25,
    lat: 48.5,
    population: 1500,
    neutral: 1496,
    light: 4,
    serious: 0,
    recovered: 0,
    dead: 0,
  };
  const right: DotCell = { ...left, population: 2500, neutral: 2494, light: 6 };
  return [measured, uncertain, empty, quiet, left, right];
}

function cellWith(cells: HeatCell[], population: number): HeatCell | undefined {
  return cells.find((cell) => Math.abs(cell.population - population) < 1e-6);
}

function checkFixture() {
  const samples = fixture();
  const series = samples[0]!.newCasesByDay!;
  if (sumWindow(series, 0, 7) !== 119 || sumWindow(series, 3, 7) !== 98) fail("window helper");
  if (sumWindow(series, 7, 7) !== 70 || sumWindow(series, 10, 7) !== 49) fail("previous window");
  const reported = aggregateHeat({ type: "aggregate", seed: 1, view: "reported", samples });
  const review = aggregateHeat({ type: "aggregate", seed: 1, view: "review", samples });
  const street = reported.bands.STREET.cells;
  const measured = cellWith(street, 100_000);
  const uncertain = cellWith(street, 100);
  const empty = cellWith(street, 50_000);
  const quiet = cellWith(street, 80);
  const merged = cellWith(street, 4000);
  if (!measured || !uncertain || !empty || !quiet || !merged) fail("fixture cells did not stay apart");
  if (street.filter((cell) => Math.abs(cell.population - 1500) < 1).length !== 0) fail("coincident samples did not merge");

  close(measured!.modes.incidence.value, 98, "reported incidence");
  close(measured!.modes.prevalence.value, 17 / 100_000, "reported prevalence");
  close(measured!.modes.growth.value, 2, "reported Rt");
  close(measured!.modes.hospital.value, 0.3, "reported hospital");
  close(measured!.modes.contact.value, 0.003, "reported contact");
  close(measured!.modes.mobility.value, 0.05, "reported mobility");
  close(measured!.modes.coverage.value, 0.4, "coverage");
  if (!measured!.modes.gap.suppressed || measured!.modes.gap.value != null) fail("gap visible in the reported view");

  const reviewed = cellWith(review.bands.STREET.cells, 100_000)!;
  close(reviewed.modes.incidence.value, 119, "true incidence");
  close(reviewed.modes.prevalence.value, 0.0002, "true prevalence");
  close(reviewed.modes.growth.value, 119 / 70, "true Rt");
  close(reviewed.modes.hospital.value, 0.8, "true hospital");
  close(reviewed.modes.contact.value, 0.006, "true contact");
  close(reviewed.modes.mobility.value, 0.05, "true mobility");
  close(reviewed.modes.gap.value, 21, "reporting gap");
  if (reviewed.modes.gap.suppressed) fail("gap suppressed in review");

  if (!uncertain!.modes.incidence.uncertain || uncertain!.modes.incidence.value != null) fail("sparse cell was coloured");
  if (!empty!.modes.incidence.empty || empty!.modes.incidence.value != null || empty!.modes.incidence.uncertain) {
    fail("zero incidence was not left empty");
  }
  if (!quiet!.modes.incidence.empty || quiet!.modes.incidence.uncertain) fail("zero in a small cell should stay empty");

  const reviewMerged = cellWith(review.bands.STREET.cells, 4000)!;
  close(reviewMerged.modes.prevalence.value, 10 / 4000, "merged prevalence");
  if (reviewMerged.modes.prevalence.value != null && reported.bands.STREET.cells.find((cell) => cell.population === 4000)?.modes.prevalence.value != null) {
    fail("merged cell showed true prevalence without a report");
  }

  let newCases = 0;
  for (const sample of samples) {
    const window = sumWindow(sample.newCasesByDay, 0, 7);
    if (window != null) newCases += window;
  }
  for (const band of BANDS) {
    const got = integrate(review.bands[band].cells, (cell) => cell.newCasesDensity);
    const err = relErr(got, newCases);
    if (err > TOLERANCE) fail(`fixture new cases ${band} ${(err * 100).toFixed(4)}%`);
  }
}

function conserve(cells: HeatCell[], population: number, illness: number, infected: number, label: string) {
  const popErr = relErr(integrate(cells, (cell) => cell.populationDensity), population);
  const illErr = relErr(integrate(cells, (cell) => cell.illnessDensity), illness);
  const infErr = relErr(integrate(cells, (cell) => cell.infectionDensity), infected);
  if (popErr > TOLERANCE) fail(`${label} population ${(popErr * 100).toFixed(4)}%`);
  if (illErr > TOLERANCE) fail(`${label} illness ${(illErr * 100).toFixed(4)}%`);
  if (infErr > TOLERANCE) fail(`${label} infected ${(infErr * 100).toFixed(4)}%`);
  for (const cell of cells) {
    const popGap = Math.abs(cell.populationDensity * cell.areaM2 - cell.population);
    const illGap = Math.abs(cell.illnessDensity * cell.areaM2 - cell.illness);
    if (popGap > 1e-4 * Math.max(1, cell.population)) fail(`${label} density ${cell.id}`);
    if (illGap > 1e-4 * Math.max(1, cell.illness)) fail(`${label} illness density ${cell.id}`);
  }
  return { popErr, illErr, infErr };
}

function hierarchy(grid: ReturnType<typeof aggregateHeat>) {
  const street = grid.bands.STREET.cells;
  const seen = new Set<string>();
  const step = Math.max(1, Math.floor(street.length / 500));
  for (let i = 0; i < street.length; i += step) {
    const id = street[i]!.id;
    if (seen.has(id)) continue;
    seen.add(id);
    const city = parentOf(id, BAND_RESOLUTION.CITY);
    const region = parentOf(city, BAND_RESOLUTION.REGION);
    if (region !== parentOf(id, BAND_RESOLUTION.REGION)) fail("parent chain broke at region");
    const globe = parentOf(region, BAND_RESOLUTION.GLOBE);
    if (globe !== parentOf(id, BAND_RESOLUTION.GLOBE)) fail("parent chain broke at globe");
    if (getResolution(city) !== BAND_RESOLUTION.CITY || getResolution(globe) !== BAND_RESOLUTION.GLOBE) {
      fail("parent resolution");
    }
  }
  for (const band of ["CITY", "REGION", "COUNTRY", "CONTINENT", "GLOBE"] as const) {
    const expected = new Map<string, number>();
    for (const cell of street) {
      const parent = parentOf(cell.id, BAND_RESOLUTION[band]);
      expected.set(parent, (expected.get(parent) ?? 0) + cell.population);
    }
    const coarse = grid.bands[band].cells;
    if (expected.size !== coarse.length) fail(`${band} parent count ${expected.size} != ${coarse.length}`);
    for (const cell of coarse) {
      const got = expected.get(cell.id);
      if (got == null || Math.abs(got - cell.population) > 1e-3) fail(`${band} rollup ${cell.id}`);
    }
  }
}

function loadDots(seed: number) {
  const grid = JSON.parse(readFileSync("public/data/population/grid.json", "utf8")) as {
    cells: number[][];
  };
  const routes = JSON.parse(readFileSync("public/data/population/routes.json", "utf8")) as {
    road?: number[];
    rail?: number[];
    air?: number[];
    work?: number[];
  };
  const cells = grid.cells;
  const lng = new Float64Array(cells.length);
  const lat = new Float64Array(cells.length);
  const pop = new Float32Array(cells.length);
  let census = 0;
  for (let i = 0; i < cells.length; i++) {
    const row = cells[i]!;
    lng[i] = row[0]! / 100;
    lat[i] = row[1]! / 100;
    pop[i] = row[2]!;
    census += row[2]!;
  }
  const edges = Int32Array.from([...(routes.road ?? []), ...(routes.rail ?? []), ...(routes.air ?? [])]);
  const work = new Uint8Array(cells.length);
  for (const index of routes.work ?? []) if (index >= 0 && index < work.length) work[index] = 1;
  const field = samplesFromDots({ seed, lng, lat, pop, edges, work });
  return { field, census };
}

function runWorker(request: HeatRequest): Promise<{ summary: HeatSummary; roundTripMs: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./heat-grid-worker.ts", import.meta.url));
    const started = performance.now();
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new Error("heat worker timed out"));
    }, 120_000);
    worker.once("message", (summary: HeatSummary) => {
      clearTimeout(timer);
      const roundTripMs = performance.now() - started;
      void worker.terminate();
      resolve({ summary, roundTripMs });
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      void worker.terminate();
      reject(error);
    });
    worker.postMessage(request);
  });
}

function crowd(count: number, seed: number): DotCell[] {
  const samples: DotCell[] = [];
  for (let i = 0; i < count; i++) {
    const u = hashUnit(seed, i, 1);
    const v = hashUnit(seed, i, 2);
    samples.push({
      lng: u * 360 - 180,
      lat: (Math.asin(Math.min(1, Math.max(-1, v * 2 - 1))) * 180) / Math.PI,
      population: 1,
      neutral: 1,
      light: 0,
      serious: 0,
      recovered: 0,
      dead: 0,
    });
  }
  return samples;
}

function pentagonRatio(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const band of BANDS) {
    const resolution = BAND_RESOLUTION[band];
    const average = getHexagonAreaAvg(resolution, "m2");
    let min = Infinity;
    for (const id of getPentagons(resolution)) {
      const area = cellArea(id, "m2");
      if (area < min) min = area;
    }
    out[band] = min / average;
  }
  return out;
}

function workerSource() {
  const text = readFileSync("src/lib/heat/heat.worker.ts", "utf8");
  if (!text.includes("onHeatMessage")) fail("browser worker does not aggregate");
  if (/webgl|shader|framebuffer/i.test(text)) fail("browser worker draws");
}

async function main() {
  checkModes();
  checkScale();
  checkCrossFade();
  checkFixture();
  workerSource();

  const seed = 7;
  const loaded = loadDots(seed);
  if (loaded.field.illness <= 0) fail("seed introduced no infection");
  if (loaded.field.illness !== loaded.field.simIllness) fail("samples drifted from the sim total");
  const again = loadDots(seed);
  const other = loadDots(seed + 1);
  const request: HeatRequest = { type: "aggregate", seed, view: "reported", samples: loaded.field.samples };
  const reported = aggregateHeat(request);
  const reportedAgain = aggregateHeat(request);
  const review = aggregateHeat({ ...request, view: "review" });
  const otherGrid = aggregateHeat({ type: "aggregate", seed: seed + 1, view: "reported", samples: other.field.samples });
  const rebuilt = aggregateHeat({ type: "aggregate", seed, view: "reported", samples: again.field.samples });
  const echoed = aggregateHeat({ ...request, seed: seed + 99 });

  if (heatFingerprint(reported) !== heatFingerprint(reportedAgain)) fail("same samples diverged");
  if (heatFingerprint(reported) !== heatFingerprint(rebuilt)) fail("same seed diverged");
  if (heatFingerprint(reported) !== heatFingerprint(echoed)) fail("aggregation used randomness");
  if (heatFingerprint(reported) === heatFingerprint(otherGrid)) fail("different seeds matched");
  if (reported.droppedPopulation !== 0 || reported.droppedIllness !== 0) fail("dropped dot counts");

  const callerMs: Record<string, number> = {};
  const errors: Record<string, { popErr: number; illErr: number; infErr: number }> = {};
  let colouredReview = 0;
  let colouredReported = 0;
  for (const band of BANDS) {
    callerMs[band] = reported.bands[band].ms;
    errors[band] = conserve(
      reported.bands[band].cells,
      loaded.field.population,
      loaded.field.illness,
      loaded.field.infected,
      `reported ${band}`,
    );
    conserve(
      review.bands[band].cells,
      loaded.field.population,
      loaded.field.illness,
      loaded.field.infected,
      `review ${band}`,
    );
    for (const cell of review.bands[band].cells) if (cell.modes.prevalence.value != null) colouredReview += 1;
    for (const cell of reported.bands[band].cells) if (cell.modes.prevalence.value != null) colouredReported += 1;
    if (reported.bands[band].resolution !== BAND_RESOLUTION[band]) fail(`${band} resolution`);
  }
  if (colouredReported !== 0) fail("reported view coloured true prevalence");
  if (colouredReview === 0) fail("review view had no prevalence");
  if (!(reported.bands.GLOBE.cells.length < reported.bands.STREET.cells.length)) {
    fail("globe did not merge dot cells");
  }
  hierarchy(reported);

  const censusErr = relErr(
    integrate(reported.bands.GLOBE.cells, (cell) => cell.populationDensity),
    loaded.census,
  );
  if (censusErr > TOLERANCE) fail(`census ${(censusErr * 100).toFixed(4)}%`);

  const worker = await runWorker(request);
  if (worker.summary.fingerprint !== heatFingerprint(reported)) fail("worker fingerprint");
  if (relErr(worker.summary.integratedPopulation, loaded.field.population) > TOLERANCE) fail("worker population");
  if (relErr(worker.summary.integratedIllness, loaded.field.illness) > TOLERANCE) fail("worker illness");
  if (relErr(worker.summary.integratedInfected, loaded.field.infected) > TOLERANCE) fail("worker infected");

  const crowdStarted = performance.now();
  const crowdGrid = aggregateHeat({ type: "aggregate", seed: 3, view: "reported", samples: crowd(200_000, 3) });
  const crowdMs = performance.now() - crowdStarted;
  conserve(crowdGrid.bands.STREET.cells, 200_000, 0, 0, "crowd street");
  conserve(crowdGrid.bands.GLOBE.cells, 200_000, 0, 0, "crowd globe");

  const bands: Record<string, unknown> = {};
  for (const band of BANDS) {
    bands[band] = {
      resolution: BAND_RESOLUTION[band],
      cells: reported.bands[band].cells.length,
      callerMs: callerMs[band],
      workerMs: worker.summary.bandMs[band],
      areaRatio: worker.summary.areaRatio[band],
      pentagons: worker.summary.pentagons[band],
      popErr: errors[band]?.popErr,
      illnessErr: errors[band]?.illErr,
      infectedErr: errors[band]?.infErr,
    };
  }

  const report = {
    ok: failures.length === 0,
    failures,
    seed,
    samples: loaded.field.samples.length,
    population: loaded.field.population,
    illness: loaded.field.illness,
    infected: loaded.field.infected,
    census: loaded.census,
    censusErr,
    roundTripMs: worker.roundTripMs,
    workerComputeMs: worker.summary.computeMs,
    mainThreadOverheadMs: worker.roundTripMs - worker.summary.computeMs,
    crowd200kMs: crowdMs,
    fps: null,
    pentagonOverHex: pentagonRatio(),
    bands,
  };
  console.log(JSON.stringify(report, null, 2));
  if (failures.length) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
