import type { Group, Material, Mesh, Object3D } from "three";

function disposeMaterial(mat: Material | undefined) {
  if (!mat) return;
  mat.dispose();
}

/** Release GPU buffers for a custom globe object (and its children). */
export function disposeThreeObject(root: Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else disposeMaterial(mat as Material);
  });
}

/** One stable mesh instance per map object id — avoids clone() on every objectsData refresh. */
export class GlobeMeshPool {
  private readonly meshes = new Map<string, Group>();

  acquire(key: string, factory: () => Group): Group {
    let mesh = this.meshes.get(key);
    if (!mesh) {
      mesh = factory();
      this.meshes.set(key, mesh);
    }
    return mesh;
  }

  /** Drop meshes whose objects left the scene. */
  sync(activeKeys: ReadonlySet<string>): void {
    for (const [key, mesh] of this.meshes) {
      if (activeKeys.has(key)) continue;
      disposeThreeObject(mesh);
      this.meshes.delete(key);
    }
  }

  entriesWithPrefix(prefix: string): [string, Group][] {
    return [...this.meshes.entries()].filter(([k]) => k.startsWith(prefix));
  }

  clear(): void {
    for (const mesh of this.meshes.values()) disposeThreeObject(mesh);
    this.meshes.clear();
  }
}
