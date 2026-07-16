"use client";

import { memo } from "react";
import type { DailyBrief } from "@/lib/markets";
import MarketTicker from "@/components/MarketTicker";

type Props = {
  brief: DailyBrief | null;
  loading?: boolean;
};

function MarketsPanel({ brief, loading }: Props) {
  return (
    <div className="markets-panel">
      <p className="markets-panel-lead">
        Global macro snapshot — refreshed through the session.
      </p>
      {loading && !brief ? (
        <div className="hud-label py-6 text-center text-[var(--accent-dim)]">
          Loading markets…
        </div>
      ) : (
        <div className="markets-panel-grid">
          {brief?.quotes.map((q) => {
            const up =
              (q.unit === "%" ? q.change : q.changePct) != null &&
              (q.unit === "%" ? q.change! : q.changePct!) >= 0;
            const value =
              q.value == null
                ? "—"
                : q.unit === "%"
                  ? `${q.value.toFixed(2)}%`
                  : q.unit === "$"
                    ? q.value >= 1000
                      ? `$${Math.round(q.value).toLocaleString()}`
                      : `$${q.value.toFixed(2)}`
                    : q.value.toLocaleString(undefined, { maximumFractionDigits: 2 });
            const change =
              q.changePct != null
                ? `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`
                : null;
            return (
              <div key={q.key} className="markets-panel-card glass-panel">
                <div className="markets-panel-card-label">{q.label}</div>
                <div className="markets-panel-card-value">{value}</div>
                {q.available && change && (
                  <div
                    className="markets-panel-card-change"
                    style={{ color: up ? "#34d399" : "#f87171" }}
                  >
                    {up ? "▲" : "▼"} {change.replace("+", "").replace("-", "")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-3 hidden md:block">
        <MarketTicker embedded brief={brief} />
      </div>
    </div>
  );
}

export default memo(MarketsPanel);
