import * as THREE from 'three';
import { Kit, legs } from './kit';

/** Models for the later styles and the rare pieces. Same conventions as models.ts. */

type P3 = [number, number, number];

const around = (n: number, f: (cos: number, sin: number, i: number) => void, turn = 0) => {
  for (let i = 0; i < n; i++) f(Math.cos((i / n) * Math.PI * 2 + turn), Math.sin((i / n) * Math.PI * 2 + turn), i);
};
/** Boards between side posts; `ys` are the heights things stand at. */
const boards = (k: Kit, w: number, d: number, ys: number[], color: string, t = 0.03) => {
  for (const y of ys) k.box(w, t, d, 0, y - t / 2, 0, color);
  return k;
};
/** Flat picture with a frame; art is drawn by the caller on z ≈ 0.022. */
const framed = (w: number, h: number, frame: string, mat = '#f7f1e3') => new Kit().box(w, h, 0.02, 0, 0, 0.01, frame).box(w - 0.05, h - 0.05, 0.006, 0, 0, 0.019, mat);
const half = (r: number, h: number) => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1);

const GU = '#6e4028';
const GU_L = '#83502f';
const CANE = '#dbb67c';
const BRASS = '#c79a4a';
const EMER = '#2f6b55';
const WHITE = '#f5f1e8';
const BLUE = '#3c6fa5';
const LEAF = '#5f8a55';
const LEAF2 = '#7ba36a';
const SOIL = '#5a4030';
const HINOKI = '#d8b98a';
const INK = '#2c2e33';
const BIRCH = '#e2c9a0';
const FELT = '#8fa0a6';
const ORANGE = '#d9692f';
const MUST = '#e5a93a';
const TEAK = '#9a5f38';
const LIME = '#f4efe4';
const AZUR = '#2f6ea8';
const TERRA = '#c4704a';
const GOLD = '#cfa95e';
const VELVET = '#1f5a4c';
const BLACK = '#24262a';

