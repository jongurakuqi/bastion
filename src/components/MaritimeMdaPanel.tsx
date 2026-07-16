"use client";

import { memo } from "react";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import { osirisChokeRiskColor, osirisPortColor } from "@/lib/osiris-naval-intel";

type Props = {
  navalIntel: OsirisMaritimePayload | null;
  loading?: boolean;
};

function MaritimeMdaPanel({ navalIntel, loading }: Props) {
  const ports = navalIntel?.ports ?? [];
  const chokes = navalIntel?.chokepoints ?? [];
  const navalBases = ports.filter((p) => p.type === "naval");
  const congested = ports.filter(
    (p) => p.congestion === "SEVERE" || p.congestion === "CONGESTED"
  );
  const riskyChokes = chokes.filter(
    (c) => c.risk === "CRITICAL" || c.risk === "HIGH" || c.risk === "ELEVATED"
  );

  return (
    <div className="mobile-lean-panel flex flex-col gap-2.5">
      <p className="mobile-lean-lead">
        Congestion, risk, and naval basing across key maritime nodes.
      </p>

      {loading && !navalIntel ? (
        <p className="py-4 text-center text-[10px] text-[#64748b]">Loading naval intel…</p>
      ) : (
        <>
          {(riskyChokes.length > 0 || congested.length > 0) && (
            <section>
              <h3 className="mobile-lean-section-title">Elevated nodes</h3>
              <ul className="flex flex-col gap-1">
                {riskyChokes.map((c) => (
                  <li key={c.id} className="mobile-lean-row">
                    <span className="mobile-lean-row-label truncate">{c.name}</span>
                    <span
                      className="mobile-lean-row-status shrink-0"
                      style={{ color: osirisChokeRiskColor(c.risk) }}
                    >
                      {c.risk}
                    </span>
                  </li>
                ))}
                {congested.map((p) => (
                  <li key={p.id} className="mobile-lean-row">
                    <span className="mobile-lean-row-label truncate">{p.name}</span>
                    <span className="mobile-lean-row-status shrink-0 text-amber-400/90">
                      {p.congestion}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3 className="mobile-lean-section-title">Chokepoints</h3>
            <ul className="flex flex-col gap-1">
              {chokes.map((c) => (
                <li key={c.id} className="mobile-lean-row">
                  <span className="mobile-lean-row-label truncate">{c.name}</span>
                  <span
                    className="mobile-lean-row-status shrink-0"
                    style={{ color: osirisChokeRiskColor(c.risk) }}
                  >
                    {c.risk}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mobile-lean-section-title">Naval bases</h3>
            <ul className="flex flex-col gap-1">
              {navalBases.map((p) => (
                <li key={p.id} className="mobile-lean-row">
                  <span className="mobile-lean-row-label truncate">{p.name}</span>
                  <span
                    className="mobile-lean-row-status shrink-0"
                    style={{ color: osirisPortColor("naval") }}
                  >
                    {p.fleet?.split(" ").slice(0, 2).join(" ") ?? "NAVY"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

export default memo(MaritimeMdaPanel);
