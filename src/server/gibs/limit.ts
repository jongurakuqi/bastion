/** Per-client rate limit and a global cap on concurrent GIBS fetches. */

const WINDOW_MS = 60_000;
const PER_CLIENT = 240;
const GLOBAL_CONCURRENCY = 4;

const hits = new Map<string, number[]>();
let active = 0;
const waiters: (() => void)[] = [];

export function allowClient(client: string, now = Date.now()): boolean {
  const recent = (hits.get(client) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_CLIENT) {
    hits.set(client, recent);
    return false;
  }
  recent.push(now);
  hits.set(client, recent);
  return true;
}

export async function withUpstreamSlot<T>(work: () => Promise<T>): Promise<T> {
  if (active >= GLOBAL_CONCURRENCY) {
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  active++;
  try {
    return await work();
  } finally {
    active--;
    waiters.shift()?.();
  }
}
