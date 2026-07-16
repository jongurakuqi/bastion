"use client";

import { useEffect, useState } from "react";
import type { Country, MapNode } from "@/lib/countries";
import type { CountrySnapshot, IndicatorKey, SeriesPoint } from "@/lib/worldbank";
import type { PolicyRates } from "@/lib/policyrates";
import type { OilData } from "@/lib/oil";
import type { PopulationData } from "@/lib/population";
import type { Governance } from "@/lib/governance";
import type { TradeProfile } from "@/lib/trade";
import { fmtTradeUsd } from "@/lib/trade";
import type { Analysis } from "@/lib/analyst";
import type { NaturalResources } from "@/lib/natural-resources";
import type { NumbeoCostOfLiving } from "@/lib/numbeo";
import type { EconomistNewsBlocks } from "@/lib/economist";
import type { CountryProfile } from "@/lib/country-profile";

type CorePayload = {
  country: Country;
  snapshot: CountrySnapshot;
  rates: PolicyRates;
  oil: OilData;
  population: PopulationData;
  governance: Governance;
  naturalResources: NaturalResources;
  numbeo: NumbeoCostOfLiving;
  profile: CountryProfile;
  trade: TradeProfile;
};

type EnrichPayload = {
  country: Country;
  trade: TradeProfile;
  economist: EconomistNewsBlocks;
  analysis: Analysis;
};

type Payload = CorePayload & {
  trade: TradeProfile;
  economist: EconomistNewsBlocks;
  analysis: Analysis | null;
  refreshedAt?: string;
};

const MACRO_REFRESH_MS = 60_000;

const METRICS: { key: IndicatorKey; label: string; suffix: string }[] = [
  { key: "gdpGrowth", label: "GDP Growth", suffix: "%" },
  { key: "inflation", label: "Inflation (CPI)", suffix: "%" },
  { key: "unemployment", label: "Unemployment", suffix: "%" },
  { key: "gdpPerCapita", label: "GDP / Capita", suffix: " $" },
  { key: "govDebt", label: "Gov Debt / GDP", suffix: "%" },
  { key: "realInterest", label: "Real Interest", suffix: "%" },
  { key: "currentAccount", label: "Current Account", suffix: "%" },
  { key: "exports", label: "Exports / GDP", suffix: "%" },
  { key: "fdi", label: "FDI Inflows", suffix: "%" },
  { key: "lifeExpectancy", label: "Life Expectancy", suffix: " yr" },
];

const outlookColor: Record<string, string> = {
  EXPANSION: "#5eead4",
  STABLE: "#7dd3fc",
  SLOWDOWN: "#fbbf24",
  STRESS: "#f87171",
};

