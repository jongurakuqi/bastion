"use client";

import type { ChokepointId } from "@/lib/chokepoints";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";

type Props = {
  chokepointId: ChokepointId;
  open: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
};

export default function ChokepointViewPrompt({
  chokepointId,
  open,
  onConfirm,
  onDismiss,
}: Props) {
  if (!open) return null;

  const def = CHOKEPOINT_DEFS.find((c) => c.id === chokepointId);
  const name = def?.name ?? chokepointId;

  return (
    <>
      <div
        className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm"
        onClick={onDismiss}
        aria-hidden
      />
      <div
        role="dialog"
        aria-labelledby="corridor-prompt-title"
        className="panel fixed left-1/2 top-1/2 z-[56] w-[min(420px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border-strong)] p-5 shadow-2xl"
      >
        <div className="hud-label mb-2 text-[var(--accent)]">Corridor view</div>
        <h2
          id="corridor-prompt-title"
          className="font-mono text-base font-semibold text-[var(--foreground)]"
        >
          Open {name} in corridor view?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--accent-dim)]">
          Switch from the globe to a focused 50 km tactical map with live vessel traffic,
          type breakdown, and corridor crossings — like a command-center chokepoint display.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="rounded border border-[var(--accent)] bg-[var(--accent)]/15 px-4 py-2 font-mono text-xs font-semibold tracking-wide text-[var(--accent)] transition-colors hover:bg-[var(--accent)]/25"
          >
            Yes — open corridor view
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded border border-[var(--border)] px-4 py-2 font-mono text-xs text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
          >
            Stay on globe
          </button>
        </div>
      </div>
    </>
  );
}
