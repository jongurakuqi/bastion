/**
 * Undo instead of confirm. One pending action at a time: offering a new one
 * settles the previous (it stays done). The window closes after 10 seconds.
 */

export const UNDO_WINDOW_MS = 10_000;

export type Pending = { id: number; label: string; expiresAt: number };

export type Clock = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};

export type UndoController = {
  offer(label: string, undo: () => void | Promise<void>): Pending;
  /** Runs the pending undo if the window is still open. Returns true when it ran. */
  undo(): Promise<boolean>;
  dismiss(): void;
  pending(): Pending | null;
  subscribe(listener: () => void): () => void;
};

export function createUndo(clock: Clock, windowMs = UNDO_WINDOW_MS): UndoController {
  let current: (Pending & { run: () => void | Promise<void>; timer: unknown }) | null = null;
  let seq = 0;
  let view: Pending | null = null;
  const listeners = new Set<() => void>();
  const emit = () => {
    view = current ? { id: current.id, label: current.label, expiresAt: current.expiresAt } : null;
    listeners.forEach((l) => l());
  };
  const clear = () => {
    if (current) clock.clearTimeout(current.timer);
    current = null;
  };

  return {
    offer(label, run) {
      clear();
      const id = ++seq;
      const expiresAt = clock.now() + windowMs;
      const timer = clock.setTimeout(() => {
        if (current?.id === id) {
          current = null;
          emit();
        }
      }, windowMs);
      current = { id, label, expiresAt, run, timer };
      emit();
      return view!;
    },
    async undo() {
      if (!current || clock.now() >= current.expiresAt) {
        clear();
        emit();
        return false;
      }
      const run = current.run;
      clear();
      emit();
      await run();
      return true;
    },
    dismiss() {
      clear();
      emit();
    },
    pending: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const browserClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (h) => window.clearTimeout(h as number),
};
