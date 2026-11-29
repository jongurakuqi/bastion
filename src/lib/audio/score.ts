/**
 * The operator score.
 *
 * The bed is ISAo's Epic Cinematic Battlefield Theme (file status-quo.mp3,
 * OGA-BY 3.0, https://opengameart.org/content/epic-cinematic-battlefield-theme).
 * Critical Moment (critical-moment.wav) is the voice in front while infections
 * are climbing, and it stays there until the surge is over. Eye of the Storm
 * only colours a high, steady outbreak, and it ducks during a surge so the
 * tracks do not stack.
 *
 * Heard level is the music group (0.2). Off until the operator turns it on.
 */

import { bindScore, getSoundEngine } from "../dashboard/sound";

export const SCORE_CREDIT =
  "Epic Cinematic Battlefield Theme by ISAo, OGA-BY 3.0. https://opengameart.org/content/epic-cinematic-battlefield-theme";

const STORM_START = 0.02;
const STORM_FULL = 0.1;
/** Share gained per day that counts as a new surge. */
const SURGE_PER_DAY = 0.0015;
/** Once a base exists, this daily growth rate is also a surge. */
const SURGE_RELATIVE = 0.2;
const SURGE_BASE = 0.001;
/** Stay up while infections are still climbing, so the theme does not flicker. */
const SURGE_HOLD = 0.0003;
const WINDOW_DAYS = 1;
const LEAVE_MS = 500;

export type SurgeMark = {
  share: number;
  day: number;
  perDay: number;
  surging: boolean;
  ready: boolean;
};

export const EMPTY_SURGE: SurgeMark = { share: 0, day: 0, perDay: 0, surging: false, ready: false };

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Bed, storm, and critical gains, each 0 to 1, before the quiet music group.
 * During a surge Critical Moment is the voice in front.
 */
export function mixFor(share: number, surging = false): { bed: number; storm: number; critical: number } {
  const stormIn = smooth(STORM_START, STORM_FULL, clamp01(share));
  if (surging) return { bed: 0.12, storm: stormIn * 0.1, critical: 1 };
  return { bed: 1 - stormIn * 0.7, storm: stormIn * 0.85, critical: 0 };
}

/** Advance the surge window. A day that does not move keeps the current answer. */
export function stepSurge(mark: SurgeMark, share: number, day: number): SurgeMark {
  const s = clamp01(share);
  const d = Number.isFinite(day) ? day : mark.day;
  if (!mark.ready || d < mark.day - 1e-6) return { share: s, day: d, perDay: 0, surging: false, ready: true };
  const elapsed = d - mark.day;
  if (elapsed < WINDOW_DAYS) return mark;
  const rise = s - mark.share;
  const perDay = elapsed > 0 && rise > 0 ? rise / elapsed : 0;
  const relative = mark.share >= SURGE_BASE && rise > 0 ? rise / mark.share / elapsed : 0;
  const rising = perDay >= SURGE_PER_DAY || relative >= SURGE_RELATIVE;
  const still = mark.surging && perDay >= SURGE_HOLD;
  return { share: s, day: d, perDay, surging: rising || still, ready: true };
}

const BED_URL = "/audio/status-quo.mp3";
const STORM_URL = "/audio/eye-of-the-storm.mp3";
const CRITICAL_URL = "/audio/critical-moment.wav";

let registered = false;
let holders = 0;
let releaseTimer = 0;
let stopTimer = 0;
let parked = false;
let shareNow = 0;
let surge: SurgeMark = EMPTY_SURGE;
let bed: HTMLAudioElement | null = null;
let storm: HTMLAudioElement | null = null;
let critical: HTMLAudioElement | null = null;

function track(url: string, loop: boolean): HTMLAudioElement {
  const audio = new Audio(url);
  audio.loop = loop;
  audio.preload = "auto";
  return audio;
}

function hear(audio: HTMLAudioElement | null, gain: number) {
  if (!audio) return;
  if (gain > 0.02) {
    if (audio.paused) void audio.play().catch(() => undefined);
  } else if (!audio.paused) audio.pause();
}

function applyMix() {
  const mix = mixFor(shareNow, surge.surging);
  getSoundEngine().setLayerMix("bed", mix.bed);
  getSoundEngine().setLayerMix("tension", mix.storm);
  getSoundEngine().setLayerMix("pulse", mix.critical);
}

function sync() {
  const on = holders > 0 && getSoundEngine().state().enabled;
  if (!bed || !storm || !critical) return;
  if (on) {
    parked = false;
    window.clearTimeout(stopTimer);
    stopTimer = 0;
    const mix = mixFor(shareNow, surge.surging);
    hear(bed, mix.bed);
    hear(storm, mix.storm);
    hear(critical, mix.critical);
    return;
  }
  if (parked || stopTimer) return;
  stopTimer = window.setTimeout(() => {
    stopTimer = 0;
    if (holders > 0 && getSoundEngine().state().enabled) return;
    bed?.pause();
    storm?.pause();
    critical?.pause();
    parked = true;
  }, 700);
}

function register() {
  if (registered || typeof window === "undefined") return;
  registered = true;
  bed = track(BED_URL, true);
  storm = track(STORM_URL, true);
  critical = track(CRITICAL_URL, true);
  bindScore((attach) => {
    if (!bed || !storm || !critical) return;
    attach("bed", bed);
    attach("tension", storm);
    attach("pulse", critical);
  });
  getSoundEngine().subscribe(sync);
}

/** Keep the score alive while a dashboard or console is on screen. */
export function holdScore(): () => void {
  register();
  holders += 1;
  window.clearTimeout(releaseTimer);
  sync();
  return () => {
    holders = Math.max(0, holders - 1);
    window.clearTimeout(releaseTimer);
    releaseTimer = window.setTimeout(() => {
      if (holders === 0) sync();
    }, LEAVE_MS);
  };
}

/** Infection share is infectious people over the scenario population. */
export function infectionShare(infectious: number, population: number): number {
  if (!(population > 0) || !Number.isFinite(infectious)) return 0;
  return clamp01(infectious / population);
}

/** Latest infectious share and the sim day. The theme follows a surge until it ends. */
export function setScorePressure(share: number, day: number): void {
  shareNow = clamp01(share);
  surge = stepSurge(surge, shareNow, day);
  applyMix();
  sync();
}
