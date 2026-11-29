"use client";

import { useEffect, useRef } from "react";

import { SHORTCUTS } from "@/lib/ui/shortcuts";

type Props = { onClose: () => void };

/** The "?" overlay: every keyboard shortcut in one place. Esc or ? closes it. */
export default function ShortcutsOverlay({ onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.dataset.modal = "help";
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      delete document.body.dataset.modal;
    };
  }, [onClose]);

  return (
    <div className="keys-scrim" onClick={onClose}>
      <div
        ref={ref}
        className="keys-card"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="keys-head">
          <h2>Keyboard shortcuts</h2>
          <button type="button" className="holo-panel-btn" onClick={onClose} aria-label="Close shortcuts">
            Close
          </button>
        </header>
        <div className="keys-grid">
          {SHORTCUTS.map((g) => (
            <section key={g.title}>
              <h3>{g.title}</h3>
              <ul>
                {g.items.map((s) => (
                  <li key={s.label}>
                    <span className="keys-combo">
                      {s.keys.map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </span>
                    <span className="keys-label" title={s.label}>
                      {s.label}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
