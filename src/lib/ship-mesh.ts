import * as THREE from "three";
import type { Group, Material, Mesh } from "three";
import type { VesselKind } from "@/lib/marinetraffic";
import { VESSEL_KIND_HEX } from "@/lib/vessel-styles";

type MeshKey = VesselKind | "selected";

const meshCache = new Map<MeshKey, Group>();

function tintEmissive(group: Group, hex: number, intensity: number) {
  group.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as Material & {
      emissive?: THREE.Color;
      emissiveIntensity?: number;
    };
    if (mat.emissive) {
      mat.emissive.setHex(hex);
      mat.emissiveIntensity = intensity;
    }
  });
}

/** Single uniform ship silhouette — color only varies by vessel kind. */
function buildUniformShip(colorHex: number, selected: boolean): Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.5,
    roughness: 0.42,
    emissive: new THREE.Color(selected ? 0xfbbf24 : 0x0a1520),
    emissiveIntensity: selected ? 0.45 : 0.1,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.2), hullMat);
  group.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.5, 0, 0);
  group.add(bow);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), hullMat);
  bridge.position.set(-0.18, 0.1, 0);
  group.add(bridge);

  if (selected) tintEmissive(group, 0xfbbf24, 0.5);

  group.scale.setScalar(selected ? 0.52 : 0.4);
  return group;
}

export function buildShipMesh(kind: MeshKey = "cargo"): Group {
  const cached = meshCache.get(kind);
  if (cached) return cached.clone();

  const group =
    kind === "selected"
      ? buildUniformShip(0xfef3c7, true)
      : buildUniformShip(VESSEL_KIND_HEX[kind], false);

  group.name = `ship-${kind}`;
  meshCache.set(kind, group);
  return group.clone();
}

export function shipMeshFor(kind: VesselKind | undefined, selected: boolean): Group {
  if (selected) return buildShipMesh("selected");
  return buildShipMesh(kind || "other");
}
