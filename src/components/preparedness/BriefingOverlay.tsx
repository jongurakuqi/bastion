"use client";

/**
 * Full-screen scenario briefing. Everything on it comes from `buildBriefing(scenario)`, which
 * reads the scenario's data file; this component only lays it out.
 *
 *  - "start": shown before a scenario runs. The sim clock is paused until "Begin scenario".
 *  - "review": reopened from the top bar's Briefing button; adds a live scorecard and
 *    "Resume" returns to the console exactly as it was.
 */

import { useEffect, useRef } from "react";
import {
  MAP_CONTROLS,
  printBriefing,
  type BriefingDoc,
  type ObjectiveStatus,
  type Scorecard,
} from "@/lib/preparedness/briefing";

export type BriefingMode = "start" | "review";

type Props = {
  doc: BriefingDoc;
  mode: BriefingMode;
  /** Live objective check against the running sim (review mode only). */
  card: Scorecard | null;
  /** Review mode: the sim was running when the briefing opened, so the button says "Resume". */
  wasPlaying: boolean;
  onBegin: () => void;
  onClose: () => void;
};

const STATUS_TEXT: Record<ObjectiveStatus, string> = {
  met: "Met",
  failed: "Missed",
  on_track: "On track",
  at_risk: "At risk",
};

function readTime(minutes: number): string {
  const total = Math.max(15, Math.round((minutes * 60) / 5) * 5);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export default function BriefingOverlay({ doc, mode, card, wasPlaying, onBegin, onClose }: Props) {
  const primary = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const s = doc.situation;
  const scored = doc.objectives.length > 0;

  // Land on the main action so Enter starts the scenario; Esc only dismisses a reopened briefing.
  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "review") {
        e.preventDefault();
        onClose();
        return;
      }
      // Keep Tab inside the dialog; the console behind it is not reachable until it closes.
      if (e.key === "Tab" && root.current) {
        const items = Array.from(root.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onClose]);

  const statusFor = (id: string) => card?.objectives.find((o) => o.id === id);

  return (
    <div
      ref={root}
      className="bastion-brief"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bastion-brief-title"
      data-mode={mode}
    >
      <div className="bastion-brief-frame">
        <header className="bastion-brief-head">
          <div className="bastion-brief-titles">
            <div className="bastion-brief-kicker">BASTION · SCENARIO BRIEFING</div>
            <h1 id="bastion-brief-title" className="bastion-brief-title">
              {doc.codename}
            </h1>
            <div className="bastion-brief-sub">
              {doc.scenarioName} · Sim start <b>{s.simDate}</b>
              {s.endDate ? (
                <>
                  {" "}
                  · ends <b>{s.endDate}</b>
                </>
              ) : null}
            </div>
          </div>
          <div className="bastion-brief-chips">
            <span className="bastion-brief-chip" title={`${doc.words} words`}>
              Read ≈ {readTime(doc.readMinutes)}
            </span>
            <span className={`bastion-brief-chip ${mode === "start" ? "is-paused" : ""}`}>
              {mode === "start" ? "Clock paused" : "Review"}
            </span>
          </div>
        </header>

        <div className="bastion-brief-body styled-scrollbar">
          <div className="bastion-brief-grid">
            {/* Column 1 */}
            <div className="bastion-brief-col">
              <section className="bastion-brief-card" aria-labelledby="brief-sit">
                <h2 id="brief-sit">
                  <i>01</i> Situation
                </h2>
                <p>{s.what}</p>
                {s.seededNow.length > 0 && (
                  <p>
                    <b>Day 0:</b>{" "}
                    {s.seededNow.map((x, i) => (
                      <span key={x.region}>
                        {i > 0 ? " · " : ""}
                        {x.region} <em>{fmt(x.exposed)} exposed</em>
                      </span>
                    ))}
                  </p>
                )}
                <p>
                  <b>{s.disease.name}:</b> R₀ ≈ {s.disease.r0.toFixed(1)} · incubation ≈{" "}
                  {s.disease.incubationDays.toFixed(1)} d · infectious ≈{" "}
                  {s.disease.infectiousDays.toFixed(1)} d · fatality {s.disease.ifrPct.toFixed(1)}%
                </p>
              </section>

              <section className="bastion-brief-card" aria-labelledby="brief-role">
                <h2 id="brief-role">
                  <i>02</i> Your role
                </h2>
                <p>
                  <b>{doc.role.title}</b>
                  {doc.role.reportsTo && (
                    <span className="bastion-brief-dim"> · reports to {doc.role.reportsTo}</span>
                  )}
                </p>
                <ul className="bastion-brief-list is-can">
                  {doc.role.authority.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
                <ul className="bastion-brief-list is-cannot">
                  {doc.role.limits.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Column 2 */}
            <div className="bastion-brief-col">
              <section className="bastion-brief-card" aria-labelledby="brief-obj">
                <h2 id="brief-obj">
                  <i>03</i> {scored ? "Objectives" : "Practice tasks"}
                </h2>
                {scored ? (
                  <ol className="bastion-brief-obj">
                    {doc.objectives.map((o) => {
                      const st = statusFor(o.id);
                      return (
                        <li key={o.id}>
                          <span className="bastion-brief-obj-text">{o.text}</span>
                          <span className="bastion-brief-pts">{o.points}</span>
                          {st && (
                            <span className={`bastion-brief-status is-${st.status}`}>
                              {STATUS_TEXT[st.status]} · {st.value}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <ul className="bastion-brief-list">
                    {doc.practice.map((p) => (
                      <li key={p.id}>{p.text}</li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bastion-brief-card" aria-labelledby="brief-score">
                <h2 id="brief-score">
                  <i>04</i> Scoring and failure
                </h2>
                {scored ? (
                  <>
                    <p>
                      Each objective met earns its points: <b>{doc.scoring.total}</b> in all,{" "}
                      <b>{doc.scoring.passMark}</b> to pass.
                    </p>
                    {card && (
                      <p className={`bastion-brief-live ${card.failed ? "is-fail" : ""}`}>
                        Now: <b>{card.score}</b> / {doc.scoring.total} · day {Math.floor(card.day)}
                        {card.failed ? ` · FAILED: ${card.failed}` : ""}
                      </p>
                    )}
                  </>
                ) : (
                  <p>Nothing is scored in the sandbox.</p>
                )}
                {doc.scoring.failure.length > 0 ? (
                  <>
                    <p className="bastion-brief-dim">The run fails if any of these happen:</p>
                    <ul className="bastion-brief-list is-fail">
                      {doc.scoring.failure.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="bastion-brief-dim">There is no failure state.</p>
                )}
              </section>
            </div>

            {/* Column 3 */}
            <div className="bastion-brief-col">
              <section className="bastion-brief-card" aria-labelledby="brief-expect">
                <h2 id="brief-expect">
                  <i>05</i> What to expect
                </h2>
                {doc.expect.phases.length > 0 && (
                  <ol className="bastion-brief-phases">
                    {doc.expect.phases.map((p) => (
                      <li key={p.name}>
                        <span className="bastion-brief-phase-days">{p.days}</span>
                        <span>
                          <b>{p.name}.</b> {p.focus}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                <ul className="bastion-brief-list">
                  {doc.expect.decisions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                  {doc.expect.events.map((d) => (
                    <li key={d} className="is-event">
                      {d}
                    </li>
                  ))}
                </ul>
                <p className="bastion-brief-dim">
                  {doc.expect.playMinutes
                    ? `Play time ≈ ${doc.expect.playMinutes[0]}–${doc.expect.playMinutes[1]} min at default speed (${doc.expect.durationDays} sim days).`
                    : "Open-ended."}
                </p>
              </section>
            </div>
          </div>

          <section className="bastion-brief-card bastion-brief-res" aria-labelledby="brief-res">
            <h2 id="brief-res">
              <i>06</i> Resources at start
            </h2>
            <div className="bastion-brief-res-row">
              <div className="bastion-brief-stats">
                <div>
                  <strong>{doc.resources.budgetMusd > 0 ? `$${fmt(doc.resources.budgetMusd)}M` : "—"}</strong>
                  <span>Allowance</span>
                </div>
                <div>
                  <strong>{fmt(doc.resources.beds)}</strong>
                  <span>Beds</span>
                </div>
                <div>
                  <strong>{fmt(doc.resources.icuBeds)}</strong>
                  <span>ICU beds</span>
                </div>
                <div>
                  <strong>{(doc.resources.supplyUnits / 1e6).toFixed(1)}M</strong>
                  <span>Stock units</span>
                </div>
              </div>
              <div className="bastion-brief-res-text">
                {doc.resources.teams.length > 0 && (
                  <p>
                    <b>Teams:</b>{" "}
                    {doc.resources.teams.map((t, i) => (
                      <span key={t.name}>
                        {i > 0 ? " · " : ""}
                        {t.name} <em>{t.count}</em>
                      </span>
                    ))}
                  </p>
                )}
                <p>
                  <b>Levers:</b>{" "}
                  {doc.resources.policy.map((p, i) => (
                    <span key={p.label}>
                      {i > 0 ? " · " : ""}
                      {p.label} <em>{p.value}</em>
                    </span>
                  ))}
                </p>
                {doc.resources.budgetMusd > 0 && (
                  <p className="bastion-brief-note">
                    Allowance and teams are exercise numbers; the sim does not spend them yet.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="bastion-brief-card bastion-brief-controls" aria-labelledby="brief-ctl">
            <h2 id="brief-ctl">
              <i>07</i> Map controls
            </h2>
            <div className="bastion-brief-ctl-grid">
              {MAP_CONTROLS.map((g) => (
                <div key={g.title} className="bastion-brief-ctl-group">
                  <h3>{g.title}</h3>
                  {g.rows.map((r) => (
                    <div key={r.keys} className="bastion-brief-ctl-row">
                      <kbd>{r.keys}</kbd>
                      <span>{r.does}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="bastion-brief-foot">
          <button
            type="button"
            className="bastion-brief-btn is-ghost"
            title="Opens the print dialog; choose Save as PDF"
            onClick={() => printBriefing(doc)}
          >
            Export PDF
          </button>
          <span className="bastion-brief-foot-note">
            Civilian preparedness exercise. Illustrative parameters.
          </span>
          {mode === "review" && (
            <span className="bastion-brief-foot-esc">
              <kbd>Esc</kbd> to close
            </span>
          )}
          <button
            ref={primary}
            type="button"
            className="bastion-brief-btn is-primary"
            onClick={mode === "start" ? onBegin : onClose}
          >
            {mode === "start" ? "Begin scenario" : wasPlaying ? "Resume" : "Close"}
          </button>
        </footer>
      </div>
    </div>
  );
}
