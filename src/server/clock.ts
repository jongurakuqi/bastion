type ClockState = { offsetMs: number };

const g = globalThis as typeof globalThis & { __bxClock?: ClockState };
const state: ClockState = (g.__bxClock ??= { offsetMs: 0 });

/** Single time source for the account system, so tests can move time without sleeping. */
export const clock = {
  now(): Date {
    return new Date(Date.now() + state.offsetMs);
  },
  advance(ms: number): void {
    state.offsetMs += ms;
  },
  reset(): void {
    state.offsetMs = 0;
  },
};
