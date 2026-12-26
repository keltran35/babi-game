import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOX_SIZE } from '../core/items';

/**
 * Procedural stand-ins, one merged vertex-coloured mesh (= one draw call) per item. Units are metres.
 * Standing items: base at y = 0, front towards +z. Wall items: centred, back at z = 0.
 */
class Kit {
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

const WOOD = '#a8693f';
const DARK = '#7a4730';
const CREAM = '#f4e6cb';
const RED = '#c95c3e';
const TEAL = '#4f8a8b';
const YELLOW = '#eeb84f';
const GREEN = '#6f9a58';
const METAL = '#9aa3a6';
const B_RED = '#d8382c';
const B_BLUE = '#1f4fa3';
const B_YEL = '#f2b81f';
const B_INK = '#26282c';
const CHROME = '#c3c9cc';
const IRON = '#3b3e41';
const LEATHER = '#8a5433';
const OAK = '#d9bb8e';
const OAK_DARK = '#b8956a';

const legs = (k: Kit, w: number, d: number, h: number, t: number, color: string) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(t, h, t, sx * (w / 2 - t / 2), h / 2, sz * (d / 2 - t / 2), color);
  return k;
};

const MODELS: Record<string, () => Kit> = {
  rug: () => {
    const k = new Kit().box(1.8, 0.016, 1.2, 0, 0.008, 0, '#e8cf94');
    for (const z of [-0.5, 0.5]) k.box(1.7, 0.006, 0.07, 0, 0.018, z, RED);
    for (const x of [-0.45, 0, 0.45]) k.box(0.22, 0.006, 0.22, x, 0.018, 0, x === 0 ? RED : TEAL);
    return k;
  },
  bed: () => legs(new Kit(), 1.3, 2, 0.3, 0.09, DARK)
    .box(1.3, 0.12, 2, 0, 0.32, 0, WOOD)
    .box(1.3, 0.6, 0.07, 0, 0.6, -0.965, WOOD)
    .box(1.3, 0.22, 0.07, 0, 0.42, 0.965, WOOD)
    .box(1.18, 0.16, 1.84, 0, 0.45, 0, CREAM)
    .box(1.22, 0.1, 1.2, 0, 0.51, 0.3, TEAL)
    .box(1.22, 0.11, 0.16, 0, 0.515, -0.3, CREAM)
    .box(0.5, 0.13, 0.32, -0.29, 0.57, -0.68, '#fffaf0')
    .box(0.5, 0.13, 0.32, 0.29, 0.57, -0.68, '#fffaf0'),
  desk: () => legs(new Kit(), 1.14, 0.54, 0.7, 0.06, DARK)
    .box(1.2, 0.05, 0.6, 0, 0.725, 0, WOOD)
    .box(0.42, 0.16, 0.5, 0.33, 0.61, 0, WOOD)
    .ball(0.022, 0.33, 0.61, 0.265, YELLOW),
  chair: () => legs(new Kit(), 0.43, 0.43, 0.43, 0.05, DARK)
    .box(0.45, 0.05, 0.45, 0, 0.445, 0, WOOD)
    .box(0.05, 0.45, 0.05, -0.19, 0.67, -0.19, DARK)
    .box(0.05, 0.45, 0.05, 0.19, 0.67, -0.19, DARK)
    .box(0.42, 0.12, 0.035, 0, 0.82, -0.19, WOOD)
    .box(0.42, 0.06, 0.035, 0, 0.63, -0.19, WOOD),
  shelf: () => {
    const k = new Kit()
      .box(0.04, 1.7, 0.32, -0.43, 0.85, 0, WOOD)
      .box(0.04, 1.7, 0.32, 0.43, 0.85, 0, WOOD)
      .box(0.86, 1.66, 0.02, 0, 0.85, -0.145, DARK);
    for (let i = 0; i < 5; i++) k.box(0.86, 0.035, 0.31, 0, 0.06 + i * 0.4055, 0, WOOD);
    return k;
  },
  cabinet: () => legs(new Kit(), 0.86, 0.41, 0.14, 0.06, DARK)
    .box(0.9, 0.66, 0.45, 0, 0.45, 0, DARK)
    .box(0.92, 0.035, 0.45, 0, 0.785, 0, WOOD)
    .box(0.4, 0.54, 0.02, -0.215, 0.45, 0.225, WOOD)
    .box(0.4, 0.54, 0.02, 0.215, 0.45, 0.225, WOOD)
    .box(0.28, 0.4, 0.012, -0.215, 0.45, 0.236, '#bcd3c9')
    .box(0.28, 0.4, 0.012, 0.215, 0.45, 0.236, '#bcd3c9')
    .ball(0.014, -0.035, 0.45, 0.24, YELLOW)
    .ball(0.014, 0.035, 0.45, 0.24, YELLOW),
  plant: () => {
    const k = new Kit().tube(0.17, 0.12, 0.28, 0, 0.14, 0, RED).tube(0.185, 0.185, 0.05, 0, 0.28, 0, RED).tube(0.15, 0.15, 0.02, 0, 0.3, 0, '#5a4030');
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const r = 0.03 + (i % 4) * 0.032;
      k.ball(0.085, Math.cos(a) * r, 0.38 + i * 0.033, Math.sin(a) * r, i % 3 ? GREEN : '#8bb36b', 0.6, 8);
    }
    return k;
  },
  fan: () => {
    const k = new Kit().tube(0.09, 0.12, 0.05, 0, 0.025, 0, TEAL).tube(0.022, 0.03, 0.1, 0, 0.09, 0, TEAL).ball(0.06, 0, 0.23, -0.05, TEAL);
    k.ring(0.13, 0.007, 0, 0.24, 0.04, METAL).ring(0.09, 0.004, 0, 0.24, 0.055, METAL).ring(0.13, 0.005, 0, 0.24, 0.005, METAL);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.SphereGeometry(0.055, 10, 6).scale(1, 0.62, 0.12).translate(0.062, 0, 0).rotateZ((i * Math.PI * 2) / 3);
      k.add(blade, 0, 0.24, 0.022, CREAM);
    }
    return k.ball(0.022, 0, 0.24, 0.045, RED);
  },
  thermos: () => new Kit().tube(0.075, 0.08, 0.27, 0, 0.135, 0, RED).tube(0.081, 0.081, 0.025, 0, 0.06, 0, METAL)
    .tube(0.081, 0.081, 0.025, 0, 0.23, 0, METAL).tube(0.045, 0.075, 0.05, 0, 0.29, 0, METAL).tube(0.045, 0.045, 0.07, 0, 0.35, 0, YELLOW)
    .box(0.018, 0.2, 0.03, 0, 0.17, 0.09, METAL),
  lamp: () => new Kit().tube(0.08, 0.09, 0.03, 0, 0.015, 0, DARK).tube(0.012, 0.012, 0.24, 0, 0.15, 0, YELLOW)
    .tube(0.06, 0.12, 0.15, 0, 0.33, 0, CREAM).ball(0.04, 0, 0.265, 0, '#ffdf8a'),
  radio: () => {
    const k = new Kit().box(0.36, 0.2, 0.14, 0, 0.1, 0, WOOD).box(0.17, 0.14, 0.015, -0.075, 0.1, 0.068, CREAM).box(0.12, 0.045, 0.012, 0.1, 0.14, 0.07, YELLOW);
    for (let i = 0; i < 4; i++) k.box(0.15, 0.008, 0.01, -0.075, 0.055 + i * 0.03, 0.076, DARK);
    return k.tube(0.02, 0.02, 0.02, 0.07, 0.07, 0.075, DARK, 'z').tube(0.02, 0.02, 0.02, 0.13, 0.07, 0.075, DARK, 'z');
  },
  picture: () => new Kit().box(0.8, 0.55, 0.03, 0, 0, 0.015, WOOD).box(0.7, 0.45, 0.012, 0, 0, 0.031, '#f3d9a2')
    .box(0.7, 0.16, 0.012, 0, -0.145, 0.034, '#7fb0a6').add(new THREE.ConeGeometry(0.17, 0.2, 4).scale(1, 1, 0.05), -0.12, 0.03, 0.034, GREEN)
    .add(new THREE.ConeGeometry(0.13, 0.14, 4).scale(1, 1, 0.05), 0.1, 0, 0.036, '#8bb36b').tube(0.05, 0.05, 0.008, 0.2, 0.12, 0.036, RED, 'z'),
  clock: () => new Kit().tube(0.18, 0.18, 0.04, 0, 0, 0.02, RED, 'z').tube(0.15, 0.15, 0.01, 0, 0, 0.042, CREAM, 'z')
    .box(0.014, 0.1, 0.008, 0, 0.045, 0.049, DARK).box(0.075, 0.014, 0.008, 0.033, 0, 0.049, DARK).tube(0.014, 0.014, 0.012, 0, 0, 0.05, DARK, 'z'),
  calendar: () => new Kit().box(0.34, 0.5, 0.012, 0, -0.01, 0.006, '#fffaf0').box(0.34, 0.2, 0.014, 0, 0.14, 0.008, RED)
    .box(0.12, 0.14, 0.006, 0, -0.09, 0.014, DARK).box(0.24, 0.018, 0.006, 0, -0.2, 0.014, METAL).tube(0.05, 0.05, 0.006, 0, 0.14, 0.017, YELLOW, 'z'),

  // ---- shared books and decor ----
  book1: () => book(0.04, 0.22, RED),
  book2: () => book(0.06, 0.25, TEAL),
  book3: () => book(0.03, 0.19, YELLOW),
  book4: () => book(0.05, 0.23, '#46546e'),
  book5: () => book(0.035, 0.28, '#e9dcc3'),
  book6: () => book(0.03, 0.18, GREEN),
  magazines: () => new Kit().box(0.22, 0.025, 0.28, 0, 0.0125, 0, TEAL).box(0.21, 0.02, 0.28, 0.008, 0.035, 0, CREAM, 0).box(0.22, 0.025, 0.27, -0.006, 0.0575, 0, YELLOW).box(0.21, 0.02, 0.28, 0, 0.08, 0, RED),
  frame: () => new Kit().box(0.18, 0.22, 0.02, 0, 0.11, 0.005, WOOD, -0.12).box(0.14, 0.17, 0.012, 0, 0.11, 0.014, '#fffaf0', -0.12).box(0.07, 0.08, 0.01, 0, 0.1, 0.022, TEAL, -0.12).box(0.03, 0.14, 0.012, 0, 0.07, -0.03, DARK, 0.35),
  mug: () => new Kit().tube(0.042, 0.038, 0.1, -0.012, 0.05, 0, '#e8e0d0').tube(0.036, 0.036, 0.004, -0.012, 0.1, 0, '#5c3a28').add(new THREE.TorusGeometry(0.026, 0.007, 8, 14), 0.032, 0.052, 0, '#e8e0d0'),
  succulent: () => {
    const k = new Kit().tube(0.06, 0.045, 0.08, 0, 0.04, 0, '#d9c7b0').tube(0.052, 0.052, 0.01, 0, 0.08, 0, '#5a4030');
    for (let i = 0; i < 9; i++) k.ball(0.022, Math.cos(i * 2.4) * (0.04 - i * 0.004), 0.092 + i * 0.006, Math.sin(i * 2.4) * (0.04 - i * 0.004), i % 2 ? '#8fb59a' : '#76a184', 1.1, 7);
    return k;
  },
  candle: () => new Kit().tube(0.038, 0.038, 0.09, 0, 0.045, 0, '#efe3cb').tube(0.004, 0.004, 0.02, 0, 0.1, 0, DARK).ball(0.008, 0, 0.112, 0, '#ffb347', 1.5, 8),
  vase: () => {
    const k = new Kit().ball(0.07, 0, 0.075, 0, '#4f7f9a', 1.05).tube(0.028, 0.045, 0.07, 0, 0.16, 0, '#4f7f9a');
    [[-0.045, 0.29, 0.01, RED], [0.045, 0.27, -0.01, YELLOW], [0, 0.315, 0.02, '#f3a6a0']].forEach(([x, y, z, c]) =>
      k.rod([0, 0.17, 0], [x as number, y as number, z as number], 0.004, GREEN).ball(0.026, x as number, y as number, z as number, c as string, 0.8, 8));
    return k;
  },
  globe: () => new Kit().tube(0.06, 0.075, 0.02, 0, 0.01, 0, DARK).tube(0.01, 0.01, 0.07, 0, 0.05, 0, YELLOW).ball(0.105, 0, 0.2, 0, '#5f9bb0').ball(0.075, 0.03, 0.22, 0.045, '#8fae6a', 0.8, 10)
    .ball(0.05, -0.05, 0.16, 0.05, '#8fae6a', 1, 10).add(new THREE.TorusGeometry(0.115, 0.006, 6, 24), 0, 0.2, 0, YELLOW),
  // ---- Hanoi extras ----
  stool: () => legs(new Kit(), 0.32, 0.32, 0.39, 0.05, '#c0392f').box(0.32, 0.035, 0.32, 0, 0.4025, 0, '#d9483b').tube(0.03, 0.03, 0.004, 0, 0.42, 0, '#a02c24'),
  teaset: () => {
    const k = new Kit().tube(0.13, 0.12, 0.02, 0, 0.01, 0, WOOD).ball(0.05, -0.03, 0.065, 0, '#f1ece0', 0.9).tube(0.02, 0.03, 0.02, -0.03, 0.112, 0, '#5b7fa8').ball(0.01, -0.03, 0.128, 0, '#5b7fa8', 1, 8)
      .rod([0.01, 0.06, 0], [0.05, 0.1, 0], 0.008, '#f1ece0');
    for (const [x, z] of [[0.08, 0.05], [0.09, -0.04], [0.02, 0.085]] as const) k.tube(0.02, 0.014, 0.03, x, 0.035, z, '#f1ece0');
    return k.box(0.06, 0.012, 0.06, -0.13, 0.006, 0.05, DARK);
  },
  hat: () => new Kit().add(new THREE.ConeGeometry(0.21, 0.13, 28).rotateX(Math.PI / 2), 0, 0, 0.066, '#ead9a6').add(new THREE.TorusGeometry(0.203, 0.006, 6, 32), 0, 0, 0.007, '#cdb67c')
    .add(new THREE.TorusGeometry(0.13, 0.003, 6, 32), 0, 0, 0.052, '#cdb67c').ball(0.012, 0, 0, 0.13, '#cdb67c', 1, 8),
  // ---- Bauhaus ----
  'b-rug': () => new Kit().box(2, 0.014, 1.4, 0, 0.007, 0, '#ece5d3').box(0.95, 0.005, 0.66, -0.5, 0.016, -0.34, B_BLUE).box(0.45, 0.005, 1.36, 0.75, 0.016, 0, B_INK)
    .tube(0.3, 0.3, 0.005, 0.18, 0.016, 0.3, B_RED).box(0.6, 0.005, 0.12, -0.6, 0.016, 0.3, B_YEL).box(0.12, 0.005, 0.5, 0.26, 0.016, -0.4, B_YEL),
  'b-sofa': () => {
    const k = new Kit().box(1.5, 0.2, 0.62, 0, 0.3, 0.04, B_BLUE).box(1.5, 0.34, 0.16, 0, 0.55, -0.27, B_BLUE);
    for (const x of [-0.375, 0.375]) k.box(0.72, 0.12, 0.6, x, 0.44, 0.06, '#2b62b8');
    for (const x of [-0.8, 0.8]) k.path([[x, 0.02, 0.38], [x, 0.6, 0.38], [x, 0.6, -0.36], [x, 0.02, -0.36], [x, 0.02, 0.38]], 0.018, CHROME);
    return k.rod([-0.8, 0.2, 0.38], [0.8, 0.2, 0.38], 0.014, CHROME).rod([-0.8, 0.2, -0.36], [0.8, 0.2, -0.36], 0.014, CHROME).rod([-0.8, 0.73, -0.36], [0.8, 0.73, -0.36], 0.014, CHROME).rod([-0.8, 0.6, -0.36], [-0.8, 0.73, -0.36], 0.014, CHROME).rod([0.8, 0.6, -0.36], [0.8, 0.73, -0.36], 0.014, CHROME);
  },
  'b-armchair': () => {
    const k = new Kit().box(0.5, 0.03, 0.5, 0, 0.36, 0.03, B_INK, 0.14).box(0.5, 0.36, 0.03, 0, 0.56, -0.24, B_INK, -0.22);
    for (const x of [-0.33, 0.33]) k.path([[x, 0.02, 0.32], [x, 0.56, 0.3], [x, 0.56, -0.28], [x, 0.02, -0.32], [x, 0.02, 0.32]], 0.014, CHROME).box(0.05, 0.015, 0.5, x, 0.578, 0, B_INK).rod([x, 0.56, -0.28], [x, 0.74, -0.3], 0.014, CHROME);
    return k.rod([-0.33, 0.33, 0.27], [0.33, 0.33, 0.27], 0.012, CHROME).rod([-0.33, 0.33, -0.2], [0.33, 0.33, -0.2], 0.012, CHROME).rod([-0.33, 0.74, -0.3], [0.33, 0.74, -0.3], 0.014, CHROME);
  },
  'b-table': () => {
    const k = new Kit().tube(0.4, 0.4, 0.02, 0, 0.41, 0, '#cfe0e0').add(new THREE.TorusGeometry(0.3, 0.013, 8, 32).rotateX(Math.PI / 2), 0, 0.02, 0, CHROME);
    for (let i = 0; i < 4; i++) k.rod([Math.cos(i * 1.571) * 0.3, 0.02, Math.sin(i * 1.571) * 0.3], [Math.cos(i * 1.571) * 0.3, 0.4, Math.sin(i * 1.571) * 0.3], 0.013, CHROME);
    return k;
  },
  'b-shelf': () => {
    const k = new Kit().box(1.2, 1.2, 0.02, 0, 0.62, -0.16, '#e9e4d8');
    for (const y of [0.02, 0.42, 0.82, 1.22]) k.box(1.2, 0.03, 0.34, 0, y + 0.005, 0, B_INK);
    return k.box(0.03, 1.2, 0.34, -0.585, 0.63, 0, B_RED).box(0.03, 1.2, 0.34, 0.585, 0.63, 0, B_BLUE).box(0.36, 0.36, 0.01, 0.38, 0.63, -0.145, B_YEL).box(0.36, 0.36, 0.01, -0.38, 1.03, -0.145, B_RED).box(0.36, 0.36, 0.01, -0.1, 0.23, -0.145, B_BLUE);
  },
  'b-desk': () => {
    const k = new Kit().box(1.4, 0.035, 0.7, 0, 0.7225, 0, '#f1ece0').box(0.36, 0.3, 0.55, 0.46, 0.55, 0, B_RED).box(0.32, 0.01, 0.01, 0.46, 0.6, 0.28, B_INK);
    for (const x of [-0.62, 0.62]) k.path([[x, 0.7, 0.3], [x, 0.02, 0.3], [x, 0.02, -0.3], [x, 0.7, -0.3]], 0.016, CHROME);
    return k;
  },
  'b-chair': () => {
    const k = new Kit().box(0.44, 0.03, 0.42, 0, 0.45, 0.02, WOOD).box(0.42, 0.24, 0.025, 0, 0.68, -0.21, WOOD);
    for (const x of [-0.205, 0.205]) k.path([[x, 0.81, -0.23], [x, 0.44, -0.2], [x, 0.44, 0.235], [x, 0.015, 0.235], [x, 0.015, -0.24]], 0.012, CHROME);
    return k.rod([-0.205, 0.015, -0.24], [0.205, 0.015, -0.24], 0.012, CHROME);
  },
  'b-side': () => new Kit().box(0.42, 0.025, 0.42, 0, 0.5375, 0, B_YEL).box(0.42, 0.025, 0.42, 0, 0.0125, 0, B_YEL).box(0.025, 0.52, 0.42, -0.1975, 0.275, 0, B_INK),
  'b-floorlamp': () => new Kit().tube(0.16, 0.16, 0.025, 0, 0.0125, 0, B_INK).tube(0.012, 0.012, 1.2, 0, 0.62, 0, CHROME).ball(0.155, 0, 1.345, 0, '#fff3d6'),
  'b-lamp': () => new Kit().tube(0.085, 0.085, 0.018, 0, 0.009, 0, '#cfe0e0').tube(0.011, 0.011, 0.2, 0, 0.11, 0, CHROME).add(new THREE.SphereGeometry(0.12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.23, 0, '#fff6e2').tube(0.12, 0.12, 0.012, 0, 0.226, 0, CHROME),
  'b-blocks': () => new Kit().box(0.1, 0.1, 0.1, -0.08, 0.05, 0, B_RED).box(0.16, 0.06, 0.08, 0.06, 0.03, 0.01, B_BLUE).tube(0.035, 0.035, 0.09, 0.06, 0.105, 0, B_YEL).add(new THREE.ConeGeometry(0.06, 0.08, 4).rotateY(Math.PI / 4), -0.08, 0.14, 0, B_INK).ball(0.036, 0.06, 0.186, 0, B_RED, 1, 12),
  'b-teapot': () => new Kit().add(new THREE.SphereGeometry(0.075, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 0.078, 0, CHROME).tube(0.075, 0.075, 0.012, 0, 0.094, 0, CHROME).tube(0.03, 0.04, 0.012, 0.02, 0.105, 0, B_INK).tube(0.007, 0.007, 0.03, 0.02, 0.125, 0, B_INK)
    .rod([0.06, 0.06, 0], [0.125, 0.1, 0], 0.01, CHROME).add(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2), -0.075, 0.12, 0, B_INK),
  'b-poster': () => new Kit().box(0.6, 0.84, 0.016, 0, 0, 0.008, '#f1ead9').tube(0.17, 0.17, 0.004, -0.06, 0.16, 0.018, B_RED, 'z').box(0.09, 0.78, 0.006, 0.2, 0, 0.02, B_INK).box(0.4, 0.07, 0.006, -0.05, -0.14, 0.022, B_BLUE).box(0.4, 0.035, 0.006, -0.05, -0.23, 0.022, B_YEL).box(0.26, 0.02, 0.006, -0.12, -0.31, 0.022, B_INK),
  'b-clock': () => new Kit().tube(0.17, 0.17, 0.03, 0, 0, 0.015, B_INK, 'z').tube(0.155, 0.155, 0.006, 0, 0, 0.032, '#f7f3ea', 'z').box(0.012, 0.11, 0.006, 0, 0.045, 0.038, B_INK).box(0.08, 0.016, 0.006, -0.03, 0, 0.038, B_INK).tube(0.02, 0.02, 0.008, 0, 0, 0.04, B_RED, 'z'),
  'b-relief': () => new Kit().box(0.9, 0.6, 0.015, 0, 0, 0.0075, '#efe9dc').box(0.3, 0.3, 0.03, -0.27, 0.12, 0.025, B_YEL).box(0.2, 0.52, 0.02, 0.02, 0, 0.02, B_BLUE).tube(0.14, 0.14, 0.04, 0.28, -0.1, 0.03, B_RED, 'z').box(0.24, 0.06, 0.03, 0.28, 0.2, 0.025, B_INK).box(0.3, 0.12, 0.02, -0.27, -0.18, 0.02, '#9aa9ad'),
  // ---- Industrial ----
  'i-rug': () => new Kit().box(2.1, 0.014, 1.5, 0, 0.007, 0, '#7a4038').box(1.86, 0.005, 1.26, 0, 0.0155, 0, '#93584a').box(1.6, 0.004, 1, 0, 0.018, 0, '#5b3a3a').box(0.7, 0.003, 0.5, 0, 0.0195, 0, '#b08058'),
  'i-sofa': () => {
    const k = legs(new Kit(), 1.7, 0.7, 0.14, 0.05, IRON).box(1.9, 0.26, 0.82, 0, 0.27, 0, LEATHER).box(1.9, 0.44, 0.2, 0, 0.58, -0.32, LEATHER);
    for (const x of [-0.86, 0.86]) k.box(0.18, 0.36, 0.82, x, 0.42, 0, '#7d4a2c');
    for (const x of [-0.39, 0.39]) k.box(0.74, 0.13, 0.62, x, 0.45, 0.08, '#9a6038').box(0.72, 0.3, 0.12, x, 0.64, -0.2, '#9a6038', -0.12);
    return k;
  },
  'i-table': () => {
    const k = new Kit();
    for (let i = 0; i < 4; i++) k.box(1.5, 0.05, 0.195, 0, 0.725, -0.3 + i * 0.2, i % 2 ? '#94643e' : '#85572f');
    for (const x of [-0.62, 0.62]) k.path([[x, 0.7, 0.3], [x, 0.02, 0.3]], 0.022, IRON).path([[x, 0.7, -0.3], [x, 0.02, -0.3]], 0.022, IRON).rod([x, 0.15, -0.3], [x, 0.15, 0.3], 0.018, IRON).tube(0.04, 0.04, 0.02, x, 0.01, 0.3, IRON).tube(0.04, 0.04, 0.02, x, 0.01, -0.3, IRON);
    return k.rod([-0.62, 0.15, 0], [0.62, 0.15, 0], 0.018, IRON);
  },
  'i-stool': () => {
    const k = new Kit().tube(0.17, 0.17, 0.04, 0, 0.63, 0, '#94643e').tube(0.016, 0.016, 0.45, 0, 0.4, 0, IRON).add(new THREE.TorusGeometry(0.13, 0.01, 6, 24).rotateX(Math.PI / 2), 0, 0.2, 0, IRON);
    for (let i = 0; i < 4; i++) k.rod([0, 0.4, 0], [Math.cos(i * 1.571 + 0.785) * 0.18, 0.012, Math.sin(i * 1.571 + 0.785) * 0.18], 0.012, IRON);
    return k;
  },
  'i-shelf': () => {
    const k = new Kit();
    for (const y of [0.2, 0.68, 1.16, 1.64]) k.box(1.3, 0.035, 0.34, 0, y - 0.0175, 0, '#8d5e38');
    for (const x of [-0.56, 0.56]) for (const z of [-0.13, 0.13]) k.rod([x, 0, z], [x, z < 0 ? 1.9 : 1.62, z], 0.017, IRON).tube(0.035, 0.035, 0.02, x, 0.01, z, IRON);
    return k.rod([-0.56, 1.88, -0.13], [0.56, 1.88, -0.13], 0.017, IRON).rod([-0.56, 0.24, -0.13], [0.56, 1.1, -0.13], 0.008, IRON);
  },
  'i-locker': () => {
    const k = new Kit().box(0.5, 1.64, 0.43, 0, 0.86, 0, '#5e7a78').box(0.5, 0.04, 0.45, 0, 1.68, 0, '#4b6361');
    for (const x of [-0.12, 0.12]) {
      k.box(0.22, 1.5, 0.015, x, 0.86, 0.215, '#6d8b88').box(0.02, 0.1, 0.02, x + 0.07, 0.9, 0.225, '#d8d2c0');
      for (let i = 0; i < 4; i++) k.box(0.13, 0.012, 0.01, x, 1.42 + i * 0.035, 0.224, '#3f5452');
    }
    return legs(k, 0.48, 0.4, 0.05, 0.04, IRON);
  },
  'i-crate': () => {
    const k = new Kit().box(0.5, 0.3, 0.34, 0, 0.17, 0, '#7d5432');
    for (const y of [0.0475, 0.165, 0.28]) k.box(0.56, 0.085, 0.4, 0, y, 0, '#a5764a');
    return k.box(0.5, 0.02, 0.36, 0, 0.33, 0, '#a5764a').box(0.2, 0.05, 0.01, 0, 0.17, 0.2, '#3a2a1e');
  },
  'i-drum': () => new Kit().tube(0.24, 0.24, 0.6, 0, 0.3, 0, '#c07a2c').tube(0.25, 0.25, 0.025, 0, 0.2, 0, '#a8661f').tube(0.25, 0.25, 0.025, 0, 0.41, 0, '#a8661f').tube(0.25, 0.25, 0.02, 0, 0.61, 0, '#8f571b').tube(0.25, 0.25, 0.02, 0, 0.01, 0, '#8f571b'),
  'i-tripod': () => {
    const k = new Kit().tube(0.03, 0.03, 0.08, 0, 1.18, 0, IRON);
    for (let i = 0; i < 3; i++) k.rod([0, 1.17, 0], [Math.cos(i * 2.094 + 0.52) * 0.26, 0.01, Math.sin(i * 2.094 + 0.52) * 0.26], 0.014, '#94643e');
    return k.add(new THREE.CylinderGeometry(0.09, 0.17, 0.24, 24).rotateX(-1.15), 0, 1.4, 0.04, IRON).add(new THREE.CylinderGeometry(0.145, 0.145, 0.012, 24).rotateX(-1.15 + Math.PI), 0, 1.36, 0.14, '#ffe2a0');
  },
  'i-bulb': () => new Kit().tube(0.06, 0.075, 0.06, 0, 0.03, 0, '#7d5432').tube(0.022, 0.022, 0.04, 0, 0.08, 0, '#c79a4a').ball(0.06, 0, 0.18, 0, '#ffd98a', 1.25).rod([0, 0.1, 0], [0, 0.2, 0], 0.005, '#ff9c3a').tube(0.075, 0.075, 0.006, 0, 0.1, 0, IRON),
  'i-toolbox': () => new Kit().box(0.36, 0.13, 0.17, 0, 0.065, 0, '#b8412f').box(0.34, 0.03, 0.15, 0, 0.145, 0, '#93301f').path([[-0.12, 0.155, 0], [-0.12, 0.21, 0], [0.12, 0.21, 0], [0.12, 0.155, 0]], 0.009, IRON).box(0.04, 0.04, 0.01, 0, 0.12, 0.087, '#d8d2c0'),
  'i-typewriter': () => {
    const k = new Kit().box(0.32, 0.06, 0.28, 0, 0.03, 0, '#38474a').box(0.3, 0.07, 0.12, 0, 0.09, -0.06, '#425457').tube(0.022, 0.022, 0.32, 0, 0.135, -0.07, IRON, 'x').box(0.2, 0.11, 0.004, 0, 0.13, -0.1, '#fffaf0', -0.2);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) k.tube(0.011, 0.011, 0.012, -0.112 + i * 0.032, 0.066, 0.02 + r * 0.036, CREAM);
    return k;
  },
  'i-clock': () => {
    const k = new Kit().ring(0.25, 0.022, 0, 0, 0.025, IRON).tube(0.23, 0.23, 0.01, 0, 0, 0.008, '#d9cfbd', 'z');
    for (let i = 0; i < 12; i++) k.add(new THREE.BoxGeometry(0.06, 0.05, 0.03).translate(0.27, 0, 0).rotateZ((i * Math.PI) / 6), 0, 0, 0.022, IRON).add(new THREE.BoxGeometry(0.035, 0.01, 0.008).translate(0.2, 0, 0).rotateZ((i * Math.PI) / 6), 0, 0, 0.018, IRON);
    return k.box(0.016, 0.16, 0.008, 0, 0.065, 0.024, '#b8412f').box(0.12, 0.02, 0.008, 0.045, 0, 0.024, IRON).tube(0.022, 0.022, 0.012, 0, 0, 0.026, IRON, 'z');
  },
  'i-sign': () => {
    const k = new Kit().box(0.9, 0.36, 0.025, 0, 0, 0.0125, '#26282a');
    const w = '#ff7a4a';
    k.path([[-0.34, -0.1, 0.04], [-0.34, 0.1, 0.04], [-0.22, 0.1, 0.04], [-0.22, 0, 0.04], [-0.34, 0, 0.04]], 0.012, w).path([[-0.12, -0.1, 0.04], [-0.05, 0.1, 0.04], [0.02, -0.1, 0.04]], 0.012, w);
    return k.path([[0.1, 0.1, 0.04], [0.1, -0.1, 0.04], [0.2, -0.1, 0.04]], 0.012, '#58c9d6').ring(0.07, 0.012, 0.32, 0, 0.04, '#58c9d6');
  },
  'i-tools': () => new Kit().box(0.9, 0.6, 0.018, 0, 0, 0.009, '#8d5e38').rod([-0.32, -0.2, 0.03], [-0.32, 0.12, 0.03], 0.012, WOOD).box(0.13, 0.05, 0.035, -0.32, 0.15, 0.035, METAL).rod([-0.12, -0.12, 0.03], [-0.12, 0.12, 0.03], 0.012, METAL).ring(0.035, 0.012, -0.12, 0.16, 0.03, METAL).ring(0.03, 0.012, -0.12, -0.15, 0.03, METAL)
    .rod([0.06, -0.02, 0.03], [0.06, 0.2, 0.03], 0.008, METAL).rod([0.06, -0.18, 0.03], [0.06, -0.02, 0.03], 0.018, RED).box(0.26, 0.09, 0.006, 0.28, 0.12, 0.028, METAL).box(0.09, 0.1, 0.02, 0.38, 0.03, 0.03, WOOD).ring(0.08, 0.01, 0.27, -0.14, 0.03, YELLOW),
  // ---- Minimal ----
  'm-rug': () => new Kit().box(2, 0.018, 1.5, 0, 0.009, 0, '#e6dfd2').box(1.9, 0.003, 0.02, 0, 0.0185, -0.4, '#cfc5b3').box(1.9, 0.003, 0.02, 0, 0.0185, 0.4, '#cfc5b3'),
  'm-bed': () => new Kit().box(1.5, 0.08, 2, 0, 0.04, 0, OAK_DARK).box(1.6, 0.06, 2.1, 0, 0.11, 0, OAK).box(1.44, 0.17, 1.92, 0, 0.22, 0.02, '#faf7f0').box(1.48, 0.07, 1.3, 0, 0.3, 0.34, '#b9c0b4').box(1.48, 0.075, 0.18, 0, 0.305, -0.34, '#faf7f0').box(0.58, 0.11, 0.36, -0.35, 0.35, -0.72, '#ffffff').box(0.58, 0.11, 0.36, 0.35, 0.35, -0.72, '#ffffff'),
  'm-table': () => legs(new Kit(), 0.9, 0.5, 0.32, 0.045, OAK_DARK).box(1, 0.035, 0.6, 0, 0.3325, 0, OAK),
  'm-cushion': () => new Kit().add(new RoundedBoxGeometry(0.5, 0.12, 0.5, 3, 0.055), 0, 0.06, 0, '#a9b1a0').tube(0.012, 0.012, 0.006, 0, 0.12, 0, '#7f8878'),
  'm-bench': () => new Kit().box(1.2, 0.04, 0.36, 0, 0.4, 0, OAK).box(0.04, 0.38, 0.34, -0.5, 0.19, 0, OAK).box(0.04, 0.38, 0.34, 0.5, 0.19, 0, OAK),
  'm-shelf': () => {
    const k = new Kit();
    for (const y of [0.1, 0.5, 0.9, 1.3]) k.box(1, 0.028, 0.32, 0, y - 0.014, 0, OAK);
    for (const x of [-0.47, 0.47]) for (const z of [-0.135, 0.135]) k.box(0.03, 1.28, 0.03, x, 0.64, z, OAK_DARK);
    return k;
  },
  'm-lamp': () => {
    const k = legs(new Kit(), 0.22, 0.22, 0.14, 0.018, OAK_DARK).ball(0.175, 0, 0.5, 0, '#fff4dc', 2.1, 20);
    for (let i = 0; i < 7; i++) {
      const y = 0.23 + i * 0.09;
      const r = 0.177 * Math.sqrt(Math.max(0, 1 - ((y - 0.5) / 0.3675) ** 2));
      k.add(new THREE.TorusGeometry(r, 0.0025, 5, 28).rotateX(Math.PI / 2), 0, y, 0, '#d9c9a8');
    }
    return k;
  },
  'm-tree': () => {
    const k = new Kit().tube(0.17, 0.13, 0.32, 0, 0.16, 0, '#d8d2c6').tube(0.15, 0.15, 0.01, 0, 0.32, 0, '#5a4030').path([[0, 0.32, 0], [0.03, 0.75, 0.01], [-0.01, 1.15, 0]], 0.018, '#8a7558');
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 0.06 + (i % 5) * 0.034;
      const y = 0.95 + (i / 26) * 0.58;
      k.ball(0.06, Math.cos(a) * r, y, Math.sin(a) * r, i % 3 ? '#93a583' : '#7c9070', 0.55, 7);
    }
    return k;
  },
  'm-branch': () => {
    const k = new Kit().ball(0.075, 0, 0.085, 0, '#e8e2d6', 1.1).tube(0.025, 0.04, 0.05, 0, 0.18, 0, '#e8e2d6');
    ([[-0.11, 0.5, 0.02], [0.03, 0.55, -0.05], [0.11, 0.44, 0.04], [-0.03, 0.42, 0.07]] as [number, number, number][]).forEach((tip) => {
      k.rod([0, 0.18, 0], tip, 0.004, '#8a7558');
      for (const t of [0.6, 0.8, 1]) k.ball(0.011, tip[0] * t, 0.18 + (tip[1] - 0.18) * t, tip[2] * t, '#e9cfc0', 1, 7);
    });
    return k;
  },
  'm-tea': () => new Kit().box(0.34, 0.018, 0.22, 0, 0.009, 0, OAK).ball(0.052, -0.07, 0.062, 0, '#4d524c', 0.85).tube(0.02, 0.028, 0.012, -0.07, 0.108, 0, '#4d524c').rod([-0.03, 0.06, 0], [0.005, 0.085, 0], 0.008, '#4d524c').tube(0.024, 0.018, 0.035, 0.07, 0.036, 0.045, '#e8e2d6').tube(0.024, 0.018, 0.035, 0.1, 0.036, -0.04, '#e8e2d6'),
  'm-bowl': () => new Kit().tube(0.1, 0.045, 0.08, 0, 0.05, 0, '#cfc6b8').tube(0.088, 0.088, 0.004, 0, 0.089, 0, '#8f8577').tube(0.04, 0.045, 0.012, 0, 0.006, 0, '#8f8577'),
  'm-stones': () => new Kit().ball(0.062, 0, 0.032, 0, '#8b8c88', 0.52).ball(0.047, 0.006, 0.086, 0, '#a7a49b', 0.5).ball(0.034, -0.004, 0.126, 0, '#74777a', 0.55).ball(0.02, 0.002, 0.154, 0, '#c9c4b8', 0.7),
  'm-mirror': () => new Kit().add(new THREE.TorusGeometry(0.335, 0.015, 8, 48), 0, 0, 0.018, OAK).tube(0.33, 0.33, 0.012, 0, 0, 0.012, '#d5e2e6', 'z').box(0.3, 0.014, 0.002, -0.08, 0.1, 0.019, '#f2f8fa'),
  'm-art': () => new Kit().box(0.5, 0.7, 0.02, 0, 0, 0.01, OAK).box(0.46, 0.66, 0.008, 0, 0, 0.019, '#faf7f0').path([[-0.1, -0.2, 0.025], [-0.12, 0, 0.025], [0, 0.16, 0.025], [0.12, 0.05, 0.025], [0.04, -0.08, 0.025], [0.09, -0.2, 0.025]], 0.005, '#3f423f').tube(0.05, 0.05, 0.004, 0.1, 0.2, 0.024, '#d9b9a4', 'z'),
  'm-ledge': () => new Kit().box(0.37, 0.5, 0.018, -0.215, 0, 0.009, OAK).box(0.37, 0.5, 0.018, 0.215, 0, 0.009, OAK).box(0.33, 0.46, 0.006, -0.215, 0, 0.018, '#faf7f0').box(0.33, 0.46, 0.006, 0.215, 0, 0.018, '#faf7f0').tube(0.09, 0.09, 0.004, -0.215, 0.04, 0.022, '#c08a6c', 'z').box(0.16, 0.2, 0.004, 0.215, -0.03, 0.022, '#8f9a8a'),
};

