import * as THREE from "three";
import type { Group, Material, Mesh } from "three";
import type { SatelliteKind } from "@/lib/satellites";

type MeshKey = SatelliteKind | "selected";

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

function addStandardBus(group: THREE.Group, bodyMat: THREE.Material, panelMat: THREE.Material) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.42), bodyMat);
  group.add(body);
  const panelGeo = new THREE.BoxGeometry(1.35, 0.04, 0.55);
  const panelL = new THREE.Mesh(panelGeo, panelMat);
  panelL.position.set(-0.95, 0, 0);
  group.add(panelL);
  const panelR = new THREE.Mesh(panelGeo, panelMat);
  panelR.position.set(0.95, 0, 0);
  group.add(panelR);
}

/** Distinct procedural meshes per real satellite class (CelesTrak name/group). */
function buildSatellitePrototype(kind: MeshKey): Group {
  const group = new THREE.Group();
  group.name = `satellite-${kind}`;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: kind === "selected" ? 0xeef6ff : 0xcdd7e6,
    metalness: 0.78,
    roughness: 0.28,
    emissive: new THREE.Color(kind === "selected" ? 0x5eead4 : 0x2a3550),
    emissiveIntensity: kind === "selected" ? 0.6 : 0.32,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x2f6fd0,
    metalness: 0.4,
    roughness: 0.4,
    emissive: new THREE.Color(0x1d4ed8),
    emissiveIntensity: 0.42,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c94c,
    metalness: 0.85,
    roughness: 0.25,
    emissive: new THREE.Color(0x6b4e00),
    emissiveIntensity: 0.3,
  });

  if (kind === "iss") {
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.5), bodyMat);
    group.add(core);
    for (let i = -2; i <= 2; i++) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 1.6), panelMat);
      wing.position.set(i * 0.38, 0, 0);
      group.add(wing);
    }
    const lab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.35), bodyMat);
    lab.position.set(0.85, 0.15, 0);
    group.add(lab);
    tintEmissive(group, 0xc4b5fd, 0.35);
  } else if (kind === "weather") {
    addStandardBus(group, bodyMat, panelMat);
    const scan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 20), goldMat);
    scan.rotation.x = Math.PI / 2;
    scan.position.set(0, 0.38, 0);
    group.add(scan);
    tintEmissive(group, 0x38bdf8, 0.3);
  } else if (kind === "earth") {
    addStandardBus(group, bodyMat, panelMat);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.35), panelMat);
    cam.position.set(0, -0.35, 0.15);
    group.add(cam);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 12), goldMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.52, 0.15);
    group.add(lens);
    tintEmissive(group, 0x34d399, 0.28);
  } else if (kind === "station") {
    addStandardBus(group, bodyMat, panelMat);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.07, 16), goldMat);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0, 0.34, 0);
    group.add(dish);
    tintEmissive(group, 0x93c5fd, 0.25);
  } else {
    addStandardBus(group, bodyMat, panelMat);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 14), goldMat);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0, 0.32, 0);
    group.add(dish);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), bodyMat);
    boom.position.set(0, 0.52, 0);
    group.add(boom);
    if (kind === "selected") tintEmissive(group, 0xc4b5fd, 0.65);
  }

  group.scale.setScalar(
    kind === "selected" ? 1.85 : kind === "iss" ? 1.65 : kind === "station" ? 1.35 : 1.2
  );
  return group;
}

function prototypeFor(kind: MeshKey): Group {
  let proto = meshCache.get(kind);
  if (!proto) {
    proto = buildSatellitePrototype(kind);
    proto.name = `satellite-${kind}`;
    meshCache.set(kind, proto);
  }
  return proto;
}

export function instantiateSatelliteMesh(kind: MeshKey = "comms"): Group {
  return prototypeFor(kind).clone();
}

export function satelliteMeshFor(kind: SatelliteKind | undefined, selected: boolean): Group {
  if (selected) return instantiateSatelliteMesh("selected");
  return instantiateSatelliteMesh(kind || "comms");
}

export function applySatelliteMeshAppearance(
  mesh: Group,
  selected: boolean,
  kind: SatelliteKind = "comms"
): void {
  const base = kind === "iss" ? 1.65 : kind === "station" ? 1.35 : 1.2;
  mesh.scale.setScalar(selected ? 1.85 : base);
}

/**
 * Hologram mesh — satellite silhouette only (no square sprite halos).
 * Emissive rim keeps it readable against the dark globe.
 */
export function satelliteHologramMeshFor(
  kind: SatelliteKind | undefined,
  selected: boolean
): Group {
  const core = satelliteMeshFor(kind, selected);
  core.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mesh.material = mat;
    if (mat.emissive) {
      mat.emissive.setHex(selected ? 0x5eead4 : 0x00e5ff);
      mat.emissiveIntensity = selected ? 0.62 : 0.45;
    }
    if (mat.metalness !== undefined) mat.metalness = Math.min(1, mat.metalness + 0.06);
  });
  const base = kind === "iss" ? 1.05 : kind === "station" ? 0.92 : 0.82;
  core.scale.setScalar(selected ? 1.18 : base);
  return core;
}

export function applyHologramMeshAppearance(
  mesh: Group,
  selected: boolean,
  kind: SatelliteKind = "comms",
  scaleMul = 1
): void {
  const base = kind === "iss" ? 1.05 : kind === "station" ? 0.92 : 0.82;
  mesh.scale.setScalar((selected ? 1.18 : base) * scaleMul);
}
