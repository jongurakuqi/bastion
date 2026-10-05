import type { FeatureCollection, LineString, Point } from "geojson";
import { MAJOR_CITIES, type MajorCity } from "./major-cities";
import type { PathogenProfile } from "./pathogens";
import type { Scenario, WorldSnapshot } from "./types";

type FcPoint = FeatureCollection<Point>;
type FcLine = FeatureCollection<LineString>;

export function regionsToGeoJson(scenario: Scenario, snap: WorldSnapshot): FcPoint {
  const byId = new Map(snap.regions.map((r) => [r.regionId, r]));
  return {
    type: "FeatureCollection",
    features: scenario.regions.map((r) => {
      const st = byId.get(r.id);
      return {
        type: "Feature",
        properties: {
          id: r.id,
          name: r.name,
          incidence: st?.incidence ?? 0,
          infectious: st?.I ?? 0,
          hospitalized: st?.hospitalized ?? 0,
        },
        geometry: { type: "Point", coordinates: [r.position.lng, r.position.lat] },
      };
    }),
  };
}

export function hospitalsToGeoJson(scenario: Scenario, snap: WorldSnapshot): FcPoint {
  const byId = new Map(snap.hospitals.map((h) => [h.hospitalId, h]));
  return {
    type: "FeatureCollection",
    features: scenario.hospitals.map((h) => {
      const st = byId.get(h.id);
      return {
        type: "Feature",
        properties: {
          id: h.id,
          name: h.name,
          stress: st?.stress ?? 0,
          occupiedBeds: st?.occupiedBeds ?? 0,
          beds: h.beds,
        },
        geometry: { type: "Point", coordinates: [h.position.lng, h.position.lat] },
      };
    }),
  };
}

export function suppliesToGeoJson(scenario: Scenario): FcPoint {
  return {
    type: "FeatureCollection",
    features: scenario.supplies.map((s) => ({
      type: "Feature",
      properties: { id: s.id, name: s.name, kind: s.kind, stock: s.stock },
      geometry: { type: "Point", coordinates: [s.position.lng, s.position.lat] },
    })),
  };
}

export function citiesToGeoJson(focusedId?: string | null): FcPoint {
  return {
    type: "FeatureCollection",
    features: MAJOR_CITIES.map((c) => ({
      type: "Feature",
      properties: {
        id: c.id,
        name: c.name,
        country: c.country,
        countryCode: c.countryCode,
        population: c.population,
        mobilityIndex: c.mobilityIndex,
        focused: focusedId === c.id ? 1 : 0,
        hasScenario: c.scenarioRegionId ? 1 : 0,
      },
      geometry: { type: "Point", coordinates: [c.position.lng, c.position.lat] },
    })),
  };
}

/** Illustrative district hubs + commuting corridors for city-zoom mobility metaphor. */
export function cityMobilityToGeoJson(city: MajorCity | null | undefined): {
  hubs: FcPoint;
  corridors: FcLine;
} {
  if (!city) {
    return {
      hubs: { type: "FeatureCollection", features: [] },
      corridors: { type: "FeatureCollection", features: [] },
    };
  }

  const { lng, lat } = { lng: city.position.lng, lat: city.position.lat };
  const hubs: FcPoint = {
    type: "FeatureCollection",
    features: city.districts.map((d) => ({
      type: "Feature" as const,
      properties: {
        id: `${city.id}_${d.id}`,
        name: d.name,
        weight: d.weight,
        cityId: city.id,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [lng + d.dLng, lat + d.dLat],
      },
    })),
  };

  const corridors: FcLine = { type: "FeatureCollection", features: [] };
  const pts = city.districts.map((d) => [lng + d.dLng, lat + d.dLat] as [number, number]);

  // Ring + spokes to center — educational commuting metaphor.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const w = (city.districts[i]!.weight + city.districts[(i + 1) % pts.length]!.weight) / 2;
    corridors.features.push({
      type: "Feature",
      properties: {
        id: `${city.id}_ring_${i}`,
        cityId: city.id,
        flow: w * city.mobilityIndex,
        kind: "ring",
      },
      geometry: { type: "LineString", coordinates: [a, b] },
    });
    corridors.features.push({
      type: "Feature",
      properties: {
        id: `${city.id}_spoke_${i}`,
        cityId: city.id,
        flow: city.districts[i]!.weight * city.mobilityIndex,
        kind: "spoke",
      },
      geometry: {
        type: "LineString",
        coordinates: [a, [lng, lat]],
      },
    });
  }

  // A few cross-district “commute” chords (not full mesh — keep draw cheap).
  for (let i = 0; i < pts.length - 2; i += 2) {
    const a = pts[i]!;
    const b = pts[i + 2]!;
    corridors.features.push({
      type: "Feature",
      properties: {
        id: `${city.id}_chord_${i}`,
        cityId: city.id,
        flow: 0.55 * city.mobilityIndex,
        kind: "commute",
      },
      geometry: { type: "LineString", coordinates: [a, b] },
    });
  }

  return { hubs, corridors };
}

