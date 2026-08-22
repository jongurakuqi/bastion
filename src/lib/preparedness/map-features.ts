import type { FeatureCollection, Point } from "geojson";
import type { Scenario, WorldSnapshot } from "./types";

type Fc = FeatureCollection<Point>;

export function regionsToGeoJson(scenario: Scenario, snap: WorldSnapshot): Fc {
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

export function hospitalsToGeoJson(scenario: Scenario, snap: WorldSnapshot): Fc {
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

export function suppliesToGeoJson(scenario: Scenario): Fc {
  return {
    type: "FeatureCollection",
    features: scenario.supplies.map((s) => ({
      type: "Feature",
      properties: { id: s.id, name: s.name, kind: s.kind, stock: s.stock },
      geometry: { type: "Point", coordinates: [s.position.lng, s.position.lat] },
    })),
  };
}

export function buildLiveSources(scenario: Scenario, snap: WorldSnapshot) {
  return {
    regions: regionsToGeoJson(scenario, snap),
    hospitals: hospitalsToGeoJson(scenario, snap),
    supplies: suppliesToGeoJson(scenario),
  };
}