function Sparkline({ data }: { data: SeriesPoint[] }) {
  const pts = data.filter((p) => p.value !== null) as { year: number; value: number }[];
  if (pts.length < 2) return <div className="h-7 w-16 shrink-0" />;
  const xs = pts.map((p) => p.year);
  const ys = pts.map((p) => p.value);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = 64;
  const h = 28;
  const nx = (x: number) => ((x - minX) / (maxX - minX || 1)) * w;
  const ny = (y: number) => h - ((y - minY) / (maxY - minY || 1)) * h;
  const d = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${nx(p.year).toFixed(1)},${ny(p.value).toFixed(1)}`)
    .join(" ");
  const up = ys[ys.length - 1] >= ys[0];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0" aria-hidden>
      <path d={d} fill="none" stroke={up ? "#5eead4" : "#f87171"} strokeWidth={1.5} />
      <circle cx={nx(xs[xs.length - 1])} cy={ny(ys[ys.length - 1])} r={2} fill={up ? "#5eead4" : "#f87171"} />
    </svg>
  );
}

function MacroMetricRow({
  label,
  suffix,
  value,
  series,
}: {
  label: string;
  suffix: string;
  value: number | null;
  series: SeriesPoint[];
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4rem_4.75rem] items-center gap-x-2 gap-y-0.5 bg-[var(--panel-solid)] px-3 py-2.5">
      <span className="text-xs leading-snug text-[var(--accent-dim)]">{label}</span>
      <Sparkline data={series} />
      <span className="font-mono text-sm tabular-nums text-right text-[var(--foreground)]">
        {fmtVal(value, suffix)}
      </span>
    </div>
  );
}

function TradeStat({
  label,
  value,
  sub,
  accent,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub?: string | number | null;
  accent?: boolean;
  tone?: "neutral" | "positive" | "negative";
}) {
  const valueColor =
    tone === "positive"
      ? "text-[var(--accent)]"
      : tone === "negative"
        ? "text-[var(--danger)]"
        : accent
          ? "text-[var(--accent)]"
          : "text-[var(--foreground)]";
  return (
    <div className="min-w-0 rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wide text-[var(--accent-dim)]">
        {label}
      </div>
      <div className={`mt-1 truncate font-mono text-sm tabular-nums ${valueColor}`}>{value}</div>
      {sub != null && sub !== "" ? (
        <div className="hud-label mt-0.5">{sub}</div>
      ) : null}
    </div>
  );
}

function fmtVal(v: number | null, suffix: string) {
  if (v === null) return "—";
  if (suffix === " $") return `${Math.round(v).toLocaleString()}$`;
  if (suffix === " yr") return `${v.toFixed(1)} yr`;
  return `${v.toFixed(1)}${suffix}`;
}

function RateChip({ label, value, date }: { label: string; value: number | null; date?: string }) {
  return (
    <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-dim)]">{label}</span>
        <span className="font-mono text-sm text-[var(--foreground)]">
          {value === null ? "—" : `${value.toFixed(2)}%`}
        </span>
      </div>
      {date ? <div className="hud-label mt-0.5">{date}</div> : null}
    </div>
  );
}

function tradeFromSnapshot(snapshot: CountrySnapshot): TradeProfile {
  const exportsUsd = snapshot.latest.exportsUsd;
  const importsUsd = snapshot.latest.importsUsd;
  const year =
    snapshot.series.exportsUsd.filter((p) => p.value !== null).at(-1)?.year ??
    snapshot.series.importsUsd.filter((p) => p.value !== null).at(-1)?.year ??
    null;
  return {
    exportsUsd,
    importsUsd,
    year,
    topPartners: [],
    source: "World Bank · UN Comtrade",
    available: exportsUsd !== null || importsUsd !== null,
  };
}

function mergeTrade(snapshot: CountrySnapshot, trade?: TradeProfile | null): TradeProfile {
  const fallback = tradeFromSnapshot(snapshot);
  if (!trade) return fallback;
  return {
    ...trade,
    exportsUsd: trade.exportsUsd ?? fallback.exportsUsd,
    importsUsd: trade.importsUsd ?? fallback.importsUsd,
    year: trade.year ?? fallback.year,
    available:
      trade.available ||
      fallback.available ||
      trade.topPartners.length > 0,
  };
}

function macroStubPayload(macro: {
  country: Country;
  snapshot: CountrySnapshot;
  rates: PolicyRates;
  analysis?: Analysis | null;
  trade?: TradeProfile;
}): Payload {
  return {
    country: macro.country,
    snapshot: macro.snapshot,
    rates: macro.rates,
    oil: { wti: null, brent: null, date: null, source: "EIA", available: false },
    population: {
      national: null,
      urban: null,
      populationGrowthPct: null,
      birthRatePer1000: null,
      deathRatePer1000: null,
      netMigrationPer1000: null,
      year: null,
      demographicsYear: null,
      source: "World Bank",
      available: false,
    },
    governance: {
      indicators: [],
      summary: "",
      source: "World Bank WGI",
      available: false,
    },
    naturalResources: {
      rents: [],
      rareEarth: [],
      available: false,
      year: null,
      source: "World Bank",
    },
    numbeo: {
      countryName: null,
      costOfLivingIndex: null,
      rentIndex: null,
      groceriesIndex: null,
      restaurantPriceIndex: null,
      localPurchasingPowerIndex: null,
      cpiIndex: null,
      available: false,
      source: "Numbeo",
    },
    profile: {
      currency: null,
      dialingCode: null,
      gdpPerCapitaUsd: macro.snapshot.latest.gdpPerCapita,
      gdpPerCapitaYear: null,
      languages: null,
      ethnicGroups: null,
      religions: null,
      legalSystem: null,
      executiveBranch: null,
      highestPoint: null,
      terrain: null,
      climate: null,
      available: false,
    },
    trade: macro.trade
      ? mergeTrade(macro.snapshot, macro.trade)
      : tradeFromSnapshot(macro.snapshot),
    economist: {
      items: [],
      editionDate: null,
      url: "https://www.economist.com/the-world-in-brief",
      available: false,
      source: "The Economist",
      reason: "Loading…",
    },
    analysis: macro.analysis ?? null,
  };
}

function fmtGdpTotal(v: number | null): string {
  if (v === null) return "—";
  return fmtTradeUsd(v);
}

function fmtPeople(v: number | null) {
  if (v === null) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return String(Math.round(v));
}

function Unavailable({ msg }: { msg: string }) {
  return (
    <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2 text-xs text-[var(--accent-dim)]">
      {msg}
    </div>
  );
}

function SectionSkeleton({ lines = 2 }: { lines?: number }) {
  return (
    <div className="animate-pulse space-y-2">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-10 rounded border border-[var(--border)] bg-white/5" />
      ))}
    </div>
  );
}

function GovGauge({ ind }: { ind: { label: string; value: number | null; year: number | null } }) {
  const v = ind.value;
  const widthPct = v === null ? 0 : Math.min(50, (Math.abs(v) / 2.5) * 50);
  const positive = (v ?? 0) >= 0;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-[var(--foreground)]/85">{ind.label}</span>
        <span className="font-mono text-xs text-[var(--foreground)]">
          {v === null ? "—" : v.toFixed(2)}
          {ind.year ? <span className="text-[var(--accent-dim)]"> &apos;{String(ind.year).slice(2)}</span> : null}
        </span>
      </div>
      <div className="relative mt-1 h-2 w-full rounded bg-white/5">
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
        {v !== null && (
          <div
            className="absolute inset-y-0 rounded"
            style={{
              width: `${widthPct}%`,
              left: positive ? "50%" : `${50 - widthPct}%`,
              background: positive ? "#5eead4" : "#f87171",
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function CountryPanel({
  node,
  onClose,
  onExploreStreets,
  streetsActive,
  embedded = false,
}: {
  node: MapNode | null;
  onClose?: () => void;
  onExploreStreets?: () => void;
  streetsActive?: boolean;
  embedded?: boolean;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [macroRefreshing, setMacroRefreshing] = useState(false);
  const [enrichError, setEnrichError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    let cancelled = false;
    /* eslint-disable react-hooks/set-state-in-effect */
    setLoading(true);
    setEnriching(false);
    setError(null);
    setEnrichError(null);
    setData(null);
    /* eslint-enable react-hooks/set-state-in-effect */

    const baseQs = () =>
      new URLSearchParams({
        name: node.countryName,
        bloc: node.bloc,
        region: node.region,
      });

    const ac = new AbortController();
    const macroTimeout = window.setTimeout(() => ac.abort(), 5_000);
    const base = `/api/country/${node.iso3}`;

    const loadMacro = () => {
      const qs = baseQs();
      qs.set("phase", "macro");
      return fetch(`${base}?${qs}`, { signal: ac.signal })
        .then((r) => r.json())
        .then((json: {
          country: Country;
          snapshot: CountrySnapshot;
          rates: PolicyRates;
          trade?: TradeProfile;
          analysis?: Analysis;
          error?: string;
        }) => {
          if (cancelled) return null;
          if (json.error) throw new Error(json.error);
          if (!json.snapshot?.series) throw new Error("Economic data unavailable — try again");
          const hasMacro = Object.values(json.snapshot.latest ?? {}).some((v) => v !== null);
          const hasTrade =
            json.trade?.available ||
            (json.trade?.topPartners?.length ?? 0) > 0;
          if (!hasMacro && !hasTrade) {
            throw new Error("No economic data returned for this country");
          }
          return json;
        })
        .catch((err) => {
          if (cancelled) return null;
          if (err instanceof Error && err.name === "AbortError") {
            throw new Error("Data request timed out — tap the country again");
          }
          throw err;
        });
    };

    const loadCore = (signal: AbortSignal) => {
      const qs = baseQs();
      qs.set("phase", "core");
      return fetch(`${base}?${qs}`, { signal })
        .then((r) => r.json())
        .then((json: CorePayload & { error?: string }) => {
          if (cancelled) return null;
          if (json.error) throw new Error(json.error);
          if (!json.snapshot?.series) throw new Error("Country data incomplete — try again");
          return json;
        });
    };

    const loadEnrich = (preferHeuristic: boolean, signal: AbortSignal) => {
      const qs = baseQs();
      qs.set("phase", "enrich");
      qs.set("v", String(Date.now()));
      if (preferHeuristic) qs.set("prefer", "heuristic");
      return fetch(`${base}?${qs}`, { signal })
        .then((r) => r.json())
        .then((json: EnrichPayload & { refreshedAt?: string; error?: string }) => {
          if (cancelled) return null;
          if (json.error) throw new Error(json.error);
          return json;
        });
    };

    loadMacro()
      .then((macro) => {
        if (cancelled || !macro) return;
        window.clearTimeout(macroTimeout);
        setData(macroStubPayload(macro));
        setLoading(false);
        setEnriching(true);

        const bgAc = new AbortController();
        const bgTimeout = window.setTimeout(() => bgAc.abort(), 120_000);

        void Promise.allSettled([loadCore(bgAc.signal), loadEnrich(true, bgAc.signal)]).then(
          (results) => {
            window.clearTimeout(bgTimeout);
            if (cancelled) return;
            const core = results[0].status === "fulfilled" ? results[0].value : null;
            const enrich = results[1].status === "fulfilled" ? results[1].value : null;

            if (core) {
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      ...core,
                      trade: mergeTrade(core.snapshot, core.trade),
                      economist: prev.economist,
                      analysis: prev.analysis,
                    }
                  : null
              );
            }
            if (enrich) {
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      trade: mergeTrade(prev.snapshot, enrich.trade),
                      economist: enrich.economist,
                      analysis: enrich.analysis,
                      refreshedAt: enrich.refreshedAt,
                    }
                  : null
              );
            }
            if (!core && !enrich) {
              setEnrichError("Extended profile timed out — summary data remains visible");
            } else if (results.some((r) => r.status === "rejected")) {
              setEnrichError("Some sections still loading or unavailable");
            } else {
              setEnrichError(null);
            }
            setEnriching(false);
          }
        );
      })
      .catch((e) => {
        if (cancelled) return;
        setError(
          e instanceof Error ? e.message : String(e)
        );
        setLoading(false);
        setEnriching(false);
      })
      .finally(() => {
        window.clearTimeout(macroTimeout);
      });

    return () => {
      cancelled = true;
      ac.abort();
      window.clearTimeout(macroTimeout);
    };
  }, [node]);

  useEffect(() => {
    if (!node) return;
    let cancelled = false;

    const refreshMacro = async () => {
      if (document.hidden) return;
      const qs = new URLSearchParams({
        name: node.countryName,
        bloc: node.bloc,
        region: node.region,
      });
      const base = `/api/country/${node.iso3}`;

      setMacroRefreshing(true);
      try {
        const [macroRes, enrichRes] = await Promise.all([
          fetch(`${base}?${qs}&phase=macro`).then((r) => r.json()),
          fetch(`${base}?${qs}&phase=enrich&prefer=heuristic&v=${Date.now()}`).then((r) => r.json()),
        ]);
        if (cancelled) return;
        if (macroRes.error || enrichRes.error) {
          setEnrichError("Macro refresh failed — will retry next minute");
          return;
        }
        setEnrichError(null);
        setData((prev) =>
          prev
            ? {
                ...prev,
                snapshot: macroRes.snapshot ?? prev.snapshot,
                rates: macroRes.rates ?? prev.rates,
                trade: mergeTrade(
                  macroRes.snapshot ?? prev.snapshot,
                  enrichRes.trade ?? prev.trade
                ),
                analysis: enrichRes.analysis ?? prev.analysis,
                refreshedAt: macroRes.refreshedAt ?? enrichRes.refreshedAt ?? prev.refreshedAt,
              }
            : null
        );
      } catch {
        if (!cancelled) setEnrichError("Macro refresh failed — will retry next minute");
      } finally {
        if (!cancelled) setMacroRefreshing(false);
      }
    };

    const id = window.setInterval(refreshMacro, MACRO_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [node]);

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <div className="hud-label">No entity selected</div>
        <p className="max-w-xs text-sm leading-relaxed text-[var(--accent-dim)]">
          Select a nation or city node on the globe to open the country panel —
          economic assessment, natural resources, and student advisory.
        </p>
      </div>
    );
  }

  const isCity = node.kind === "city";

  return (
    <div className={`country-panel flex h-full flex-col ${embedded ? "assessment-detail-content" : ""}`}>
      <div className={`country-panel-header border-b border-[var(--border)] ${embedded ? "px-4 py-3" : "px-5 py-5"}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="country-panel-eyebrow">
            {isCity ? `City · ${node.region}` : `Country · ${node.region}`}
          </div>
          {onClose && !embedded && (
            <button
              onClick={onClose}
              aria-label="Close country panel"
              className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border)] text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)]"
            >
              ✕
            </button>
          )}
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <h2 className="country-panel-title min-w-0 truncate">
            {node.name}
          </h2>
          <span className="country-panel-iso shrink-0">{node.iso3}</span>
        </div>
        {isCity && (
          <p className="country-panel-sub mt-1">{node.countryName}</p>
        )}
        {!isCity && onExploreStreets && (
          <button
            type="button"
            onClick={onExploreStreets}
            className={`country-panel-streets-btn mt-4 w-full ${
              streetsActive ? "country-panel-streets-btn-active" : ""
            }`}
          >
            {streetsActive ? "Exploring streets" : "Explore streets & places"}
          </button>
        )}
      </div>

      <div className={`country-panel-body flex-1 overflow-y-auto ${embedded ? "px-4 py-3" : "px-5 py-5"}`}>
        {loading && !data && (
          <div className="flex flex-col gap-2 py-10 text-center">
            <span className="hud-label pulse-dot">◍ Loading assessment…</span>
          </div>
        )}
        {error && (
          <div className="rounded border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </div>
        )}
        {enrichError && !error && (
          <div className="mb-3 rounded border border-[var(--danger)]/30 bg-[var(--danger)]/5 px-3 py-2 text-xs text-[var(--danger)]">
            {enrichError}
          </div>
        )}

        {data && (
          <AssessmentView data={data} enriching={enriching} macroRefreshing={macroRefreshing} />
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
  accent,
}: {
  title: string;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={`country-panel-section rounded-xl p-4 ${
        accent ? "country-panel-section-accent" : ""
      }`}
    >
      <div className="country-panel-section-title mb-3">{title}</div>
      {children}
    </div>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between bg-[var(--panel-solid)] px-3 py-2">
      <span className="text-xs text-[var(--accent-dim)]">{label}</span>
      <span className="font-mono text-sm text-[var(--foreground)]">{value}</span>
    </div>
  );
}

