/** In-process counters for the development live-data panel. */

export type GibsStats = {
  hits: number;
  misses: number;
  upstreamErrors: number;
  staleServes: number;
  rejected: number;
  upstreamMsTotal: number;
  upstreamCount: number;
  lastError: string | null;
};

const stats: GibsStats = {
  hits: 0,
  misses: 0,
  upstreamErrors: 0,
  staleServes: 0,
  rejected: 0,
  upstreamMsTotal: 0,
  upstreamCount: 0,
  lastError: null,
};

export function gibsStats(): GibsStats & { hitRate: number; meanUpstreamMs: number } {
  const total = stats.hits + stats.misses;
  return {
    ...stats,
    hitRate: total === 0 ? 0 : stats.hits / total,
    meanUpstreamMs: stats.upstreamCount === 0 ? 0 : stats.upstreamMsTotal / stats.upstreamCount,
  };
}

export function noteHit() {
  stats.hits++;
}

export function noteMiss() {
  stats.misses++;
}

export function noteReject() {
  stats.rejected++;
}

export function noteStale() {
  stats.staleServes++;
}

export function noteUpstream(ms: number, error: string | null) {
  stats.upstreamCount++;
  stats.upstreamMsTotal += ms;
  if (error) {
    stats.upstreamErrors++;
    stats.lastError = error;
  }
}
