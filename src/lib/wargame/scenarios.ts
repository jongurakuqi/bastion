/**
 * Preset scenarios + combinatorial launch helpers.
 *
 * Aim points are over unpopulated ocean wherever possible — this is an
 * analytical modelling tool, not a targeting product.
 */

import { MISSILE_TYPES_BY_ID } from "./arsenals";
import { enumerateLaunchCombos, LAUNCHERS_BY_ID } from "./launchers";
import { buildMissile, greatCircleKm } from "./trajectory";
import type { LatLng, Missile, Scenario } from "./types";

/** Offshore aim points used by generators (empty ocean / remote seas). */
export const OCEAN_AIM_POINTS: Array<{ id: string; name: string; position: LatLng }> = [
  { id: "npac_a", name: "North Pacific A", position: { lat: 42, lng: -160 } },
  { id: "npac_b", name: "North Pacific B", position: { lat: 35, lng: -155 } },
  { id: "npac_c", name: "North Pacific C", position: { lat: 50, lng: -140 } },
  { id: "barents", name: "Barents Sea", position: { lat: 74, lng: 35 } },
  { id: "kara", name: "Kara Sea", position: { lat: 76, lng: 70 } },
  { id: "okhotsk", name: "Sea of Okhotsk", position: { lat: 54, lng: 148 } },
  { id: "scs", name: "South China Sea deep", position: { lat: 12, lng: 115 } },
  { id: "philippine", name: "Philippine Sea", position: { lat: 20, lng: 135 } },
  { id: "natl_a", name: "North Atlantic A", position: { lat: 50, lng: -30 } },
  { id: "natl_b", name: "North Atlantic B", position: { lat: 55, lng: -20 } },
  { id: "natl_c", name: "North Atlantic C", position: { lat: 40, lng: -40 } },
  { id: "med", name: "Central Mediterranean", position: { lat: 35, lng: 18 } },
  { id: "arabian", name: "Arabian Sea", position: { lat: 15, lng: 65 } },
  { id: "bob", name: "Bay of Bengal", position: { lat: 12, lng: 88 } },
  { id: "tasman", name: "Tasman Sea", position: { lat: -40, lng: 160 } },
  { id: "s_atlantic", name: "South Atlantic", position: { lat: -30, lng: -20 } },
  { id: "s_indian", name: "South Indian Ocean", position: { lat: -40, lng: 70 } },
  { id: "arctic_a", name: "Central Arctic", position: { lat: 85, lng: 0 } },
  { id: "bering", name: "Bering Sea", position: { lat: 58, lng: -175 } },
  { id: "greenland", name: "Greenland Sea", position: { lat: 72, lng: -10 } },
];

function shot(
  id: string,
  launcherId: string,
  missileTypeId: string,
  target: LatLng,
  launchTime: number
): Missile | null {
  const launcher = LAUNCHERS_BY_ID[launcherId];
  const type = MISSILE_TYPES_BY_ID[missileTypeId];
  if (!launcher || !type) return null;
  const range = greatCircleKm(launcher.position, target);
  if (range > type.maxRangeKm * 0.98) return null;
  return buildMissile({
    id,
    type,
    launcherId,
    origin: launcher.position,
    target,
    launchTime,
  });
}

export function demoNorthPacificShot(t0Utc = new Date().toISOString()): Scenario {
  const m = shot("demo_mm3_1", "us_minot", "us_mm3", { lat: 42, lng: -160 }, 30);
  return {
    id: "demo_np",
    name: "Demo — North Pacific single-shot",
    t0Utc,
    launchers: [],
    missiles: m ? [m] : [],
    impacts: [],
  };
}

export function demoCrossPolarShowcase(t0Utc = new Date().toISOString()): Scenario {
  const missiles: Missile[] = [];
  const add = (
    id: string,
    launcherId: string,
    missileTypeId: string,
    target: LatLng,
    launchTime: number
  ) => {
    const m = shot(id, launcherId, missileTypeId, target, launchTime);
    if (m) missiles.push(m);
  };

  add("demo_a", "us_minot", "us_mm3", { lat: 66, lng: 40 }, 20);
  add("demo_b", "us_fe_warren", "us_mm3", { lat: 68, lng: 55 }, 60);
  add("demo_c", "us_kings_bay", "us_trident_d5", { lat: 70, lng: 20 }, 120);
  add("demo_d", "ru_kozelsk", "ru_yars", { lat: 60, lng: -130 }, 90);
  add("demo_e", "ru_dombarovsky", "ru_sarmat", { lat: 55, lng: -150 }, 150);
  add("demo_f", "ru_gadzhievo", "ru_bulava", { lat: 50, lng: -140 }, 180);
  add("demo_g", "cn_hami", "cn_df41", { lat: 40, lng: -140 }, 240);
  add("demo_h", "cn_yulin", "cn_jl3", { lat: 35, lng: -155 }, 300);

  return {
    id: "demo_showcase",
    name: "Demo — Cross-polar showcase",
    t0Utc,
    launchers: [],
    missiles,
    impacts: [],
  };
}

