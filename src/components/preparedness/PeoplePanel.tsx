"use client";

import { useMemo, useState } from "react";
import { LINK_TABLE, stepWorld } from "@/lib/agents/links";
import { agentAt, createDot, type Agent, type InfectionState } from "@/lib/agents/model";
import { decide, needsAt } from "@/lib/agents/utility";
import { createWorld, readWorld, setInput, type SharedWorld } from "@/lib/agents/world";
import HoloPanel from "./HoloPanel";

const DOT_PEOPLE = 10_000;
const SHOWN = [120, 860, 2400, 5100, 7300, 9100];

const AGE: Record<string, string> = {
  child: "Child",
  teen: "Teen",
  young: "Young adult",
  adult: "Adult",
  older: "Older adult",
  elder: "Elder",
};

const JOB: Record<string, string> = {
  child: "At home",
  student: "Student",
  office: "Office worker",
  nurse: "Nurse",
  teacher: "Teacher",
  driver: "Driver",
  shop: "Shop worker",
  farmer: "Farmer",
  labourer: "Day labourer",
  caregiver: "Caregiver",
  night: "Night worker",
  retiree: "Retiree",
  unemployed: "Unemployed",
  tourist: "Tourist",
  border: "Cross-border commuter",
};

const SICK: Record<InfectionState, string> = {
  susceptible: "Not infected",
  exposed: "Exposed",
  infectious: "Infectious",
  severe: "Severely ill",
  recovered: "Recovered",
  dead: "Dead",
};

