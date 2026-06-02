"use client";

import { useEffect, useState } from "react";
import type { WorldBrief } from "@/lib/news";

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function NewsPanel({ onClose }: { onClose?: () => void }) {
  const [brief, setBrief] = useState<WorldBrief | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/news")
        .then((r) => r.json())
        .then((j) => {
          if (cancelled) return;
          if (j.error || !j.items) setError(true);
          else setBrief(j);
        })
        .catch(() => !cancelled && setError(true))
        .finally(() => !cancelled && setLoading(false));
    };
    load();
    const id = setInterval(load, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
        <div>
          <h2 className="glow-text text-lg font-semibold tracking-wide text-[var(--accent)]">
            Stellar Daily
          </h2>
          <div className="hud-label mt-1">
            {brief?.mode === "economist"
              ? "The Economist · World in Brief"
              : brief?.economistConfigured
              ? "The Economist API · retrying…"
              : "The Economist · World in Brief (add API credentials)"}
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close Stellar Daily"
            className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border)] text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)]"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && !brief && (
          <div className="hud-label pulse-dot py-8 text-center">◍ Loading Stellar Daily…</div>
        )}

        {error && !brief && (
          <div className="rounded border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
            Stellar Daily unavailable right now.
          </div>
        )}

        {brief && (
          <ol className="flex flex-col gap-4">
            {brief.items.map((item, i) => (
              <li key={`${item.url}-${i}`}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded border border-[var(--border)] bg-[var(--panel-solid)] px-4 py-3 transition-colors hover:border-[var(--border-strong)] hover:bg-white/[0.03]"
                >
                  <div className="flex gap-3">
                    <span className="mt-0.5 shrink-0 font-mono text-xs text-[var(--accent-dim)]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      {item.headline && (
                        <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-[var(--accent)]">
                          {item.headline}
                        </p>
                      )}
                      <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
                        {item.body}
                      </p>
                      <div className="hud-label mt-2 text-[var(--accent-dim)]">
                        Source: {item.source}
                        {item.publishedAt ? ` · ${fmtDate(item.publishedAt)}` : ""}
                      </div>
                    </div>
                  </div>
                </a>
              </li>
            ))}
          </ol>
        )}

        {brief && (
          <div className="hud-label pt-4 text-[var(--accent-dim)]">
            {brief.mode === "economist"
              ? "Powered by The Economist World in Brief API · developer.economist.com"
              : brief.economistConfigured
              ? "Economist credentials set but feed unavailable — showing RSS fallback"
              : "RSS fallback · set ECONOMIST_CLIENT_ID + ECONOMIST_CLIENT_SECRET (see developer.economist.com/docs)"}
          </div>
        )}
      </div>
    </div>
  );
}
