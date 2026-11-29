"use client";

/**
 * Full-screen briefing for a scenario chosen on the command dashboard.
 * It shows that card's globe, tiles, curve, sources and note, then starts the console.
 */

import { useEffect, useRef } from "react";

import { AppHeader } from "@/components/brand";
import PreviewGlobe from "@/components/dashboard/PreviewGlobe";
import {
  commandBriefingHtml,
  type CommandBriefingDoc,
} from "@/lib/scenarios/command-briefing";
import type { ScenarioMeta } from "@/lib/scenarios/meta";

import s from "./command-briefing.module.css";

type Mode = "start" | "review";

type Props = {
  meta: ScenarioMeta;
  doc: CommandBriefingDoc;
  mode: Mode;
  wasPlaying: boolean;
  onBegin: () => void;
  onClose: () => void;
};

function printDoc(doc: CommandBriefingDoc): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const page = frame.contentDocument;
  if (!win || !page) {
    frame.remove();
    return;
  }
  page.open();
  page.write(commandBriefingHtml(doc));
  page.close();
  const clean = () => window.setTimeout(() => frame.remove(), 400);
  win.addEventListener("afterprint", clean, { once: true });
  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => frame.isConnected && frame.remove(), 60_000);
  }, 120);
}

export default function CommandBriefing({ meta, doc, mode, wasPlaying, onBegin, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const action = mode === "start" ? onBegin : onClose;
  const actionLabel = mode === "start" ? (doc.dayLabel.startsWith("Day 0 ") ? "Begin scenario" : "Continue") : wasPlaying ? "Resume" : "Close";
  const label = `Globe showing ${meta.title} at ${meta.places.map((p) => p.name).join(", ")}${
    meta.routes.length ? `, with ${meta.routes.length} importation route${meta.routes.length > 1 ? "s" : ""}` : ", no routes"
  }. Drag to rotate, double-click to recenter.`;

  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "review") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root.current) return;
      const items = Array.from(root.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (!root.current.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onClose]);

  return (
    <div ref={root} className={s.root} role="dialog" aria-modal="true" aria-labelledby="command-brief-title">
      <div className={s.topBar}>
        <AppHeader
          section="Scenario briefing"
          right={
            <a className={s.back} href={`/dashboard?sel=${encodeURIComponent(meta.id)}`}>
              Dashboard
            </a>
          }
        />
      </div>
      <div className={s.body}>
        <div className={s.layout}>
          <div className={s.globeCol}>
            <div className={s.kicker}>00 Spatial preview</div>
            <PreviewGlobe
              markers={[]}
              selectedId={meta.id}
              selectedPlaces={meta.places}
              routes={meta.routes}
              focus={meta.places}
              label={label}
            />
            <div className={s.legend}>
              <span>
                <i className={s.dotAmber} /> Selected
              </span>
              <span>
                <i className={s.dash} /> Importation route
              </span>
            </div>
            <p className={s.note}>Drag to rotate - double-click to recenter</p>
          </div>

          <div className={s.copy}>
            <div className={s.kicker}>{doc.yearPlace}</div>
            <div className={s.titleRow}>
              <h1 id="command-brief-title" className={s.title}>
                {doc.title}
              </h1>
              <span className={doc.confirmed ? s.badgeOk : s.badge}>{doc.verification}</span>
            </div>
            <div className={s.badges}>
              {doc.badges.map((b) => (
                <span key={b} className={s.badge}>
                  {b}
                </span>
              ))}
              <span className={s.badge}>{doc.dayLabel}</span>
            </div>
            <p className={s.summary}>{doc.summary}</p>
            <p className={s.callout}>{doc.note}</p>
            <p className={s.note}>
              {doc.places}. {doc.routes}. {doc.playLabel}.
            </p>

            <div className={s.tiles}>
              {doc.tiles.map((t) => (
                <div key={t.key} className={s.tile} title={t.detail}>
                  <div className={s.kicker}>{t.label}</div>
                  <div className={s.tileValue}>{t.display}</div>
                </div>
              ))}
            </div>

            <div className={s.chartBox}>
              <div className={s.kicker}>{doc.curve.title}</div>
              <Chart values={doc.curve.values} peakDay={doc.curve.peakDay} />
              <div className={s.axis}>
                <span>Day 0</span>
                <span>{doc.curve.axisEnd}</span>
              </div>
              <div className={s.stats}>
                {doc.curve.stats.map((x) => (
                  <div key={x.label}>
                    <div className={s.kicker}>{x.label}</div>
                    <div className={s.stat}>{x.value}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className={s.note}>{doc.curve.footnote}</p>

            <div className={s.kicker}>{doc.leverHeading}</div>
            <div className={s.tiles}>
              {doc.levers.map((l) => (
                <div key={l.label} className={s.tile}>
                  <div className={s.kicker}>{l.label}</div>
                  <div className={s.tileValue}>{l.value}</div>
                </div>
              ))}
            </div>
            <p className={s.note}>Four levers only. The console opens with these settings.</p>

            {doc.sources.length > 0 && (
              <div>
                <div className={s.kicker}>
                  {doc.sources.length} source{doc.sources.length > 1 ? "s" : ""}
                </div>
                <ol className={s.sources}>
                  {doc.sources.map((src) => (
                    <li key={src.id}>
                      {src.citation}.{" "}
                      {src.href.startsWith("http") ? (
                        <a href={src.href} target="_blank" rel="noreferrer noopener">
                          {src.title}
                        </a>
                      ) : (
                        src.title
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
      <footer className={s.foot}>
        <button type="button" className={s.ghost} onClick={() => printDoc(doc)}>
          Export PDF
        </button>
        {mode === "review" && (
          <span className={s.note}>
            <kbd>Esc</kbd> to close
          </span>
        )}
        <button ref={primary} type="button" className={s.primary} onClick={action}>
          {actionLabel}
        </button>
      </footer>
    </div>
  );
}

function Chart({ values, peakDay }: { values: number[]; peakDay: number }) {
  const W = 320;
  const H = 120;
  const max = Math.max(...values, 1e-12);
  const n = Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${((i / n) * W).toFixed(1)},${(H - (v / max) * (H - 12)).toFixed(1)}`);
  const peakX = (peakDay / n) * W;
  return (
    <svg className={s.chart} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${H} ${pts.join(" ")} ${W},${H}`} fill="var(--bx-accent)" opacity="0.14" />
      <polyline points={pts.join(" ")} fill="none" stroke="var(--bx-accent)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <line x1={peakX} x2={peakX} y1={0} y2={H} stroke="var(--bx-accent)" strokeDasharray="3 3" opacity="0.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
