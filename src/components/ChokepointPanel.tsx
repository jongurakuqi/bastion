"use client";

import { useEffect, useState } from "react";
import type { ChokepointAnalysis } from "@/lib/chokepoint-analyst";
import type { ChokepointReading, ChokepointStatus } from "@/lib/chokepoints";
import type { SupplyChainAssessment } from "@/lib/supply-chain-analyst";
import type { VesselPosition } from "@/lib/marinetraffic";

const STATUS_STYLE: Record<ChokepointStatus, { color: string; glow: string }> = {
  NORMAL: { color: "#34d399", glow: "rgba(52,211,153,0.45)" },
  WATCH: { color: "#fbbf24", glow: "rgba(251,191,36,0.45)" },
  ALERT: { color: "#f87171", glow: "rgba(248,113,113,0.55)" },
};

type DetailPayload = {
  reading: ChokepointReading;
  supplyChain: SupplyChainAssessment;
  analysis: ChokepointAnalysis | null;
  vessels: VesselPosition[];
  board: { brentToday: number | null; brentBaseline30: number | null; generatedAt: string };
};

type Props = {
  chokepointId: string | null;
  onClose: () => void;
  onOpenCorridorView?: () => void;
  embedded?: boolean;
};

export default function ChokepointPanel({ chokepointId, onClose, onOpenCorridorView, embedded = false }: Props) {
  const [data, setData] = useState<DetailPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!chokepointId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/chokepoints/${chokepointId}`)
      .then((r) => r.json())
      .then((payload: DetailPayload) => {
        if (!cancelled) {
          setData(payload);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chokepointId]);

  if (!chokepointId) return null;

  const cp = data?.reading;
  const sc = data?.supplyChain;
  const style = cp ? STATUS_STYLE[cp.status] : STATUS_STYLE.NORMAL;

  return (
    <div className={`flex h-full flex-col ${embedded ? "assessment-detail-content" : ""}`}>
      <div
        className={`border-b border-[var(--border)] ${embedded ? "px-4 py-3" : "px-5 py-4"}`}
        style={{
          borderColor: `${style.color}33`,
          background: `linear-gradient(180deg, ${style.color}10 0%, transparent 100%)`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="hud-label">Maritime chokepoint · corridor assessment</div>
          {!embedded && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chokepoint panel"
            className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border)] text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)]"
          >
            ✕
          </button>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${cp?.status === "ALERT" ? "pulse-dot" : ""}`}
            style={{ background: style.color, boxShadow: `0 0 10px ${style.glow}` }}
          />
          <h2 className="glow-text min-w-0 truncate text-xl font-semibold tracking-wide text-[var(--accent)] md:text-2xl">
            {cp?.name ?? chokepointId}
          </h2>
          {cp && (
            <span
              className="rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider"
              style={{ color: style.color, borderColor: `${style.color}55` }}
            >
              {cp.status}
            </span>
          )}
        </div>
        {sc?.isDisrupted && (
          <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)] opacity-90">
            {sc.disruptedNow}
          </p>
        )}
        {onOpenCorridorView && (
          <button
            type="button"
            onClick={onOpenCorridorView}
            className="mt-3 w-full rounded border border-[var(--border)] px-3 py-2 font-mono text-[10px] tracking-wider text-[var(--accent-dim)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
          >
            Open corridor map →
          </button>
        )}
      </div>

      <div className={`min-h-0 flex-1 overflow-y-auto ${embedded ? "px-4 py-3" : "px-5 py-4"}`}>
        {loading && !data && (
          <p className="hud-label text-[10px] opacity-60">Loading AIS + supply chain data…</p>
        )}

        {cp && (
          <>
            <MetricsGrid cp={cp} vesselCount={data?.vessels.length ?? 0} />

            {sc && (
              <section className="space-y-3">
                <div className="hud-label">Corridor assessment</div>
                <BriefBlock
                  n="1"
                  title="Is anything disrupted right now?"
                  body={sc.disruptedNow}
                  highlight={sc.isDisrupted}
                  color={style.color}
                />
                <BriefBlock n="2" title="Where, and why?" body={sc.whereAndWhy} color={style.color} />
                <BriefBlock n="3" title="Who gets hit?" body={sc.whoGetsHit} color={style.color} />
                <BriefBlock
                  n="4"
                  title="How bad vs normal, and trending?"
                  body={sc.severityAndTrend}
                  color={style.color}
                  meta={`${sc.severity.toUpperCase()} · ${sc.trend}`}
                />
                <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
                  <div className="hud-label mb-1 text-[9px]">Uncertainty</div>
                  <p className="text-[11px] leading-relaxed text-[var(--accent-dim)]">{sc.uncertainty}</p>
                  <div className="mt-1.5 font-mono text-[9px] text-[var(--accent-dim)] opacity-70">
                    Confidence {sc.dataConfidence}
                  </div>
                </div>
              </section>
            )}

            {data?.analysis && cp.status !== "NORMAL" && (
              <section className="mt-4 border-t border-[var(--border)] pt-3">
                <div className="hud-label mb-2">What&apos;s happening (detail)</div>
                <p className="text-sm leading-relaxed text-[var(--foreground)]">
                  {data.analysis.whatsHappening}
                </p>
              </section>
            )}

            {data && data.vessels.length > 0 && (
              <section className="mt-4">
                <div className="hud-label mb-2">
                  Ships in 50 km ({data.vessels.length})
                </div>
                <ul className="max-h-32 space-y-1 overflow-y-auto text-[10px] text-[var(--accent-dim)]">
                  {data.vessels.slice(0, 12).map((v) => (
                    <li key={v.id} className="flex justify-between gap-2 border-b border-[var(--border)] py-1">
                      <span className="truncate text-[var(--foreground)]">{v.name}</span>
                      <span className="shrink-0 font-mono">
                        {v.speedKn != null ? `${v.speedKn.toFixed(0)}kn` : "—"}
                        {v.anchored ? " ⚓" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {!cp.detail.vessels.available && (
              <p className="mt-3 text-[11px] text-[var(--accent-dim)]">
                Live ship tracking is not available — enable vessel data to see positions on the globe.
              </p>
            )}

            <section
              className="mt-4 rounded-lg border border-dashed px-3 py-3"
              style={{ borderColor: `${style.color}44` }}
              data-chokepoint-news-slot={cp.id}
            >
              <div className="flex items-center gap-2">
                <span className="hud-label text-[9px]" style={{ color: style.color }}>
                  CORRIDOR NEWS FEED
                </span>
                <span className="rounded bg-[var(--panel-solid)] px-1.5 py-0.5 font-mono text-[8px] text-[var(--accent-dim)]">
                  PLUG-IN
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--accent-dim)] opacity-80">
                Wire live headlines for <strong className="text-[var(--foreground)]">{cp.name}</strong>{" "}
                here (
                <code className="text-[10px]">data-chokepoint-news-slot=&quot;{cp.id}&quot;</code>
                ) for real cause context alongside AIS.
              </p>
              {cp.detail.matchedHeadlines.length > 0 && (
                <div className="mt-2 border-t border-[var(--border)] pt-2">
                  <div className="hud-label mb-1 text-[8px] opacity-60">RSS preview (interim)</div>
                  <ul className="space-y-1 text-[10px] text-[var(--foreground)]">
                    {cp.detail.matchedHeadlines.map((h) => (
                      <li key={h} className="opacity-85">
                        · {h}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function BriefBlock({
  n,
  title,
  body,
  color,
  highlight,
  meta,
}: {
  n: string;
  title: string;
  body: string;
  color: string;
  highlight?: boolean;
  meta?: string;
}) {
  return (
    <div
      className="rounded-lg border px-3 py-2.5"
      style={{
        borderColor: highlight ? `${color}66` : "var(--border)",
        background: highlight ? `${color}0d` : "var(--panel-solid)",
      }}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="font-mono text-[10px] font-semibold" style={{ color }}>
          {n}. {title}
        </div>
        {meta && (
          <span className="font-mono text-[9px] text-[var(--amber)]">{meta}</span>
        )}
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--foreground)]">{body}</p>
    </div>
  );
}

function MetricsGrid({ cp, vesselCount }: { cp: ChokepointReading; vesselCount: number }) {
  const ais = cp.detail.vessels.available;
  const rows = [
    {
      k: ais ? "AIS ships (50 km)" : "Traffic proxy",
      v: ais
        ? `${vesselCount} · ${cp.detail.vessels.anchoredCount} anchored`
        : `${cp.detail.trafficCount} ac · baseline ~${cp.detail.trafficBaselineMean}`,
    },
    {
      k: "Tankers / LNG",
      v: ais ? String(cp.detail.vessels.tankerCount) : `${cp.detail.newsMentions72h} news (72h)`,
    },
    ...(cp.metrics.oilZ !== null
      ? [{ k: "Brent z-score", v: cp.metrics.oilZ.toFixed(2) }]
      : []),
    { k: "Stress", v: String(cp.stress) },
  ];

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
      {rows.map((r) => (
        <div key={r.k} className="bg-[var(--panel-solid)] px-2.5 py-2">
          <div className="hud-label text-[8px]">{r.k}</div>
          <div className="font-mono text-[11px] text-[var(--amber)]">{r.v}</div>
        </div>
      ))}
    </div>
  );
}