function book(w: number, h: number, color: string): Kit {
  const cover = Math.min(0.006, w / 5);
  return new Kit().box(w, h, 0.16, 0, h / 2, 0.004, color).box(w - cover * 2, h - 0.012, 0.006, 0, h / 2, -0.078, '#fbf5e6')
    .box(w * 0.86, 0.012, 0.006, 0, h * 0.8, 0.083, CREAM).box(w * 0.86, 0.006, 0.006, 0, h * 0.2, 0.083, CREAM);
}

export const hasModel = (id: string) => id in MODELS;

export function itemGeometry(id: string): THREE.BufferGeometry {
  const make = MODELS[id];
  if (!make) throw new Error(`No model for item "${id}"`);
  return make().build();
}

export function trashGeometry(kind: number): THREE.BufferGeometry {
  switch (kind) {
    case 0: {
      const paper = new THREE.IcosahedronGeometry(0.075, 1);
      const p = paper.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        // Displace by position, not index, so shared corners stay joined.
        const f = 0.85 + 0.25 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33));
        p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
      }
      paper.computeVertexNormals();
      return new Kit().add(paper, 0, 0.065, 0, '#f7f2e6').build();
    }
    case 1:
      return new Kit().tube(0.04, 0.04, 0.14, 0, 0.04, 0, RED, 'x').tube(0.034, 0.034, 0.15, 0, 0.04, 0, METAL, 'x').build();
    case 2:
      return new Kit().tube(0.042, 0.042, 0.17, 0, 0.042, 0, GREEN, 'x').tube(0.016, 0.034, 0.08, -0.12, 0.042, 0, GREEN, 'x').build();
    default:
      return new Kit().box(0.24, 0.012, 0.18, 0, 0.012, 0, '#c99e6a').box(0.12, 0.012, 0.18, 0.13, 0.05, 0, '#b98c58').build();
  }
}