function NaturalResourcesSection({ data }: { data: Payload }) {
  const nr = data.naturalResources;
  const fmt = (r: { value: number | null; suffix: string }) => {
    if (r.value === null) return "—";
    if (r.suffix === " $") return `$${(r.value / 1e9).toFixed(2)}B`;
    return `${r.value.toFixed(2)}${r.suffix}`;
  };
  return (
    <div>
      <div className="hud-label mb-2">Natural Resources</div>
      {nr.available ? (
        <>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
            {nr.rents.map((r) => (
              <div
                key={r.key}
                className="flex items-center justify-between bg-[var(--panel-solid)] px-3 py-2"
              >
                <span className="text-xs text-[var(--accent-dim)]">{r.label}</span>
                <span className="font-mono text-sm text-[var(--amber)]">{fmt(r)}</span>
              </div>
            ))}
          </div>
          <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
            Resource rents as % of GDP · auto-updated{nr.year ? ` · ${nr.year}` : ""}
          </div>
        </>
      ) : (
        <Unavailable msg="Natural resource rent data unavailable for this country" />
      )}
    </div>
  );
}

function RareEarthSection({ data }: { data: Payload }) {
  const nr = data.naturalResources;
  const fmt = (r: { value: number | null; suffix: string }) => {
    if (r.value === null) return "—";
    if (r.suffix === " $") return `$${(r.value / 1e9).toFixed(2)}B`;
    return `${r.value.toFixed(2)}${r.suffix}`;
  };
  return (
    <div>
      <div className="hud-label mb-2">Rare Earth (REE)</div>
      {nr.rareEarth.some((r) => r.value !== null) ? (
        <>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
            {nr.rareEarth.map((r) => (
              <div
                key={r.key}
                className="flex items-center justify-between bg-[var(--panel-solid)] px-3 py-2"
              >
                <span className="text-xs text-[var(--accent-dim)]">{r.label}</span>
                <span className="font-mono text-sm text-[var(--amber)]">{fmt(r)}</span>
              </div>
            ))}
          </div>
          <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
            Mineral rents + ores/metals trade proxies{nr.year ? ` · ${nr.year}` : ""}
          </div>
        </>
      ) : (
        <Unavailable msg="Rare earth / critical mineral data unavailable for this country" />
      )}
    </div>
  );
}

