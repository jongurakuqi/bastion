"use client";

import { useEffect, useState } from "react";
import type { DailyBrief, MarketQuote } from "@/lib/markets";

function fmtValue(q: MarketQuote): string {
  if (q.value === null) return "—";
  if (q.unit === "%") return `${q.value.toFixed(2)}%`;
  if (q.unit === "$") {
    return q.value >= 1000
      ? `$${Math.round(q.value).toLocaleString()}`
      : `$${q.value.toFixed(2)}`;
  }
  return q.value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function fmtChange(q: MarketQuote): string | null {
  if (q.change === null) return null;
  if (q.unit === "%") {
    const bps = q.change * 100;
    return `${bps >= 0 ? "+" : ""}${bps.toFixed(1)} bps`;
  }
  if (q.changePct === null) return null;
  return `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`;
}

function isUp(q: MarketQuote): boolean {
  const basis = q.unit === "%" ? q.change : q.changePct;
  return (basis ?? 0) >= 0;
}

export default function MarketTicker() {
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/markets")
        .then((r) => r.json())
        .then((j) => {
          if (cancelled || j.error) return;
          setBrief(j);
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoading(false));
    };
    load();
    // Re-pull periodically so the strip stays fresh during a session.
    const id = setInterval(load, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const asOf = brief?.quotes.find((q) => q.asOf)?.asOf ?? null;

  return (
    <div className="flex h-9 items-center gap-0 overflow-x-auto whitespace-nowrap border-b border-[var(--border)] bg-[var(--panel)] px-3 backdrop-blur md:px-6">
      <span className="mr-3 hidden shrink-0 items-center gap-1.5 sm:flex">
        <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
        <span className="hud-label">Markets Daily</span>
      </span>

      {loading && !brief && (
        <span className="hud-label text-[var(--accent-dim)]">Loading market data…</span>
      )}

      {brief?.quotes.map((q) => {
        const change = fmtChange(q);
        const up = isUp(q);
        return (
          <div
            key={q.key}
            className="flex shrink-0 items-baseline gap-1.5 border-l border-[var(--border)] px-3 first:border-l-0 sm:first:border-l"
          >
            <span className="text-[10px] uppercase tracking-wider text-[var(--accent-dim)]">
              {q.label}
            </span>
            <span className="font-mono text-xs text-[var(--foreground)]">{fmtValue(q)}</span>
            {q.available && change ? (
              <span
                className="font-mono text-[10px]"
                style={{ color: up ? "#34d399" : "#f87171" }}
              >
                {up ? "▲" : "▼"} {change.replace("+", "").replace("-", "")}
              </span>
            ) : (
              <span className="text-[10px] text-[var(--accent-dim)]">·</span>
            )}
          </div>
        );
      })}

      {brief && (
        <span className="ml-3 shrink-0 pl-3 text-[10px] text-[var(--accent-dim)]">
          Source: Yahoo Finance{asOf ? ` · as of ${asOf}` : ""}
        </span>
      )}
    </div>
  );
}
