import * as THREE from 'three';
import { Kit, inside, legs } from './kit';

/** Everyday living: cosy corner, kitchen, garden, study. Same conventions as models.ts; itemGeometry centres them. */

type P3 = [number, number, number];
const around = (n: number, f: (cos: number, sin: number, i: number) => void, turn = 0) => {
  for (let i = 0; i < n; i++) f(Math.cos((i / n) * Math.PI * 2 + turn), Math.sin((i / n) * Math.PI * 2 + turn), i);
};
/** Lying ring. */
const hoop = (r: number, t: number) => new THREE.TorusGeometry(r, t, 6, 24).rotateX(Math.PI / 2);
const dome = (r: number, h: number, seg = 18) => new THREE.SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1);
const slab = (r: number, h: number, seg = 36) => new THREE.CylinderGeometry(r, r, h, seg);
const cone = (r: number, h: number, seg = 14) => new THREE.ConeGeometry(r, h, seg);
/** A leaf: a flattened ball that points up and leans out by `lean`, turned to face `turn`. */
const leaf = (len: number, wide: number, lean: number, turn: number) => new THREE.SphereGeometry(0.5, 8, 6).scale(wide, len, wide * 0.18).translate(0, len / 2, 0).rotateX(lean).rotateY(turn);

const WOOD = '#b07a4b';
const OAK = '#d9b988';
const DARK = '#6b4530';
const WHITE = '#f6f1e6';
const CREAM = '#efe2c8';
const INK = '#2d2f33';
const METAL = '#a9b1b4';
const BRASS = '#cda253';
const TERRA = '#c4704a';
const SOIL = '#5a4030';
const LEAF = '#5f8a55';
const LEAF2 = '#8bb06f';
const DEEP = '#35634a';
const RED = '#cf4f3f';
const PINK = '#e8a6a1';
const ROSE = '#d9788a';
const YELLOW = '#efbf55';
const BLUE = '#4f7fae';
const SKY = '#a8cfdc';
const SAGE = '#a9b99a';
const LILAC = '#b3a2cf';
const ORANGE = '#e08a45';

/** Upholstered seat: base, cushions, arms and back. */
const sofa = (w: number, d: number, main: string, light: string, pads: number, foot = DARK) => {
  const k = legs(new Kit(), w - 0.1, d - 0.12, 0.13, 0.055, foot).box(w, 0.2, d, 0, 0.22, 0, main).box(w, 0.5, 0.2, 0, 0.55, -d / 2 + 0.1, main);
  for (const s of [-1, 1]) k.box(0.17, 0.34, d, s * (w / 2 - 0.085), 0.44, 0, main);
  const each = (w - 0.36) / pads;
  for (let i = 0; i < pads; i++) {
    const x = -((pads - 1) * each) / 2 + i * each;
    k.box(each - 0.015, 0.15, d - 0.23, x, 0.39, 0.1, light).box(each - 0.03, 0.34, 0.15, x, 0.61, -d / 2 + 0.25, light, -0.16);
  }
  return k;
};
const pot = (r: number, h: number, color: string, rim = color) => new Kit().tube(r, r * 0.74, h, 0, h / 2, 0, color).tube(r * 1.08, r * 1.08, h * 0.15, 0, h * 0.94, 0, rim).tube(r * 0.94, r * 0.94, 0.012, 0, h * 1.02, 0, SOIL);
const mug = (k: Kit, x: number, y: number, z: number, color: string, r = 0.038) => k.tube(r, r * 0.9, r * 2.1, x, y + r * 1.05, z, color).tube(r * 0.86, r * 0.86, 0.004, x, y + r * 2.1, z, '#6f4a33').ring(r * 0.55, r * 0.16, x + r * 1.25, y + r * 1.05, z, color);
const book = (k: Kit, x: number, y: number, z: number, w: number, d: number, t: number, color: string) => k.block(w, t, d, x, y + t / 2, z, color).block(w - 0.008, t * 0.7, d, x + 0.006, y + t / 2, z + 0.004, WHITE);

