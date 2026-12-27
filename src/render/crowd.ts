import * as THREE from 'three';

/** Draws any number of different pieces that share a material in one call. */
export class Crowd {
  readonly mesh: THREE.BatchedMesh;
  private instances = 32;
  private vertices = 60_000;
  private readonly shapes = new Map<string, { id: number; uses: number }>();
  private readonly members = new Map<string, { id: number; shape: string }>();

  constructor(material: THREE.Material, casts: boolean) {
    this.mesh = new THREE.BatchedMesh(this.instances, this.vertices, 0, material);
    this.mesh.castShadow = casts;
    this.mesh.receiveShadow = true;
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false; // each piece is checked on its own
    this.mesh.visible = false;
  }

  /** `shape` names the geometry: pieces with the same name share it. */
  add(uid: string, shape: string, geometry: THREE.BufferGeometry): void {
    let s = this.shapes.get(shape);
    if (!s) this.shapes.set(shape, (s = { id: this.store(geometry), uses: 0 }));
    s.uses++;
    if (this.members.size >= this.instances) this.mesh.setInstanceCount((this.instances *= 2));
    this.members.set(uid, { id: this.mesh.addInstance(s.id), shape });
    this.mesh.visible = true;
  }

  place(uid: string, at: THREE.Matrix4): void {
    this.mesh.setMatrixAt(this.members.get(uid)!.id, at);
  }

  show(uid: string, visible: boolean): void {
    this.mesh.setVisibleAt(this.members.get(uid)!.id, visible);
  }

  remove(uid: string): void {
    const m = this.members.get(uid);
    if (!m) return;
    this.members.delete(uid);
    this.mesh.deleteInstance(m.id);
    const s = this.shapes.get(m.shape)!;
    if (--s.uses === 0) {
      this.shapes.delete(m.shape);
      this.mesh.deleteGeometry(s.id);
    }
    this.mesh.visible = this.members.size > 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  private store(g: THREE.BufferGeometry): number {
    const n = g.getAttribute('position').count;
    if (this.mesh.unusedVertexCount < n) this.mesh.optimize(); // closes the gaps deleted shapes left
    if (this.mesh.unusedVertexCount < n) this.mesh.setGeometrySize((this.vertices = Math.max(this.vertices * 2, this.vertices + n)), 0);
    return this.mesh.addGeometry(g);
  }
}
