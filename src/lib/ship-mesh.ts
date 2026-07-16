import * as THREE from "three";
import type { Group } from "three";
import type { ShipCategory } from "@/lib/ship-categories";
import { vesselCategoryHex } from "@/lib/vessel-styles";

type MeshKey = ShipCategory | "selected";

const meshCache = new Map<MeshKey, Group>();

/** Small heading arrow on the globe — matte category color, no emissive glow. */
function buildUniformShip(colorHex: number, selected: boolean): Group {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.05,
    roughness: 0.88,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const stern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.14), mat);
  stern.position.set(-0.12, 0, 0);
  group.add(stern);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 3), mat);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.22, 0, 0);
  group.add(bow);

  group.scale.setScalar(selected ? 0.18 : 0.13);
  return group;
}

function prototypeFor(kind: MeshKey): Group {
  let proto = meshCache.get(kind);
  if (!proto) {
    const hex = kind === "selected" ? 0xd4d4d8 : vesselCategoryHex(kind);
    proto = buildUniformShip(hex, kind === "selected");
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
  mesh.scale.setScalar(selected ? 0.18 : 0.13);
}