function cloneWorld(world: SharedWorld): SharedWorld {
  return {
    seed: world.seed,
    day: world.day,
    values: { ...world.values },
    past: world.past.map((sample) => ({ day: sample.day, values: { ...sample.values } })),
  };
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function sentence(world: SharedWorld): string {
  const infection = readWorld(world, "infection");
  const known = readWorld(world, "knownInfection");
  const fear = readWorld(world, "fear");
  if (infection - known > 0.2) {
    return "The outbreak is ahead of what people know. This list still uses the older figure.";
  }
  if (fear > 0.35) {
    return "Fear has caught up, so compliance is higher and people move less.";
  }
  return "A calm day. People know little infection, so fear stays low.";
}

function PersonCard({ agent, world, hour }: { agent: Agent; world: SharedWorld; hour: number }) {
  const choice = decide(agent, needsAt(agent, hour, world), world, { hour, weekday: 2 });
  return (
    <>
    <dl className="cc-list">
      <div className="cc-row">
        <dt>Age</dt>
        <dd>{AGE[agent.age]}</dd>
      </div>
      <div className="cc-row">
        <dt>Household</dt>
        <dd>
          {agent.householdSize} people, id {agent.householdId}
        </dd>
      </div>
      <div className="cc-row">
        <dt>Work</dt>
        <dd>{JOB[agent.occupation]}</dd>
      </div>
      <div className="cc-row">
        <dt>Income</dt>
        <dd>{agent.income}</dd>
      </div>
      <div className="cc-row">
        <dt>Health</dt>
        <dd>{agent.health === "none" ? "No flagged condition" : agent.health}</dd>
      </div>
      <div className="cc-row">
        <dt>Vaccine</dt>
        <dd>{agent.vax}</dd>
      </div>
      <div className="cc-row">
        <dt>Trust</dt>
        <dd>{agent.trust.toFixed(2)}</dd>
      </div>
      <div className="cc-row">
        <dt>Risk tolerance</dt>
        <dd>{agent.risk.toFixed(2)}</dd>
      </div>
      <div className="cc-row">
        <dt>Gets word from</dt>
        <dd>{agent.sources.length ? agent.sources.join(", ") : "no listed source"}</dd>
      </div>
      <div className="cc-row">
        <dt>Contacts</dt>
        <dd>
          home {agent.contacts.household}, work {agent.contacts.workplace}, friends {agent.contacts.friends}
        </dd>
      </div>
      <div className="cc-row">
        <dt>Gets around</dt>
        <dd>{agent.mobility}</dd>
      </div>
      <div className="cc-row">
        <dt>Infection</dt>
        <dd>
          {SICK[agent.infection]}, day {agent.stateDays}
        </dd>
      </div>
      <div className="cc-row">
        <dt>Would do</dt>
        <dd>{choice.label}</dd>
      </div>
      <div className="cc-row">
        <dt>Top needs</dt>
        <dd>{choice.topNeeds.map((need) => need.label.toLowerCase()).join(", ")}</dd>
      </div>
    </dl>
    <p className="cc-note">{choice.why}</p>
    </>
  );
}

export default function PeoplePanel() {
  const [world, setWorld] = useState(() => createWorld(3));
  const [picked, setPicked] = useState<number | null>(null);
  const [hour, setHour] = useState(10);
  const known = readWorld(world, "knownInfection");
  const dot = useMemo(() => createDot(DOT_PEOPLE, world.seed, known), [known, world.seed]);
  const agents = useMemo(() => SHOWN.map((index) => agentAt(dot, index)), [dot]);
  const pickedAgent = picked === null ? null : agents.find((agent) => agent.id === picked) ?? null;
  const sick = dot.people - dot.infection.susceptible;

  const outbreak = () => {
    setWorld((current) => {
      const next = cloneWorld(current);
      setInput(next, "infection", 0.85);
      setInput(next, "hospitalLoad", 0.7);
      setInput(next, "news", 0.8);
      return next;
    });
  };

  const nextDay = () => {
    setWorld((current) => {
      const next = cloneWorld(current);
      stepWorld(next, 1);
      return next;
    });
  };

  return (
    <HoloPanel
      id="people-day"
      title="People"
      kind="work"
      badge={`${sick.toLocaleString()} known sick`}
      width={320}
      pinned
      maxBody={() => 460}
      defaultPos={() => ({ x: 16, y: 64 })}
    >
      <div className="cc-body">
        <p className="cc-note">
          One dot stands for {DOT_PEOPLE.toLocaleString()} people. Each person picks one open activity from their needs and from what they know.
        </p>
        <p className="cc-note">{sentence(world)}</p>
        <dl className="cc-list">
          <div className="cc-row">
            <dt>Day</dt>
            <dd>{world.day.toFixed(0)}</dd>
          </div>
          <div className="cc-row">
            <dt>True infection</dt>
            <dd>{pct(readWorld(world, "infection"))}</dd>
          </div>
          <div className="cc-row">
            <dt>What people know</dt>
            <dd>{pct(known)}</dd>
          </div>
          <div className="cc-row">
            <dt>Fear</dt>
            <dd>{pct(readWorld(world, "fear"))}</dd>
          </div>
          <div className="cc-row">
            <dt>Compliance</dt>
            <dd>{pct(readWorld(world, "compliance"))}</dd>
          </div>
          <div className="cc-row">
            <dt>Mobility</dt>
            <dd>{pct(readWorld(world, "mobility"))}</dd>
          </div>
        </dl>
        <div className="pp-meter" title="Share of this dot who are not susceptible, from what people know">
          <span style={{ width: `${(sick / DOT_PEOPLE) * 100}%` }} />
        </div>
        <div className="pp-actions">
          <button type="button" className="cc-fly" onClick={outbreak}>
            Outbreak
          </button>
          <button type="button" className="cc-fly" onClick={nextDay}>
            Next day
          </button>
          {(
            [
              [3, "03:00"],
              [10, "10:00"],
              [19, "19:00"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={hour === value ? "cc-fly is-on" : "cc-fly"}
              aria-pressed={hour === value}
              onClick={() => setHour(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <ul className="pp-list">
          {agents.map((agent) => {
            const choice = decide(agent, needsAt(agent, hour, world), world, { hour, weekday: 2 });
            return (
              <li key={agent.id}>
                <button
                  type="button"
                  className={agent.id === picked ? "pp-person is-on" : "pp-person"}
                  onClick={() => setPicked(agent.id === picked ? null : agent.id)}
                >
                  <span>
                    {AGE[agent.age]} {JOB[agent.occupation].toLowerCase()}
                  </span>
                  <span>{choice.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {pickedAgent && <PersonCard agent={pickedAgent} world={world} hour={hour} />}
        <p className="cc-note">
          {LINK_TABLE.filter((row) => row.status === "applied").length} links are running. Fear moves once the day counter reaches 3. What people know catches up once it reaches 4. The map epidemic is still a separate step.
        </p>
      </div>
    </HoloPanel>
  );
}
