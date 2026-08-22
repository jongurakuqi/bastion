"use client";

type Props = {
  infectious: number;
  hospitalized: number;
  deaths: number;
  supplyUnits: number;
  scenarioName: string;
  onLoadScenario: () => void;
};

export default function StatusBar({
  infectious,
  hospitalized,
  deaths,
  supplyUnits,
  scenarioName,
  onLoadScenario,
}: Props) {
  return (
    <div className="wg-status">
      <div className="wg-status-group">
        <span className="wg-status-label">Scenario</span>
        <button type="button" className="wg-status-value wg-status-scenario" onClick={onLoadScenario}>
          {scenarioName}
          <span className="wg-status-chev" aria-hidden>
            ▾
          </span>
        </button>
      </div>
      <div className="wg-status-group">
        <span className="wg-status-label">Infectious</span>
        <span className="wg-status-value">{Math.round(infectious).toLocaleString()}</span>
      </div>
      <div className="wg-status-group">
        <span className="wg-status-label">Hospitalized</span>
        <span className="wg-status-value">{Math.round(hospitalized).toLocaleString()}</span>
      </div>
      <div className="wg-status-group">
        <span className="wg-status-label">Deaths</span>
        <span className="wg-status-value">{Math.round(deaths).toLocaleString()}</span>
      </div>
      <div className="wg-status-group">
        <span className="wg-status-label">MCM stock</span>
        <span className="wg-status-value">{Math.round(supplyUnits).toLocaleString()}</span>
      </div>
      <div className="wg-status-disclaimer">
        Civilian preparedness drill · educational SEIR model · not clinical guidance · not for bioweapon or attack planning
      </div>
    </div>
  );
}
