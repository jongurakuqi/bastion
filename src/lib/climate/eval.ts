import type { ChokepointReading, ChokepointId } from "@/lib/chokepoints";
import type { PortReading, PortId } from "@/lib/ports";
import type { MaritimeStatus } from "@/lib/maritime-eval";
import { classifyMaritimeStatus } from "@/lib/maritime-eval";
import type { ClimatePack, ClimatePolygonKind } from "@/lib/climate/types";
import { pointInAnyPolygon } from "@/lib/climate/geo";
import { cycloneThreatensPort } from "@/lib/climate/cyclone-threat";

export type ClimateNexusFlags = {
  showWaterLevels: boolean;
  showIceFog: boolean;
  showCyclones: boolean;
};

export type ClimateImpact = {
  chokepoints: ChokepointReading[];
  ports: PortReading[];
  portAlertIds: PortId[];
  cyclonePortAlerts: string[];
};

function bumpStatus(current: MaritimeStatus, target: MaritimeStatus): MaritimeStatus {
  const rank = { NORMAL: 0, WATCH: 1, ALERT: 2 };
  return rank[target] > rank[current] ? target : current;
}

function waterStressFromDraft(pct: number): number {
  if (pct <= 15) return 0;
  if (pct <= 35) return 0.35;
  if (pct <= 55) return 0.75;
  if (pct <= 75) return 1.15;
  return 1.65;
}

function applyWaterToChoke(
  cp: ChokepointReading,
  draftPct: number,
  enabled: boolean
): ChokepointReading {
  if (!enabled || draftPct <= 0) return cp;
  const extra = waterStressFromDraft(draftPct);
  const stress = Math.round((cp.stress + extra) * 100) / 100;
  const status = classifyMaritimeStatus(stress, cp.detail.criticalNews);
  return { ...cp, stress, status, draftRestrictionPct: draftPct };
}

function polygonsNear(
  lat: number,
  lng: number,
  pack: ClimatePack,
  kind: ClimatePolygonKind
): boolean {
  const polys = pack.areaPolygons.filter((p) => p.kind === kind);
  return pointInAnyPolygon(lat, lng, polys);
}

function applyIceFogChoke(cp: ChokepointReading, pack: ClimatePack, on: boolean): ChokepointReading {
  if (!on) return cp;
  if (!polygonsNear(cp.lat, cp.lng, pack, "fog") && !polygonsNear(cp.lat, cp.lng, pack, "ice")) {
    return cp;
  }
  const stress = Math.round((cp.stress + 0.55) * 100) / 100;
  const status = bumpStatus(cp.status, classifyMaritimeStatus(stress, cp.detail.criticalNews));
  return { ...cp, stress, status };
}

function applyIceFogPort(port: PortReading, pack: ClimatePack, on: boolean): PortReading {
  if (!on) return port;
  if (!polygonsNear(port.lat, port.lng, pack, "fog") && !polygonsNear(port.lat, port.lng, pack, "ice")) {
    return port;
  }
  const stress = Math.round((port.stress + 0.55) * 100) / 100;
  const status = bumpStatus(port.status, classifyMaritimeStatus(stress, port.detail.criticalNews));
  return { ...port, stress, status };
}

export function applyClimateImpacts(
  chokes: ChokepointReading[],
  ports: PortReading[],
  pack: ClimatePack | null,
  flags: ClimateNexusFlags,
  draftByChoke: Partial<Record<ChokepointId, number>>
): ClimateImpact {
  let chokepoints = chokes.map((cp) => {
    const draft = draftByChoke[cp.id] ?? cp.draftRestrictionPct ?? 0;
    let next = applyWaterToChoke(cp, draft, flags.showWaterLevels);
    next = applyIceFogChoke(next, pack ?? { areaPolygons: [], tempAnomalies: [], cyclones: [], generatedAt: "" }, flags.showIceFog);
    return next;
  });

  let portList = ports.map((p) =>
    applyIceFogPort(
      p,
      pack ?? { areaPolygons: [], tempAnomalies: [], cyclones: [], generatedAt: "" },
      flags.showIceFog
    )
  );

  const cyclonePortAlerts: string[] = [];
  const portAlertIds: PortId[] = [];

  if (flags.showCyclones && pack?.cyclones.length) {
    for (const cyclone of pack.cyclones) {
      for (const port of portList) {
        if (cycloneThreatensPort(cyclone, port.lat, port.lng)) {
          portAlertIds.push(port.id);
          cyclonePortAlerts.push(`${cyclone.name} threatens ${port.name}`);
        }
      }
    }
    portList = portList.map((p) => {
      if (!portAlertIds.includes(p.id)) return p;
      const stress = Math.max(p.stress, 1.85);
      return {
        ...p,
        stress,
        status: "ALERT" as const,
        cycloneAlert: true,
      };
    });
  }

  return {
    chokepoints,
    ports: portList,
    portAlertIds: [...new Set(portAlertIds)],
    cyclonePortAlerts,
  };
}