export type CityLocalMetrics = {
  cityId: string;
  name: string;
  country: string;
  population: number;
  mobilityIndex: number;
  /** Linked scenario region or nearest proxy. */
  regionId: string | null;
  incidence: number;
  infectious: number;
  hospitalized: number;
  deaths: number;
  hospitalStress: number;
  hospitalBeds: number;
  hospitalOccupied: number;
  hospitalCount: number;
  pathogenName: string;
  pathogenBlurb: string;
  linkedToScenario: boolean;
};

export function computeCityMetrics(
  city: MajorCity,
  scenario: Scenario,
  snap: WorldSnapshot,
  pathogen: PathogenProfile | undefined
): CityLocalMetrics {
  const regionId =
    city.scenarioRegionId ??
    nearestRegionId(scenario, city.position.lat, city.position.lng);

  const regionSt = regionId ? snap.regions.find((r) => r.regionId === regionId) : undefined;

  const cityHospitals = scenario.hospitals.filter((h) =>
    regionId ? h.regionId === regionId : false
  );
  let stressSum = 0;
  let beds = 0;
  let occupied = 0;
  for (const h of cityHospitals) {
    const st = snap.hospitals.find((x) => x.hospitalId === h.id);
    stressSum += st?.stress ?? 0;
    beds += h.beds;
    occupied += st?.occupiedBeds ?? 0;
  }
  const hospitalStress = cityHospitals.length ? stressSum / cityHospitals.length : 0;

  // Unlinked cities: scale global totals by population share as an educational proxy.
  const linked = Boolean(city.scenarioRegionId && regionSt);
  let incidence = regionSt?.incidence ?? 0;
  let infectious = regionSt?.I ?? 0;
  let hospitalized = regionSt?.hospitalized ?? 0;
  let deaths = regionSt?.deaths ?? 0;

  if (!linked && snap.totals.infectious > 0) {
    const worldPop = scenario.regions.reduce((s, r) => s + r.population, 0) || 1;
    const share = (city.population / worldPop) * city.mobilityIndex;
    infectious = Math.round(snap.totals.infectious * share * 0.35);
    hospitalized = Math.round(snap.totals.hospitalized * share * 0.35);
    deaths = Math.round(snap.totals.deaths * share * 0.35);
    incidence = infectious / Math.max(1, city.population / 100_000);
  }

  return {
    cityId: city.id,
    name: city.name,
    country: city.country,
    population: city.population,
    mobilityIndex: city.mobilityIndex,
    regionId: regionId ?? null,
    incidence,
    infectious,
    hospitalized,
    deaths,
    hospitalStress,
    hospitalBeds: beds || Math.round(city.population / 400),
    hospitalOccupied: occupied || Math.round(hospitalized * 0.4),
    hospitalCount: cityHospitals.length,
    pathogenName: pathogen?.name ?? scenario.name,
    pathogenBlurb: pathogen?.description ?? scenario.description,
    linkedToScenario: linked,
  };
}

function nearestRegionId(
  scenario: Scenario,
  lat: number,
  lng: number
): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const r of scenario.regions) {
    const dLat = r.position.lat - lat;
    const dLng = r.position.lng - lng;
    const d = dLat * dLat + dLng * dLng;
    if (d < bestD) {
      bestD = d;
      best = r.id;
    }
  }
  return best;
}
