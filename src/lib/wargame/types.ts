/**
 * Wargame — shared types.
 *
 * All entity IDs are strings so they can be encoded into URLs/replays cleanly.
 * Positions are (lat, lng) with altitude in kilometres above mean sea level.
 *
 * Epistemic disclaimer for the whole subsystem: every performance number here
 * comes from open, unclassified sources (FAS Nuclear Notebook, SIPRI Yearbook,
 * IISS Military Balance, CBO/CRS reports). Nothing here is derived from RD/FRD
 * or any classified material.  This is a strategic-stability analytical tool,
 * not a targeting or planning tool.
 */

export type Nation =
  | "USA"
  | "RUS"
  | "CHN"
  | "GBR"
  | "FRA"
  | "IND"
  | "PAK"
  | "PRK"
  | "ISR";

export type LatLng = { lat: number; lng: number };

export type LatLngAlt = LatLng & { altKm: number };

export type EntityId = string;

/** Simulation-time in seconds relative to scenario t₀. */
export type SimTime = number;

export type MissilePhase = "prelaunch" | "boost" | "coast" | "terminal" | "impacted";

export type MissileClass =
  | "ICBM"
  | "SLBM"
  | "IRBM"
  | "MRBM"
  | "SRBM"
  | "GLCM"
  | "ALCM"
  | "SLCM";

export type LauncherKind =
  | "silo"
  | "mobile"
  | "ssbn_base"
  | "ssbn_patrol_zone"
  | "bomber_base"
  | "test_range";

export type MissileType = {
  id: string;
  name: string;
  nation: Nation;
  class: MissileClass;
  /** Maximum practical range (km), open-source. */
  maxRangeKm: number;
  /** Number of independently targetable warheads (MIRV/MRV/single). */
  warheads: number;
  /** Typical per-warhead yield in kilotons TNT-equivalent. */
  yieldKtPerWarhead: number;
  /** Time of flight at max range in seconds (open-source estimate). */
  maxFlightTimeSec: number;
  /** Peak altitude at max range in km (open-source estimate). */
  maxApogeeKm: number;
  /** Boost-phase duration in seconds. */
  boostSec: number;
  /** Fraction of flight allocated to terminal / re-entry phase. */
  terminalFrac: number;
};

export type Launcher = {
  id: EntityId;
  nation: Nation;
  name: string;
  kind: LauncherKind;
  position: LatLng;
  /** Which missile types this launcher can employ (references MissileType.id). */
  missiles: string[];
  /** Optional descriptor shown in inspector. */
  note?: string;
};

export type Missile = {
  id: EntityId;
  typeId: string;
  nation: Nation;
  launcherId: EntityId;
  origin: LatLng;
  target: LatLng;
  launchTime: SimTime;
  /** Time of flight in seconds (computed for this specific range). */
  flightTimeSec: number;
  /** Peak altitude in km (computed for this specific range). */
  apogeeKm: number;
  /** Precomputed great-circle path (lat/lng samples). */
  path: LatLng[];
  /** MIRV footprint offsets relative to target, in km east / km north. */
  mirvOffsets: Array<{ dxKm: number; dyKm: number }>;
  /** Set once the missile lands (or is intercepted). */
  outcome?: MissileOutcome;
};

export type MissileOutcome = {
  time: SimTime;
  kind: "impact" | "intercepted";
  /** Where each MIRV/RV landed. */
  impacts: LatLng[];
};

export type MissileSnapshot = {
  id: EntityId;
  typeId: string;
  nation: Nation;
  origin: LatLng;
  target: LatLng;
  position: LatLngAlt;
  headingDeg: number;
  phase: MissilePhase;
  progress: number; // 0..1
  speedKmS: number;
  timeToImpactSec: number;
  mirvSpread?: LatLng[];
};

export type ImpactMark = {
  id: EntityId;
  position: LatLng;
  time: SimTime;
  yieldKt: number;
  nation: Nation;
  missileTypeId: string;
};

/** A single scenario / world-state — everything the sim needs to run. */
export type Scenario = {
  id: string;
  name: string;
  t0Utc: string; // ISO timestamp for scenario t=0 (display only)
  launchers: Launcher[];
  missiles: Missile[];
  impacts: ImpactMark[];
};

export type TimeScale = 1 | 15 | 60 | 300 | 900 | 3600;

export const TIME_SCALE_LABELS: Record<TimeScale, string> = {
  1: "1×",
  15: "15×",
  60: "1 min/s",
  300: "5 min/s",
  900: "15 min/s",
  3600: "1 hr/s",
};

export const TIME_SCALES: TimeScale[] = [1, 15, 60, 300, 900, 3600];
