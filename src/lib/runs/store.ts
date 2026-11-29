/**
 * Runs store: saved scenarios, recent runs and the run to resume.
 *
 * Local-first behind one interface, so a server-backed store can replace it
 * without touching the dashboard. Reads are synchronous from a cached snapshot
 * (for useSyncExternalStore); writes are async.
 */

export type RunRecord = {
  runId: string;
  scenarioId: string;
  scenarioVersion: number;
  /** Display seed, eight hex digits as "4F2A-91C0". */
  seed: string;
  day: number;
  totalDays: number;
  /** ISO time of the last save. */
  savedAt: string;
  finished: boolean;
};

export type SavedEntry = { scenarioId: string; savedAt: string };

export type RunsSnapshot = {
  /** Newest first. */
  saved: readonly SavedEntry[];
  /** One entry per scenario, newest first. */
  recent: readonly RunRecord[];
  /** Latest unfinished run, if any. */
  resume: RunRecord | null;
  /** False when storage is unavailable and data only lives for this tab. */
  persistent: boolean;
};

export interface RunsStore {
  snapshot(): RunsSnapshot;
  subscribe(listener: () => void): () => void;
  /** Re-read storage (another tab may have written). */
  reload(): void;
  isSaved(scenarioId: string): boolean;
  save(scenarioId: string): Promise<void>;
  /** Removes and returns the entry so the caller can offer undo. */
  unsave(scenarioId: string): Promise<SavedEntry | null>;
  restoreSaved(entry: SavedEntry): Promise<void>;
  startRun(input: { scenarioId: string; scenarioVersion: number; totalDays: number; seed?: string }): Promise<RunRecord>;
  updateRun(runId: string, patch: Partial<Pick<RunRecord, "day" | "finished">>): Promise<RunRecord | null>;
}

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export const RUNS_STORAGE_KEY = "bastion.runs.v1";
const MAX_RUNS = 50;
const MAX_RECENT = 20;

type Persisted = { v: 1; saved: SavedEntry[]; runs: RunRecord[] };

const EMPTY: Persisted = { v: 1, saved: [], runs: [] };

function isRun(x: unknown): x is RunRecord {
  const r = x as RunRecord;
  return (
    !!r &&
    typeof r.runId === "string" &&
    typeof r.scenarioId === "string" &&
    typeof r.seed === "string" &&
    typeof r.day === "number" &&
    typeof r.totalDays === "number" &&
    typeof r.savedAt === "string" &&
    typeof r.finished === "boolean"
  );
}

function isSavedEntry(x: unknown): x is SavedEntry {
  const s = x as SavedEntry;
  return !!s && typeof s.scenarioId === "string" && typeof s.savedAt === "string";
}

export function parsePersisted(raw: string | null): Persisted {
  if (!raw) return { ...EMPTY, saved: [], runs: [] };
  try {
    const data = JSON.parse(raw) as Partial<Persisted>;
    if (data?.v !== 1) return { ...EMPTY, saved: [], runs: [] };
    return {
      v: 1,
      saved: Array.isArray(data.saved) ? data.saved.filter(isSavedEntry) : [],
      runs: Array.isArray(data.runs) ? data.runs.filter(isRun) : [],
    };
  } catch {
    return { ...EMPTY, saved: [], runs: [] };
  }
}

/** "4F2A-91C0" from eight random hex digits. */
export function formatSeed(n: number): string {
  const hex = (n >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

export function isSeed(s: string): boolean {
  return /^[0-9A-F]{4}-[0-9A-F]{4}$/.test(s);
}

function byNewest<T extends { savedAt: string }>(a: T, b: T): number {
  return b.savedAt.localeCompare(a.savedAt);
}

export function deriveSnapshot(data: Persisted, persistent: boolean): RunsSnapshot {
  const saved = [...data.saved].sort(byNewest);
  const runs = [...data.runs].sort(byNewest);
  const seen = new Set<string>();
  const recent: RunRecord[] = [];
  for (const r of runs) {
    if (seen.has(r.scenarioId)) continue;
    seen.add(r.scenarioId);
    recent.push(r);
    if (recent.length >= MAX_RECENT) break;
  }
  return { saved, recent, resume: runs.find((r) => !r.finished) ?? null, persistent };
}

export type LocalStoreOptions = {
  storage: StorageLike | null;
  now?: () => Date;
  random?: () => number;
};

export function createLocalRunsStore({ storage, now = () => new Date(), random = Math.random }: LocalStoreOptions): RunsStore {
  let persistent = !!storage;
  let data: Persisted = { ...EMPTY, saved: [], runs: [] };
  let snap: RunsSnapshot = deriveSnapshot(data, persistent);
  const listeners = new Set<() => void>();

  const read = () => {
    try {
      data = parsePersisted(storage ? storage.getItem(RUNS_STORAGE_KEY) : null);
    } catch {
      persistent = false;
    }
  };

  const commit = () => {
    data.runs = [...data.runs].sort(byNewest).slice(0, MAX_RUNS);
    if (storage && persistent) {
      try {
        storage.setItem(RUNS_STORAGE_KEY, JSON.stringify(data));
      } catch {
        persistent = false;
      }
    }
    snap = deriveSnapshot(data, persistent);
    listeners.forEach((l) => l());
  };

  const stamp = () => now().toISOString();
  const randomSeed = () => formatSeed(Math.floor(random() * 0x100000000));

  read();
  snap = deriveSnapshot(data, persistent);

  return {
    snapshot: () => snap,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload() {
      read();
      snap = deriveSnapshot(data, persistent);
      listeners.forEach((l) => l());
    },
    isSaved: (id) => data.saved.some((s) => s.scenarioId === id),
    async save(scenarioId) {
      if (data.saved.some((s) => s.scenarioId === scenarioId)) return;
      data.saved = [...data.saved, { scenarioId, savedAt: stamp() }];
      commit();
    },
    async unsave(scenarioId) {
      const entry = data.saved.find((s) => s.scenarioId === scenarioId) ?? null;
      if (!entry) return null;
      data.saved = data.saved.filter((s) => s.scenarioId !== scenarioId);
      commit();
      return entry;
    },
    async restoreSaved(entry) {
      if (data.saved.some((s) => s.scenarioId === entry.scenarioId)) return;
      data.saved = [...data.saved, entry];
      commit();
    },
    async startRun({ scenarioId, scenarioVersion, totalDays, seed }) {
      const run: RunRecord = {
        runId: `${scenarioId}:${stamp()}:${Math.floor(random() * 1e9).toString(36)}`,
        scenarioId,
        scenarioVersion,
        seed: seed && isSeed(seed) ? seed : randomSeed(),
        day: 0,
        totalDays,
        savedAt: stamp(),
        finished: false,
      };
      data.runs = [run, ...data.runs];
      commit();
      return run;
    },
    async updateRun(runId, patch) {
      const i = data.runs.findIndex((r) => r.runId === runId);
      if (i < 0) return null;
      const next = { ...data.runs[i]!, ...patch, savedAt: stamp() };
      data.runs = data.runs.map((r, k) => (k === i ? next : r));
      commit();
      return next;
    },
  };
}

/** Browser singleton. Falls back to memory when localStorage is blocked. */
let browserStore: RunsStore | null = null;
export function getRunsStore(): RunsStore {
  if (browserStore) return browserStore;
  let storage: StorageLike | null = null;
  try {
    storage = typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    storage = null;
  }
  browserStore = createLocalRunsStore({ storage });
  return browserStore;
}
