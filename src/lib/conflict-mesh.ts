import * as THREE from "three";
import type { Group } from "three";
import type { ConflictSeverity } from "@/lib/global-conflicts";
import { CONFLICT_COLORS } from "@/lib/global-conflicts";

const meshCache = new Map<string, Group>();

function hexToThree(hex: string): number {
  return Number.parseInt(hex.replace("#", ""), 16);
}

function buildWarEmblemMesh(color: number, selected: boolean): Group {
  const group = new THREE.Group();
  group.name = "conflict-war";

  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.4,
    roughness: 0.22,
    emissive: new THREE.Color(color),
    emissiveIntensity: selected ? 1.15 : 0.85,
    transparent: true,
    opacity: 0.96,
  });

  const oct = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 8), bodyMat);
  oct.rotation.x = Math.PI / 2;
  group.add(oct);

  const crossMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1,
    metalness: 0,
    roughness: 0.35,
  });
  const barH = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.06), crossMat);
  barH.position.z = 0.1;
  group.add(barH);
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.06), crossMat);
  barV.position.z = 0.1;
  group.add(barV);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: selected ? 0.5 : 0.32,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.58, 8), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.06;
  group.add(ring);

  return group;
}

function buildWarningTriangleMesh(color: number, selected: boolean): Group {
  const group = new THREE.Group();
  group.name = "conflict-warn";

  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.35,
    roughness: 0.25,
    emissive: new THREE.Color(color),
    emissiveIntensity: selected ? 1.1 : 0.75,
    transparent: true,
    opacity: 0.95,
  });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 3), bodyMat);
  cone.rotation.x = Math.PI;
  group.add(cone);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: selected ? 0.55 : 0.35,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.52, 3), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.08;
  group.add(ring);

  const markMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.9,
    metalness: 0,
    roughness: 0.4,
  });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), markMat);
  bar.position.set(0, 0.02, 0.14);
  group.add(bar);
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), markMat);
  dot.position.set(0, -0.14, 0.14);
  group.add(dot);

  return group;
}

function buildConflictPrototype(severity: ConflictSeverity, selected: boolean): Group {
  const color = hexToThree(CONFLICT_COLORS[severity]);
  if (severity === "war") return buildWarEmblemMesh(color, selected);
  return buildWarningTriangleMesh(color, selected);
}

function prototypeFor(severity: ConflictSeverity, selected: boolean): Group {
  const key = `${severity}-${selected}`;
  let proto = meshCache.get(key);
  if (!proto) {
    proto = buildConflictPrototype(severity, selected);
    meshCache.set(key, proto);
  }
  return proto;
}

/** New instance from cached prototype — caller must keep one per globe object id. */
export function instantiateConflictMesh(
  severity: ConflictSeverity,
  selected = false
): Group {
  return prototypeFor(severity, selected).clone();
}

/** @deprecated Use instantiateConflictMesh via GlobeMeshPool */
export function conflictMeshFor(severity: ConflictSeverity, selected = false): Group {
  return instantiateConflictMesh(severity, selected);
}

export function applyConflictMeshAppearance(
  mesh: Group,
  severity: ConflictSeverity,
  selected: boolean
): void {
  mesh.scale.setScalar(selected ? 1.28 : 1);
  const color = hexToThree(CONFLICT_COLORS[severity]);
  mesh.traverse((child) => {
    const m = child as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (!mat) return;
    if ("emissive" in mat && mat.emissive) {
      mat.emissive.setHex(color);
      mat.emissiveIntensity = selected ? 1.1 : 0.75;
    }
    if ("color" in mat && mat.color) mat.color.setHex(color);
    if ("opacity" in mat && mat.opacity !== undefined) {
      mat.opacity = selected && mat.type === "MeshBasicMaterial" ? 0.55 : mat.opacity;
    }
    mat.needsUpdate = true;
  });
}
