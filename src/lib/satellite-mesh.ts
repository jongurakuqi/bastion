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
export function buildSatelliteMesh(kind: MeshKey = "comms"): Group {
  const cached = meshCache.get(kind);
  if (cached) return cached.clone();

  const group = new THREE.Group();
  group.name = `satellite-${kind}`;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: kind === "selected" ? 0xaabbcc : 0x8b95a8,
    metalness: 0.72,
    roughness: 0.32,
    emissive: new THREE.Color(kind === "selected" ? 0xa78bfa : 0x1a2030),
    emissiveIntensity: kind === "selected" ? 0.65 : 0.1,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    metalness: 0.35,
    roughness: 0.45,
    emissive: new THREE.Color(0x0a1628),
    emissiveIntensity: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc9a227,
    metalness: 0.85,
    roughness: 0.25,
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
  meshCache.set(kind, group);
  return group.clone();
}

export function satelliteMeshFor(kind: SatelliteKind | undefined, selected: boolean): Group {
  if (selected) return buildSatelliteMesh("selected");
  return buildSatelliteMesh(kind || "comms");
}
