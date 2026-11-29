/**
 * Plain-language map queries. Answers come only from the scenario and the
 * current snapshot. Empty means the data does not contain a match.
 */

import type { Scenario, WorldSnapshot } from "./types";

export type AskKind = "hospital" | "depot" | "district";

export type AskHit = {
  id: string;
  name: string;
  kind: AskKind;
  typeLabel: string;
  lng: number;
  lat: number;
  /** The one number on the card: beds free, doses in stock, or cases. */
  figure: string;
  summary: string;
  /** 0–1 bed occupancy, present for hospitals and districts. */
  occupancy?: number;
};

function km(aLng: number, aLat: number, bLng: number, bLat: number): number {
  const r = 6371;
  const p = Math.PI / 180;
  const dLat = (bLat - aLat) * p;
  const dLng = (bLng - aLng) * p;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * p) * Math.cos(bLat * p) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(s)));
}

function commas(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function askMap(query: string, scenario: Scenario, snap: WorldSnapshot): AskHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const regionById = new Map(scenario.regions.map((r) => [r.id, r]));
  const regionState = new Map(snap.regions.map((r) => [r.regionId, r]));
  const hospitalState = new Map(snap.hospitals.map((h) => [h.hospitalId, h]));

  const hospitals: AskHit[] = scenario.hospitals.map((h) => {
    const occupied = hospitalState.get(h.id)?.occupiedBeds ?? 0;
    const free = Math.max(0, h.beds - occupied);
    const occupancy = h.beds > 0 ? occupied / h.beds : 0;
    const region = regionById.get(h.regionId);
    return {
      id: h.id,
      name: h.name,
      kind: "hospital",
      typeLabel: "Hospital",
      lng: h.position.lng,
      lat: h.position.lat,
      figure: `${commas(free)} beds free`,
      summary: `${Math.round(occupancy * 100)}% of ${commas(h.beds)} beds are occupied${region ? ` in ${region.name}` : ""}.`,
      occupancy,
    };
  });

  const depots: AskHit[] = scenario.supplies.map((s) => ({
    id: s.id,
    name: s.name,
    kind: "depot",
    typeLabel: s.kind === "warehouse" ? "Warehouse" : s.kind === "hub" ? "Supply hub" : "Clinic cache",
    lng: s.position.lng,
    lat: s.position.lat,
    figure: `${commas(s.stock)} doses in stock`,
    summary: `This depot holds ${commas(s.stock)} countermeasure doses in the current scenario.`,
  }));

  const districts: AskHit[] = scenario.regions.map((r) => {
    const st = regionState.get(r.id);
    const beds = scenario.hospitals.filter((h) => h.regionId === r.id);
    const bedTotal = beds.reduce((sum, h) => sum + h.beds, 0);
    const occupied = beds.reduce((sum, h) => sum + (hospitalState.get(h.id)?.occupiedBeds ?? 0), 0);
    const occupancy = bedTotal > 0 ? occupied / bedTotal : 0;
    const cases = st?.I ?? 0;
    return {
      id: r.id,
      name: r.name,
      kind: "district",
      typeLabel: "District",
      lng: r.position.lng,
      lat: r.position.lat,
      figure: `${commas(cases)} cases`,
      summary:
        bedTotal > 0
          ? `${Math.round(occupancy * 100)}% of beds in ${r.name} are occupied, with ${commas(cases)} people infectious.`
          : `${commas(cases)} people are infectious in ${r.name}. This district has no drill hospital.`,
      occupancy,
    };
  });

  const wantsHospital = /hospital|bed|icu|clinic/.test(q);
  const wantsDepot = /supply|dose|stock|depot|warehouse|lab/.test(q);
  const wantsDistrict = /district|region|cases|incidence|outbreak/.test(q);
  const highOccupancy = /80|ninety|full|over capacity/.test(q);
  const near = /near|closest|nearby/.test(q);

  let hits: AskHit[];
  if (wantsDistrict && highOccupancy) hits = districts.filter((d) => (d.occupancy ?? 0) >= 0.8);
  else if (wantsHospital && highOccupancy) hits = hospitals.filter((h) => (h.occupancy ?? 0) >= 0.8);
  else if (wantsDepot && !wantsHospital) hits = depots;
  else if (wantsDistrict && !wantsHospital) hits = districts;
  else if (wantsHospital) hits = hospitals;
  else {
    const all = [...hospitals, ...depots, ...districts];
    hits = all.filter((h) => h.name.toLowerCase().includes(q) || h.typeLabel.toLowerCase().includes(q));
  }

  if (near) {
    const focus = [...districts].sort((a, b) => {
      const ia = regionState.get(a.id)?.incidence ?? 0;
      const ib = regionState.get(b.id)?.incidence ?? 0;
      return ib - ia;
    })[0];
    if (focus) {
      hits = [...hits]
        .sort((a, b) => km(a.lng, a.lat, focus.lng, focus.lat) - km(b.lng, b.lat, focus.lng, focus.lat))
        .slice(0, 4);
    }
  }

  return hits.slice(0, 8);
}

/**
 * Queries the street sample could answer, which this regional snapshot cannot.
 * The caller shows the sentence instead of inventing a person.
 */
export function askStreetNote(query: string): string | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;
  if (/nurse|contact|who infected|trace|subway|platform/.test(q)) {
    return "This snapshot has no named people. Zoom to a street and click a person. The card names who they met and, when the sample recorded a transmission, who passed it on.";
  }
  return null;
}
