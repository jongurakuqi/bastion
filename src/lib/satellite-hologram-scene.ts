import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";

const LIGHT_KEY = "so-hologram-lights";

/** MeshStandardMaterial needs lights — inject when showGlobe=false. */
export function ensureHologramSceneLights(g: GlobeMethods): void {
  const scene = g.scene();
  if (scene.getObjectByName(LIGHT_KEY)) return;

  const rig = new THREE.Group();
  rig.name = LIGHT_KEY;

  // Ambient kept moderate so the directional key still sculpts the satellite form.
  const ambient = new THREE.AmbientLight(0xbfeaff, 0.75);
  rig.add(ambient);

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(3, 2, 4);
  rig.add(key);

  const fill = new THREE.DirectionalLight(0x00e5ff, 1.0);
  fill.position.set(-4, -1, 2);
  rig.add(fill);

  const rim = new THREE.PointLight(0xa78bfa, 1.4, 0, 2);
  rim.position.set(0, 0, 6);
  rig.add(rim);

  scene.add(rig);
}

/**
 * Scale hologram meshes (globe units, radius=100). Modest boost when zoomed out
 * so the bus + panels stay legible without dominating the globe.
 */
export function hologramObjectScale(
  mapZoom: number,
  altKm: number,
  selected: boolean
): number {
  const zoomBoost = Math.min(1.55, Math.max(0.68, 2.05 - mapZoom * 0.34));
  const altBoost = 1 + Math.min(0.28, altKm / 45_000);
  const base = selected ? 0.88 : 0.68;
  return base * zoomBoost * altBoost;
}

/** Bright point halo radius (react-globe.gl angular units). */
export function hologramPointRadius(
  mapZoom: number,
  altKm: number,
  selected: boolean
): number {
  const zoomBoost = Math.min(0.72, Math.max(0.3, 0.82 - mapZoom * 0.055));
  const altBoost = 1 + Math.min(0.45, altKm / 35_000);
  return (selected ? zoomBoost * 1.5 : zoomBoost) * altBoost;
}