function PopulationSection({ data }: { data: Payload }) {
  const p = data.population;
  const fmtRate = (v: number | null, suffix: string) =>
    v === null ? "—" : `${v.toFixed(2)}${suffix}`;

  return (
    <div>
      <div className="hud-label mb-2">Population &amp; Demographics</div>
      {p.available ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">National</span>
                <span className="font-mono text-sm text-[var(--foreground)]">{fmtPeople(p.national)}</span>
              </div>
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Urban</span>
                <span className="font-mono text-sm text-[var(--foreground)]">{fmtPeople(p.urban)}</span>
              </div>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
            <DataRow label="Population growth rate" value={fmtRate(p.populationGrowthPct, "%")} />
            <DataRow label="Birth rate" value={fmtRate(p.birthRatePer1000, " / 1k")} />
            <DataRow label="Death rate" value={fmtRate(p.deathRatePer1000, " / 1k")} />
            <DataRow label="Net migration rate" value={fmtRate(p.netMigrationPer1000, " / 1k")} />
          </div>
          {(p.demographicsYear || p.year) && (
            <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
              {p.demographicsYear ? `Demographics ${p.demographicsYear}` : null}
              {p.demographicsYear && p.year ? " · " : null}
              {p.year ? `Population ${p.year}` : null}
            </div>
          )}
        </>
      ) : (
        <Unavailable msg="Population data unavailable" />
      )}
    </div>
  );
}

