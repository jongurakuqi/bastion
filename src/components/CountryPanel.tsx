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

type Payload = {
  country: Country;
  snapshot: CountrySnapshot;
  rates: PolicyRates;
  oil: OilData;
  population: PopulationData;
  governance: Governance;
  trade: TradeProfile;
  naturalResources: NaturalResources;
  analysis: Analysis;
};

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
  if (pts.length < 2) return <div className="h-8" />;
  const xs = pts.map((p) => p.year);
  const ys = pts.map((p) => p.value);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = 120, h = 32;
  const nx = (x: number) => ((x - minX) / (maxX - minX || 1)) * w;
  const ny = (y: number) => h - ((y - minY) / (maxY - minY || 1)) * h;
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${nx(p.year).toFixed(1)},${ny(p.value).toFixed(1)}`).join(" ");
  const up = ys[ys.length - 1] >= ys[0];
  return (
    <svg width={w} height={h} className="overflow-visible">
      <path d={d} fill="none" stroke={up ? "#5eead4" : "#f87171"} strokeWidth={1.5} />
      <circle cx={nx(xs[xs.length - 1])} cy={ny(ys[ys.length - 1])} r={2} fill={up ? "#5eead4" : "#f87171"} />
    </svg>
  );
}

function fmtVal(v: number | null, suffix: string) {
  if (v === null) return "—";
  if (suffix === " $") return `${Math.round(v).toLocaleString()}$`;
  if (suffix === " yr") return `${v.toFixed(1)} yr`;
  return `${v.toFixed(1)}${suffix}`;
}

function RateChip({ label, value, date, src }: { label: string; value: number | null; date?: string; src: string }) {
  return (
    <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-dim)]">{label}</span>
        <span className="font-mono text-sm text-[var(--foreground)]">
          {value === null ? "—" : `${value.toFixed(2)}%`}
        </span>
      </div>
      <div className="hud-label mt-0.5">
        {src}
        {date ? ` · ${date}` : ""}
      </div>
    </div>
  );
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
}: {
  node: MapNode | null;
  onClose?: () => void;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    let cancelled = false;
    /* eslint-disable react-hooks/set-state-in-effect */
    setLoading(true);
    setError(null);
    setData(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    const qs = new URLSearchParams({
      name: node.countryName,
      bloc: node.bloc,
      region: node.region,
      v: String(Date.now()),
    }).toString();
    fetch(`/api/country/${node.iso3}?${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.error) setError(json.error);
        else setData(json);
      })
      .catch((e) => !cancelled && setError(String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [node]);

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <div className="hud-label">No entity selected</div>
        <p className="max-w-xs text-sm leading-relaxed text-[var(--accent-dim)]">
          Select a nation or city node on the globe to open Supernova Wisdom —
          economic assessment, natural resources, and student advisory.
        </p>
      </div>
    );
  }

  const isCity = node.kind === "city";

  return (
    <div className="flex h-full flex-col">
      {/* header */}
      <div className="border-b border-[var(--border)] px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="hud-label">
            {isCity ? `City Hub · ${node.region}` : `Supernova Wisdom · ${node.region}`}
          </div>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close Supernova Wisdom"
              className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border)] text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)]"
            >
              ✕
            </button>
          )}
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <h2 className="glow-text text-xl font-semibold tracking-wide text-[var(--accent)] md:text-2xl">
            {node.name}
          </h2>
          <span className="font-mono text-xs text-[var(--accent-dim)]">{node.iso3}</span>
        </div>
        <div className="hud-label mt-1">
          {isCity ? `${node.countryName} · ` : ""}Monetary bloc · {node.bloc}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && (
          <div className="flex flex-col gap-2 py-10 text-center">
            <span className="hud-label pulse-dot">◍ Querying World Bank · Fed · ECB · EIA + AI analyst…</span>
          </div>
        )}
        {error && (
          <div className="rounded border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        {data && <AssessmentView data={data} />}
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
      className={`rounded border p-3 ${
        accent
          ? "border-[var(--border-strong)] bg-[var(--accent)]/5"
          : "border-[var(--border)] bg-[var(--panel-solid)]"
      }`}
    >
      <div className="hud-label mb-2">{title}</div>
      {children}
    </div>
  );
}

