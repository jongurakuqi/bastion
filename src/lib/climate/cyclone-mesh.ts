import * as THREE from "three";

let cached: THREE.Object3D | null = null;

function buildCyclonePrototype(): THREE.Group {
  const group = new THREE.Group();
  const arms = 3;
  for (let i = 0; i < arms; i++) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.12, 0.04, 0),
      new THREE.Vector3(0.22, 0, 0)
    );
    const tube = new THREE.TubeGeometry(curve, 16, 0.012, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(tube, mat);
    mesh.rotation.z = (i / arms) * Math.PI * 2;
    group.add(mesh);
  }
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  group.add(core);
  return group;
}

/** New instance from cached prototype — one per cyclone id in the globe mesh pool. */
export function instantiateCycloneMesh(): THREE.Object3D {
  if (!cached) cached = buildCyclonePrototype();
  return cached.clone();
}

export function cycloneMeshFor(): THREE.Object3D {
  return instantiateCycloneMesh();
}