export const HOME_MODELS: Record<string, () => Kit> = {
  // ---- Cosy corner ----
  'w-sofa3': () => sofa(2, 0.85, '#7d9a84', '#94ae99', 3).box(0.36, 0.34, 0.13, -0.6, 0.62, 0.06, CREAM, -0.3).box(0.34, 0.32, 0.12, 0.62, 0.62, 0.06, '#d99a6a', -0.3),
  'w-loveseat': () => sofa(1.4, 0.8, ROSE, '#e795a2', 2, BRASS),
  'w-corner': () => {
    const k = new Kit().box(2.1, 0.24, 0.85, 0, 0.2, -0.375, '#c9bba4').box(0.85, 0.24, 0.75, 0.625, 0.2, 0.42, '#c9bba4').box(2.1, 0.46, 0.18, 0, 0.53, -0.71, '#c9bba4').box(0.17, 0.3, 0.85, -0.965, 0.44, -0.375, '#c9bba4').box(0.18, 0.46, 1.6, 0.96, 0.53, 0, '#c9bba4');
    k.box(0.84, 0.15, 0.62, -0.45, 0.39, -0.29, '#ddd1bc').box(0.84, 0.15, 0.62, 0.42, 0.39, -0.29, '#ddd1bc').box(0.82, 0.15, 0.76, 0.43, 0.39, 0.41, '#ddd1bc');
    return k.box(0.38, 0.36, 0.13, -0.55, 0.62, -0.5, '#6f8f9b', -0.25).box(0.36, 0.34, 0.13, 0.1, 0.61, -0.5, YELLOW, -0.25).box(0.36, 0.34, 0.13, 0.62, 0.61, -0.5, '#6f8f9b', -0.25);
  },
  'w-armchair': () => sofa(0.85, 0.8, '#c98a4b', '#d9a066', 1).box(0.34, 0.32, 0.12, 0, 0.64, 0.02, CREAM, -0.28),
  'w-wingchair': () => {
    const k = sofa(0.78, 0.78, DEEP, '#467a5c', 1, BRASS).box(0.78, 0.45, 0.16, 0, 0.94, -0.31, DEEP);
    for (const s of [-1, 1]) k.box(0.1, 0.5, 0.3, s * 0.34, 0.86, -0.18, DEEP);
    for (const x of [-0.16, 0, 0.16]) for (const y of [0.86, 1.0]) k.ball(0.014, x, y, -0.225, BRASS, 1, 6);
    return k;
  },
  'w-beanbag': () => new Kit().ball(0.42, 0, 0.27, 0, '#d98f6a', 0.66, 20).ball(0.3, 0, 0.46, -0.13, '#d98f6a', 0.85, 18).ball(0.035, 0, 0.71, -0.15, '#b9704e', 1, 8),
  'w-pouf': () => {
    const k = new Kit().ball(0.27, 0, 0.19, 0, '#e0cfae', 0.72, 20);
    around(10, (c, s) => k.path([[c * 0.06, 0.383, s * 0.06], [c * 0.2, 0.325, s * 0.2], [c * 0.275, 0.19, s * 0.275], [c * 0.2, 0.055, s * 0.2]], 0.009, '#c4ad84'));
    return k.tube(0.05, 0.05, 0.02, 0, 0.382, 0, '#c4ad84');
  },
  'w-hanging': () => {
    const k = new Kit().add(slab(0.45, 0.04), 0, 0.02, 0, INK).path([[0, 0.03, -0.4], [0, 1.2, -0.45], [0, 1.72, -0.3], [0, 1.8, 0], [0, 1.66, 0.02]], 0.026, INK);
    for (let i = 0; i <= 6; i++) {
      const y = 0.42 + i * 0.17;
      const r = 0.42 * Math.sin(0.55 + i * 0.37);
      k.add(new THREE.TorusGeometry(r, 0.014, 6, 22, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(Math.PI * 0.125), 0, y, 0.02, '#c99a5e');
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.9 + i * 0.15);
      const at = (y: number, r: number): P3 => [Math.cos(a) * r, y, 0.02 + Math.sin(a) * r];
      k.path([at(0.36, 0.2), at(0.6, 0.36), at(0.95, 0.42), at(1.3, 0.32), at(1.64, 0.05)], 0.01, '#c99a5e');
    }
    return k.add(dome(0.36, 0.13).rotateX(Math.PI), 0, 0.47, 0.02, '#c99a5e').ball(0.33, 0, 0.48, 0.03, CREAM, 0.26, 18).box(0.34, 0.32, 0.1, 0, 0.7, -0.2, SAGE, -0.3);
  },
  'w-rocker': () => {
    const k = new Kit().box(0.5, 0.04, 0.48, 0, 0.42, 0.02, WOOD).box(0.44, 0.05, 0.42, 0, 0.46, 0.02, '#c9705a');
    for (const s of [-1, 1]) {
      const x = s * 0.24;
      k.path([[x, 0.12, -0.46], [x, 0.045, -0.26], [x, 0.02, 0], [x, 0.045, 0.26], [x, 0.12, 0.46]], 0.02, WOOD).rod([x, 0.04, 0.2], [x, 0.66, 0.2], 0.018, WOOD).rod([x, 0.04, -0.2], [x, 1.05, -0.34], 0.02, WOOD).box(0.05, 0.03, 0.5, x, 0.66, -0.02, WOOD);
    }
    for (const x of [-0.15, -0.05, 0.05, 0.15]) k.rod([x, 0.44, -0.2], [x, 0.98, -0.33], 0.011, WOOD);
    return k.box(0.52, 0.12, 0.035, 0, 1.02, -0.34, WOOD, -0.2);
  },
  'w-coffee-oval': () => new Kit().add(slab(0.5, 0.035, 40).scale(1, 1, 0.6), 0, 0.4, 0, '#f3efe7').add(slab(0.2, 0.36, 26).scale(1.4, 1, 0.9), 0, 0.2, 0, WOOD).add(slab(0.3, 0.03, 30).scale(1, 1, 0.65), 0, 0.015, 0, WOOD),
  'w-nest': () => {
    const k = new Kit();
    for (const [r, h, x, z, top] of [[0.3, 0.46, -0.14, -0.06, OAK], [0.22, 0.34, 0.24, 0.12, WHITE]] as const) {
      k.add(slab(r, 0.025), x, h - 0.0125, z, top);
      around(3, (c, s) => k.rod([x + c * r * 0.5, h - 0.03, z + s * r * 0.5], [x + c * r * 0.85, 0.005, z + s * r * 0.85], 0.012, INK), 0.4);
    }
    return k;
  },
  'w-tvstand': () => {
    const k = legs(new Kit(), 1.5, 0.34, 0.14, 0.04, WOOD).box(1.6, 0.34, 0.4, 0, 0.31, 0, WHITE).box(1.62, 0.025, 0.42, 0, 0.4875, 0, OAK).block(0.5, 0.26, 0.004, 0, 0.31, 0.201, INK);
    for (const s of [-1, 1]) {
      k.box(0.5, 0.28, 0.018, s * 0.53, 0.31, 0.2, OAK);
      for (let i = -5; i <= 5; i++) k.block(0.012, 0.26, 0.01, s * 0.53 + i * 0.042, 0.31, 0.21, WOOD);
    }
    return k.box(0.34, 0.05, 0.22, 0, 0.215, 0.12, '#4a4e52');
  },
  'w-tv': () => new Kit().box(1.1, 0.64, 0.035, 0, 0.42, 0, INK).block(1.06, 0.59, 0.004, 0, 0.425, 0.019, '#4a6f86').add(new THREE.CircleGeometry(0.1, 20), 0.28, 0.55, 0.0225, '#f3c67a').block(1.06, 0.18, 0.003, 0, 0.22, 0.021, '#35566a').box(0.4, 0.015, 0.18, 0, 0.0075, 0, INK).box(0.06, 0.12, 0.03, 0, 0.07, -0.01, INK),
  'w-fireplace': () => {
    const k = new Kit().box(1.3, 0.06, 0.42, 0, 0.03, 0, '#8d8a84').box(1.3, 0.06, 0.38, 0, 1.07, 0, WHITE).box(1.16, 0.24, 0.3, 0, 0.92, -0.02, '#e9e3d6');
    for (const s of [-1, 1]) k.box(0.26, 0.76, 0.3, s * 0.45, 0.43, -0.02, '#e9e3d6').box(0.18, 0.6, 0.015, s * 0.45, 0.42, 0.135, WHITE);
    k.block(0.66, 0.74, 0.03, 0, 0.43, -0.14, '#3a302c').rod([-0.2, 0.1, 0.02], [0.2, 0.12, -0.04], 0.04, DARK).rod([-0.18, 0.13, -0.05], [0.19, 0.1, 0.05], 0.036, WOOD);
    for (const [x, h, c] of [[-0.12, 0.26, ORANGE], [0, 0.38, '#f0a03c'], [0.12, 0.28, ORANGE], [0.03, 0.22, '#ffdf7a']] as const) k.add(cone(0.07, h, 8), x, 0.13 + h / 2, c === '#ffdf7a' ? 0.04 : 0, c);
    return k;
  },
  'w-arclamp': () => new Kit().add(slab(0.17, 0.05), -0.45, 0.025, 0, WHITE).path([[-0.45, 0.05, 0], [-0.45, 1.3, 0], [-0.34, 1.66, 0], [-0.05, 1.84, 0], [0.25, 1.78, 0], [0.42, 1.62, 0]], 0.014, BRASS).add(dome(0.18, 0.15), 0.42, 1.46, 0, BRASS).ball(0.075, 0.42, 1.47, 0, '#fff2cc', 1, 12),
  'w-paperlamp': () => {
    const k = new Kit();
    around(3, (c, s) => k.rod([c * 0.17, 0.004, s * 0.17], [c * 0.05, 0.32, s * 0.05], 0.011, WOOD));
    k.ball(0.23, 0, 0.55, 0, '#fff4d9', 1.2, 20);
    for (let i = -4; i <= 4; i++) k.add(hoop(0.232 * Math.cos(i * 0.32), 0.0035), 0, 0.55 + Math.sin(i * 0.32) * 0.277, 0, '#d9c8a0');
    return k;
  },
  'w-mushroom': () => new Kit().tube(0.045, 0.075, 0.2, 0, 0.1, 0, '#fff0d2').add(dome(0.15, 0.13), 0, 0.18, 0, '#ff9f6a').tube(0.15, 0.13, 0.012, 0, 0.178, 0, '#fff0d2').ball(0.02, 0.07, 0.285, 0.06, '#fff4dd', 0.5, 8).ball(0.016, -0.08, 0.275, 0.05, '#fff4dd', 0.5, 8).ball(0.018, 0, 0.27, -0.1, '#fff4dd', 0.5, 8),
  'w-throw': () => {
    const k = new Kit().box(0.36, 0.05, 0.28, 0, 0.025, 0, '#c9705a').box(0.35, 0.05, 0.275, 0, 0.074, 0, CREAM).box(0.34, 0.045, 0.27, 0, 0.12, 0, SAGE);
    for (let i = -5; i <= 5; i++) k.block(0.008, 0.02, 0.03, i * 0.03, 0.115, 0.148, WHITE);
    return k;
  },
  'w-candles': () => {
    const k = new Kit().add(slab(0.15, 0.015).scale(1, 1, 0.62), 0, 0.0075, 0, BRASS);
    for (const [x, z, h, c] of [[-0.07, 0, 0.16, CREAM], [0.015, -0.03, 0.11, PINK], [0.08, 0.015, 0.075, SAGE], [0, 0.045, 0.05, CREAM]] as const) k.tube(0.032, 0.032, h, x, 0.015 + h / 2, z, c).add(cone(0.008, 0.03, 6), x, 0.035 + h, z, '#ffc861');
    return k;
  },
  'w-basket': () => {
    const k = new Kit();
    for (let i = 0; i < 7; i++) k.add(hoop(0.17 + Math.sin(i * 0.5) * 0.035, 0.024), 0, 0.026 + i * 0.042, 0, i === 4 ? WHITE : '#cfa46a');
    k.add(slab(0.17, 0.01), 0, 0.02, 0, '#b98c55').ball(0.15, -0.03, 0.27, 0.02, '#c9705a', 0.62, 14).ball(0.11, 0.08, 0.29, -0.04, CREAM, 0.7, 14);
    for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI).rotateY(Math.PI / 2), s * 0.19, 0.29, 0, '#b98c55');
    return k;
  },
  'w-rug-round': () => {
    const k = new Kit();
    [[0.8, '#d98f6a'], [0.64, CREAM], [0.5, '#6f8f86'], [0.34, CREAM], [0.18, '#d98f6a']].forEach(([r, c], i) => k.add(slab(r as number, 0.01 + i * 0.002, 44), 0, 0.005 + i * 0.001, 0, c as string));
    return k;
  },
  'w-rug-fluffy': () => {
    const k = new Kit().add(slab(0.7, 0.03, 30).scale(1.15, 1, 0.75), 0, 0.015, 0, '#f3ece0');
    around(16, (c, s, i) => k.add(slab(0.15, 0.026, 12), c * 0.76, 0.013, s * 0.47, i % 2 ? '#efe6d6' : '#f7f1e6'));
    return k;
  },
  'w-rug-boho': () => {
    const k = new Kit().block(1.9, 0.012, 1.3, 0, 0.006, 0, '#e9d8bb');
    for (const z of [-0.5, 0.5]) k.block(1.82, 0.004, 0.09, 0, 0.0135, z, '#a8503c').block(1.82, 0.004, 0.03, 0, 0.0135, z * 0.8, INK);
    for (let i = -3; i <= 3; i++) for (const [q, c] of [[0.21, '#a8503c'], [0.14, '#e9d8bb'], [0.08, '#4f7470']] as const) k.add(new THREE.BoxGeometry(q, 0.004 + (0.21 - q) * 0.03, q).rotateY(Math.PI / 4), i * 0.27, 0.0135, 0, c);
    for (let i = -14; i <= 14; i++) for (const s of [-1, 1]) k.block(0.05, 0.006, 0.012, s * 0.975, 0.004, i * 0.045, CREAM);
    return k;
  },

  // ---- Kitchen ----
  'k-fridge': () => new Kit().box(0.62, 1.6, 0.6, 0, 0.82, 0, '#a9d0c4').box(0.6, 0.42, 0.03, 0, 1.38, 0.3, '#b9dcd1').box(0.6, 1.08, 0.03, 0, 0.61, 0.3, '#b9dcd1').box(0.03, 0.24, 0.04, -0.23, 1.33, 0.335, METAL).box(0.03, 0.36, 0.04, -0.23, 0.92, 0.335, METAL).block(0.1, 0.12, 0.004, 0.1, 1.42, 0.318, WHITE).block(0.07, 0.07, 0.005, 0.2, 1.3, 0.318, YELLOW).ball(0.018, 0.14, 1.47, 0.32, RED, 1, 8).box(0.5, 0.03, 0.5, 0, 0.015, 0, INK),
  'k-stove': () => {
    const k = new Kit().box(0.6, 0.84, 0.6, 0, 0.43, 0, WHITE).box(0.62, 0.03, 0.62, 0, 0.865, 0, INK).box(0.62, 0.14, 0.03, 0, 0.95, -0.29, WHITE).box(0.48, 0.42, 0.02, 0, 0.36, 0.3, '#d8d3c8').block(0.38, 0.26, 0.004, 0, 0.38, 0.311, '#3a3532').box(0.44, 0.025, 0.035, 0, 0.6, 0.325, METAL);
    for (const x of [-0.2, -0.07, 0.07, 0.2]) k.tube(0.024, 0.024, 0.03, x, 0.74, 0.305, RED, 'z');
    for (const x of [-0.15, 0.15]) for (const z of [-0.12, 0.15]) k.add(hoop(0.09, 0.009), x, 0.886, z, '#6a6e72').add(hoop(0.045, 0.009), x, 0.886, z, '#6a6e72');
    return k;
  },
  'k-counter': () => {
    const k = new Kit().box(1.2, 0.08, 0.5, 0, 0.04, -0.03, '#5d6d60').box(1.2, 0.76, 0.58, 0, 0.46, 0, SAGE).box(1.24, 0.05, 0.62, 0, 0.865, 0, OAK);
    for (const x of [-0.39, 0, 0.39]) k.box(0.36, 0.18, 0.02, x, 0.71, 0.29, '#b9c8ab').box(0.36, 0.48, 0.02, x, 0.35, 0.29, '#b9c8ab').box(0.12, 0.015, 0.02, x, 0.71, 0.31, BRASS).box(0.015, 0.12, 0.02, x + 0.12, 0.46, 0.31, BRASS);
    return k;
  },
  'k-sink': () => {
    const k = new Kit().box(0.9, 0.08, 0.5, 0, 0.04, -0.03, '#5d6d60').box(0.9, 0.76, 0.58, 0, 0.46, 0, SAGE).box(0.12, 0.05, 0.62, -0.4, 0.865, 0, OAK).box(0.12, 0.05, 0.62, 0.4, 0.865, 0, OAK).box(0.68, 0.05, 0.12, 0, 0.865, -0.25, OAK);
    k.box(0.68, 0.24, 0.05, 0, 0.775, 0.285, WHITE).box(0.05, 0.05, 0.45, -0.315, 0.87, 0.04, WHITE).box(0.05, 0.05, 0.45, 0.315, 0.87, 0.04, WHITE).box(0.62, 0.05, 0.04, 0, 0.87, -0.175, WHITE).block(0.6, 0.01, 0.42, 0, 0.845, 0.04, '#dfe4e2').tube(0.025, 0.025, 0.004, 0, 0.852, 0.04, METAL);
    k.path([[0, 0.88, -0.24], [0, 1.12, -0.24], [0, 1.18, -0.18], [0, 1.16, -0.09], [0, 1.1, -0.07]], 0.013, BRASS);
    for (const s of [-1, 1]) k.box(0.36, 0.48, 0.02, s * 0.2, 0.35, 0.29, '#b9c8ab').box(0.015, 0.12, 0.02, s * 0.06, 0.46, 0.31, BRASS).tube(0.02, 0.02, 0.05, s * 0.09, 0.905, -0.24, BRASS);
    return k;
  },
  'k-table-round': () => new Kit().add(slab(0.55, 0.035, 44), 0, 0.7325, 0, OAK).tube(0.05, 0.05, 0.66, 0, 0.38, 0, WHITE).tube(0.05, 0.26, 0.07, 0, 0.045, 0, WHITE).add(slab(0.27, 0.02, 30), 0, 0.01, 0, WHITE),
  'k-table-long': () => {
    const k = new Kit().box(1.7, 0.05, 0.8, 0, 0.725, 0, WOOD);
    for (const x of [-0.72, 0.72]) k.rod([x, 0.7, 0.3], [x, 0.01, 0.35], 0.03, DARK).rod([x, 0.7, -0.3], [x, 0.01, -0.35], 0.03, DARK).box(0.05, 0.05, 0.6, x, 0.66, 0, DARK);
    return k.box(1.4, 0.045, 0.05, 0, 0.3, 0, DARK).block(0.36, 0.004, 0.8, 0, 0.752, 0, '#c9705a').block(0.28, 0.005, 0.8, 0, 0.753, 0, CREAM);
  },
  'k-chair-spindle': () => {
    const k = new Kit().add(slab(0.21, 0.035).scale(1, 1, 0.95), 0, 0.44, 0, WHITE);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod([x * 0.13, 0.43, z * 0.13], [x * 0.19, 0.005, z * 0.19], 0.016, WHITE);
    k.add(new THREE.TorusGeometry(0.19, 0.016, 7, 18, Math.PI), 0, 0.68, -0.2, WHITE);
    for (const x of [-0.19, 0.19]) k.rod([x * 0.9, 0.45, -0.13], [x, 0.69, -0.2], 0.014, WHITE);
    for (const x of [-0.11, -0.037, 0.037, 0.11]) k.rod([x * 0.8, 0.45, -0.15], [x, 0.69 + Math.sqrt(0.0361 - x * x), -0.2], 0.008, WHITE);
    return k.tube(0.18, 0.18, 0.03, 0, 0.47, 0.01, '#d9705f');
  },
  'k-chair-tulip': () => new Kit().add(slab(0.21, 0.02), 0, 0.01, 0, WHITE).tube(0.03, 0.12, 0.2, 0, 0.11, 0, WHITE).tube(0.06, 0.03, 0.2, 0, 0.3, 0, WHITE).add(dome(0.24, 0.12).rotateX(Math.PI), 0, 0.48, 0, WHITE).add(new THREE.CylinderGeometry(0.27, 0.24, 0.34, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64), 0, 0.64, 0, WHITE).add(inside(new THREE.CylinderGeometry(0.255, 0.225, 0.34, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64)), 0, 0.64, 0, WHITE).tube(0.2, 0.2, 0.05, 0, 0.485, 0.01, ORANGE),
  'k-barstool': () => {
    const k = new Kit().add(slab(0.17, 0.05), 0, 0.725, 0, '#a5603e');
    around(4, (c, s) => k.rod([c * 0.11, 0.71, s * 0.11], [c * 0.2, 0.005, s * 0.2], 0.013, INK), Math.PI / 4);
    return k.add(hoop(0.17, 0.009), 0, 0.26, 0, BRASS);
  },
  'k-island': () => {
    const k = legs(new Kit(), 1.1, 0.56, 0.86, 0.06, WHITE).box(1.2, 0.03, 0.65, 0, 0.895, 0, WOOD).box(1.1, 0.03, 0.56, 0, 0.165, 0, OAK).box(1.1, 0.03, 0.56, 0, 0.455, 0, OAK);
    // Open shelves: a drawer under the top would take the room of what stands on the middle one.
    return k.box(1, 0.68, 0.015, 0, 0.52, -0.27, '#e9e2d2').rod([0.585, 0.78, -0.2], [0.585, 0.78, 0.2], 0.008, BRASS);
  },
  'k-shelf': () => {
    const k = new Kit();
    for (const y of [0, 0.32]) {
      k.box(0.8, 0.03, 0.18, 0, y - 0.16, 0.09, OAK);
      for (const x of [-0.3, 0.3]) k.block(0.018, 0.1, 0.018, x, y - 0.225, 0.01, BRASS).rod([x, y - 0.27, 0.012], [x, y - 0.175, 0.14], 0.006, BRASS);
    }
    for (const [x, c] of [[-0.32, SKY], [-0.2, PINK], [-0.08, YELLOW]] as const) mug(k, x, -0.145, 0.09, c, 0.034);
    for (let i = 0; i < 4; i++) k.tube(0.085, 0.06, 0.016, 0.2, -0.135 + i * 0.014, 0.09, i % 2 ? SKY : WHITE);
    for (const [x, c] of [[-0.3, '#c9954f'], [-0.17, '#7a4a2e'], [-0.04, '#e3d3a4']] as const) k.tube(0.045, 0.045, 0.11, x, 0.23, 0.09, c).tube(0.047, 0.047, 0.025, x, 0.298, 0.09, WOOD);
    return k.tube(0.05, 0.038, 0.08, 0.24, 0.215, 0.09, TERRA).ball(0.075, 0.24, 0.31, 0.09, LEAF2, 0.8, 10);
  },
  'k-pans': () => {
    const k = new Kit().block(0.8, 0.02, 0.02, 0, 0.27, 0.04, INK);
    for (const x of [-0.36, 0.36]) k.block(0.02, 0.02, 0.05, x, 0.27, 0.025, INK);
    for (const [x, r, c] of [[-0.27, 0.13, INK], [0.02, 0.105, '#b8683f'], [0.27, 0.085, RED]] as const) k.box(0.022, 0.2, 0.014, x, 0.16, 0.045, c).tube(r, r * 0.9, 0.035, x, 0.07 - r, 0.035, c, 'z').tube(r * 0.88, r * 0.88, 0.004, x, 0.07 - r, 0.054, '#6d6a66', 'z');
    return k;
  },
  'k-toaster': () => new Kit().box(0.28, 0.17, 0.16, 0, 0.1, 0, '#e4746a').box(0.24, 0.02, 0.13, 0, 0.012, 0, INK).block(0.2, 0.004, 0.028, 0, 0.186, -0.032, INK).block(0.2, 0.004, 0.028, 0, 0.186, 0.032, INK).box(0.1, 0.09, 0.02, 0, 0.215, 0.032, '#d9a566').box(0.012, 0.03, 0.05, 0.146, 0.13, 0, METAL),
  'k-kettle': () => new Kit().tube(0.06, 0.095, 0.15, 0, 0.085, 0, '#7fb3a6').ball(0.06, 0, 0.16, 0, '#7fb3a6', 0.45).ball(0.014, 0, 0.198, 0, WOOD, 1, 8).rod([0.07, 0.08, 0], [0.145, 0.16, 0], 0.013, '#7fb3a6').path([[-0.06, 0.15, 0], [-0.13, 0.15, 0], [-0.135, 0.07, 0], [-0.085, 0.045, 0]], 0.01, WOOD).tube(0.098, 0.098, 0.012, 0, 0.006, 0, METAL),
  'k-coffee': () => new Kit().box(0.22, 0.05, 0.28, 0, 0.025, 0, INK).box(0.22, 0.32, 0.12, 0, 0.17, -0.08, '#c9483a').box(0.22, 0.09, 0.27, 0, 0.31, 0, '#c9483a').tube(0.034, 0.034, 0.045, 0, 0.25, 0.06, METAL).rod([0, 0.25, 0.08], [0, 0.24, 0.17], 0.011, INK).tube(0.032, 0.028, 0.055, 0, 0.078, 0.06, WHITE).tube(0.02, 0.02, 0.012, 0.06, 0.315, 0.138, METAL, 'z').tube(0.02, 0.02, 0.012, -0.06, 0.315, 0.138, METAL, 'z'),
  'k-mixer': () => new Kit().box(0.18, 0.035, 0.32, 0, 0.0175, 0, PINK).box(0.09, 0.22, 0.09, 0, 0.14, -0.1, PINK).box(0.11, 0.1, 0.3, 0, 0.275, 0.02, PINK).tube(0.095, 0.06, 0.12, 0, 0.1, 0.07, METAL).tube(0.012, 0.03, 0.06, 0, 0.2, 0.09, METAL).ball(0.014, 0.06, 0.275, 0, WHITE, 1, 8),
  'k-fruit': () => {
    const k = new Kit().add(dome(0.15, 0.09).rotateX(Math.PI), 0, 0.095, 0, WHITE).tube(0.05, 0.06, 0.02, 0, 0.01, 0, WHITE);
    for (const [x, z, y, c] of [[-0.06, 0.03, 0.115, RED], [0.05, 0.05, 0.115, ORANGE], [0.06, -0.045, 0.115, LEAF2], [-0.04, -0.06, 0.115, YELLOW], [0, 0, 0.17, '#e2574b']] as const) k.ball(0.046, x, y, z, c, 0.95, 10).block(0.004, 0.018, 0.004, x, y + 0.048, z, DARK);
    return k;
  },
  'k-cake': () => {
    const k = new Kit().add(slab(0.15, 0.012), 0, 0.12, 0, WHITE).tube(0.02, 0.07, 0.115, 0, 0.0575, 0, WHITE).add(slab(0.115, 0.045, 26), 0, 0.149, 0, '#e8c48c').add(slab(0.118, 0.02, 26), 0, 0.181, 0, WHITE).add(slab(0.115, 0.045, 26), 0, 0.213, 0, '#e8c48c').add(slab(0.12, 0.025, 26), 0, 0.247, 0, PINK);
    around(8, (c, s) => k.ball(0.017, c * 0.088, 0.268, s * 0.088, RED, 1, 8));
    return k.ball(0.022, 0, 0.27, 0, RED, 1, 8);
  },
  'k-bread': () => {
    const k = new Kit().box(0.36, 0.02, 0.2, 0, 0.01, 0, WOOD).ball(0.065, -0.08, 0.055, 0, '#c98744', 0.75, 14);
    for (const x of [-0.115, -0.08, -0.045]) k.rod([x, 0.1, -0.03], [x + 0.01, 0.1, 0.035], 0.005, '#f0d3a0');
    for (let i = 0; i < 3; i++) k.box(0.022, 0.085, 0.09, 0.035 + i * 0.03, 0.06, 0, '#e9c58d');
    return k.rod([0.14, 0.026, 0.07], [0.14, 0.026, -0.02], 0.007, INK);
  },
  'k-teaset': () => {
    const k = new Kit().add(slab(0.18, 0.012, 30), 0, 0.006, 0, OAK).ball(0.062, -0.04, 0.07, -0.03, '#7c9fb8', 0.85, 16).tube(0.03, 0.036, 0.014, -0.04, 0.126, -0.03, '#7c9fb8').ball(0.01, -0.04, 0.14, -0.03, WHITE, 1, 8).rod([0.005, 0.07, -0.03], [0.055, 0.11, -0.03], 0.01, '#7c9fb8').ring(0.032, 0.007, -0.11, 0.075, -0.03, '#7c9fb8');
    for (const [x, z] of [[0.09, 0.03], [0.02, 0.09], [-0.09, 0.075]] as const) k.tube(0.03, 0.02, 0.035, x, 0.03, z, WHITE).tube(0.026, 0.026, 0.004, x, 0.046, z, '#a5733f');
    return k;
  },
  'k-jars': () => {
    const k = new Kit();
    for (const [x, z, h, c] of [[-0.085, 0, 0.13, '#e3c98d'], [0, -0.02, 0.17, '#8a5a3a'], [0.085, 0.005, 0.1, '#c9543f']] as const) k.tube(0.038, 0.038, h, x, h / 2, z, c).tube(0.041, 0.041, 0.022, x, h + 0.01, z, WOOD).block(0.04, 0.03, 0.004, x, h / 2, z + 0.038, WHITE);
    return k;
  },
  'k-herbs': () => {
    const k = new Kit().box(0.42, 0.1, 0.13, 0, 0.05, 0, WOOD).block(0.39, 0.01, 0.1, 0, 0.1, 0, SOIL);
    for (let i = 0; i < 15; i++) k.ball(0.028, -0.17 + (i % 8) * 0.049, 0.125 + (i % 3) * 0.025, i % 2 ? 0.02 : -0.02, [LEAF, LEAF2, DEEP][Math.floor((i % 8) / 3)]!, 0.8, 7);
    return k;
  },

  // ---- Garden and balcony ----
  'g-monstera': () => {
    const k = pot(0.19, 0.3, WHITE, WOOD);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const [r, y] = [0.1 + (i % 3) * 0.06, 0.62 + (i % 4) * 0.13];
      k.path([[0, 0.3, 0], [Math.cos(a) * r * 0.6, y - 0.1, Math.sin(a) * r * 0.6], [Math.cos(a) * r, y, Math.sin(a) * r]], 0.008, LEAF);
      k.add(leaf(0.26, 0.24, 1.15, Math.PI / 2 - a), Math.cos(a) * r, y, Math.sin(a) * r, i % 2 ? DEEP : LEAF);
    }
    return k;
  },
  'g-fiddle': () => {
    const k = pot(0.18, 0.32, '#cfa46a').path([[0, 0.3, 0], [0.02, 0.8, 0.01], [-0.02, 1.35, 0]], 0.018, DARK);
    for (let i = 0; i < 20; i++) k.add(leaf(0.23, 0.13, 0.95, i * 2.4), Math.sin(i * 2.4) * 0.03, 0.62 + i * 0.04, Math.cos(i * 2.4) * 0.03, i % 3 ? LEAF : LEAF2);
    return k;
  },
  'g-snake': () => {
    const k = pot(0.13, 0.2, '#e2b45c');
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const h = 0.36 + (i % 4) * 0.09;
      const r = i ? 0.055 : 0;
      k.add(new THREE.ConeGeometry(0.032, h, 5).scale(1, 1, 0.35).rotateY(a), Math.cos(a) * r, 0.19 + h / 2, Math.sin(a) * r, i % 2 ? DEEP : LEAF);
    }
    return k;
  },
  'g-cactus': () => new Kit().tube(0.13, 0.1, 0.19, 0, 0.095, 0, TERRA).tube(0.12, 0.12, 0.01, 0, 0.195, 0, '#d9c59a').tube(0.07, 0.075, 0.42, 0, 0.4, 0, LEAF).ball(0.07, 0, 0.61, 0, LEAF).path([[0.05, 0.4, 0], [0.15, 0.42, 0], [0.16, 0.56, 0]], 0.036, LEAF).ball(0.036, 0.16, 0.56, 0, LEAF, 1, 8).path([[-0.05, 0.34, 0], [-0.14, 0.36, 0], [-0.15, 0.46, 0]], 0.032, LEAF).ball(0.032, -0.15, 0.46, 0, LEAF, 1, 8).ball(0.03, 0.02, 0.685, 0.02, ROSE, 0.8, 8),
  'g-sunflower': () => {
    const k = pot(0.15, 0.24, BLUE);
    for (const [x, z, h, t] of [[-0.06, 0, 0.85, 0.2], [0.07, 0.03, 0.68, -0.3], [0.01, -0.06, 1.02, 0]] as const) {
      k.rod([x * 0.5, 0.23, z * 0.5], [x, h, z], 0.011, LEAF);
      const face = (g: THREE.BufferGeometry) => g.rotateX(0.25).rotateY(t);
      for (let i = 0; i < 12; i++) k.add(face(new THREE.SphereGeometry(0.5, 6, 5).scale(0.036, 0.075, 0.014).translate(0, 0.075, 0).rotateZ((i * Math.PI) / 6)), x, h, z + 0.02, i % 2 ? YELLOW : '#f5d06a');
      k.add(face(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 14).rotateX(Math.PI / 2)), x, h, z + 0.026, DARK).add(leaf(0.16, 0.08, 1, t + 1.6), x * 0.8, h * 0.6, z, LEAF2).add(leaf(0.15, 0.08, 1, t - 1.7), x * 0.8, h * 0.72, z, LEAF);
    }
    return k;
  },
  'g-tulips': () => {
    const k = new Kit().box(0.5, 0.17, 0.2, 0, 0.085, 0, WHITE).block(0.46, 0.01, 0.16, 0, 0.17, 0, SOIL);
    for (let i = 0; i < 10; i++) {
      const [x, z, h] = [-0.2 + (i % 5) * 0.1, i < 5 ? 0.035 : -0.04, 0.34 + ((i * 3) % 4) * 0.03];
      k.rod([x, 0.17, z], [x, h, z], 0.006, LEAF).ball(0.03, x, h + 0.02, z, [RED, YELLOW, ROSE, ORANGE, LILAC][(i * 2) % 5]!, 1.35, 8).add(leaf(0.16, 0.03, 0.3, i * 2), x, 0.17, z, LEAF2);
    }
    return k;
  },
  'g-lavender': () => {
    const k = pot(0.13, 0.2, '#c9b9a0');
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 0.018 * Math.sqrt(i) + 0.01;
      const [x, z, h] = [Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7, 0.42 + (i % 4) * 0.03];
      k.rod([x * 0.6, 0.2, z * 0.6], [x, h, z], 0.004, LEAF).add(new THREE.CylinderGeometry(0.008, 0.014, 0.085, 6), x, h + 0.03, z, i % 3 ? '#8f7fc0' : '#a797d3');
    }
    return k;
  },
  'g-hydrangea': () => {
    const k = pot(0.17, 0.24, SAGE);
    for (let i = 0; i < 9; i++) k.add(leaf(0.2, 0.13, 1.1, i * 0.7), 0, 0.27, 0, i % 2 ? LEAF : DEEP);
    for (const [x, z, y, c] of [[-0.11, 0.05, 0.43, '#7f9fd0'], [0.1, 0.08, 0.42, '#a79ad6'], [0.02, -0.1, 0.45, '#8fb4dc'], [0, 0.03, 0.54, '#93a6da']] as const) {
      k.rod([0, 0.24, 0], [x, y, z], 0.008, LEAF);
      for (let i = 0; i < 18; i++) {
        const [u, t] = [1 - (i + 0.5) / 12, i * 2.4];
        const r = Math.sqrt(Math.max(0, 1 - u * u));
        if (u > -0.6) k.add(new THREE.IcosahedronGeometry(0.03, 0), x + Math.cos(t) * r * 0.075, y + u * 0.06, z + Math.sin(t) * r * 0.075, c);
      }
    }
    return k;
  },
  'g-bonsai': () => {
    const k = new Kit().box(0.34, 0.08, 0.22, 0, 0.05, 0, '#4f6f78').block(0.3, 0.01, 0.18, 0, 0.09, 0, LEAF2).path([[-0.04, 0.09, 0], [0.03, 0.18, 0.01], [-0.04, 0.27, 0], [0.04, 0.36, 0]], 0.02, DARK).rod([-0.03, 0.26, 0], [-0.13, 0.31, 0.02], 0.012, DARK).rod([0, 0.21, 0], [0.13, 0.25, -0.01], 0.011, DARK);
    for (const [x, y, z, r] of [[-0.14, 0.33, 0.02, 0.085], [0.14, 0.27, -0.01, 0.075], [0.04, 0.4, 0, 0.1]] as const) k.ball(r, x, y, z, LEAF, 0.5, 12).ball(r * 0.7, x + 0.02, y + r * 0.25, z, LEAF2, 0.5, 10);
    for (const x of [-0.12, 0.12]) k.box(0.05, 0.02, 0.18, x, 0.01, 0, '#3d565d');
    return k;
  },
  'g-terrarium': () => new Kit().add(slab(0.11, 0.02), 0, 0.01, 0, WOOD).add(slab(0.092, 0.045), 0, 0.042, 0, '#c9b48a').add(slab(0.092, 0.02), 0, 0.074, 0, SOIL).ball(0.032, -0.04, 0.1, 0.02, LEAF, 0.9, 9).ball(0.026, 0.03, 0.1, 0.045, LEAF2, 0.9, 9).add(cone(0.028, 0.09, 8), 0.035, 0.13, -0.03, DEEP).ball(0.022, -0.02, 0.09, -0.05, '#b9b2a6', 0.7, 8).add(hoop(0.1, 0.005), 0, 0.09, 0, BRASS).add(hoop(0.1, 0.005), 0, 0.22, 0, BRASS).path([[-0.1, 0.02, 0], [-0.1, 0.22, 0], [0, 0.3, 0], [0.1, 0.22, 0], [0.1, 0.02, 0]], 0.005, BRASS).path([[0, 0.02, -0.1], [0, 0.22, -0.1], [0, 0.3, 0], [0, 0.22, 0.1], [0, 0.02, 0.1]], 0.005, BRASS),
  'g-hangpot': () => {
    const k = new Kit().block(0.05, 0.05, 0.02, 0, 0.42, 0.01, WOOD).rod([0, 0.42, 0.01], [0, 0.42, 0.17], 0.009, WOOD);
    around(3, (c, s) => k.rod([0, 0.42, 0.15], [c * 0.1, 0.06, 0.15 + s * 0.1], 0.004, CREAM), 0.5);
    k.add(dome(0.11, 0.12).rotateX(Math.PI), 0, 0.06, 0.15, TERRA);
    around(9, (c, s, i) => {
      let y = 0.08;
      for (let j = 0; j < 4 + (i % 4); j++, y -= 0.075) k.ball(0.028, c * (0.09 + Math.min(j, 1) * 0.03), y, 0.15 + s * (0.085 + Math.min(j, 1) * 0.025), j % 2 ? LEAF2 : LEAF, 1.1, 6);
    });
    return k.ball(0.09, 0, 0.09, 0.15, LEAF, 0.6, 10);
  },
  'g-stand': () => {
    const k = new Kit();
    for (const x of [-0.42, 0.42]) for (const z of [-0.14, 0.14]) k.rod([x, 0.005, z], [x, 1.12, z], 0.014, INK);
    for (const y of [0.25, 0.65, 1.05]) {
      for (let i = -2; i <= 2; i++) k.box(0.86, 0.02, 0.05, 0, y - 0.01, i * 0.06, OAK);
      for (const z of [-0.14, 0.14]) k.rod([-0.42, y + 0.06, z], [0.42, y + 0.06, z], 0.007, INK);
    }
    return k;
  },
  'g-bench': () => {
    const k = new Kit();
    for (let i = 0; i < 4; i++) k.box(1.3, 0.03, 0.1, 0, 0.43, -0.14 + i * 0.115, WOOD);
    for (let i = 0; i < 3; i++) k.box(1.3, 0.09, 0.025, 0, 0.56 + i * 0.12, -0.21 - i * 0.02, WOOD);
    for (const x of [-0.55, 0.55]) k.path([[x, 0.01, 0.23], [x, 0.41, 0.2], [x, 0.41, -0.17], [x, 0.01, -0.24]], 0.02, INK).rod([x, 0.41, -0.17], [x, 0.84, -0.28], 0.02, INK).path([[x, 0.42, 0.2], [x, 0.62, 0.2], [x, 0.62, -0.22]], 0.016, INK);
    return k;
  },
  'g-bistro': () => {
    const k = new Kit().add(slab(0.32, 0.025, 34), 0, 0.7075, 0, '#5b9a8b').tube(0.02, 0.02, 0.68, 0, 0.36, 0, '#467a6e');
    around(3, (c, s) => k.path([[0, 0.2, 0], [c * 0.16, 0.12, s * 0.16], [c * 0.26, 0.012, s * 0.26]], 0.014, '#467a6e'));
    return k.add(hoop(0.32, 0.013), 0, 0.707, 0, '#467a6e');
  },
  'g-chair': () => {
    const k = new Kit().add(slab(0.2, 0.02, 26), 0, 0.44, 0, '#5b9a8b');
    for (const s of [-1, 1]) k.rod([s * 0.17, 0.44, 0.1], [s * 0.2, 0.005, 0.2], 0.012, '#467a6e').path([[s * 0.2, 0.005, -0.2], [s * 0.17, 0.44, -0.12], [s * 0.16, 0.8, -0.2]], 0.012, '#467a6e');
    k.add(new THREE.TorusGeometry(0.16, 0.012, 6, 16, Math.PI), 0, 0.8, -0.2, '#467a6e').add(new THREE.TorusGeometry(0.085, 0.009, 6, 18), 0, 0.8, -0.2, '#467a6e');
    return k.rod([-0.17, 0.62, -0.16], [0.17, 0.62, -0.16], 0.01, '#467a6e');
  },
  'g-parasol': () => {
    const k = new Kit().add(slab(0.24, 0.07), 0, 0.035, 0, '#8d8a84').tube(0.02, 0.02, 2.1, 0, 1.08, 0, WOOD);
    for (let i = 0; i < 8; i++) k.add(new THREE.ConeGeometry(0.95, 0.36, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4), 0, 1.98, 0, i % 2 ? WHITE : '#d9705f').add(inside(new THREE.ConeGeometry(0.95, 0.36, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4)), 0, 1.975, 0, i % 2 ? '#e6ddcb' : '#bf5f50');
    return k.ball(0.035, 0, 2.17, 0, WOOD, 1, 8);
  },
  'g-watering': () => new Kit().tube(0.09, 0.1, 0.17, 0, 0.085, 0, '#7fa9b8').rod([0.08, 0.06, 0], [0.22, 0.2, 0], 0.013, '#7fa9b8').tube(0.035, 0.016, 0.03, 0.225, 0.215, 0, '#7fa9b8').path([[-0.09, 0.05, 0], [-0.17, 0.12, 0], [-0.13, 0.24, 0], [0.02, 0.25, 0], [0.06, 0.17, 0]], 0.009, '#5f8796'),
  'g-lantern': () => {
    const k = new Kit().box(0.2, 0.025, 0.2, 0, 0.0125, 0, INK).box(0.2, 0.025, 0.2, 0, 0.3, 0, INK).add(new THREE.ConeGeometry(0.12, 0.08, 4).rotateY(Math.PI / 4), 0, 0.35, 0, INK).ring(0.03, 0.006, 0, 0.41, 0, INK).tube(0.045, 0.045, 0.12, 0, 0.085, 0, '#fff0cf').add(cone(0.014, 0.05, 8), 0, 0.17, 0, '#ffc861');
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.block(0.014, 0.28, 0.014, x * 0.088, 0.155, z * 0.088, INK);
    return k;
  },
  'g-fountain': () => {
    const k = new Kit().tube(0.3, 0.22, 0.12, 0, 0.06, 0, '#b9b2a4').add(slab(0.27, 0.01, 28), 0, 0.122, 0, '#8fc4d0').add(hoop(0.29, 0.02), 0, 0.12, 0, '#c9c2b4').tube(0.05, 0.07, 0.24, 0, 0.23, 0, '#b9b2a4').add(dome(0.17, 0.09).rotateX(Math.PI), 0, 0.43, 0, '#c9c2b4').add(slab(0.155, 0.008, 24), 0, 0.432, 0, '#8fc4d0').tube(0.02, 0.03, 0.12, 0, 0.48, 0, '#b9b2a4').ball(0.045, 0, 0.56, 0, '#a5d3dc', 1, 10);
    around(6, (c, s) => k.path([[c * 0.165, 0.43, s * 0.165], [c * 0.2, 0.36, s * 0.2], [c * 0.21, 0.13, s * 0.21]], 0.006, '#a5d3dc'));
    return k;
  },
  'g-gnome': () => new Kit().tube(0.05, 0.085, 0.14, 0, 0.09, 0, BLUE).ball(0.03, -0.035, 0.02, 0.03, DARK, 0.7, 8).ball(0.03, 0.035, 0.02, 0.03, DARK, 0.7, 8).ball(0.052, 0, 0.185, 0, '#f0c4a0', 1, 12).add(cone(0.05, 0.11, 10).rotateX(Math.PI), 0, 0.14, 0.035, WHITE).ball(0.014, 0, 0.187, 0.055, '#e5a184', 1, 7).add(cone(0.06, 0.17, 14), 0, 0.285, 0, RED).tube(0.062, 0.062, 0.016, 0, 0.206, 0, RED),

  // ---- Study ----
  's-desk': () => {
    const k = new Kit().box(1.3, 0.035, 0.62, 0, 0.7325, 0, OAK).box(0.36, 0.55, 0.52, 0.42, 0.44, 0, WHITE);
    for (let i = 0; i < 3; i++) k.box(0.32, 0.16, 0.015, 0.42, 0.26 + i * 0.18, 0.262, '#e9e2d2').box(0.1, 0.012, 0.02, 0.42, 0.26 + i * 0.18, 0.275, BRASS);
    for (const z of [-0.24, 0.24]) k.rod([-0.52, 0.72, z], [-0.58, 0.005, z * 1.1], 0.018, INK).rod([0.42, 0.18, z * 0.8], [0.42, 0.005, z * 0.9], 0.018, INK);
    return k;
  },
  's-standing': () => {
    const k = new Kit().box(1.4, 0.03, 0.7, 0, 1.005, 0, '#8a5f42');
    for (const x of [-0.5, 0.5]) k.box(0.08, 0.96, 0.06, x, 0.5, -0.05, WHITE).box(0.08, 0.035, 0.62, x, 0.0175, 0, WHITE);
    return k.box(1, 0.05, 0.05, 0, 0.94, -0.05, WHITE).box(0.12, 0.02, 0.03, 0.5, 0.98, 0.33, INK);
  },
  's-gaming': () => {
    const k = new Kit();
    around(5, (c, s) => k.rod([0, 0.09, 0], [c * 0.27, 0.06, s * 0.27], 0.02, INK).ball(0.03, c * 0.27, 0.03, s * 0.27, '#4a4e52', 1, 8));
    k.tube(0.03, 0.03, 0.3, 0, 0.24, 0, METAL).box(0.52, 0.1, 0.5, 0, 0.43, 0.02, INK).box(0.3, 0.03, 0.46, 0, 0.48, 0.02, '#c9483a').box(0.5, 0.75, 0.09, 0, 0.87, -0.24, INK, -0.12).box(0.26, 0.68, 0.03, 0, 0.88, -0.185, '#c9483a', -0.12).box(0.26, 0.12, 0.05, 0, 1.1, -0.2, INK, -0.12);
    for (const s of [-1, 1]) k.box(0.09, 0.58, 0.12, s * 0.24, 0.84, -0.18, '#3a3d42', -0.12).box(0.05, 0.2, 0.05, s * 0.29, 0.56, 0.02, '#4a4e52').box(0.08, 0.035, 0.28, s * 0.29, 0.67, 0.04, '#4a4e52');
    return k;
  },
  's-office': () => {
    const k = new Kit();
    around(5, (c, s) => k.rod([0, 0.08, 0], [c * 0.25, 0.055, s * 0.25], 0.016, METAL).ball(0.026, c * 0.25, 0.026, s * 0.25, INK, 1, 8));
    k.tube(0.025, 0.025, 0.32, 0, 0.24, 0, METAL).box(0.48, 0.08, 0.46, 0, 0.43, 0, '#6f9b95').path([[0, 0.4, -0.18], [0, 0.44, -0.27], [0, 0.65, -0.27]], 0.016, METAL).box(0.44, 0.36, 0.06, 0, 0.76, -0.25, '#6f9b95', -0.08);
    return k;
  },
  's-bookcase': () => {
    const k = new Kit();
    for (const x of [-0.58, 0.58]) k.box(0.03, 1.5, 0.3, x, 0.75, 0, WHITE);
    for (const y of [0.05, 0.42, 0.79, 1.15, 1.5]) k.box(1.19, 0.03, 0.3, 0, y - 0.015, 0, WHITE);
    return k.box(1.18, 1.44, 0.012, 0, 0.75, -0.144, '#a9c3bd');
  },
  's-cubes': () => {
    const k = new Kit();
    for (const y of [0.02, 0.42, 0.82]) k.box(1.2, 0.03, 0.34, 0, y - 0.005, 0, OAK);
    for (const x of [-0.585, -0.195, 0.195, 0.585]) k.box(0.03, 0.82, 0.34, x, 0.415, 0, OAK);
    for (const [x, y, c] of [[-0.39, 0.21, '#d98f6a'], [0.39, 0.61, '#7f9fb0'], [0, 0.21, CREAM]] as const) k.box(0.34, 0.33, 0.3, x, y, 0.01, c).box(0.1, 0.025, 0.012, x, y + 0.08, 0.166, DARK);
    return k;
  },
  's-imac': () => new Kit().box(0.56, 0.38, 0.03, 0, 0.32, 0, WHITE).block(0.52, 0.29, 0.004, 0, 0.35, 0.016, '#3e5f8a').add(new THREE.CircleGeometry(0.07, 18), 0.1, 0.38, 0.0195, '#f0a07a').block(0.52, 0.09, 0.003, 0, 0.25, 0.0195, '#6f94b8').box(0.07, 0.17, 0.02, 0, 0.1, -0.03, METAL).box(0.2, 0.012, 0.18, 0, 0.006, 0, METAL),
  's-laptop': () => new Kit().box(0.34, 0.014, 0.24, 0, 0.007, 0.04, METAL).block(0.29, 0.003, 0.11, 0, 0.0145, 0.02, INK).block(0.09, 0.002, 0.06, 0, 0.0145, 0.115, '#8f979a').box(0.34, 0.22, 0.01, 0, 0.118, -0.115, METAL, -0.28).add(new THREE.BoxGeometry(0.31, 0.19, 0.002).rotateX(-0.28), 0, 0.118, -0.1085, '#f2d9a8').add(new THREE.BoxGeometry(0.16, 0.012, 0.002).rotateX(-0.28), -0.04, 0.15, -0.117, '#c9705a').add(new THREE.BoxGeometry(0.22, 0.008, 0.002).rotateX(-0.28), -0.01, 0.12, -0.108, '#a08c70'),
  's-keyboard': () => {
    const k = new Kit().box(0.36, 0.02, 0.13, 0, 0.01, 0, WHITE);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) k.block(0.022, 0.01, 0.022, -0.152 + c * 0.0276, 0.024, -0.043 + r * 0.028, (r + c) % 7 === 0 ? '#e58f74' : c > 9 ? '#a9c3bd' : '#fbf8f0');
    return k;
  },
  's-lamp': () => new Kit().add(slab(0.085, 0.02), 0, 0.01, 0, '#e2b45c').rod([0, 0.02, 0], [-0.1, 0.24, 0], 0.008, '#e2b45c').rod([-0.1, 0.24, 0], [0.06, 0.42, 0], 0.008, '#e2b45c').ball(0.015, -0.1, 0.24, 0, INK, 1, 8).add(new THREE.CylinderGeometry(0.03, 0.075, 0.1, 18).rotateZ(0.5), 0.09, 0.4, 0, '#f3cc78').add(new THREE.SphereGeometry(0.034, 10, 8), 0.112, 0.362, 0, '#fff3cf'),
  's-penpot': () => {
    const k = new Kit().tube(0.038, 0.036, 0.09, 0, 0.045, 0, '#7f9fb0');
    for (const [x, z, c, h] of [[0.012, 0.01, RED, 0.17], [-0.014, 0.012, YELLOW, 0.18], [0.002, -0.016, LEAF, 0.16], [-0.012, -0.01, INK, 0.175]] as const) k.rod([x, 0.03, z], [x * 2, h, z * 2], 0.005, c).add(cone(0.005, 0.014, 6), x * 2.05, h + 0.006, z * 2.05, OAK);
    return k;
  },
  's-books-stack': () => {
    const k = new Kit();
    [['#c9705a', 0.24, 0.17, 0.035], ['#4f7470', 0.22, 0.165, 0.03], [YELLOW, 0.2, 0.15, 0.04], ['#6a5a8a', 0.18, 0.14, 0.025]].reduce((y, [c, w, d, t]) => (book(k, 0, y, 0, w as number, d as number, t as number, c as string), y + (t as number)), 0);
    return mug(k, 0.01, 0.13, 0, WHITE, 0.032);
  },
  's-openbook': () => {
    const k = new Kit().box(0.34, 0.012, 0.23, 0, 0.006, 0, '#8a4a3c');
    for (const s of [-1, 1]) {
      k.add(new THREE.BoxGeometry(0.155, 0.018, 0.215).rotateZ(s * 0.08), s * 0.08, 0.025, 0, WHITE);
      for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(0.11, 0.002, 0.006).rotateZ(s * 0.08), s * 0.08, 0.0355, -0.07 + i * 0.026, '#a79c8a');
    }
    return k.block(0.012, 0.003, 0.26, 0.01, 0.03, 0.02, RED);
  },
  's-microscope': () => new Kit().box(0.13, 0.03, 0.18, 0, 0.015, 0, INK).path([[0, 0.03, -0.06], [0, 0.16, -0.08], [0, 0.26, -0.05]], 0.016, WHITE).box(0.1, 0.012, 0.1, 0, 0.1, 0, INK).add(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 14).rotateX(-0.3), 0, 0.235, 0, WHITE).add(new THREE.CylinderGeometry(0.012, 0.014, 0.05, 12).rotateX(-0.3), 0, 0.135, 0.03, METAL).add(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14).rotateX(-0.3), 0, 0.325, -0.028, INK).tube(0.018, 0.018, 0.06, 0, 0.17, -0.075, METAL, 'x'),
  's-telescope': () => {
    const k = new Kit();
    around(3, (c, s) => k.rod([0, 0.95, 0], [c * 0.32, 0.01, s * 0.32], 0.014, WOOD), 0.5);
    const tilt = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2).rotateX(-0.45);
    return k.ball(0.035, 0, 0.97, 0, BRASS, 1, 10).add(tilt(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 18)), 0, 1.06, 0.06, WHITE).add(tilt(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 18)), 0, 1.185, 0.318, BRASS).add(tilt(new THREE.CylinderGeometry(0.024, 0.03, 0.16, 14)), 0, 0.9, -0.27, BRASS);
  },
  's-whiteboard': () => {
    const k = new Kit().box(1.2, 0.8, 0.025, 0, 0, 0.0125, METAL).block(1.14, 0.74, 0.006, 0, 0, 0.027, '#fbfaf5').box(0.4, 0.02, 0.05, 0, -0.4, 0.04, METAL);
    for (const [x, y, w, c] of [[-0.35, 0.24, 0.3, BLUE], [-0.38, 0.14, 0.24, INK], [-0.34, 0.06, 0.32, INK], [-0.4, -0.02, 0.2, INK]] as const) k.block(w, 0.012, 0.002, x, y, 0.031, c);
    for (const [x, y, c] of [[0.2, 0.18, YELLOW], [0.4, 0.2, PINK], [0.22, -0.05, '#a9d6b5'], [0.42, -0.02, SKY]] as const) k.block(0.13, 0.13, 0.004, x, y, 0.031, c).block(0.08, 0.008, 0.002, x, y + 0.02, 0.034, INK);
    return k.rod([-0.2, -0.24, 0.031], [0.02, -0.12, 0.031], 0.006, RED).rod([0.02, -0.12, 0.031], [0.14, -0.26, 0.031], 0.006, RED);
  },
  's-map': () => {
    const k = new Kit().box(1.3, 0.75, 0.02, 0, 0, 0.01, WOOD).block(1.24, 0.69, 0.006, 0, 0, 0.022, '#bfdbe0');
    const land = (x: number, y: number, r: number, sx: number, sy: number, c = '#d9c48f') => k.add(new THREE.CircleGeometry(r, 9).scale(sx, sy, 1), x, y, 0.0265, c);
    land(-0.38, 0.16, 0.13, 1.35, 0.85); land(-0.42, 0.04, 0.05, 1, 1.2); land(-0.27, -0.14, 0.085, 0.85, 1.6, '#c5c98a'); land(-0.2, 0.27, 0.06, 1.2, 0.7, '#efe9d8'); land(0.05, 0.17, 0.08, 1.1, 0.8, '#dba985'); land(0.07, -0.06, 0.11, 0.9, 1.4, '#e0b670'); land(0.32, 0.17, 0.18, 1.5, 0.75, '#b9c98d'); land(0.33, 0.0, 0.05, 0.9, 1.4, '#b9c98d'); land(0.48, -0.17, 0.075, 1.3, 0.85, '#dba985');
    return k.ball(0.013, 0.39, 0.03, 0.03, RED, 1, 8);
  },
};