function NaturalResourcesBlock({ data }: { data: Payload }) {
  const nr = data.naturalResources;
  const fmt = (r: { value: number | null; suffix: string }) => {
    if (r.value === null) return "—";
    if (r.suffix === " $") return `$${(r.value / 1e9).toFixed(2)}B`;
    return `${r.value.toFixed(2)}${r.suffix}`;
  };
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="hud-label mb-2">Natural Resources · World Bank</div>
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
          </>
        ) : (
          <Unavailable msg="Natural resource rent data unavailable for this country" />
        )}
      </div>

      <div>
        <div className="hud-label mb-2">Rare Earth &amp; Critical Minerals · World Bank</div>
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
              Mineral rents + ores/metals trade · auto-updated from World Bank
              {nr.year ? ` · ${nr.year}` : ""}
            </div>
          </>
        ) : (
          <Unavailable msg="Rare earth / mineral trade data unavailable for this country" />
        )}
      </div>
    </div>
  );
}

function TradeBlock({ data }: { data: Payload }) {
  return (
    <div>
      <div className="hud-label mb-2">International Trade · World Bank &amp; UN Comtrade</div>
      {data.trade.available ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Exports</span>
                <span className="font-mono text-sm text-[var(--foreground)]">
                  {fmtTradeUsd(data.trade.exportsUsd)}
                </span>
              </div>
              <div className="hud-label mt-0.5">
                Source: World Bank{data.trade.year ? ` · ${data.trade.year}` : ""}
              </div>
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Imports</span>
                <span className="font-mono text-sm text-[var(--foreground)]">
                  {fmtTradeUsd(data.trade.importsUsd)}
                </span>
              </div>
              <div className="hud-label mt-0.5">
                Source: World Bank{data.trade.year ? ` · ${data.trade.year}` : ""}
              </div>
            </div>
          </div>
          {data.trade.topPartners.length > 0 && (
            <div className="mt-2 grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
              <div className="bg-[var(--panel-solid)] px-3 py-1.5">
                <span className="hud-label">Top 5 trading partners · UN Comtrade</span>
              </div>
              {data.trade.topPartners.map((p, i) => (
                <div
                  key={`${p.iso3 ?? p.name}-${i}`}
                  className="flex items-center justify-between bg-[var(--panel-solid)] px-3 py-2"
                >
                  <div>
                    <span className="text-xs text-[var(--foreground)]">{p.name}</span>
                    {p.iso3 && (
                      <span className="ml-1.5 font-mono text-[10px] text-[var(--accent-dim)]">
                        {p.iso3}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-[var(--accent)]">
                    {fmtTradeUsd(p.valueUsd)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <Unavailable msg="Trade data unavailable" />
      )}
    </div>
  );
}

function OilBlock({ data }: { data: Payload }) {
  return (
    <div>
      <div className="hud-label mb-2">Energy Benchmarks · EIA</div>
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
              <div className="hud-label mt-0.5">
                Source: EIA{data.oil.date ? ` · ${data.oil.date}` : ""}
              </div>
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Brent Crude</span>
                <span className="font-mono text-sm text-[var(--foreground)]">
                  {data.oil.brent === null ? "—" : `$${data.oil.brent.toFixed(2)}`}
                </span>
              </div>
              <div className="hud-label mt-0.5">
                Source: EIA{data.oil.date ? ` · ${data.oil.date}` : ""}
              </div>
            </div>
          </div>
          <div className="hud-label mt-1.5 text-[var(--accent-dim)]">
            Global crude spot · 1–3 days lagged (not real-time)
          </div>
        </>
      ) : (
        <Unavailable msg={`Oil data unavailable${data.oil.reason ? ` — ${data.oil.reason}` : ""}`} />
      )}
    </div>
  );
}

function AssessmentView({ data }: { data: Payload }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="hud-label mb-2">Macro Indicators · World Bank</div>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[var(--border)] bg-[var(--border)]">
          {METRICS.map((m) => (
            <div key={m.key} className="flex items-center justify-between bg-[var(--panel-solid)] px-3 py-2">
              <span className="text-xs text-[var(--accent-dim)]">{m.label}</span>
              <div className="flex items-center gap-3">
                <Sparkline data={data.snapshot.series[m.key]} />
                <span className="w-20 text-right font-mono text-sm text-[var(--foreground)]">
                  {fmtVal(data.snapshot.latest[m.key], m.suffix)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="hud-label mb-2">Population · World Bank</div>
        {data.population.available ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">National</span>
                <span className="font-mono text-sm text-[var(--foreground)]">{fmtPeople(data.population.national)}</span>
              </div>
              <div className="hud-label mt-0.5">
                Source: World Bank{data.population.year ? ` · ${data.population.year}` : ""}
              </div>
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-dim)]">Urban</span>
                <span className="font-mono text-sm text-[var(--foreground)]">{fmtPeople(data.population.urban)}</span>
              </div>
              <div className="hud-label mt-0.5">
                Source: World Bank{data.population.year ? ` · ${data.population.year}` : ""}
              </div>
            </div>
          </div>
        ) : (
          <Unavailable msg="Population data unavailable" />
        )}
      </div>

      <NaturalResourcesBlock data={data} />

      <TradeBlock data={data} />

      <div>
        <div className="hud-label mb-2">Policy Rates · Federal Reserve &amp; ECB</div>
        <div className="grid grid-cols-2 gap-2">
          <RateChip label="Fed Funds Rate" value={data.rates.fedFunds?.value ?? null} date={data.rates.fedFunds?.date} src="Federal Reserve" />
          <RateChip label="US 10Y Yield" value={data.rates.us10y?.value ?? null} date={data.rates.us10y?.date} src="Federal Reserve" />
          <RateChip label="ECB Main Refi" value={data.rates.ecbMainRefi?.value ?? null} date={data.rates.ecbMainRefi?.date} src="ECB" />
          <RateChip label="ECB Deposit" value={data.rates.ecbDeposit?.value ?? null} date={data.rates.ecbDeposit?.date} src="ECB" />
        </div>
      </div>

      <OilBlock data={data} />

      <div className="rounded border border-[var(--border)] bg-[var(--panel-solid)] p-3">
        <div className="flex items-center justify-between">
          <span className="hud-label">Annual Outlook</span>
          <span
            className="rounded px-2 py-0.5 text-xs font-semibold tracking-widest"
            style={{
              color: outlookColor[data.analysis.outlook],
              border: `1px solid ${outlookColor[data.analysis.outlook]}55`,
              background: `${outlookColor[data.analysis.outlook]}14`,
            }}
          >
            {data.analysis.outlook}
          </span>
        </div>
        <div className="mt-3">
          <div className="flex justify-between text-[10px] text-[var(--accent-dim)]">
            <span>RISK INDEX</span>
            <span>{data.analysis.riskScore}/100</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-white/5">
            <div
              className="h-full rounded"
              style={{
                width: `${data.analysis.riskScore}%`,
                background: outlookColor[data.analysis.outlook],
              }}
            />
          </div>
        </div>
      </div>

      <Section title="Economic Assessment">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.economy}
        </p>
      </Section>

      {(data.analysis.drivers.length > 0 || data.analysis.risks.length > 0) && (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {data.analysis.drivers.length > 0 && (
        <Section title="Drivers">
          <ul className="space-y-1.5">
            {data.analysis.drivers.map((d, i) => (
              <li key={i} className="flex gap-2 text-xs leading-snug text-[var(--foreground)]/80">
                <span className="text-[var(--accent)]">▸</span>
                {d}
              </li>
            ))}
          </ul>
        </Section>
        )}
        {data.analysis.risks.length > 0 && (
        <Section title="Risks">
          <ul className="space-y-1.5">
            {data.analysis.risks.map((d, i) => (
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

      {data.analysis.tradeAndExternal.trim().length > 0 && (
      <Section title="Trade & External">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.tradeAndExternal}
        </p>
      </Section>
      )}
      {data.analysis.costOfLiving.trim().length > 0 && (
      <Section title="Cost of Living">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.costOfLiving}
        </p>
      </Section>
      )}
      {data.analysis.investmentClimate.trim().length > 0 && (
      <Section title="Investment Climate">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.investmentClimate}
        </p>
      </Section>
      )}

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
              Source: World Bank WGI · scale −2.5 to +2.5
            </div>
          </>
        ) : (
          <div className="mt-2">
            <Unavailable msg="Governance scores unavailable" />
          </div>
        )}
      </Section>

      <Section title="Student Advisory" accent>
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.studentAdvice}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.analysis.recommendedFields.map((f) => (
            <span
              key={f}
              className="rounded border border-[var(--border-strong)] bg-[var(--accent)]/10 px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--accent)]"
            >
              {f}
            </span>
          ))}
        </div>
      </Section>

      {data.analysis.plainExplanation.trim().length > 0 && (
      <Section title="Explained Simply" accent>
        <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
          {data.analysis.plainExplanation}
        </p>
        <div className="hud-label mt-3 text-[var(--accent-dim)]">
          No economics background needed
        </div>
      </Section>
      )}

      <div className="hud-label pt-1 text-[var(--accent-dim)]">
        Analyst: {data.analysis.source === "anthropic" ? "Claude (Anthropic)" : "Heuristic engine (no API key)"} · Sources: World Bank · UN Comtrade · World Bank WGI · Federal Reserve · ECB · EIA · Resource Rents
      </div>
    </div>
  );
}
