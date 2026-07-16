import * as THREE from "three";
import type { Group, Material, Mesh } from "three";
import type { VesselKind } from "@/lib/marinetraffic";
import type { ShipCategory } from "@/lib/ship-categories";
import { vesselCategoryHex } from "@/lib/vessel-styles";

type MeshKey = ShipCategory | "selected";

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

/** Small heading arrow on the globe — color by vessel category. */
function buildUniformShip(colorHex: number, selected: boolean): Group {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.15,
    roughness: 0.72,
    emissive: new THREE.Color(selected ? 0xfbbf24 : 0x000000),
    emissiveIntensity: selected ? 0.18 : 0,
  });

  const stern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.14), mat);
  stern.position.set(-0.12, 0, 0);
  group.add(stern);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 3), mat);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.22, 0, 0);
  group.add(bow);

  if (selected) tintEmissive(group, 0xfbbf24, 0.18);

  group.scale.setScalar(selected ? 0.2 : 0.14);
  return group;
}

function prototypeFor(kind: MeshKey): Group {
  let proto = meshCache.get(kind);
  if (!proto) {
    proto =
      kind === "selected"
        ? buildUniformShip(0xfef3c7, true)
        : buildUniformShip(vesselCategoryHex(kind), false);
    proto.name = `ship-${kind}`;
    meshCache.set(kind, proto);
  }
  return proto;
}

export function instantiateShipMesh(kind: MeshKey = "other"): Group {
  return prototypeFor(kind).clone();
}

export function shipMeshFor(
  category: ShipCategory | undefined,
  selected: boolean
): Group {
  if (selected) return instantiateShipMesh("selected");
  return instantiateShipMesh(category || "other");
}

export function applyShipMeshAppearance(mesh: Group, selected: boolean): void {
  mesh.scale.setScalar(selected ? 0.2 : 0.14);
}
