/** Bottom confirmation. One at a time. Undo stays for 5 seconds. Everything else leaves after 4. */

export const TOAST_MS = 4_000;
export const UNDO_MS = 5_000;

export type Clock = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};

export type ToastInput = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  ttlMs?: number;
};

export type ToastView = {
  id: number;
  message: string;
  actionLabel: string | null;
};

type Live = ToastView & { run: (() => void) | null; timer: unknown };

export type ToastController = {
  push(input: ToastInput): ToastView;
  act(): boolean;
  current(): ToastView | null;
  subscribe(listener: (view: ToastView | null) => void): () => void;
};

export function createToasts(clock: Clock): ToastController {
  let current: Live | null = null;
  let seq = 0;
  const listeners = new Set<(view: ToastView | null) => void>();
  const view = (): ToastView | null =>
    current ? { id: current.id, message: current.message, actionLabel: current.actionLabel } : null;
  const emit = () => {
    const next = view();
    listeners.forEach((listener) => listener(next));
  };

  return {
    push(input) {
      if (current) clock.clearTimeout(current.timer);
      const id = ++seq;
      const ttl = input.ttlMs ?? (input.onAction ? UNDO_MS : TOAST_MS);
      const timer = clock.setTimeout(() => {
        if (current?.id === id) {
          current = null;
          emit();
        }
      }, ttl);
      current = {
        id,
        message: input.message,
        actionLabel: input.actionLabel ?? (input.onAction ? "Undo" : null),
        run: input.onAction ?? null,
        timer,
      };
      emit();
      return view()!;
    },
    act() {
      if (!current?.run) return false;
      const run = current.run;
      clock.clearTimeout(current.timer);
      current = null;
      emit();
      run();
      return true;
    },
    current: () => view(),
    subscribe(listener) {
      listeners.add(listener);
      listener(view());
      return () => listeners.delete(listener);
    },
  };
}

export const browserClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (handle) => window.clearTimeout(handle as number),
};
