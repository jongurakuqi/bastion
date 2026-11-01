"use client";

/**
 * Pathogen / disease table — glass panel adjacent to Map Layers rail.
 * Civilian educational catalog; toggles overlay awareness + primary SEIR driver.
 */

import { memo } from "react";

import { PATHOGENS, type PathogenProfile } from "@/lib/preparedness/pathogens";

type Props = {
  /** Pathogen ids toggled for overlay / awareness (multi-select). */
  enabled: Record<string, boolean>;
  /** Primary pathogen driving SEIR parameters. */
  activeId: string;
  onToggle: (id: string) => void;
  onSetActive: (id: string) => void;
  visible: boolean;
};

const CATEGORY_LABEL: Record<PathogenProfile["category"], string> = {
  respiratory: "Respiratory",
  vaccine_preventable: "Vaccine-preventable",
  hemorrhagic: "Hemorrhagic (natural outbreaks)",
  enteric: "Enteric / WASH",
  mycobacterial: "Mycobacterial",
  vector_borne: "Vector-borne",
  historical: "Historical / natural profiles",
};

const GROUPS = PATHOGENS.reduce<Record<string, PathogenProfile[]>>((acc, p) => {
  (acc[p.category] ??= []).push(p);
  return acc;
}, {});

function PathogenTable({
  enabled,
  activeId,
  onToggle,
  onSetActive,
  visible,
}: Props) {
  if (!visible) return null;

  const groups = GROUPS;

  return (
    <aside className="bastion-pathogen-rail pointer-events-auto" aria-label="Pathogen catalog">
      <div className="osiris-layer-panel glass-panel bastion-pathogen-panel">
        <div className="osiris-layer-panel-head">
          <span className="osiris-layer-panel-title">Pathogens</span>
          <span className="osiris-layer-panel-badge">SEIR drill</span>
        </div>
        <p className="bastion-pathogen-disclaimer">
          Educational natural-disease profiles. Toggle awareness; star sets primary sim
          parameters. Not for weaponization or attack planning.
        </p>
        <div className="osiris-layer-panel-scroll styled-scrollbar bastion-pathogen-scroll">
          {(Object.keys(groups) as PathogenProfile["category"][]).map((cat) => (
            <div key={cat} className="bastion-pathogen-group">
              <div className="osiris-layer-group-head" style={{ cursor: "default" }}>
                <span className="osiris-layer-group-dot" style={{ background: "#5eead4" }} />
                <span className="osiris-layer-group-label">{CATEGORY_LABEL[cat]}</span>
              </div>
              <ul className="osiris-layer-list">
                {groups[cat].map((p) => {
                  const on = !!enabled[p.id];
                  const primary = activeId === p.id;
                  return (
                    <li key={p.id}>
                      <div
                        className={`osiris-layer-row bastion-pathogen-row ${on ? "osiris-layer-row-on" : ""}`}
                      >
                        <button
                          type="button"
                          className="bastion-pathogen-check"
                          aria-pressed={on}
                          aria-label={`${on ? "Disable" : "Enable"} ${p.name}`}
                          onClick={() => onToggle(p.id)}
                        >
                          <span className={`osiris-mini-switch ${on ? "osiris-mini-switch-on" : ""}`}>
                            <span className="osiris-mini-switch-thumb" />
                          </span>
                        </button>
                        <button
                          type="button"
                          className="bastion-pathogen-main"
                          onClick={() => {
                            if (!on) onToggle(p.id);
                            onSetActive(p.id);
                          }}
                          aria-label={`Set ${p.name} as primary scenario pathogen`}
                          aria-current={primary ? "true" : undefined}
                        >
                          <span className="osiris-layer-copy">
                            <span className="osiris-layer-name">
                              {primary ? "★ " : ""}
                              {p.name}
                            </span>
                            <span className="osiris-layer-hint">
                              R₀ {p.r0Range[0]}–{p.r0Range[1]} · CFR ~
                              {(p.cfrBallpark * 100).toFixed(p.cfrBallpark >= 0.1 ? 0 : 1)}%
                            </span>
                          </span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

export default memo(PathogenTable);