function NumbeoSection({ data }: { data: Payload }) {
  const n = data.numbeo;
  const idx = (v: number | null) => (v === null ? "—" : v.toFixed(1));

  return (
    <div>
      <div className="hud-label mb-2">Cost of Living</div>
      {n.available ? (
        <>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
            <DataRow label="Cost of living index" value={idx(n.costOfLivingIndex)} />
            <DataRow label="Rent index" value={idx(n.rentIndex)} />
            <DataRow label="Groceries index" value={idx(n.groceriesIndex)} />
            <DataRow label="Restaurant prices" value={idx(n.restaurantPriceIndex)} />
            <DataRow label="Local purchasing power" value={idx(n.localPurchasingPowerIndex)} />
          </div>
          <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
            NYC = 100 baseline{n.countryName ? ` · ${n.countryName}` : ""}
          </div>
        </>
      ) : (
        <Unavailable msg="Cost of living data unavailable" />
      )}
    </div>
  );
}

function CountryProfileSection({ data }: { data: Payload }) {
  const p = data.profile;
  const gdp =
    p.gdpPerCapitaUsd == null
      ? "—"
      : `$${Math.round(p.gdpPerCapitaUsd).toLocaleString()}${p.gdpPerCapitaYear ? ` '${String(p.gdpPerCapitaYear).slice(2)}` : ""}`;

  const rows: { label: string; value: string | null; multiline?: boolean }[] = [
    { label: "Currency", value: p.currency },
    { label: "Dialing code", value: p.dialingCode },
    { label: "GDP per capita", value: gdp },
    { label: "Languages", value: p.languages, multiline: true },
    { label: "Ethnic groups", value: p.ethnicGroups, multiline: true },
    { label: "Religions", value: p.religions, multiline: true },
    { label: "Legal system", value: p.legalSystem, multiline: true },
    { label: "Executive branch", value: p.executiveBranch, multiline: true },
    { label: "Highest point", value: p.highestPoint },
    { label: "Terrain", value: p.terrain, multiline: true },
    { label: "Climate", value: p.climate, multiline: true },
  ];

  return (
    <div>
      <div className="hud-label mb-2">Country Profile</div>
      {p.available ? (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
          {rows.map(({ label, value, multiline }) => (
            <div
              key={label}
              className={`bg-[var(--panel-solid)] px-3 py-2 ${multiline ? "" : "flex items-center justify-between gap-3"}`}
            >
              <span className="text-xs text-[var(--accent-dim)]">{label}</span>
              <span
                className={`font-mono text-xs text-[var(--foreground)] ${multiline ? "mt-1 block leading-relaxed" : "text-right text-sm"}`}
              >
                {value ?? "—"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Unavailable msg="Country profile data unavailable" />
      )}
    </div>
  );
}

function EconomistSection({ data, enriching }: { data: Payload; enriching?: boolean }) {
  if (!data.economist) {
    return (
      <div>
        <div className="hud-label mb-2">Daily News · 7 Blocks</div>
        {enriching ? <SectionSkeleton lines={3} /> : <Unavailable msg="Daily news blocks unavailable" />}
      </div>
    );
  }
  const e = data.economist;
  return (
    <div>
      <div className="hud-label mb-2">Daily News · 7 Blocks</div>
      {e.available && e.items.length > 0 ? (
        <>
          <ol className="space-y-2">
            {e.items.map((item, i) => (
              <li
                key={`${i}-${item.body.slice(0, 24)}`}
                className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2.5"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {item.headline && (
                    <span className="text-[11px] font-medium text-[var(--foreground)]">{item.headline}</span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-[var(--foreground)]/85">{item.body}</p>
              </li>
            ))}
          </ol>
          {e.editionDate && (
            <div className="hud-label mt-2 text-[var(--accent-dim)]">
              {e.editionDate.slice(0, 10)}
            </div>
          )}
        </>
      ) : (
        <Unavailable msg="Daily news blocks unavailable" />
      )}
    </div>
  );
}

function TradeBlock({ data, enriching }: { data: Payload; enriching?: boolean }) {
  const trade = mergeTrade(data.snapshot, data.trade);
  const gdpTotal = data.snapshot.latest.gdpTotal;
  const gdpYear = latestIndicatorYear(data.snapshot.series.gdpTotal);
  const balance =
    trade.exportsUsd !== null && trade.importsUsd !== null
      ? trade.exportsUsd - trade.importsUsd
      : null;

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <TradeStat label="GDP (total)" value={fmtGdpTotal(gdpTotal)} sub={gdpYear} accent />
        <TradeStat label="Exports" value={fmtTradeUsd(trade.exportsUsd)} sub={trade.year} />
        <TradeStat label="Imports" value={fmtTradeUsd(trade.importsUsd)} sub={trade.year} />
        <TradeStat
          label="Trade balance"
          value={balance === null ? "—" : fmtTradeUsd(balance)}
          tone={balance === null ? "neutral" : balance >= 0 ? "positive" : "negative"}
        />
      </div>
      {enriching && trade.topPartners.length === 0 ? (
        <div className="mt-2">
          <SectionSkeleton lines={2} />
        </div>
      ) : trade.topPartners.length > 0 ? (
        <div className="mt-2 grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 bg-[var(--panel-solid)] px-3 py-1.5">
            <span className="hud-label">Top trading partners</span>
            <span className="hud-label text-right">Exports</span>
            <span className="hud-label text-right">Imports</span>
            <span className="hud-label text-right">Total</span>
          </div>
          {trade.topPartners.map((p, i) => (
            <div
              key={`${p.iso3 ?? p.name}-${i}`}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 bg-[var(--panel-solid)] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-xs text-[var(--foreground)]">{p.name}</span>
                {p.iso3 ? (
                  <span className="shrink-0 font-mono text-[10px] text-[var(--accent-dim)]">
                    {p.iso3}
                  </span>
                ) : null}
              </div>
              <span className="font-mono text-[10px] text-[var(--foreground)]/80">
                {fmtTradeUsd(p.exportsUsd || null)}
              </span>
              <span className="font-mono text-[10px] text-[var(--foreground)]/80">
                {fmtTradeUsd(p.importsUsd || null)}
              </span>
              <span className="font-mono text-xs text-[var(--accent)]">
                {fmtTradeUsd(p.valueUsd)}
              </span>
            </div>
          ))}
        </div>
      ) : enriching ? null : (
        <div className="mt-2">
          <Unavailable msg="Partner breakdown unavailable — trade totals shown above" />
        </div>
      )}
      {trade.topPartners.length > 0 ? (
        <div className="hud-label mt-2 text-[var(--accent-dim)]">
          Partner breakdown · UN Comtrade
        </div>
      ) : null}
    </div>
  );
}

function OilBlock({ data }: { data: Payload }) {
  return (
    <div>
      <div className="hud-label mb-2">Oil Data · Daily</div>
      {data.oil.available ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">WTI Crude</span>
                <span className="font-mono text-sm text-[var(--foreground)]">
                  {data.oil.wti === null ? "—" : `$${data.oil.wti.toFixed(2)}`}
                </span>
              </div>
              {data.oil.date && <div className="hud-label mt-0.5">{data.oil.date}</div>}
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Brent Crude</span>
                <span className="font-mono text-sm text-[var(--foreground)]">
                  {data.oil.brent === null ? "—" : `$${data.oil.brent.toFixed(2)}`}
                </span>
              </div>
              {data.oil.date && <div className="hud-label mt-0.5">{data.oil.date}</div>}
            </div>
          </div>
          <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
            Global crude spot · 1–3 days lagged (not real-time)
          </div>
        </>
      ) : (
        <Unavailable msg="Oil data unavailable" />
      )}
    </div>
  );
}

function AnalysisSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] p-3">
        <span className="hud-label pulse-dot">◍ Generating assessment…</span>
        <SectionSkeleton lines={2} />
      </div>
      <Section title="Economic Assessment">
        <SectionSkeleton lines={3} />
      </Section>
    </div>
  );
}

