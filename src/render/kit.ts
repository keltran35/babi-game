import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];
/** Letters as strokes in a box 0.6 wide and 1 high. Only the ones our signs use. */
const GLYPHS: Record<string, readonly Stroke[]> = {
  A: [[0, 0, 0.3, 1], [0.3, 1, 0.6, 0], [0.12, 0.36, 0.48, 0.36]],
  B: [[0, 0, 0, 1], [0, 1, 0.4, 1], [0.4, 1, 0.55, 0.78], [0.55, 0.78, 0.4, 0.53], [0, 0.53, 0.4, 0.53], [0.4, 0.53, 0.6, 0.27], [0.6, 0.27, 0.4, 0], [0.4, 0, 0, 0]],
  C: [[0.6, 0.84, 0.42, 1], [0.42, 1, 0.18, 1], [0.18, 1, 0, 0.75], [0, 0.75, 0, 0.25], [0, 0.25, 0.18, 0], [0.18, 0, 0.42, 0], [0.42, 0, 0.6, 0.16]],
  E: [[0, 0, 0, 1], [0, 1, 0.52, 1], [0, 0.52, 0.42, 0.52], [0, 0, 0.52, 0]],
  H: [[0, 0, 0, 1], [0.58, 0, 0.58, 1], [0, 0.52, 0.58, 0.52]],
  I: [[0.3, 0, 0.3, 1]],
  M: [[0, 0, 0, 1], [0, 1, 0.3, 0.4], [0.3, 0.4, 0.6, 1], [0.6, 1, 0.6, 0]],
  N: [[0, 0, 0, 1], [0, 1, 0.58, 0], [0.58, 0, 0.58, 1]],
  O: [[0.18, 1, 0.42, 1], [0.42, 1, 0.6, 0.75], [0.6, 0.75, 0.6, 0.25], [0.6, 0.25, 0.42, 0], [0.42, 0, 0.18, 0], [0.18, 0, 0, 0.25], [0, 0.25, 0, 0.75], [0, 0.75, 0.18, 1]],
  P: [[0, 0, 0, 1], [0, 1, 0.4, 1], [0.4, 1, 0.58, 0.75], [0.58, 0.75, 0.4, 0.47], [0.4, 0.47, 0, 0.47]],
  T: [[0, 1, 0.6, 1], [0.3, 0, 0.3, 1]],
};
const MARKS: Record<string, readonly Stroke[]> = {
  '\u0300': [[0.18, 1.42, 0.38, 1.24]],
  '\u0301': [[0.22, 1.24, 0.42, 1.42]],
  '\u0302': [[0.12, 1.2, 0.3, 1.38], [0.3, 1.38, 0.48, 1.2]],
  '\u0309': [[0.2, 1.46, 0.36, 1.46], [0.36, 1.46, 0.36, 1.34], [0.36, 1.34, 0.27, 1.22]],
  '\u031b': [[0.52, 0.9, 0.72, 1.06]],
  '\u0323': [[0.28, -0.24, 0.32, -0.24]],
};

/** Which way every corner of a rounded box points; the same for all sizes. */
const corners = new Map<number, { normals: Float32Array; signs: Float32Array }>();

/** Three's RoundedBoxGeometry without texture coordinates, and many times faster: nearly every piece is made of these. */
export function roundedBox(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  let c = corners.get(segments);
  if (!c) {
    const cuts = segments * 2 + 1;
    const cube = new THREE.BoxGeometry(1, 1, 1, cuts, cuts, cuts).toNonIndexed().getAttribute('position').array;
    c = { normals: new Float32Array(cube.length), signs: Float32Array.from(cube, Math.sign) };
    for (let i = 0; i < cube.length; i += 3) {
      const n = [0, 1, 2].map((k) => cube[i + k]! - (c!.signs[i + k]! * 0.5) / cuts);
      const long = Math.hypot(...n);
      n.forEach((v, k) => (c!.normals[i + k] = v / long));
    }
    corners.set(segments, c);
  }
  const r = Math.min(w / 2, h / 2, d / 2, radius);
  const { normals, signs } = c;
  const at = new Float32Array(normals.length);
  const [x, y, z] = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < at.length; i += 3) {
    at[i] = x * signs[i]! + normals[i]! * r;
    at[i + 1] = y * signs[i + 1]! + normals[i + 1]! * r;
    at[i + 2] = z * signs[i + 2]! + normals[i + 2]! * r;
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(at, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals.slice(), 3));
}

/**
 * Procedural stand-ins, one merged vertex-coloured mesh (= one draw call) per item. Units are metres.
 * Standing items: base at y = 0, front towards +z. Wall items: centred, back at z = 0.
 */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, tilt = 0): this {
    const r = Math.min(0.025, w / 3, h / 3, d / 3);
    const g = roundedBox(w, h, d, 2, r);
    return this.add(tilt ? g.rotateX(tilt) : g, x, y, z, color);
  }

  /** Turns everything made so far about the upright axis. */
  turn(angle: number): this {
    this.parts.forEach((g) => g.rotateY(angle));
    return this;
  }

  /** Sharp-edged box, 12 triangles: for the many small things on shelves and signs. */
  block(w: number, h: number, d: number, x: number, y: number, z: number, color: string): this {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, color);
  }

  /** Raised capitals with Vietnamese marks, centred on x; `y` is the baseline, `h` the letter height. */
  text(words: string, x: number, y: number, z: number, h: number, color: string): this {
    const letters = words.normalize('NFD');
    const wide = [...letters].reduce((n, c) => n + (c === ' ' ? 0.45 : GLYPHS[c] ? 0.85 : 0), 0) - 0.25;
    let pen = x - (wide * h) / 2;
    let start = pen;
    for (const c of letters) {
      const strokes = GLYPHS[c] ?? MARKS[c];
      if (c !== ' ' && !strokes) throw new Error(`No glyph for "${c}"`);
      if (!MARKS[c]) start = pen;
      for (const [x1, y1, x2, y2] of strokes ?? []) {
        const [dx, dy] = [(x2 - x1) * h, (y2 - y1) * h];
        const bar = new THREE.BoxGeometry(Math.hypot(dx, dy) + h * 0.13, h * 0.15, 0.014).rotateZ(Math.atan2(dy, dx));
        this.add(bar, start + ((x1 + x2) / 2) * h, y + ((y1 + y2) / 2) * h, z, color);
      }
      if (!MARKS[c]) pen += (c === ' ' ? 0.45 : 0.85) * h;
    }
    return this;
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
    g.deleteAttribute('uv');
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    const c = new THREE.Color(color);
    const at = flat.getAttribute('position').array;
    const colors = new Float32Array(at.length);
    for (let i = 0; i < at.length; i += 3) {
      at[i]! += x;
      at[i + 1]! += y;
      at[i + 2]! += z;
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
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

/** The other face of a thin shell. */
export const inside = (g: THREE.BufferGeometry) => {
  const index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 2));
    index.setX(i + 2, a);
  }
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
};

export const legs = (k: Kit, w: number, d: number, h: number, t: number, color: string) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(t, h, t, sx * (w / 2 - t / 2), h / 2, sz * (d / 2 - t / 2), color);
  return k;
};
