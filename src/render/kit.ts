import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Procedural stand-ins, one merged vertex-coloured mesh (= one draw call) per item. Units are metres.
 * Standing items: base at y = 0, front towards +z. Wall items: centred, back at z = 0.
 */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, tilt = 0): this {
    const r = Math.min(0.025, w / 3, h / 3, d / 3);
    return this.add(new RoundedBoxGeometry(w, h, d, 2, r).rotateX(tilt), x, y, z, color);
  }

  /** Upright cylinder or cone; `axis` lays it along x or z. */
  tube(r1: number, r2: number, h: number, x: number, y: number, z: number, color: string, axis: 'x' | 'y' | 'z' = 'y'): this {
    const g = new THREE.CylinderGeometry(r1, r2, h, 20);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, x, y, z, color);
  }

  ball(r: number, x: number, y: number, z: number, color: string, sy = 1, detail = 14): this {
    return this.add(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)).scale(1, sy, 1), x, y, z, color);
  }

  /** Straight tube between two points. */
  rod(a: [number, number, number], b: [number, number, number], r: number, color: string): this {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    const c = from.add(to).multiplyScalar(0.5);
    return this.add(g, c.x, c.y, c.z, color);
  }

  /** Connected tubes with rounded joints. */
  path(points: [number, number, number][], r: number, color: string): this {
    points.slice(1).forEach((p, i) => this.rod(points[i]!, p, r, color));
    points.slice(1, -1).forEach((p) => this.ball(r, ...p, color, 1, 8));
    return this;
  }

  ring(r: number, thick: number, x: number, y: number, z: number, color: string): this {
    return this.add(new THREE.TorusGeometry(r, thick, 8, 24), x, y, z, color);
  }

  add(g: THREE.BufferGeometry, x: number, y: number, z: number, color: string): this {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute('uv');
    flat.translate(x, y, z);
    const c = new THREE.Color(color);
    const n = flat.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(flat);
    return this;
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return merged;
  }
}

export const legs = (k: Kit, w: number, d: number, h: number, t: number, color: string) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(t, h, t, sx * (w / 2 - t / 2), h / 2, sz * (d / 2 - t / 2), color);
  return k;
};
