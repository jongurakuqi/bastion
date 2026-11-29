/**
 * Sound engine (Web Audio).
 *
 * Graph: layer gain -> group gain (music | interface | alerts) -> master -> destination.
 * Off by default. The AudioContext is created on the first enable(), which must
 * come from a user gesture (key M or a click). Levels persist per device; the
 * on/off state does not, so every visit starts silent.
 *
 * The score binds its tracks on the first enable. Music stays low so it can sit
 * under the work instead of competing with it.
 */

export type SoundGroup = "music" | "interface" | "alerts";
export const SOUND_GROUPS: readonly SoundGroup[] = ["music", "interface", "alerts"];

/** The layered score: each layer fades independently with game tension. */
export const MUSIC_LAYERS = ["bed", "pulse", "tension"] as const;
export type MusicLayer = (typeof MUSIC_LAYERS)[number];

export type Levels = Record<SoundGroup, number>;
export const DEFAULT_LEVELS: Levels = { music: 0.2, interface: 0.5, alerts: 0.8 };
export const SOUND_STORAGE_KEY = "bastion.sound.v1";
const RAMP_S = 0.08;
const MASTER_IN_S = 0.9;
const MASTER_OUT_S = 0.28;

export type AudioParamLike = { value: number; setTargetAtTime(v: number, t: number, timeConstant: number): unknown };
export type AudioNodeLike = { connect(node: AudioNodeLike): unknown; disconnect?(): void };
export type GainLike = AudioNodeLike & { gain: AudioParamLike };
export type AudioContextLike = {
  readonly currentTime: number;
  readonly destination: AudioNodeLike;
  readonly state: string;
  createGain(): GainLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
};

export type SoundState = { enabled: boolean; levels: Levels; ready: boolean };

export type SoundEngine = {
  state(): SoundState;
  subscribe(listener: () => void): () => void;
  /** Call from a user gesture only. */
  enable(): Promise<void>;
  disable(): Promise<void>;
  toggle(): Promise<void>;
  setLevel(group: SoundGroup, value: number): void;
  setLayerMix(layer: MusicLayer, value: number): void;
  /** Connects a source node into a music layer. */
  attach(layer: MusicLayer, source: AudioNodeLike): boolean;
};

let scoreBinder: ((attach: (layer: MusicLayer, audio: HTMLAudioElement) => void) => void) | null = null;

/** Runs once, on the first enable, so a track can join the graph from a user gesture. */
export function bindScore(fn: (attach: (layer: MusicLayer, audio: HTMLAudioElement) => void) => void): void {
  scoreBinder = fn;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

export function readLevels(storage: StorageLike | null): Levels {
  try {
    const raw = storage?.getItem(SOUND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LEVELS };
    const data = JSON.parse(raw) as Partial<Levels>;
    const out = { ...DEFAULT_LEVELS };
    for (const g of SOUND_GROUPS) if (typeof data[g] === "number") out[g] = clamp01(data[g]!);
    return out;
  } catch {
    return { ...DEFAULT_LEVELS };
  }
}

type Graph = {
  ctx: AudioContextLike;
  master: GainLike;
  groups: Record<SoundGroup, GainLike>;
  layers: Record<MusicLayer, GainLike>;
};

export function createSoundEngine(opts: { createContext: () => AudioContextLike | null; storage: StorageLike | null }): SoundEngine {
  let levels = readLevels(opts.storage);
  let enabled = false;
  let graph: Graph | null = null;
  let snap: SoundState = { enabled, levels, ready: false };
  const layerMix: Record<MusicLayer, number> = { bed: 1, pulse: 0, tension: 0 };
  const listeners = new Set<() => void>();
  let scoreBound = false;
  const emit = () => {
    snap = { enabled, levels, ready: !!graph };
    listeners.forEach((l) => l());
  };
  const ramp = (p: AudioParamLike, v: number, tau = RAMP_S) => {
    if (!graph) return;
    p.setTargetAtTime(v, graph.ctx.currentTime, tau);
  };
  const bindTracks = () => {
    if (scoreBound || !graph || !scoreBinder) return;
    scoreBound = true;
    const ctx = graph.ctx as unknown as AudioContext;
    scoreBinder((layer, audio) => {
      const node = ctx.createMediaElementSource(audio);
      node.connect(graph!.layers[layer] as unknown as AudioNode);
    });
  };

  const build = (): Graph | null => {
    const ctx = opts.createContext();
    if (!ctx) return null;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const groups = {} as Record<SoundGroup, GainLike>;
    for (const g of SOUND_GROUPS) {
      const node = ctx.createGain();
      node.gain.value = levels[g];
      node.connect(master);
      groups[g] = node;
    }
    const layers = {} as Record<MusicLayer, GainLike>;
    for (const l of MUSIC_LAYERS) {
      const node = ctx.createGain();
      node.gain.value = layerMix[l];
      node.connect(groups.music);
      layers[l] = node;
    }
    return { ctx, master, groups, layers };
  };

  const engine: SoundEngine = {
    state: () => snap,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async enable() {
      if (!graph) graph = build();
      if (!graph) return;
      bindTracks();
      enabled = true;
      const resumePromise = graph.ctx.state !== "running" ? graph.ctx.resume() : Promise.resolve();
      emit();
      ramp(graph.master.gain, 1, MASTER_IN_S);
      await resumePromise;
    },
    async disable() {
      enabled = false;
      emit();
      if (!graph) return;
      ramp(graph.master.gain, 0, MASTER_OUT_S);
    },
    async toggle() {
      await (enabled ? engine.disable() : engine.enable());
    },
    setLevel(group, value) {
      levels = { ...levels, [group]: clamp01(value) };
      try {
        opts.storage?.setItem(SOUND_STORAGE_KEY, JSON.stringify(levels));
      } catch {
        // Storage blocked: the level still applies for this visit.
      }
      if (graph) ramp(graph.groups[group].gain, levels[group]);
      emit();
    },
    setLayerMix(layer, value) {
      const next = clamp01(value);
      if (Math.abs(layerMix[layer] - next) < 0.001) return;
      layerMix[layer] = next;
      if (graph) ramp(graph.layers[layer].gain, next);
    },
    attach(layer, source) {
      if (!graph) return false;
      source.connect(graph.layers[layer]);
      return true;
    },
  };
  return engine;
}

let browserEngine: SoundEngine | null = null;
export function getSoundEngine(): SoundEngine {
  if (browserEngine) return browserEngine;
  let storage: StorageLike | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  browserEngine = createSoundEngine({
    storage,
    createContext: () => {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      return Ctor ? (new Ctor() as unknown as AudioContextLike) : null;
    },
  });
  return browserEngine;
}
