/**
 * Static inventory of the street-people code: which files hold it, who imports them, and every
 * line that reads an unseeded source (Math.random, Date.now, performance.now, new Date()).
 * Reads source text only. Writes docs/audit/prompt-23/data/npc-inventory.json.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";

import { ROLES } from "@/lib/hologram/people";
import { MAX_STEPS, PATTERN_COUNT, P_DEST, P_HOME, P_HOMEWARD, P_LINGER, P_MEET, stepCount, stepKind } from "@/lib/hologram/patterns";
import { MAX_PEOPLE, crowdHeadcount } from "@/lib/preparedness/street-crowd";

import { DOING_SENTENCES, VISIBLE_ACTIVITIES } from "./lib/pattern";
import { REPO, writeJson } from "./lib/out";

const SYSTEMS: { id: string; what: string; files: string[] }[] = [
  {
    id: "hologram-street-people",
    what: "CityCrowd: the people drawn on real streets at street level (the ones a player sees).",
    files: ["src/lib/hologram/city-engine.ts", "src/lib/hologram/people.ts", "src/lib/hologram/patterns.ts", "src/components/preparedness/HologramCityLayer.ts"],
  },
  {
    id: "flat-map-sidewalk-dots",
    what: "StreetCrowd: dots on a synthetic street grid of the flat map, faded out before street level.",
    files: ["src/lib/preparedness/street-crowd.ts", "src/components/preparedness/StreetCrowdLayer.ts"],
  },
  {
    id: "needs-agents",
    what: "Needs-driven utility agents behind the People panel. Not placed on any street.",
    files: ["src/lib/agents/model.ts", "src/lib/agents/utility.ts", "src/lib/agents/world.ts", "src/lib/agents/links.ts"],
  },
];

const UNSEEDED = /Math\.random\(|Date\.now\(|performance\.now\(|new Date\(\)/;

function walk(dir: string, out: string[]) {
  for (const name of readdirSync(dir)) {
    const full = `${dir}/${name}`;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
}

function grep(file: string, re: RegExp): { line: number; text: string }[] {
  const hits: { line: number; text: string }[] = [];
  readFileSync(`${REPO}${file}`, "utf8")
    .split("\n")
    .forEach((text, k) => {
      if (re.test(text)) hits.push({ line: k + 1, text: text.trim().slice(0, 160) });
    });
  return hits;
}

export function runInventory() {
  const all: string[] = [];
  walk(`${REPO}src`, all);
  const rel = all.map((f) => f.slice(REPO.length));
  const text = new Map(rel.map((f) => [f, readFileSync(`${REPO}${f}`, "utf8")]));

  const importers = (file: string): string[] => {
    const stem = file.replace(/^src\//, "").replace(/\.tsx?$/, "");
    const base = stem.split("/").pop()!;
    const found: string[] = [];
    for (const [f, body] of text) {
      if (f === file) continue;
      if (body.includes(`@/${stem}"`) || new RegExp(`from "\\.{1,2}/(?:[\\w-]+/)*${base}"`).test(body)) found.push(f);
    }
    return found.sort();
  };

  const callers = (symbol: string): string[] => {
    const re = new RegExp(`\\b${symbol}\\(`);
    const found: string[] = [];
    for (const [f, body] of text) {
      body.split("\n").forEach((line, k) => {
        if (re.test(line) && !/export function/.test(line)) found.push(`${f}:${k + 1}`);
      });
    }
    return found;
  };

  const systems = SYSTEMS.map((s) => ({
    id: s.id,
    what: s.what,
    files: s.files.map((f) => ({
      file: f,
      lines: text.get(f)!.split("\n").length,
      importedBy: importers(f),
      unseededSources: grep(f, UNSEEDED),
    })),
  }));

  const kinds = new Uint32Array(8);
  for (let p = 0; p < PATTERN_COUNT; p++) for (let s = 0; s < stepCount[p]!; s++) kinds[stepKind[p * MAX_STEPS + s]!]!++;

  const runSeed = callers("parseSeed").concat(grep("src/lib/hologram/city-engine.ts", /seed: mesh\.x/).map((h) => `src/lib/hologram/city-engine.ts:${h.line} ${h.text}`));

  const body = {
    systems,
    hologramStreetPeople: {
      roles: [...ROLES],
      behaviourBranchesDrawn: VISIBLE_ACTIVITIES,
      behaviourSentences: DOING_SENTENCES,
      decidedAt: "src/lib/hologram/people.ts (poseAtHour)",
      dayPatternTable: { patterns: PATTERN_COUNT, usedFor: grep("src/lib/hologram/city-engine.ts", /t\.pat\[|pat:/).map((h) => `city-engine.ts:${h.line} ${h.text}`) },
      deadPolicyCode: { mobilityFactor: callers("mobilityFactor"), streetShare: callers("streetShare") },
    },
    flatMapDots: {
      cap: MAX_PEOPLE,
      munichHeadcount: crowdHeadcount(1_800_000),
      stepKindsInTable: { meet: kinds[P_MEET], linger: kinds[P_LINGER], destination: kinds[P_DEST], homeward: kinds[P_HOMEWARD], home: kinds[P_HOME] },
    },
    runSeedReaders: runSeed,
    panelSentences: [
      ...grep("src/components/preparedness/BuildingCard.tsx", /1,000 day patterns/).map((h) => `BuildingCard.tsx:${h.line} ${h.text}`),
      ...grep("src/components/preparedness/CityDetailPanel.tsx", /1,000 day patterns/).map((h) => `CityDetailPanel.tsx:${h.line} ${h.text}`),
      ...grep("src/lib/hologram/city-engine.ts", /A share of residents stays/).map((h) => `city-engine.ts:${h.line} ${h.text}`),
    ],
  };
  writeJson("npc-inventory", body);
  return body;
}