export function bagGeometry(): THREE.BufferGeometry {
  return new Kit().ball(0.24, 0, 0.2, 0, '#5d7f63', 0.85).tube(0.05, 0.13, 0.14, 0, 0.43, 0, '#5d7f63').tube(0.055, 0.055, 0.03, 0, 0.47, 0, YELLOW)
    .tube(0.11, 0.04, 0.09, 0, 0.53, 0, '#6d9173').build();
}

export function boxGeometry(): THREE.BufferGeometry {
  const s = BOX_SIZE;
  const h = 0.42;
  const card = '#cda06b';
  const k = new Kit()
    .box(s, h, 0.02, 0, h / 2, s / 2 - 0.01, card).box(s, h, 0.02, 0, h / 2, -s / 2 + 0.01, card)
    .box(0.02, h, s, s / 2 - 0.01, h / 2, 0, card).box(0.02, h, s, -s / 2 + 0.01, h / 2, 0, card)
    .box(s - 0.04, 0.02, s - 0.04, 0, h * 0.6, 0, '#8a6540')
    .box(s, 0.012, 0.2, 0, h - 0.02, s / 2 + 0.075, '#dbb27e', 0.6).box(s, 0.012, 0.2, 0, h - 0.02, -s / 2 - 0.075, '#dbb27e', -0.6)
    .box(0.1, h * 0.5, 0.012, 0, h * 0.72, s / 2 + 0.003, CREAM);
  // Something peeking out invites the player to pull.
  return k.tube(0.05, 0.05, 0.3, -0.12, h * 0.85, 0.05, TEAL).ball(0.09, 0.12, h * 0.9, -0.05, RED).box(0.16, 0.2, 0.05, 0.02, h * 0.85, 0.15, YELLOW).build();
}