function latestIndicatorYear(data: SeriesPoint[]): number | null {
  return data.filter((p) => p.value !== null).at(-1)?.year ?? null;
}

function AnalysisSections({
  data,
  enriching,
  macroRefreshing,
}: {
  data: Payload;
  enriching?: boolean;
  macroRefreshing?: boolean;
}) {
  const analysis = data.analysis;
  if (!analysis) {
    return enriching ? (
      <AnalysisSkeleton />
    ) : (
      <Unavailable msg="Economic assessment unavailable — reload or try another country" />
    );
  }

  const gdpPcYear = latestIndicatorYear(data.snapshot.series.gdpPerCapita);
  const gdpGrowth = data.snapshot.latest.gdpGrowth;
  const refreshedLabel = fmtRefreshedAt(data.refreshedAt);

  return (
    <>
      <div
        className={`rounded border border-[var(--border)] bg-[var(--panel-solid)] p-3 transition-opacity ${
          macroRefreshing ? "opacity-80" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="hud-label">Annual Outlook</span>
          <div className="flex items-center gap-2">
            {macroRefreshing ? (
              <span className="hud-label pulse-dot text-[9px]">syncing…</span>
            ) : null}
            <span
              className="rounded px-2 py-0.5 text-xs font-semibold tracking-widest"
              style={{
                color: outlookColor[analysis.outlook],
                border: `1px solid ${outlookColor[analysis.outlook]}55`,
                background: `${outlookColor[analysis.outlook]}14`,
              }}
            >
              {analysis.outlook}
            </span>
          </div>
        </div>
        {analysis.headline ? (
          <p className="mt-2 text-sm leading-snug text-[var(--foreground)]/90">{analysis.headline}</p>
        ) : null}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
            <div className="hud-label">GDP / Capita</div>
            <div className="mt-1 font-mono text-sm text-[var(--accent)]">
              {analysis.gdpPerCapitaUsd === null
                ? "—"
                : `$${Math.round(analysis.gdpPerCapitaUsd).toLocaleString()}`}
            </div>
            {gdpPcYear ? <div className="hud-label mt-0.5">{gdpPcYear}</div> : null}
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
            <div className="hud-label">GDP Growth</div>
            <div
              className="mt-1 font-mono text-sm"
              style={{
                color:
                  gdpGrowth === null
                    ? "var(--foreground)"
                    : gdpGrowth >= 0
                      ? "#5eead4"
                      : "#f87171",
              }}
            >
              {gdpGrowth === null ? "—" : `${gdpGrowth.toFixed(1)}%`}
            </div>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
            <div className="flex justify-between text-[10px] text-[var(--accent-dim)]">
              <span>RISK</span>
              <span>{analysis.riskScore}/100</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-white/5">
              <div
                className="h-full rounded"
                style={{
                  width: `${analysis.riskScore}%`,
                  background: outlookColor[analysis.outlook],
                }}
              />
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {analysis.source === "heuristic" ? (
            <span className="hud-label text-[var(--accent-dim)]">
              Heuristic assessment (AI unavailable)
            </span>
          ) : (
            <span className="hud-label text-[var(--accent-dim)]">AI assessment</span>
          )}
          {refreshedLabel ? (
            <span className="font-mono text-[9px] text-[var(--accent-dim)]">
              updated {refreshedLabel} · every 60s
            </span>
          ) : (
            <span className="font-mono text-[9px] text-[var(--accent-dim)]">updates every 60s</span>
          )}
        </div>
      </div>

      <Section title="Assessment Summary">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">{analysis.economy}</p>
      </Section>

      {(analysis.drivers.length > 0 || analysis.risks.length > 0) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {analysis.drivers.length > 0 && (
            <Section title="Drivers">
              <ul className="space-y-1.5">
                {analysis.drivers.map((d, i) => (
                  <li key={i} className="flex gap-2 text-xs leading-snug text-[var(--foreground)]/80">
                    <span className="text-[var(--accent)]">▸</span>
                    {d}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {analysis.risks.length > 0 && (
            <Section title="Risks">
              <ul className="space-y-1.5">
                {analysis.risks.map((d, i) => (
                  <li key={i} className="flex gap-2 text-xs leading-snug text-[var(--foreground)]/80">
                    <span className="text-[var(--danger)]">▸</span>
                    {d}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      )}

      {analysis.tradeAndExternal.trim().length > 0 && (
        <Section title="Trade & External">
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            {analysis.tradeAndExternal}
          </p>
        </Section>
      )}
      {analysis.costOfLiving.trim().length > 0 && !data.numbeo.available && (
        <Section title="Cost of Living · AI View">
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            {analysis.costOfLiving}
          </p>
        </Section>
      )}
      {analysis.investmentClimate.trim().length > 0 && (
        <Section title="Investment Climate">
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            {analysis.investmentClimate}
          </p>
        </Section>
      )}

      <Section title="Student Advisory" accent>
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">{analysis.studentAdvice}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {analysis.recommendedFields.map((f) => (
            <span
              key={f}
              className="rounded border border-[var(--border-strong)] bg-[var(--accent)]/10 px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--accent)]"
            >
              {f}
            </span>
          ))}
        </div>
      </Section>

      {analysis.plainExplanation.trim().length > 0 && (
        <Section title="Explained Simply" accent>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            {analysis.plainExplanation}
          </p>
          <div className="hud-label mt-3 text-[var(--accent-dim)]">
            No economics background needed
          </div>
        </Section>
      )}
    </>
  );
}

function fmtRefreshedAt(iso?: string) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return null;
  }
}

function AssessmentView({
  data,
  enriching,
  macroRefreshing,
}: {
  data: Payload;
  enriching?: boolean;
  macroRefreshing?: boolean;
}) {
  const refreshedLabel = fmtRefreshedAt(data.refreshedAt);
  return (
    <div className="flex flex-col gap-5">
      <Section title="Economic Assessment">
        <TradeBlock data={data} enriching={enriching} />
      </Section>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="hud-label">Macro Indicators</span>
          {refreshedLabel ? (
            <span className="font-mono text-[9px] text-[var(--accent-dim)]">
              refreshed {refreshedLabel} · every 60s
            </span>
          ) : (
            <span className="font-mono text-[9px] text-[var(--accent-dim)]">updates every 60s</span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
          {METRICS.map((m) => (
            <MacroMetricRow
              key={m.key}
              label={m.label}
              suffix={m.suffix}
              value={data.snapshot.latest[m.key]}
              series={data.snapshot.series[m.key]}
            />
          ))}
        </div>
      </div>

      <AnalysisSections data={data} enriching={enriching} macroRefreshing={macroRefreshing} />

      <div>
        <div className="hud-label mb-2">Policy Rates</div>
        <div className="grid grid-cols-2 gap-2">
          <RateChip label="Fed Funds Rate" value={data.rates.fedFunds?.value ?? null} date={data.rates.fedFunds?.date} />
          <RateChip label="US 10Y Yield" value={data.rates.us10y?.value ?? null} date={data.rates.us10y?.date} />
          <RateChip label="ECB Main Refi" value={data.rates.ecbMainRefi?.value ?? null} date={data.rates.ecbMainRefi?.date} />
          <RateChip label="ECB Deposit" value={data.rates.ecbDeposit?.value ?? null} date={data.rates.ecbDeposit?.date} />
        </div>
      </div>

      <OilBlock data={data} />
      <CountryProfileSection data={data} />
      <EconomistSection data={data} enriching={enriching} />
      <NumbeoSection data={data} />
      <RareEarthSection data={data} />
      <NaturalResourcesSection data={data} />
      <PopulationSection data={data} />

      <Section title="Political Environment">
        <div className="space-y-2.5">
          {data.governance.indicators.map((ind) => (
            <GovGauge key={ind.code} ind={ind} />
          ))}
        </div>
        {data.governance.available ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-[var(--foreground)]/90">
              {data.governance.summary}
            </p>
            <div className="hud-label mt-2 text-[var(--accent-dim)]">
              Scale −2.5 to +2.5
            </div>
          </>
        ) : (
          <div className="mt-2">
            <Unavailable msg="Governance scores unavailable" />
          </div>
        )}
      </Section>
    </div>
  );
}