export const MORE_MODELS: Record<string, () => Kit> = {
  // ---- Indochine ----
  'n-rug': () => new Kit().box(2, 0.014, 1.4, 0, 0.007, 0, EMER).box(1.84, 0.005, 1.24, 0, 0.0155, 0, '#efe2c4').box(1.7, 0.004, 1.1, 0, 0.018, 0, '#b8503a').box(1.6, 0.003, 1, 0, 0.0195, 0, '#efe2c4').tube(0.26, 0.26, 0.003, 0, 0.021, 0, EMER).tube(0.18, 0.18, 0.003, 0, 0.0225, 0, '#efe2c4'),
  'n-daybed': () => {
    const k = legs(new Kit(), 1.86, 0.9, 0.3, 0.1, GU).box(1.9, 0.1, 0.95, 0, 0.32, 0, GU_L).box(1.74, 0.07, 0.8, 0, 0.4, 0.02, '#efe2c4').box(1.9, 0.42, 0.05, 0, 0.58, -0.45, GU);
    for (let i = 0; i < 7; i++) k.box(0.2, 0.26, 0.02, -0.78 + i * 0.26, 0.6, -0.42, CANE);
    for (const x of [-0.62, 0.62]) k.box(0.4, 0.26, 0.12, x, 0.55, -0.3, x < 0 ? EMER : '#b8503a', -0.25);
    return k;
  },
  'n-chair': () => {
    const k = legs(new Kit(), 0.56, 0.54, 0.38, 0.045, GU).box(0.6, 0.05, 0.58, 0, 0.4, 0, GU_L).box(0.5, 0.05, 0.48, 0, 0.435, 0.01, '#efe2c4').box(0.54, 0.4, 0.03, 0, 0.62, -0.26, CANE, -0.12);
    for (const x of [-0.275, 0.275]) k.box(0.04, 0.46, 0.05, x, 0.62, -0.265, GU, -0.12).box(0.05, 0.03, 0.5, x, 0.62, 0, GU).box(0.04, 0.2, 0.04, x, 0.51, 0.22, GU);
    return k.box(0.6, 0.05, 0.05, 0, 0.835, -0.285, GU);
  },
  'n-table': () => legs(new Kit(), 0.94, 0.54, 0.38, 0.07, GU).box(0.9, 0.06, 0.5, 0, 0.36, 0, GU_L).box(1, 0.045, 0.6, 0, 0.4275, 0, GU).box(0.7, 0.004, 0.3, 0, 0.45, 0, BRASS).box(0.66, 0.004, 0.26, 0, 0.452, 0, GU_L),
  'n-cabinet': () => {
    const k = legs(new Kit(), 1.06, 0.38, 0.16, 0.05, GU).box(1.08, 0.64, 0.4, 0, 0.48, 0, GU).box(1.1, 0.04, 0.42, 0, 0.83, 0, GU_L);
    for (const x of [-0.35, 0, 0.35]) k.box(0.32, 0.56, 0.015, x, 0.48, 0.2, GU_L).box(0.25, 0.48, 0.01, x, 0.48, 0.207, CANE).ball(0.014, x + 0.14, 0.48, 0.212, BRASS, 1, 8);
    return k;
  },
  'n-shelf': () => {
    const k = boards(new Kit(), 0.96, 0.32, [0.1, 0.48, 0.86, 1.24, 1.6], GU_L);
    for (const x of [-0.47, 0.47]) for (const z of [-0.14, 0.14]) k.box(0.045, 1.58, 0.045, x, 0.79, z, GU);
    return k.box(0.9, 1.4, 0.012, 0, 0.84, -0.155, CANE);
  },
  'n-lantern': () => {
    const k = new Kit().tube(0.17, 0.17, 0.03, 0, 0.015, 0, GU).tube(0.018, 0.018, 0.85, 0, 0.45, 0, GU).ball(0.2, 0, 1.12, 0, '#e86a4a', 1.25, 18).tube(0.07, 0.07, 0.04, 0, 1.38, 0, BRASS).tube(0.07, 0.07, 0.04, 0, 0.87, 0, BRASS).tube(0.012, 0.012, 0.09, 0, 1.45, 0, BRASS);
    around(8, (c, s) => k.path([[c * 0.07, 0.88, s * 0.07], [c * 0.19, 1, s * 0.19], [c * 0.203, 1.12, s * 0.203], [c * 0.19, 1.24, s * 0.19], [c * 0.07, 1.36, s * 0.07]], 0.004, BRASS));
    return k;
  },
  'n-palm': () => {
    const k = new Kit().tube(0.17, 0.13, 0.32, 0, 0.16, 0, BLUE).tube(0.18, 0.18, 0.04, 0, 0.31, 0, WHITE).tube(0.15, 0.15, 0.01, 0, 0.33, 0, SOIL);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const h = 0.75 + (i % 4) * 0.18;
      k.path([[c * 0.02, 0.33, s * 0.02], [c * 0.09, h, s * 0.09], [c * 0.2, h + 0.09, s * 0.2]], 0.007, LEAF);
      for (let j = -2; j <= 2; j++) k.rod([c * 0.18, h + 0.08, s * 0.18], [Math.cos(a + j * 0.35) * 0.28, h + 0.12 - Math.abs(j) * 0.05, Math.sin(a + j * 0.35) * 0.28], 0.011, i % 2 ? LEAF : LEAF2);
    }
    return k;
  },
  'n-vase': () => new Kit().ball(0.095, 0, 0.13, 0, WHITE, 1.25, 18).tube(0.035, 0.05, 0.1, 0, 0.27, 0, WHITE).tube(0.052, 0.035, 0.03, 0, 0.335, 0, WHITE).tube(0.06, 0.07, 0.02, 0, 0.01, 0, BLUE).add(new THREE.TorusGeometry(0.094, 0.005, 6, 24).rotateX(Math.PI / 2), 0, 0.13, 0, BLUE).add(new THREE.TorusGeometry(0.08, 0.005, 6, 24).rotateX(Math.PI / 2), 0, 0.19, 0, BLUE).add(new THREE.TorusGeometry(0.046, 0.005, 6, 24).rotateX(Math.PI / 2), 0, 0.24, 0, BLUE),
  'n-kettle': () => new Kit().ball(0.075, 0, 0.075, 0, BRASS, 0.95, 16).tube(0.03, 0.045, 0.02, 0, 0.145, 0, BRASS).ball(0.012, 0, 0.162, 0, GU, 1, 8).rod([0.05, 0.08, 0], [0.125, 0.13, 0], 0.011, BRASS).path([[-0.05, 0.13, 0], [-0.04, 0.2, 0], [0.04, 0.2, 0], [0.05, 0.13, 0]], 0.007, GU).tube(0.024, 0.018, 0.035, -0.095, 0.0175, 0.05, WHITE),
  'n-tray': () => new Kit().box(0.34, 0.015, 0.22, 0, 0.0075, 0, GU).box(0.3, 0.004, 0.18, 0, 0.017, 0, '#b8503a').tube(0.045, 0.032, 0.045, -0.08, 0.04, 0, WHITE).tube(0.045, 0.032, 0.045, 0.03, 0.04, 0.04, WHITE).tube(0.035, 0.035, 0.05, 0.1, 0.044, -0.04, BRASS),
  'n-fan': () => {
    const k = new Kit();
    for (let i = -6; i <= 6; i++) k.add(new THREE.BoxGeometry(0.058, 0.38, 0.008).translate(0, 0.21, 0).rotateZ(-i * 0.13), 0, -0.2, 0.012 + (i & 1) * 0.006, i % 2 ? CANE : '#efe2c4');
    return k.ball(0.022, 0, -0.18, 0.025, GU, 1, 8).add(new THREE.TorusGeometry(0.39, 0.006, 6, 24, 1.7).rotateZ(Math.PI / 2 - 0.85), 0, -0.2, 0.02, '#b8503a');
  },
  'n-mirror': () => new Kit().box(0.55, 0.8, 0.025, 0, 0, 0.0125, GU).box(0.47, 0.72, 0.01, 0, 0, 0.026, BRASS).box(0.43, 0.68, 0.006, 0, 0, 0.031, '#cfe0e2').box(0.26, 0.012, 0.002, -0.04, 0.14, 0.035, '#f2f8fa'),

  // ---- Japanese ----
  'j-tatami': () => new Kit().box(1.8, 0.018, 0.9, 0, 0.009, 0, '#cfc78f').box(1.8, 0.004, 0.05, 0, 0.0185, 0.425, '#46543a').box(1.8, 0.004, 0.05, 0, 0.0185, -0.425, '#46543a'),
  'j-futon': () => new Kit().box(1.2, 0.1, 2, 0, 0.05, 0, WHITE).box(1.14, 0.08, 1.25, 0, 0.135, 0.34, '#6f8197').box(1.14, 0.085, 0.2, 0, 0.137, -0.3, WHITE).box(0.56, 0.1, 0.32, 0, 0.15, -0.74, '#eee6d4'),
  'j-chabudai': () => {
    const k = new Kit().tube(0.45, 0.45, 0.035, 0, 0.3225, 0, HINOKI).tube(0.38, 0.38, 0.03, 0, 0.29, 0, '#c3a070');
    around(4, (c, s) => k.box(0.05, 0.28, 0.05, c * 0.3, 0.14, s * 0.3, '#c3a070'), Math.PI / 4);
    return k;
  },
  'j-zaisu': () => new Kit().box(0.48, 0.03, 0.5, 0, 0.015, 0.02, HINOKI).box(0.46, 0.08, 0.46, 0, 0.07, 0.03, '#7c4f57').box(0.46, 0.42, 0.03, 0, 0.27, -0.22, HINOKI, -0.18).box(0.36, 0.26, 0.02, 0, 0.3, -0.2, '#7c4f57', -0.18),
  'j-tansu': () => {
    const k = new Kit().box(0.98, 0.76, 0.38, 0, 0.4, 0, '#5d3a28').box(1, 0.03, 0.4, 0, 0.785, 0, '#6d4630').box(0.96, 0.04, 0.36, 0, 0.02, 0, INK);
    for (const [x, y, w, h] of [[-0.24, 0.65, 0.46, 0.2], [0.24, 0.65, 0.46, 0.2], [0, 0.42, 0.94, 0.2], [0, 0.18, 0.94, 0.22]] as const) k.box(w, h, 0.015, x, y, 0.19, '#7a4f35').box(0.12, 0.05, 0.008, x, y, 0.2, INK);
    return k;
  },
  'j-shelf': () => {
    const k = boards(new Kit(), 1.1, 0.3, [0.06, 0.42, 0.78, 1.2], HINOKI);
    k.box(0.03, 1.18, 0.3, -0.535, 0.59, 0, '#c3a070').box(0.03, 1.18, 0.3, 0.535, 0.59, 0, '#c3a070');
    for (let i = 0; i < 9; i++) k.box(0.012, 1.1, 0.01, -0.44 + i * 0.11, 0.62, -0.14, '#c3a070');
    return k;
  },
  'j-andon': () => {
    const k = new Kit().box(0.3, 0.03, 0.3, 0, 0.015, 0, INK).box(0.24, 0.48, 0.24, 0, 0.3, 0, '#fff1cf').box(0.3, 0.03, 0.3, 0, 0.575, 0, INK);
    for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) k.box(0.022, 0.55, 0.022, x, 0.3, z, INK);
    for (const y of [0.2, 0.36]) k.box(0.255, 0.012, 0.255, 0, y, 0, INK);
    return k;
  },
  'j-bonsai': () => new Kit().box(0.32, 0.06, 0.22, 0, 0.035, 0, '#45586a').box(0.29, 0.01, 0.19, 0, 0.067, 0, SOIL).path([[0, 0.06, 0], [0.05, 0.13, 0], [-0.03, 0.2, 0.01], [0.04, 0.27, 0]], 0.014, '#6d4a34').ball(0.075, 0.04, 0.3, 0, LEAF, 0.5, 10).ball(0.065, -0.09, 0.22, 0.02, LEAF2, 0.5, 10).ball(0.06, 0.12, 0.2, -0.02, LEAF, 0.5, 10).rod([-0.02, 0.19, 0], [-0.09, 0.21, 0.02], 0.007, '#6d4a34').rod([0.04, 0.14, 0], [0.12, 0.19, -0.02], 0.007, '#6d4a34'),
  'j-tetsubin': () => new Kit().ball(0.07, -0.05, 0.065, 0, INK, 0.85, 16).tube(0.03, 0.04, 0.015, -0.05, 0.125, 0, INK).ball(0.01, -0.05, 0.138, 0, '#7c4f57', 1, 8).rod([0.005, 0.07, 0], [0.045, 0.1, 0], 0.009, INK).path([[-0.1, 0.11, 0], [-0.09, 0.165, 0], [-0.01, 0.165, 0], [0, 0.11, 0]], 0.005, '#55585c').tube(0.028, 0.022, 0.045, 0.1, 0.0225, 0.05, '#7f9aa0').tube(0.028, 0.022, 0.045, 0.12, 0.0225, -0.04, '#c9b38c'),
  'j-daruma': () => new Kit().ball(0.08, 0, 0.082, 0, '#c4392f', 1.05, 16).ball(0.052, 0, 0.1, 0.04, WHITE, 0.8, 12).ball(0.012, -0.02, 0.11, 0.085, INK, 1, 8).ball(0.012, 0.02, 0.11, 0.085, INK, 1, 8).box(0.07, 0.012, 0.01, 0, 0.055, 0.075, GOLD),
  'j-neko': () => new Kit().ball(0.062, 0, 0.065, 0, WHITE, 1.1, 14).ball(0.05, 0, 0.165, 0.005, WHITE, 0.92, 14).add(new THREE.ConeGeometry(0.018, 0.035, 8), -0.028, 0.215, 0, '#d98f78').add(new THREE.ConeGeometry(0.018, 0.035, 8), 0.028, 0.215, 0, '#d98f78').rod([0.045, 0.1, 0.01], [0.065, 0.2, 0.02], 0.016, WHITE).add(new THREE.TorusGeometry(0.038, 0.007, 6, 18).rotateX(Math.PI / 2), 0, 0.125, 0.004, '#c4392f').tube(0.018, 0.018, 0.008, 0, 0.09, 0.066, GOLD, 'z').ball(0.007, -0.018, 0.172, 0.05, INK, 1, 6).ball(0.007, 0.018, 0.172, 0.05, INK, 1, 6),
  'j-scroll': () => new Kit().box(0.36, 1.02, 0.008, 0, 0, 0.008, '#8d7f62').box(0.28, 0.76, 0.006, 0, 0.02, 0.014, '#f5efdd').tube(0.013, 0.013, 0.42, 0, 0.52, 0.014, INK, 'x').tube(0.016, 0.016, 0.42, 0, -0.52, 0.016, INK, 'x').path([[-0.06, -0.28, 0.018], [-0.02, -0.05, 0.018], [0.05, 0.1, 0.018], [0.03, 0.26, 0.018]], 0.006, INK).ball(0.016, 0.06, 0.12, 0.02, '#d98f9a', 1, 8).ball(0.016, 0, 0.02, 0.02, '#d98f9a', 1, 8).ball(0.014, 0.05, 0.24, 0.02, '#d98f9a', 1, 8),
  'j-uchiwa': () => {
    const k = new Kit().tube(0.17, 0.17, 0.012, 0, 0.09, 0.012, '#f5efdd', 'z').tube(0.07, 0.07, 0.005, 0.05, 0.14, 0.02, '#c4392f', 'z').rod([0, -0.08, 0.012], [0, -0.26, 0.012], 0.011, HINOKI);
    for (let i = -3; i <= 3; i++) k.rod([0, -0.07, 0.019], [i * 0.045, 0.02, 0.019], 0.003, HINOKI);
    return k.add(new THREE.TorusGeometry(0.17, 0.006, 6, 32), 0, 0.09, 0.012, INK);
  },

  // ---- Nordic ----
  's-rug': () => {
    const k = new Kit().box(1.9, 0.014, 1.3, 0, 0.007, 0, '#efeae0');
    for (let i = 0; i < 6; i++) k.box(1.9, 0.004, i % 2 ? 0.03 : 0.07, 0, 0.0155, -0.54 + i * 0.215, i % 2 ? '#3f4a50' : '#a9bcc0');
    return k;
  },
  's-sofa': () => {
    const k = new Kit().box(1.8, 0.2, 0.76, 0, 0.28, 0, FELT).box(1.8, 0.46, 0.2, 0, 0.55, -0.29, FELT).box(1.2, 0.03, 0.03, 0, 0.155, 0, BIRCH);
    for (const x of [-0.82, 0.82]) k.box(0.16, 0.36, 0.76, x, 0.4, 0, '#7f9197');
    for (const x of [-0.37, 0.37]) k.box(0.72, 0.13, 0.58, x, 0.43, 0.07, '#a1b1b6').box(0.7, 0.3, 0.13, x, 0.62, -0.15, '#a1b1b6', -0.15);
    for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) k.tube(0.022, 0.014, 0.18, x, 0.09, z, BIRCH);
    return k.box(0.34, 0.32, 0.1, 0.5, 0.63, -0.03, MUST, -0.25);
  },
  's-bed': () => legs(new Kit(), 1.36, 2, 0.24, 0.06, BIRCH).box(1.4, 0.1, 2.05, 0, 0.26, 0, BIRCH).box(1.4, 0.66, 0.05, 0, 0.62, -1, BIRCH).box(1.28, 0.18, 1.92, 0, 0.4, 0.03, WHITE).box(1.32, 0.08, 1.2, 0, 0.49, 0.4, '#a9bcc0').box(1.34, 0.05, 0.4, 0, 0.53, 0.75, '#3f4a50').box(0.56, 0.13, 0.36, -0.32, 0.55, -0.72, WHITE).box(0.56, 0.13, 0.36, 0.32, 0.55, -0.72, WHITE),
  's-table': () => {
    const k = new Kit().tube(0.45, 0.45, 0.03, 0, 0.715, 0, WHITE).tube(0.3, 0.3, 0.04, 0, 0.68, 0, BIRCH);
    around(4, (c, s) => k.rod([c * 0.22, 0.68, s * 0.22], [c * 0.36, 0.012, s * 0.36], 0.018, BIRCH), Math.PI / 4);
    return k;
  },
  's-chair': () => {
    const k = new Kit().box(0.48, 0.04, 0.44, 0, 0.44, 0.01, '#d9c8a2').add(new THREE.TorusGeometry(0.235, 0.017, 8, 24, Math.PI).rotateX(-Math.PI / 2), 0, 0.72, 0, BIRCH);
    for (const x of [-0.2, 0.2]) k.rod([x, 0.44, 0.19], [x * 1.12, 0.01, 0.21], 0.017, BIRCH).rod([x * 0.95, 0.76, -0.16], [x, 0.01, -0.2], 0.017, BIRCH);
    return k.path([[0, 0.45, -0.18], [0, 0.58, -0.2], [-0.05, 0.72, -0.22]], 0.011, BIRCH).rod([0, 0.58, -0.2], [0.05, 0.72, -0.22], 0.011, BIRCH).box(0.32, 0.05, 0.02, 0, 0.775, -0.215, BIRCH);
  },
  's-shelf': () => {
    const k = new Kit();
    [[0.1, 0.34], [0.5, 0.32], [0.9, 0.3], [1.3, 0.28]].forEach(([y, d]) => k.box(0.86, 0.025, d!, 0, y! - 0.0125, (0.34 - d!) / -2, BIRCH));
    for (const x of [-0.43, 0.43]) k.box(0.03, 1.7, 0.035, x, 0.85, -0.16, WHITE).rod([x, 0.01, 0.16], [x, 1.66, -0.14], 0.014, WHITE);
    return k;
  },
  's-sideboard': () => {
    const k = new Kit().box(1.4, 0.46, 0.42, 0, 0.47, 0, BIRCH);
    for (const [x, c] of [[-0.46, '#a9bcc0'], [0, WHITE], [0.46, MUST]] as const) k.box(0.43, 0.38, 0.012, x, 0.47, 0.208, c).tube(0.016, 0.016, 0.02, x + 0.17, 0.47, 0.218, '#3f4a50', 'z');
    for (const x of [-0.58, 0.58]) for (const z of [-0.14, 0.14]) k.tube(0.022, 0.014, 0.25, x, 0.125, z, BIRCH);
    return k;
  },
  's-arclamp': () => new Kit().tube(0.15, 0.15, 0.03, -0.09, 0.015, 0, '#3f4a50').path([[-0.09, 0.03, 0], [-0.09, 1.2, 0], [-0.03, 1.42, 0], [0.07, 1.5, 0], [0.13, 1.42, 0]], 0.011, '#3f4a50').add(half(0.13, 0.14), 0.13, 1.28, 0, MUST).ball(0.045, 0.13, 1.29, 0, '#fff3d6', 1, 10),
  's-monstera': () => {
    const k = new Kit().tube(0.17, 0.13, 0.28, 0, 0.14, 0, WHITE).tube(0.15, 0.15, 0.01, 0, 0.28, 0, SOIL);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const [c, s, h] = [Math.cos(a), Math.sin(a), 0.5 + (i % 5) * 0.105];
      const r = 0.1 + (i % 3) * 0.04;
      k.rod([0, 0.27, 0], [c * r, h, s * r], 0.007, LEAF).add(new THREE.SphereGeometry(0.105, 9, 6).scale(1, 0.14, 0.82).rotateZ(-0.5).rotateY(-a), c * (r + 0.04), h, s * (r + 0.04), i % 3 ? '#4f8056' : LEAF2);
    }
    return k;
  },
  's-candles': () => {
    const k = new Kit().box(0.32, 0.03, 0.09, 0, 0.015, 0, BIRCH);
    [0.16, 0.2, 0.13, 0.18].forEach((h, i) => k.tube(0.015, 0.015, h, -0.12 + i * 0.08, 0.03 + h / 2, 0, i % 2 ? '#a9bcc0' : WHITE).ball(0.009, -0.12 + i * 0.08, 0.042 + h, 0, '#ffc24a', 1.5, 6));
    return k;
  },
  's-horse': () => new Kit().box(0.13, 0.065, 0.055, 0, 0.1, 0, '#c4392f').box(0.045, 0.1, 0.05, 0.06, 0.155, 0, '#c4392f').box(0.075, 0.042, 0.045, 0.082, 0.19, 0, '#c4392f').box(0.032, 0.075, 0.05, -0.045, 0.0375, 0, '#c4392f').box(0.032, 0.075, 0.05, 0.045, 0.0375, 0, '#c4392f').box(0.04, 0.05, 0.058, 0, 0.11, 0, AZUR).box(0.02, 0.09, 0.054, 0.035, 0.17, 0, MUST),
  's-mugs': () => new Kit().box(0.24, 0.012, 0.13, 0, 0.006, 0, BIRCH).tube(0.036, 0.032, 0.075, -0.06, 0.05, 0, '#a9bcc0').tube(0.036, 0.032, 0.075, 0.05, 0.05, 0.01, MUST).ring(0.02, 0.005, -0.1, 0.05, 0, '#a9bcc0').ring(0.02, 0.005, 0.09, 0.05, 0.01, MUST),
  's-clock': () => new Kit().tube(0.2, 0.2, 0.025, 0, 0, 0.0125, BIRCH, 'z').tube(0.18, 0.18, 0.006, 0, 0, 0.027, WHITE, 'z').box(0.01, 0.12, 0.005, 0, 0.05, 0.032, '#3f4a50').box(0.09, 0.012, 0.005, 0.035, 0, 0.032, '#3f4a50'),
  's-prints': () => {
    const k = new Kit();
    ['#a9bcc0', MUST, '#6d8288'].forEach((c, i) => {
      const x = -0.35 + i * 0.35;
      k.box(0.31, 0.44, 0.018, x, 0, 0.009, BIRCH).box(0.28, 0.41, 0.006, x, 0, 0.018, WHITE).add(new THREE.ConeGeometry(0.08, 0.2, 3).scale(1, 1, 0.03), x, i === 1 ? -0.02 : 0.02, 0.022, c).tube(0.032, 0.032, 0.004, x + 0.06, 0.14, 0.022, '#3f4a50', 'z');
    });
    return k;
  },
  's-wreath': () => {
    const k = new Kit().add(new THREE.TorusGeometry(0.17, 0.012, 6, 28), 0, 0, 0.02, '#8a6a4a');
    around(26, (c, s, i) => k.ball(0.028, c * (0.165 + (i % 3) * 0.012), s * (0.165 + (i % 3) * 0.012), 0.03, i % 6 === 0 ? '#c4392f' : i % 2 ? '#4f8056' : LEAF2, 0.8, 7));
    return k;
  },

  // ---- Retro 70s ----
  'r-rug': () => new Kit().tube(0.9, 0.9, 0.014, 0, 0.007, 0, '#8c4a2b').tube(0.74, 0.74, 0.004, 0, 0.0155, 0, ORANGE).tube(0.56, 0.56, 0.004, 0, 0.0175, 0, MUST).tube(0.36, 0.36, 0.004, 0, 0.0195, 0, '#efe0c0').tube(0.17, 0.17, 0.004, 0, 0.0215, 0, ORANGE),
  'r-sofa': () => {
    const k = new Kit().box(1.8, 0.16, 0.8, 0, 0.2, 0, TEAK).box(1.8, 0.42, 0.18, 0, 0.55, -0.32, ORANGE);
    for (const x of [-0.58, 0, 0.58]) k.box(0.57, 0.18, 0.66, x, 0.36, 0.06, ORANGE).box(0.56, 0.34, 0.14, x, 0.6, -0.2, '#e07b45', -0.12);
    for (const x of [-0.86, 0.86]) k.box(0.1, 0.3, 0.8, x, 0.42, 0, TEAK);
    for (const x of [-0.8, 0.8]) for (const z of [-0.32, 0.32]) k.tube(0.025, 0.018, 0.13, x, 0.065, z, BLACK);
    return k;
  },
  'r-egg': () => new Kit().tube(0.24, 0.26, 0.025, 0, 0.0125, 0, '#c3c9cc').tube(0.03, 0.03, 0.3, 0, 0.16, 0, '#c3c9cc').add(new THREE.SphereGeometry(0.39, 22, 14, Math.PI * 0.8, Math.PI * 1.4, 0.2, 2.5).scale(1, 1.03, 1), 0, 0.68, 0, WHITE).add(new THREE.SphereGeometry(0.36, 22, 14).scale(1, 0.98, 0.94), 0, 0.68, -0.02, MUST).box(0.5, 0.12, 0.44, 0, 0.5, 0.14, ORANGE),
  'r-table': () => {
    const k = new Kit().add(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 28).scale(1.15, 1, 1), -0.21, 0.385, 0.01, TEAK).add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 28).scale(1.2, 1, 1), 0.28, 0.385, -0.05, TEAK).box(0.5, 0.03, 0.34, 0.05, 0.385, -0.06, TEAK);
    for (const [x, z] of [[-0.38, 0.12], [-0.3, -0.17], [0.4, -0.05]] as const) k.rod([x * 0.8, 0.37, z * 0.8], [x, 0.012, z], 0.016, BLACK);
    return k;
  },
  'r-console': () => {
    const k = new Kit().box(1.4, 0.34, 0.42, 0, 0.38, 0, TEAK);
    for (const x of [-0.46, 0.46]) k.box(0.42, 0.27, 0.012, x, 0.38, 0.208, '#b0713f').box(0.1, 0.012, 0.012, x, 0.48, 0.218, BLACK);
    k.box(0.44, 0.27, 0.012, 0, 0.38, 0.206, BLACK);
    for (let i = 0; i < 8; i++) k.box(0.02, 0.25, 0.012, -0.19 + i * 0.054, 0.38, 0.212, MUST);
    for (const x of [-0.58, 0.58]) for (const z of [-0.14, 0.14]) k.tube(0.022, 0.014, 0.22, x, 0.11, z, BLACK);
    return k;
  },
  'r-shelf': () => {
    const k = boards(new Kit(), 1.2, 0.32, [0.12, 0.48, 0.84, 1.2], TEAK);
    for (const x of [-0.56, 0.56]) for (const z of [-0.13, 0.13]) k.box(0.03, 1.5, 0.03, x, 0.75, z, BLACK);
    return k.box(0.4, 0.3, 0.012, -0.36, 1.0, -0.14, ORANGE).box(0.4, 0.3, 0.012, 0.2, 0.64, -0.14, MUST);
  },
  'r-tv': () => new Kit().box(0.5, 0.34, 0.28, 0, 0.2, 0, TEAK).box(0.32, 0.26, 0.02, -0.06, 0.2, 0.135, '#d8d2c0').box(0.28, 0.22, 0.015, -0.06, 0.2, 0.145, '#46585c').tube(0.022, 0.022, 0.02, 0.17, 0.26, 0.145, BLACK, 'z').tube(0.022, 0.022, 0.02, 0.17, 0.19, 0.145, BLACK, 'z').box(0.06, 0.05, 0.01, 0.17, 0.11, 0.143, MUST).box(0.4, 0.03, 0.2, 0, 0.015, 0, BLACK).rod([0, 0.37, -0.02], [-0.1, 0.46, -0.02], 0.004, '#c3c9cc').rod([0, 0.37, -0.02], [0.1, 0.46, -0.02], 0.004, '#c3c9cc'),
  'r-lava': () => new Kit().tube(0.035, 0.055, 0.1, 0, 0.05, 0, '#c3c9cc').tube(0.028, 0.052, 0.21, 0, 0.205, 0, '#f3b0d0').ball(0.026, 0.004, 0.17, 0, '#d9402f', 1.3, 10).tube(0.02, 0.03, 0.06, 0, 0.34, 0, '#c3c9cc').ball(0.054, 0, 0.12, 0, '#f2739a', 0.3, 12),
  'r-mushroom': () => new Kit().tube(0.05, 0.09, 0.18, 0, 0.09, 0, ORANGE).tube(0.035, 0.05, 0.05, 0, 0.2, 0, '#fff3d6').add(half(0.15, 0.13), 0, 0.22, 0, ORANGE).tube(0.148, 0.148, 0.008, 0, 0.22, 0, '#fff3d6'),
  'r-phone': () => new Kit().box(0.18, 0.05, 0.17, 0, 0.025, 0, MUST).box(0.15, 0.05, 0.11, 0, 0.065, -0.02, MUST).tube(0.05, 0.05, 0.012, 0, 0.075, 0.045, WHITE).tube(0.022, 0.022, 0.014, 0, 0.08, 0.045, MUST).box(0.23, 0.028, 0.04, 0, 0.125, -0.03, MUST).box(0.045, 0.035, 0.05, -0.09, 0.108, -0.03, MUST).box(0.045, 0.035, 0.05, 0.09, 0.108, -0.03, MUST),
  'r-record': () => new Kit().box(0.42, 0.09, 0.34, 0, 0.055, 0, TEAK).box(0.4, 0.008, 0.32, 0, 0.103, 0, '#d8d2c0').tube(0.13, 0.13, 0.012, -0.05, 0.113, 0, BLACK).tube(0.04, 0.04, 0.004, -0.05, 0.121, 0, ORANGE).tube(0.018, 0.018, 0.035, 0.15, 0.122, -0.11, '#c3c9cc').rod([0.15, 0.14, -0.11], [0.05, 0.13, 0.05], 0.005, '#c3c9cc').box(0.3, 0.015, 0.02, 0, 0.0075, 0, BLACK),
  'r-floorlamp': () => new Kit().tube(0.16, 0.18, 0.03, 0, 0.015, 0, BLACK).tube(0.012, 0.012, 1.3, 0, 0.66, 0, '#c3c9cc').add(half(0.2, 0.2), 0, 1.3, 0, ORANGE).add(half(0.13, 0.12), 0.0, 1.46, 0, MUST).ball(0.06, 0, 1.3, 0, '#fff3d6', 1, 10),
  'r-cactus': () => new Kit().tube(0.17, 0.12, 0.26, 0, 0.13, 0, ORANGE).tube(0.15, 0.15, 0.01, 0, 0.26, 0, SOIL).tube(0.07, 0.075, 0.7, 0, 0.6, 0, LEAF).ball(0.07, 0, 0.95, 0, LEAF, 1.4, 12).path([[0.05, 0.55, 0], [0.16, 0.57, 0], [0.16, 0.8, 0]], 0.036, LEAF).path([[-0.05, 0.68, 0], [-0.155, 0.7, 0], [-0.155, 0.88, 0]], 0.033, LEAF2).ball(0.036, 0.16, 0.8, 0, LEAF, 1.2, 10).ball(0.033, -0.155, 0.88, 0, LEAF2, 1.2, 10).ball(0.025, 0, 1.06, 0, '#e8708a', 1, 8),
  'r-cups': () => new Kit().tube(0.12, 0.09, 0.014, 0, 0.007, 0, MUST).tube(0.042, 0.03, 0.06, -0.03, 0.044, 0.02, ORANGE).tube(0.042, 0.03, 0.06, 0.05, 0.044, -0.03, WHITE).ring(0.018, 0.005, -0.08, 0.046, 0.02, ORANGE),
  'r-sunburst': () => {
    const k = new Kit().tube(0.11, 0.11, 0.03, 0, 0, 0.018, TEAK, 'z').tube(0.09, 0.09, 0.008, 0, 0, 0.036, '#efe0c0', 'z');
    around(16, (c, s, i) => k.rod([c * 0.1, s * 0.1, 0.014], [c * (i % 2 ? 0.25 : 0.32), s * (i % 2 ? 0.25 : 0.32), 0.014], 0.007, i % 2 ? BRASS : TEAK).ball(0.018, c * (i % 2 ? 0.25 : 0.32), s * (i % 2 ? 0.25 : 0.32), 0.018, i % 2 ? ORANGE : MUST, 1, 8));
    return k.box(0.008, 0.07, 0.004, 0, 0.03, 0.042, BLACK).box(0.05, 0.01, 0.004, 0.02, 0, 0.042, BLACK);
  },
  'r-poster': () => {
    const k = framed(0.6, 0.8, TEAK, '#efe0c0');
    [ORANGE, MUST, '#8c4a2b'].forEach((c, i) => k.add(new THREE.TorusGeometry(0.2 - i * 0.055, 0.024, 6, 24, Math.PI).scale(1, 1, 0.2), 0, -0.05, 0.024, c).box(0.048, 0.26, 0.006, -0.2 + i * 0.055, -0.18, 0.024, c).box(0.048, 0.26, 0.006, 0.2 - i * 0.055, -0.18, 0.024, c));
    return k.tube(0.06, 0.06, 0.004, 0.14, 0.26, 0.023, ORANGE, 'z');
  },

  // ---- Mediterranean ----
  'd-rug': () => {
    const k = new Kit().box(1.9, 0.014, 1.2, 0, 0.007, 0, '#f0e6cf');
    for (const x of [-0.85, -0.7, 0.7, 0.85]) k.box(0.05, 0.004, 1.2, x, 0.0155, 0, AZUR);
    for (const x of [-0.35, 0, 0.35]) k.add(new THREE.BoxGeometry(0.2, 0.004, 0.2).rotateY(Math.PI / 4), x, 0.016, 0, TERRA);
    return k;
  },
  'd-bench': () => {
    const k = new Kit().box(1.8, 0.36, 0.75, 0, 0.18, 0, LIME).box(1.8, 0.34, 0.16, 0, 0.5, -0.29, LIME).box(0.16, 0.24, 0.7, -0.82, 0.44, 0, LIME).box(0.16, 0.24, 0.7, 0.82, 0.44, 0, LIME).box(1.46, 0.1, 0.56, 0, 0.41, 0.07, AZUR);
    [[-0.52, '#e2b13c'], [-0.12, '#f0e6cf'], [0.45, TERRA]].forEach(([x, c]) => k.box(0.34, 0.32, 0.1, x as number, 0.6, -0.13, c as string, -0.3));
    return k;
  },
  'd-table': () => {
    const k = new Kit().tube(0.4, 0.4, 0.035, 0, 0.7175, 0, LIME).tube(0.36, 0.36, 0.004, 0, 0.736, 0, AZUR).tube(0.24, 0.24, 0.004, 0, 0.738, 0, '#e2b13c').tube(0.17, 0.17, 0.004, 0, 0.74, 0, LIME);
    around(4, (c, s) => k.path([[c * 0.06, 0.7, s * 0.06], [c * 0.12, 0.4, s * 0.12], [c * 0.3, 0.012, s * 0.3]], 0.014, BLACK));
    return k.add(new THREE.TorusGeometry(0.12, 0.01, 6, 20).rotateX(Math.PI / 2), 0, 0.4, 0, BLACK);
  },
  'd-chair': () => {
    const k = legs(new Kit(), 0.43, 0.43, 0.43, 0.04, AZUR).box(0.45, 0.045, 0.45, 0, 0.445, 0, '#d9b877');
    for (const x of [-0.195, 0.195]) k.box(0.04, 0.46, 0.04, x, 0.67, -0.195, AZUR);
    for (const y of [0.6, 0.72, 0.84]) k.box(0.38, 0.05, 0.02, 0, y, -0.195, AZUR);
    return k.box(0.4, 0.02, 0.02, 0, 0.2, 0.19, AZUR).box(0.4, 0.02, 0.02, 0, 0.2, -0.19, AZUR);
  },
  'd-shelf': () => {
    const k = boards(new Kit(), 0.96, 0.34, [0.1, 0.5, 0.9, 1.3], '#c69a63', 0.035).box(0.05, 1.6, 0.36, -0.475, 0.8, 0, LIME).box(0.05, 1.6, 0.36, 0.475, 0.8, 0, LIME).box(1, 0.06, 0.36, 0, 1.63, 0, LIME);
    return k.box(0.92, 1.56, 0.02, 0, 0.82, -0.165, '#dfe9ec');
  },
  'd-chest': () => {
    const k = new Kit().box(0.98, 0.45, 0.46, 0, 0.225, 0, '#8f6238').box(1, 0.05, 0.48, 0, 0.475, 0, '#a77544').box(0.1, 0.1, 0.012, 0, 0.42, 0.236, BLACK);
    for (const x of [-0.36, 0.36]) k.box(0.05, 0.43, 0.47, x, 0.235, 0, BLACK).box(0.055, 0.056, 0.485, x, 0.475, 0, BLACK);
    return k;
  },
  'd-olive': () => {
    const k = new Kit().tube(0.2, 0.14, 0.34, 0, 0.17, 0, TERRA).tube(0.215, 0.215, 0.05, 0, 0.33, 0, TERRA).tube(0.18, 0.18, 0.01, 0, 0.355, 0, SOIL).path([[0, 0.35, 0], [-0.04, 0.65, 0.02], [0.03, 0.95, 0]], 0.022, '#8a7558').rod([-0.03, 0.65, 0.02], [-0.14, 0.95, 0.05], 0.013, '#8a7558');
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4;
      const r = 0.05 + (i % 6) * 0.036;
      k.ball(0.055, Math.cos(a) * r, 0.92 + (i / 30) * 0.54, Math.sin(a) * r, i % 4 ? '#8ea07e' : '#a9b896', 0.6, 7);
    }
    return k;
  },
  'd-bougain': () => {
    const k = new Kit().tube(0.17, 0.12, 0.3, 0, 0.15, 0, LIME).tube(0.18, 0.18, 0.04, 0, 0.29, 0, AZUR).tube(0.15, 0.15, 0.01, 0, 0.312, 0, SOIL).path([[0, 0.3, 0], [0.03, 0.55, 0], [-0.02, 0.8, 0]], 0.015, '#7a5a40');
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4;
      const r = 0.05 + (i % 6) * 0.03;
      k.ball(0.045, Math.cos(a) * r, 0.52 + (i / 32) * 0.44, Math.sin(a) * r, i % 4 === 0 ? LEAF : i % 2 ? '#d13f7e' : '#e2659c', 0.75, 7);
    }
    return k;
  },
  'd-amphora': () => new Kit().tube(0.08, 0.1, 0.03, 0, 0.015, 0, TERRA).ball(0.19, 0, 0.33, 0, TERRA, 1.55, 20).tube(0.06, 0.1, 0.14, 0, 0.66, 0, TERRA).tube(0.09, 0.07, 0.04, 0, 0.76, 0, TERRA).path([[0.06, 0.72, 0], [0.16, 0.68, 0], [0.15, 0.52, 0]], 0.014, TERRA).path([[-0.06, 0.72, 0], [-0.16, 0.68, 0], [-0.15, 0.52, 0]], 0.014, TERRA).add(new THREE.TorusGeometry(0.19, 0.006, 6, 24).rotateX(Math.PI / 2), 0, 0.36, 0, LIME),
  'd-lantern': () => {
    const k = new Kit().box(0.16, 0.02, 0.16, 0, 0.01, 0, BLACK).box(0.12, 0.17, 0.12, 0, 0.11, 0, '#ffe2a0').box(0.16, 0.02, 0.16, 0, 0.205, 0, BLACK).add(new THREE.ConeGeometry(0.1, 0.08, 4).rotateY(Math.PI / 4), 0, 0.25, 0, BLACK).ring(0.025, 0.005, 0, 0.312, 0, BLACK);
    for (const x of [-0.065, 0.065]) for (const z of [-0.065, 0.065]) k.box(0.012, 0.19, 0.012, x, 0.11, z, BLACK);
    return k;
  },
  'd-lemons': () => {
    const k = new Kit().add(new THREE.CylinderGeometry(0.14, 0.06, 0.07, 24), 0, 0.035, 0, AZUR).tube(0.125, 0.125, 0.006, 0, 0.07, 0, LIME);
    ([[-0.05, 0.085, 0.03], [0.05, 0.085, 0.035], [0, 0.085, -0.05], [0.01, 0.12, 0.005]] as P3[]).forEach((p) => k.add(new THREE.SphereGeometry(0.033, 10, 8).scale(1.3, 1, 1), ...p, '#f0c93a'));
    return k.ball(0.014, 0.045, 0.13, 0.01, LEAF, 0.5, 6);
  },
  'd-jug': () => new Kit().ball(0.062, 0, 0.07, 0, LIME, 1.15, 16).tube(0.04, 0.045, 0.09, 0, 0.17, 0, LIME).tube(0.048, 0.04, 0.02, 0, 0.225, 0, AZUR).path([[-0.04, 0.2, 0], [-0.085, 0.18, 0], [-0.06, 0.09, 0]], 0.008, AZUR).add(new THREE.TorusGeometry(0.063, 0.005, 6, 20).rotateX(Math.PI / 2), 0, 0.08, 0, AZUR),
  'd-plates': () => {
    const k = new Kit();
    ([[-0.26, 0.08, 0.14, AZUR], [0.05, 0.1, 0.12, TERRA], [0.29, 0, 0.11, '#e2b13c'], [-0.08, -0.14, 0.1, '#e2b13c'], [0.12, -0.13, 0.08, AZUR]] as [number, number, number, string][]).forEach(([x, y, r, c]) => k.tube(r, r * 0.8, 0.018, x, y, 0.012, LIME, 'z').add(new THREE.TorusGeometry(r * 0.75, 0.008, 6, 24), x, y, 0.022, c).tube(r * 0.28, r * 0.28, 0.004, x, y, 0.022, c, 'z'));
    return k;
  },
  'd-sun': () => {
    const k = new Kit().add(new THREE.SphereGeometry(0.13, 20, 10).scale(1, 1, 0.3), 0, 0, 0.04, '#e2b13c');
    around(12, (c, s, i) => k.add(new THREE.ConeGeometry(0.034, i % 2 ? 0.08 : 0.11, 8).scale(1, 1, 0.4).rotateZ(-Math.PI / 2 + (i / 12) * Math.PI * 2).translate(c * 0.18, s * 0.18, 0), 0, 0, 0.02, i % 2 ? TERRA : '#e2b13c'));
    return k.ball(0.01, -0.04, 0.03, 0.074, BLACK, 1, 6).ball(0.01, 0.04, 0.03, 0.074, BLACK, 1, 6).add(new THREE.TorusGeometry(0.04, 0.005, 6, 12, Math.PI).rotateZ(Math.PI), 0, -0.02, 0.075, BLACK);
  },
  'd-mirror': () => new Kit().box(0.5, 0.56, 0.025, 0, -0.12, 0.0125, LIME).tube(0.25, 0.25, 0.025, 0, 0.15, 0.0125, LIME, 'z').box(0.4, 0.52, 0.008, 0, -0.12, 0.026, '#cfe0e2').tube(0.2, 0.2, 0.008, 0, 0.15, 0.026, '#cfe0e2', 'z').box(0.5, 0.05, 0.05, 0, -0.375, 0.025, AZUR),

  // ---- Art Deco ----
  'a-rug': () => {
    const k = new Kit().box(2, 0.014, 1.4, 0, 0.007, 0, BLACK).box(1.9, 0.004, 1.3, 0, 0.0155, 0, GOLD).box(1.86, 0.004, 1.26, 0, 0.0175, 0, VELVET);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.02, 0.003, 1.26 - i * 0.3, s * (0.8 - i * 0.12), 0.0205, 0, GOLD);
    return k.add(new THREE.CylinderGeometry(0.3, 0.3, 0.003, 4), 0, 0.0205, 0, GOLD).add(new THREE.CylinderGeometry(0.24, 0.24, 0.003, 4), 0, 0.0225, 0, BLACK);
  },
  'a-sofa': () => {
    const k = new Kit().box(1.7, 0.24, 0.74, 0, 0.27, 0.02, VELVET).box(1.4, 0.12, 0.62, 0, 0.42, 0.06, '#2a7363').box(1.66, 0.03, 0.72, 0, 0.14, 0.02, GOLD);
    for (let i = -3; i <= 3; i++) k.tube(0.12, 0.12, 0.42 + (3 - Math.abs(i)) * 0.045, i * 0.225, 0.52 + (3 - Math.abs(i)) * 0.022, -0.26, i % 2 ? VELVET : '#2a7363');
    for (const x of [-0.75, 0.75]) k.tube(0.1, 0.1, 0.7, x, 0.5, 0.02, VELVET, 'z');
    for (const x of [-0.7, 0.7]) for (const z of [-0.26, 0.3]) k.tube(0.03, 0.02, 0.13, x, 0.065, z, GOLD);
    return k;
  },
  'a-armchair': () => {
    const k = new Kit().box(0.7, 0.22, 0.64, 0, 0.26, 0.02, '#c98a94').box(0.46, 0.1, 0.5, 0, 0.41, 0.07, '#d9a0a9').add(new THREE.CylinderGeometry(0.38, 0.38, 0.5, 26, 1, false, Math.PI / 2, Math.PI), 0, 0.5, 0.0, '#c98a94').box(0.74, 0.5, 0.03, 0, 0.5, 0, '#d9a0a9').tube(0.36, 0.36, 0.025, 0, 0.145, 0.0, GOLD);
    around(4, (c, s) => k.tube(0.025, 0.016, 0.13, c * 0.3, 0.065, s * 0.3, GOLD), Math.PI / 4);
    return k;
  },
  'a-table': () => {
    const k = new Kit().tube(0.4, 0.4, 0.02, 0, 0.44, 0, BLACK).add(new THREE.TorusGeometry(0.39, 0.013, 8, 32).rotateX(Math.PI / 2), 0, 0.437, 0, GOLD).tube(0.28, 0.28, 0.02, 0, 0.01, 0, GOLD);
    around(8, (c, s) => k.rod([c * 0.1, 0.43, s * 0.1], [c * 0.25, 0.02, s * 0.25], 0.01, GOLD));
    return k;
  },
  'a-cart': () => {
    const k = new Kit().box(0.74, 0.02, 0.4, 0, 0.21, 0, '#cfe0e0').box(0.74, 0.02, 0.4, 0, 0.71, 0, '#cfe0e0');
    for (const x of [-0.37, 0.37]) k.path([[x, 0.09, 0.2], [x, 0.84, 0.2], [x, 0.84, -0.2], [x, 0.09, -0.2]], 0.012, GOLD);
    for (const y of [0.2, 0.7]) for (const z of [-0.2, 0.2]) k.rod([-0.37, y, z], [0.37, y, z], 0.009, GOLD);
    for (const x of [-0.37, 0.37]) for (const z of [-0.2, 0.2]) k.tube(0.04, 0.04, 0.02, x, 0.04, z, BLACK, 'z');
    return k;
  },
  'a-cabinet': () => {
    const k = new Kit().box(1.2, 0.68, 0.4, 0, 0.46, 0, BLACK).box(1.2, 0.03, 0.42, 0, 0.835, 0, GOLD).box(1.1, 0.12, 0.34, 0, 0.06, 0, GOLD);
    for (const x of [-0.29, 0.29]) {
      k.box(0.54, 0.6, 0.012, x, 0.46, 0.2, VELVET);
      for (let i = -3; i <= 3; i++) k.add(new THREE.BoxGeometry(0.008, 0.42, 0.006).translate(0, 0.21, 0).rotateZ(i * 0.17), x, 0.22, 0.209, GOLD);
    }
    return k.ball(0.02, -0.04, 0.46, 0.21, GOLD, 1, 8).ball(0.02, 0.04, 0.46, 0.21, GOLD, 1, 8);
  },
  'a-shelf': () => {
    const k = boards(new Kit(), 0.94, 0.32, [0.12, 0.52, 0.92, 1.32], BLACK).box(0.6, 0.06, 0.32, 0, 1.67, 0, GOLD);
    for (const x of [-0.48, 0.48]) for (const z of [-0.14, 0.14]) k.rod([x, 0, z], [x, 1.48, z], 0.014, GOLD).rod([x, 1.48, z], [x * 0.58, 1.66, z], 0.014, GOLD);
    return k;
  },
  'a-floorlamp': () => {
    const k = new Kit().tube(0.16, 0.19, 0.04, 0, 0.02, 0, BLACK).tube(0.016, 0.016, 1.25, 0, 0.65, 0, GOLD).tube(0.2, 0.06, 0.2, 0, 1.4, 0, '#fff0cf');
    around(10, (c, s) => k.rod([c * 0.062, 1.3, s * 0.062], [c * 0.2, 1.52, s * 0.2], 0.005, GOLD));
    return k.add(new THREE.TorusGeometry(0.2, 0.007, 6, 28).rotateX(Math.PI / 2), 0, 1.5, 0, GOLD).ball(0.03, 0, 1.55, 0, GOLD, 1.2, 8);
  },
  'a-lamp': () => {
    const k = new Kit().box(0.14, 0.025, 0.1, 0, 0.0125, 0, BLACK).tube(0.014, 0.014, 0.15, 0, 0.1, 0, GOLD);
    for (let i = -3; i <= 3; i++) k.add(new THREE.BoxGeometry(0.04, 0.23, 0.018).translate(0, 0.115, 0).rotateZ(-i * 0.17), 0, 0.17, (i & 1) * 0.01, i % 2 ? '#fff0cf' : '#f5d79a');
    return k.ball(0.022, 0, 0.175, 0.016, GOLD, 1, 8);
  },
  'a-decanter': () => new Kit().box(0.3, 0.012, 0.16, 0, 0.006, 0, GOLD).box(0.08, 0.1, 0.08, -0.07, 0.062, 0, '#c98a3a').tube(0.016, 0.022, 0.05, -0.07, 0.137, 0, '#e8d9bd').ball(0.024, -0.07, 0.18, 0, '#e8f0f0', 1, 8).tube(0.026, 0.022, 0.055, 0.03, 0.04, 0.03, '#d5e2e6').tube(0.026, 0.022, 0.055, 0.1, 0.04, -0.02, '#d5e2e6'),
  'a-gazelle': () => new Kit().box(0.3, 0.025, 0.09, 0, 0.0125, 0, BLACK).path([[-0.1, 0.03, 0.01], [-0.06, 0.1, 0], [0.05, 0.13, 0], [0.09, 0.2, 0], [0.13, 0.2, 0]], 0.014, GOLD).rod([-0.05, 0.1, 0], [-0.13, 0.05, -0.01], 0.009, GOLD).rod([0.05, 0.13, 0.01], [0.12, 0.08, 0.01], 0.009, GOLD).rod([0.05, 0.13, -0.01], [0.1, 0.05, -0.01], 0.009, GOLD).rod([0.09, 0.2, 0.006], [0.04, 0.25, 0.012], 0.004, GOLD).rod([0.09, 0.2, -0.006], [0.04, 0.25, -0.012], 0.004, GOLD),
  'a-snake': () => {
    const k = new Kit().tube(0.15, 0.11, 0.3, 0, 0.15, 0, BLACK).add(new THREE.TorusGeometry(0.147, 0.008, 6, 24).rotateX(Math.PI / 2), 0, 0.28, 0, GOLD).tube(0.13, 0.13, 0.01, 0, 0.3, 0, SOIL);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const h = 0.4 + (i % 4) * 0.075;
      k.add(new THREE.ConeGeometry(0.036, h, 6).scale(1, 1, 0.35).rotateY(a).rotateZ(-Math.cos(a) * 0.13).rotateX(Math.sin(a) * 0.13), Math.cos(a) * 0.07, 0.3 + h / 2, Math.sin(a) * 0.07, i % 3 ? '#4f7f56' : '#a7b85c');
    }
    return k;
  },
  'a-mirror': () => {
    const k = new Kit().tube(0.24, 0.24, 0.02, 0, 0, 0.02, GOLD, 'z').tube(0.21, 0.21, 0.008, 0, 0, 0.032, '#d5e2e6', 'z');
    around(24, (c, s, i) => k.rod([c * 0.23, s * 0.23, 0.014], [c * (i % 2 ? 0.34 : 0.44), s * (i % 2 ? 0.34 : 0.44), 0.014], 0.008, GOLD));
    return k;
  },
  'a-poster': () => {
    const k = framed(0.6, 0.9, BLACK, '#1f3f3c');
    for (let i = -4; i <= 4; i++) k.add(new THREE.BoxGeometry(0.014, 0.46, 0.004).translate(0, 0.23, 0).rotateZ(i * 0.13), 0, -0.05, 0.023, GOLD);
    [[0.12, 0.34], [0.08, 0.44], [0.05, 0.5]].forEach(([w, h], i) => k.box(w!, h!, 0.006, 0, -0.38 + h! / 2, 0.026 + i * 0.002, i === 1 ? BLACK : '#e8d9bd'));
    return k.tube(0.07, 0.07, 0.004, 0.15, 0.28, 0.024, '#c98a94', 'z');
  },
  'a-clock': () => new Kit().box(0.36, 0.2, 0.025, 0, -0.08, 0.0125, BLACK).add(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 28).rotateX(Math.PI / 2), 0, 0.02, 0.0125, BLACK).tube(0.13, 0.13, 0.008, 0, 0.03, 0.028, '#f1e6cc', 'z').add(new THREE.TorusGeometry(0.133, 0.008, 6, 28), 0, 0.03, 0.028, GOLD).box(0.01, 0.09, 0.004, 0, 0.065, 0.034, BLACK).box(0.06, 0.012, 0.004, -0.02, 0.03, 0.034, BLACK).box(0.3, 0.014, 0.008, 0, -0.14, 0.028, GOLD),

  // ---- Rare pieces ----
  'x-cat': () => new Kit().add(new THREE.TorusGeometry(0.085, 0.055, 10, 22).rotateX(Math.PI / 2).scale(1.1, 1.1, 0.95), 0, 0.06, 0, '#d98b45').ball(0.08, 0, 0.06, 0, '#d98b45', 0.8, 12).ball(0.052, 0.09, 0.09, 0.055, '#e39a55', 0.9, 12).add(new THREE.ConeGeometry(0.018, 0.032, 6), 0.07, 0.14, 0.05, '#d98b45').add(new THREE.ConeGeometry(0.018, 0.032, 6), 0.11, 0.14, 0.05, '#d98b45').ball(0.012, 0.1, 0.082, 0.106, '#f6e3c8', 0.8, 6).path([[-0.12, 0.05, 0.04], [-0.07, 0.05, 0.13], [0.03, 0.05, 0.14]], 0.02, '#f6e3c8'),
  'x-gramophone': () => new Kit().box(0.34, 0.14, 0.34, 0, 0.07, 0, GU_L).box(0.37, 0.025, 0.37, 0, 0.0125, 0, GU).tube(0.14, 0.14, 0.012, 0, 0.147, 0, BLACK).tube(0.04, 0.04, 0.004, 0, 0.155, 0, '#c4392f').path([[0.12, 0.15, -0.13], [0.12, 0.27, -0.13], [0.03, 0.3, -0.08]], 0.014, BRASS).add(new THREE.CylinderGeometry(0.18, 0.02, 0.3, 24, 1, true).rotateX(0.95), 0.02, 0.44, 0.03, BRASS).add(new THREE.CylinderGeometry(0.175, 0.015, 0.29, 24).rotateX(0.95), 0.02, 0.438, 0.026, '#8a5f28').rod([0.17, 0.08, 0], [0.2, 0.08, 0], 0.008, BRASS),
  'x-telescope': () => {
    const k = new Kit().tube(0.04, 0.04, 0.08, 0, 1.0, 0, BRASS);
    around(3, (c, s) => k.rod([0, 0.99, 0], [c * 0.36, 0.012, s * 0.36], 0.016, GU_L), Math.PI / 6);
    return k.add(new THREE.CylinderGeometry(0.055, 0.045, 0.62, 18).rotateX(0.95), 0, 1.13, 0.05, WHITE).add(new THREE.CylinderGeometry(0.064, 0.064, 0.07, 18).rotateX(0.95), 0, 1.3, 0.29, BRASS).add(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 12).rotateX(0.95), 0, 0.92, -0.25, BRASS);
  },
  'x-aquarium': () => {
    const k = new Kit().box(0.6, 0.03, 0.3, 0, 0.015, 0, BLACK).box(0.58, 0.3, 0.28, 0, 0.18, 0, '#8fcbd6').box(0.585, 0.05, 0.285, 0, 0.055, 0, '#dcc79a').box(0.6, 0.04, 0.3, 0, 0.36, 0, BLACK);
    ([[-0.15, 0.2, '#e8743a'], [0.05, 0.26, '#f2c14a'], [0.17, 0.16, '#e8743a'], [-0.04, 0.14, '#d8485a']] as [number, number, string][]).forEach(([x, y, c]) => k.add(new THREE.SphereGeometry(0.028, 10, 8).scale(1.4, 0.9, 0.35), x, y, 0.142, c).add(new THREE.ConeGeometry(0.018, 0.028, 5).rotateZ(-Math.PI / 2), x - 0.045, y, 0.144, c));
    for (const x of [-0.24, -0.21, 0.23, 0.26]) k.rod([x, 0.07, 0.143], [x + 0.015, 0.22 + Math.abs(x) * 0.2, 0.143], 0.007, LEAF);
    return k;
  },
  'x-guitar': () => {
    const k = new Kit().add(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 26).rotateX(Math.PI / 2), 0, 0.24, 0.04, '#c98a4a').add(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 24).rotateX(Math.PI / 2), 0, 0.46, 0.04, '#c98a4a').tube(0.05, 0.05, 0.004, 0, 0.4, 0.087, BLACK, 'z').box(0.045, 0.42, 0.025, 0, 0.75, 0.075, GU).box(0.07, 0.11, 0.025, 0, 0.99, 0.07, BLACK).box(0.12, 0.02, 0.012, 0, 0.2, 0.09, GU).box(0.03, 0.42, 0.003, 0, 0.42, 0.093, '#e8d9bd');
    return k.path([[-0.13, 0.012, 0.13], [-0.1, 0.07, 0.02], [0, 0.4, -0.05], [0.1, 0.07, 0.02], [0.13, 0.012, 0.13]], 0.01, BLACK).rod([0, 0.4, -0.05], [0, 0.012, -0.13], 0.01, BLACK);
  },
  'x-clock': () => new Kit().box(0.46, 0.3, 0.32, 0, 0.15, 0, GU).box(0.34, 1.1, 0.25, 0, 0.82, 0, GU_L).box(0.46, 0.5, 0.32, 0, 1.6, 0, GU).box(0.5, 0.05, 0.35, 0, 1.87, 0, GU_L).add(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.55, 1), 0, 1.88, 0, GU).tube(0.17, 0.17, 0.02, 0, 1.6, 0.162, '#f1e6cc', 'z').add(new THREE.TorusGeometry(0.17, 0.012, 6, 28), 0, 1.6, 0.17, BRASS).box(0.012, 0.12, 0.005, 0, 1.655, 0.176, BLACK).box(0.08, 0.014, 0.005, 0.03, 1.6, 0.176, BLACK).box(0.22, 0.85, 0.01, 0, 0.84, 0.127, '#3a2418').rod([0, 1.2, 0.137], [0, 0.72, 0.137], 0.006, BRASS).tube(0.06, 0.06, 0.012, 0, 0.68, 0.138, BRASS, 'z'),
  'x-ship': () => {
    const k = new Kit().box(0.3, 0.025, 0.12, 0, 0.0125, 0, GU).tube(0.01, 0.01, 0.05, 0, 0.045, 0, BRASS).add(new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.15, 0.42, 0.34), 0, 0.15, 0, GU_L).box(0.43, 0.014, 0.12, 0, 0.152, 0, CANE).rod([0.2, 0.16, 0], [0.245, 0.21, 0], 0.005, GU);
    ([[-0.11, 0.3], [0.03, 0.36], [0.14, 0.27]] as const).forEach(([x, h]) => {
      k.rod([x, 0.15, 0], [x, 0.14 + h, 0], 0.005, GU);
      for (let i = 0; i < 2; i++) k.add(new THREE.CylinderGeometry(0.12, 0.12, h * 0.38, 10, 1, false, -0.55, 1.1).rotateY(Math.PI / 2).translate(-0.1, 0, 0).scale(0.8, 1, 0.95), x + 0.02, 0.15 + h * (0.3 + i * 0.42), 0, WHITE);
    });
    return k;
  },
  'x-fireplace': () => new Kit().box(0.24, 0.98, 0.36, -0.5, 0.49, 0, '#e9e2d4').box(0.24, 0.98, 0.36, 0.5, 0.49, 0, '#e9e2d4').box(1.24, 0.28, 0.36, 0, 0.88, 0, '#e9e2d4').box(1.3, 0.06, 0.4, 0, 1.07, 0, '#f5f0e6').box(0.8, 0.78, 0.04, 0, 0.39, -0.16, '#3a2f2a').box(0.8, 0.03, 0.4, 0, 0.015, 0, '#4d4a47').tube(0.05, 0.05, 0.5, 0, 0.1, 0.03, SOIL, 'x').tube(0.045, 0.045, 0.42, 0.02, 0.17, -0.03, '#6d4a34', 'x').add(new THREE.ConeGeometry(0.1, 0.32, 10), -0.08, 0.33, 0, '#f28a2e').add(new THREE.ConeGeometry(0.08, 0.26, 10), 0.09, 0.3, 0.02, '#f7b538').add(new THREE.ConeGeometry(0.05, 0.18, 8), 0, 0.27, 0.06, '#fff0a8'),
  'x-piano': () => {
    const k = new Kit().box(1.4, 1.1, 0.3, 0, 0.61, -0.14, BLACK).box(1.4, 0.04, 0.34, 0, 1.18, -0.13, '#34373c').box(1.4, 0.16, 0.34, 0, 0.62, 0.12, BLACK).box(1.24, 0.02, 0.14, 0, 0.71, 0.19, WHITE);
    for (let i = 0; i < 24; i++) if (![2, 6].includes(i % 7)) k.box(0.022, 0.018, 0.085, -0.575 + i * 0.05, 0.727, 0.165, BLACK);
    for (const x of [-0.64, 0.64]) k.box(0.08, 0.56, 0.08, x, 0.28, 0.24, BLACK);
    return k.box(1.4, 0.06, 0.32, 0, 0.03, -0.13, '#34373c').box(0.4, 0.22, 0.012, 0, 0.92, 0.02, WHITE, -0.15).tube(0.012, 0.012, 0.08, -0.06, 0.07, 0.05, BRASS, 'z').tube(0.012, 0.012, 0.08, 0.06, 0.07, 0.05, BRASS, 'z');
  },
  'x-arcade': () => new Kit().box(0.62, 0.86, 0.66, 0, 0.43, 0, '#2f4a8a').box(0.62, 0.8, 0.42, 0, 1.25, -0.12, '#2f4a8a').box(0.62, 0.2, 0.56, 0, 1.64, -0.04, '#d8382c').box(0.54, 0.13, 0.01, 0, 1.64, 0.245, '#f2c14a').box(0.5, 0.42, 0.02, 0, 1.25, 0.1, BLACK, -0.12).box(0.42, 0.34, 0.012, 0, 1.25, 0.115, '#3fc0a8', -0.12).box(0.6, 0.05, 0.3, 0, 0.9, 0.2, BLACK, 0.12).rod([-0.16, 0.92, 0.2], [-0.16, 1.0, 0.21], 0.009, '#c3c9cc').ball(0.024, -0.16, 1.01, 0.21, '#d8382c', 1, 10).tube(0.02, 0.02, 0.02, 0.06, 0.935, 0.2, '#f2c14a').tube(0.02, 0.02, 0.02, 0.13, 0.935, 0.17, '#3fc0a8').tube(0.02, 0.02, 0.02, 0.2, 0.935, 0.2, '#d8382c').box(0.2, 0.26, 0.01, 0, 0.45, 0.333, BLACK),
};