export function demoTriadSurge(t0Utc = new Date().toISOString()): Scenario {
  const missiles: Missile[] = [];
  const add = (
    id: string,
    launcherId: string,
    missileTypeId: string,
    target: LatLng,
    launchTime: number
  ) => {
    const m = shot(id, launcherId, missileTypeId, target, launchTime);
    if (m) missiles.push(m);
  };

  // US triad
  add("triad_us_1", "us_malmstrom", "us_mm3", OCEAN_AIM_POINTS[3].position, 10);
  add("triad_us_2", "us_bangor", "us_trident_d5", OCEAN_AIM_POINTS[5].position, 40);
  add("triad_us_3", "us_barksdale", "us_agm86b", OCEAN_AIM_POINTS[10].position, 80);
  // RU triad
  add("triad_ru_1", "ru_teykovo", "ru_yars_m", OCEAN_AIM_POINTS[2].position, 30);
  add("triad_ru_2", "ru_pt_ssbn_barents", "ru_bulava", OCEAN_AIM_POINTS[8].position, 70);
  add("triad_ru_3", "ru_engels", "ru_kh102", OCEAN_AIM_POINTS[9].position, 110);
  // Allies / others
  add("triad_uk", "uk_faslane", "uk_trident_d5", OCEAN_AIM_POINTS[4].position, 100);
  add("triad_fr", "fr_ile_longue", "fr_m51", OCEAN_AIM_POINTS[1].position, 130);
  add("triad_cn", "cn_jilantai", "cn_df41", OCEAN_AIM_POINTS[0].position, 160);

  return {
    id: "demo_triad",
    name: "Demo — Triad surge (illustrative)",
    t0Utc,
    launchers: [],
    missiles,
    impacts: [],
  };
}

export function demoRegionalAsia(t0Utc = new Date().toISOString()): Scenario {
  const missiles: Missile[] = [];
  const add = (
    id: string,
    launcherId: string,
    missileTypeId: string,
    target: LatLng,
    launchTime: number
  ) => {
    const m = shot(id, launcherId, missileTypeId, target, launchTime);
    if (m) missiles.push(m);
  };

  add("asia_in_1", "in_agni_base", "in_agni5", OCEAN_AIM_POINTS[12].position, 20);
  add("asia_in_2", "in_visakhapatnam", "in_k4", OCEAN_AIM_POINTS[13].position, 60);
  add("asia_pk_1", "pk_army_strategic", "pk_shaheen3", OCEAN_AIM_POINTS[12].position, 40);
  add("asia_pk_2", "pk_south_mobile", "pk_babur", OCEAN_AIM_POINTS[12].position, 90);
  add("asia_cn_1", "cn_qingdao_brigade", "cn_df26", OCEAN_AIM_POINTS[7].position, 50);
  add("asia_kp_1", "kp_hwasong_launch", "kp_hwasong15", OCEAN_AIM_POINTS[0].position, 70);
  add("asia_kp_2", "kp_sinpo", "kp_pukguksong3", OCEAN_AIM_POINTS[7].position, 110);

  return {
    id: "demo_asia",
    name: "Demo — Regional Asia (illustrative)",
    t0Utc,
    launchers: [],
    missiles,
    impacts: [],
  };
}

/**
 * Build a deterministic multi-shot scenario from the combinatorial space.
 * `seed` picks a stable subset of valid launcher×missile×aim triples.
 */
export function combinatorialWave(
  seed: number,
  count = 24,
  t0Utc = new Date().toISOString()
): Scenario {
  const combos = enumerateLaunchCombos();
  const aims = OCEAN_AIM_POINTS;
  const missiles: Missile[] = [];
  let i = 0;
  let attempts = 0;
  while (missiles.length < count && attempts < count * 40) {
    attempts++;
    const combo = combos[(seed * 17 + attempts * 31) % combos.length];
    const aim = aims[(seed * 13 + attempts * 7) % aims.length];
    const m = shot(
      `wave_${seed}_${i}`,
      combo.launcherId,
      combo.missileTypeId,
      aim.position,
      15 + i * 12
    );
    if (m) {
      missiles.push(m);
      i++;
    }
  }
  return {
    id: `wave_${seed}`,
    name: `Combinatorial wave #${seed} (${missiles.length} tracks)`,
    t0Utc,
    launchers: [],
    missiles,
    impacts: [],
  };
}

/** Count of distinct valid launcher×missile pairs (sandbox fire options). */
export function launchComboCount(): number {
  return enumerateLaunchCombos().length;
}

/**
 * Approximate sandbox variety: each valid launcher×missile pair can be aimed
 * at any ocean aim point within range. Returned for HUD / picker copy.
 */
export function estimatedSandboxCombinations(): number {
  const combos = enumerateLaunchCombos();
  let n = 0;
  for (const c of combos) {
    const launcher = LAUNCHERS_BY_ID[c.launcherId];
    const type = MISSILE_TYPES_BY_ID[c.missileTypeId];
    if (!launcher || !type) continue;
    for (const aim of OCEAN_AIM_POINTS) {
      if (greatCircleKm(launcher.position, aim.position) <= type.maxRangeKm * 0.98) n++;
    }
  }
  return n;
}

export function blankScenario(t0Utc = new Date().toISOString()): Scenario {
  return {
    id: "blank",
    name: "Sandbox",
    t0Utc,
    launchers: [],
    missiles: [],
    impacts: [],
  };
}

export function withLaunch(scenario: Scenario, missile: Missile): Scenario {
  return { ...scenario, missiles: [...scenario.missiles, missile] };
}
