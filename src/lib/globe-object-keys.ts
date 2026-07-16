import type { GlobalConflict } from "@/lib/global-conflicts";
import type { SatellitePosition } from "@/lib/satellites";
import type { VesselPosition } from "@/lib/marinetraffic";

export type CycloneGlobeObject = {
  objectKind: "cyclone";
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export type SatGlobeObject = SatellitePosition & {
  objectKind: "satellite";
  isSatSelected: boolean;
};

export type VesselGlobeObject = VesselPosition & {
  objectKind: "vessel";
  isSelected: boolean;
};

export type ConflictGlobeObject = GlobalConflict & {
  objectKind: "conflict";
};

export type GlobeSceneObject =
  | SatGlobeObject
  | VesselGlobeObject
  | CycloneGlobeObject
  | ConflictGlobeObject;

export function globeObjectMeshKey(o: GlobeSceneObject): string {
  switch (o.objectKind) {
    case "conflict":
      return `c:${o.id}`;
    case "vessel":
      return `v:${o.id}`;
    case "satellite":
      return `s:${o.noradId}`;
    case "cyclone":
      return `cy:${o.id}`;
  }
}

export function activeGlobeMeshKeys(objects: GlobeSceneObject[]): ReadonlySet<string> {
  return new Set(objects.map(globeObjectMeshKey));
}
