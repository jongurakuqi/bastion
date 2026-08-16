"use client";

type Props = {
  liveCount: number;
  impactCount: number;
  scenarioName: string;
  onLoadScenario: () => void;
};

export default function StatusBar({ liveCount, impactCount, scenarioName, onLoadScenario }: Props) {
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
        <span className="wg-status-label">In flight</span>
        <span className="wg-status-value">{liveCount}</span>
      </div>
      <div className="wg-status-group">
        <span className="wg-status-label">Impacts</span>
        <span className="wg-status-value">{impactCount}</span>
      </div>
      <div className="wg-status-disclaimer">
        Unclassified model · open-source parameters · illustrative aim points · not for operational targeting
      </div>
    </div>
  );
}
