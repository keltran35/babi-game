import * as THREE from 'three';
import { Kit, legs } from './kit';

/** Vietnamese shops and Tết. Same conventions as models.ts. */

type P3 = [number, number, number];

const around = (n: number, f: (cos: number, sin: number, i: number) => void, turn = 0) => {
  for (let i = 0; i < n; i++) f(Math.cos((i / n) * Math.PI * 2 + turn), Math.sin((i / n) * Math.PI * 2 + turn), i);
};
const flatRing = (r: number, t: number) => new THREE.TorusGeometry(r, t, 6, 24).rotateX(Math.PI / 2);
const wheel = (k: Kit, r: number, x: number, z: number, rim = '#3b3e41') => {
  k.ring(r - 0.018, 0.018, x, r, z, rim).tube(0.025, 0.025, 0.05, x, r, z, STEEL, 'z');
  around(5, (c, s) => k.rod([x, r, z], [x + c * (r - 0.02), r + s * (r - 0.02), z], 0.004, STEEL));
  return k;
};
const board = (w: number, h: number, back: string, edge: string) => new Kit().box(w, h, 0.03, 0, 0, 0.015, edge).block(w - 0.05, h - 0.05, 0.01, 0, 0, 0.032, back);
/** Low plastic stool with splayed legs and the hole in the seat. */
const stool = (color: string, dark: string) => {
  const k = new Kit().box(0.27, 0.03, 0.27, 0, 0.255, 0, color).tube(0.022, 0.022, 0.004, 0, 0.271, 0, dark);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod([x * 0.105, 0.25, z * 0.105], [x * 0.125, 0.004, z * 0.125], 0.017, color);
  for (const s of [-1, 1]) k.block(0.21, 0.05, 0.012, 0, 0.21, s * 0.115, dark).block(0.012, 0.05, 0.21, s * 0.115, 0.21, 0, dark);
  return k;
};
/** Blossom tree in a pot. */
const blossom = (pot: string, bark: string, flowers: string[], leaf: string) => {
  const k = new Kit().tube(0.24, 0.17, 0.32, 0, 0.16, 0, pot).add(flatRing(0.235, 0.02), 0, 0.31, 0, pot).tube(0.21, 0.21, 0.01, 0, 0.32, 0, SOIL).path([[0, 0.3, 0], [0.05, 0.52, 0.02], [-0.03, 0.76, 0], [0.03, 1.02, 0]], 0.026, bark);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const y = 0.55 + i * 0.042;
    const r = 0.36 - Math.abs(i - 5) * 0.02;
    const tip: P3 = [Math.cos(a) * r, y + 0.24, Math.sin(a) * r];
    k.rod([0, y, 0], tip, 0.009, bark);
    for (let j = 0; j < 4; j++) {
      const t = 0.45 + j * 0.185;
      k.add(new THREE.IcosahedronGeometry(0.036 - j * 0.003, 0), tip[0] * t + Math.sin(i * 5 + j * 2) * 0.03, y + 0.24 * t + 0.02, tip[2] * t + Math.cos(i * 3 + j * 2) * 0.03, j === 1 && i % 3 === 0 ? leaf : flowers[(i + j) % flowers.length]!);
    }
  }
  return k;
};

const STEEL = '#b9c1c4';
const STEEL_D = '#8e989c';
const RED = '#d23a2e';
const DEEP = '#a32a24';
const YELLOW = '#f3c13a';
const GOLD = '#d6a848';
const BLUE = '#2f6fb2';
const SKY = '#8ec3d8';
const GREEN = '#3f8a56';
const LEAF = '#5f8f4c';
const LEAF2 = '#86ad5e';
const WOOD = '#9a653c';
const WOOD_D = '#6b412a';
const GU = '#5a3022';
const GU_L = '#7a4530';
const BAMBOO = '#d8b36a';
const STRAW = '#e3c98d';
const WHITE = '#f6f2e8';
const INK = '#2b2d31';
const SOIL = '#5a4030';
const CLAY = '#b9653f';
const COFFEE = '#4a2a1a';
const BREAD = '#d6924a';
const PINK = '#e88aa0';
const GLASS = '#c8e2e6';
const PACKS = [RED, YELLOW, GREEN, BLUE, '#e8743a', PINK, WHITE, '#7a4fa0'];

export const VIET_MODELS: Record<string, () => Kit> = {
  // ---- Grocery ----
  't-shelf': () => {
    const k = new Kit();
    for (const y of [0.12, 0.52, 0.92, 1.32]) k.box(1.1, 0.03, 0.36, 0, y - 0.015, 0, '#7fa7a0');
    for (const x of [-0.53, 0.53]) for (const z of [-0.16, 0.16]) k.block(0.035, 1.7, 0.035, x, 0.85, z, '#5d847d');
    for (const y of [0.35, 0.75, 1.15, 1.6]) k.block(1.06, 0.02, 0.012, 0, y, -0.165, '#5d847d');
    return k;
  },
  't-counter': () => {
    const k = new Kit().box(1.2, 0.3, 0.5, 0, 0.15, 0, WOOD).block(1.16, 0.58, 0.44, 0, 0.6, -0.01, GLASS).box(1.2, 0.05, 0.5, 0, 0.925, 0, WOOD);
    for (const x of [-0.585, 0.585]) k.block(0.03, 0.62, 0.48, x, 0.6, 0, WOOD_D);
    for (const [r, y] of [[0, 0.33], [1, 0.62]] as const) {
      k.block(1.14, 0.015, 0.02, 0, y - 0.01, 0.222, WOOD_D);
      for (let i = 0; i < 11; i++) k.block(0.075, 0.1 + ((i * 5 + r) % 4) * 0.03, 0.02, -0.5 + i * 0.1, y + (0.1 + ((i * 5 + r) % 4) * 0.03) / 2, 0.222, PACKS[(i * 3 + r) % 8]!);
    }
    return k;
  },
  't-fridge': () => {
    const k = new Kit().box(0.66, 1.75, 0.56, 0, 0.875, -0.02, RED).block(0.54, 1.2, 0.02, 0, 0.82, 0.262, INK).block(0.56, 0.2, 0.02, 0, 1.6, 0.262, WHITE).add(new THREE.TorusGeometry(0.24, 0.018, 6, 20, 2.2).rotateZ(0.47), 0, 1.38, 0.275, RED);
    for (let r = 0; r < 4; r++) {
      k.block(0.52, 0.012, 0.03, 0, 0.27 + r * 0.29, 0.275, STEEL);
      for (let i = 0; i < 7; i++) {
        const c = ['#8a2a1a', '#e8743a', GREEN, YELLOW][(r + (i >> 2)) % 4]!;
        k.tube(0.026, 0.026, 0.13, -0.216 + i * 0.072, 0.342 + r * 0.29, 0.285, c).tube(0.01, 0.022, 0.06, -0.216 + i * 0.072, 0.435 + r * 0.29, 0.285, c);
      }
    }
    return k.block(0.02, 0.4, 0.03, 0.285, 0.9, 0.285, STEEL);
  },
  't-sacks': () => {
    const k = new Kit();
    ([[-0.21, -0.12, WHITE], [0.2, -0.13, '#d9a25a'], [0, 0.2, '#5f8f4c']] as const).forEach(([x, z, grain]) => {
      k.tube(0.17, 0.18, 0.34, x, 0.17, z, STRAW).ball(0.18, x, 0.05, z, STRAW, 0.26, 12).add(flatRing(0.165, 0.028), x, 0.35, z, '#cdb174').ball(0.155, x, 0.35, z, grain, 0.45, 12);
      k.block(0.09, 0.06, 0.006, x, 0.45, z + 0.06, WHITE).rod([x, 0.38, z + 0.05], [x, 0.43, z + 0.055], 0.004, WOOD);
    });
    return k;
  },
  't-snacks': () => {
    const k = new Kit().tube(0.012, 0.012, 0.66, 0, 0.5, 0.03, BAMBOO, 'x');
    for (let c = 0; c < 5; c++) {
      const n = 5 + ((c * 2) % 3);
      k.block(0.006, n * 0.135, 0.006, -0.26 + c * 0.13, 0.49 - (n * 0.135) / 2, 0.02, WHITE);
      for (let i = 0; i < n; i++) k.block(0.105, 0.115, 0.035, -0.26 + c * 0.13, 0.41 - i * 0.135, 0.04, PACKS[(c * 3 + (i >> 1)) % 8]!).block(0.06, 0.03, 0.004, -0.26 + c * 0.13, 0.42 - i * 0.135, 0.06, WHITE);
    }
    return k;
  },
  't-sign': () => board(1.6, 0.42, BLUE, WHITE).text('TẠP HOÁ', 0, -0.09, 0.042, 0.17, YELLOW),
  't-broom': () => {
    const k = new Kit().rod([0, 0.55, 0.05], [0, -0.15, 0.05], 0.014, BAMBOO).add(flatRing(0.035, 0.012), 0, -0.14, 0.05, RED);
    for (let i = -5; i <= 5; i++) k.rod([i * 0.006, -0.14, 0.05], [i * 0.036, -0.52 + Math.abs(i) * 0.008, 0.05 + (i & 1) * 0.02], 0.014, i % 2 ? '#c9a25c' : STRAW);
    return k;
  },
  't-noodles': () => new Kit().box(0.34, 0.2, 0.25, 0, 0.1, 0, '#e2b06e').block(0.345, 0.09, 0.255, 0, 0.1, 0, RED).block(0.16, 0.05, 0.004, 0, 0.1, 0.129, YELLOW).block(0.05, 0.004, 0.25, 0, 0.201, 0, STRAW),
  't-jar': () => {
    const k = new Kit().tube(0.06, 0.06, 0.15, 0, 0.075, 0, GLASS).tube(0.05, 0.05, 0.03, 0, 0.165, 0, RED);
    for (let i = 0; i < 18; i++) k.add(new THREE.IcosahedronGeometry(0.018, 0), Math.cos(i * 2.4) * 0.049, 0.02 + i * 0.007, Math.sin(i * 2.4) * 0.049, PACKS[i % 6]!);
    return k;
  },
  't-crate': () => {
    const k = new Kit().box(0.36, 0.16, 0.26, 0, 0.08, 0, RED);
    for (const z of [-0.132, 0.132]) k.block(0.2, 0.05, 0.004, 0, 0.09, z, WHITE);
    for (let i = 0; i < 12; i++) {
      const [x, z] = [-0.129 + (i % 4) * 0.086, -0.078 + Math.floor(i / 4) * 0.078];
      k.add(new THREE.CylinderGeometry(0.012, 0.03, 0.1, 8), x, 0.2, z, i % 3 ? '#7a2f1c' : GREEN).add(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 8), x, 0.255, z, YELLOW);
    }
    return k;
  },
  't-fishsauce': () => new Kit().tube(0.035, 0.035, 0.18, 0, 0.09, 0, '#a5501f').tube(0.014, 0.033, 0.06, 0, 0.21, 0, '#a5501f').tube(0.015, 0.015, 0.05, 0, 0.262, 0, RED).tube(0.036, 0.036, 0.08, 0, 0.09, 0, YELLOW).tube(0.0365, 0.0365, 0.02, 0, 0.09, 0, RED),
  't-tins': () => {
    const k = new Kit();
    for (const [x, y, z] of [[-0.075, 0, 0], [0, 0, 0.02], [0.075, 0, 0], [-0.037, 1, 0.01], [0.037, 1, 0.01], [0, 2, 0.01]] as const) k.tube(0.036, 0.036, 0.08, x, 0.04 + y * 0.082, z, WHITE).tube(0.0368, 0.0368, 0.035, x, 0.04 + y * 0.082, z, y % 2 ? GREEN : BLUE);
    return k;
  },
  't-eggs': () => {
    const k = new Kit().box(0.28, 0.03, 0.28, 0, 0.015, 0, '#b9a78c');
    for (let i = 0; i < 25; i++) k.ball(0.022, -0.108 + (i % 5) * 0.054, 0.045, -0.108 + Math.floor(i / 5) * 0.054, i % 4 ? '#e9c3a0' : WHITE, 1.25, 7);
    return k;
  },
  't-scale': () => new Kit().box(0.22, 0.05, 0.2, 0, 0.025, 0, GREEN).box(0.18, 0.18, 0.1, 0, 0.13, 0, GREEN).tube(0.075, 0.075, 0.012, 0, 0.13, 0.052, WHITE, 'z').rod([0, 0.13, 0.062], [0.035, 0.175, 0.062], 0.004, RED).tube(0.02, 0.02, 0.05, 0, 0.24, 0, STEEL_D).tube(0.12, 0.08, 0.035, 0, 0.28, 0, STEEL),

  // ---- Phở ----
  'p-stall': () => {
    const k = new Kit().box(1.4, 0.82, 0.6, 0, 0.41, 0, STEEL).block(1.3, 0.5, 0.01, 0, 0.44, 0.302, STEEL_D).box(1.44, 0.04, 0.64, 0, 0.83, 0, '#d5dcde');
    k.tube(0.22, 0.22, 0.34, -0.42, 1.01, 0, STEEL).add(flatRing(0.22, 0.014), -0.42, 1.18, 0, STEEL_D).tube(0.2, 0.2, 0.01, -0.42, 1.17, 0, '#c98f4a').rod([-0.42, 1.12, 0.05], [-0.24, 1.42, 0.12], 0.01, STEEL_D);
    for (const [x, z] of [[-0.5, 0.05], [-0.36, -0.06], [-0.42, 0.1]] as const) k.tube(0.02, 0.02, 0.006, x, 1.178, z, '#a5642c');
    for (const x of [-0.1, 0.66]) for (const z of [-0.24, 0.24]) k.block(0.025, 0.72, 0.025, x, 1.2, z, STEEL_D);
    k.box(0.8, 0.03, 0.52, 0.28, 1.56, 0, STEEL).block(0.74, 0.5, 0.008, 0.28, 1.12, -0.24, GLASS).tube(0.008, 0.008, 0.76, 0.28, 1.47, 0.05, STEEL_D, 'x');
    ([[0.02, 0.24, '#a8432f'], [0.2, 0.3, '#c46a4a'], [0.38, 0.22, '#8f3526'], [0.54, 0.27, '#d08a5a']] as const).forEach(([x, h, c]) => k.rod([x, 1.47, 0.05], [x, 1.42, 0.05], 0.004, INK).box(0.11, h, 0.05, x, 1.42 - h / 2, 0.05, c));
    return k.tube(0.09, 0.06, 0.06, 0.12, 0.88, 0.1, WHITE).tube(0.09, 0.06, 0.06, 0.12, 0.92, 0.1, WHITE).box(0.3, 0.03, 0.2, 0.46, 0.865, 0.08, WOOD).text('PHỞ', 0, 0.36, 0.312, 0.2, RED);
  },
  'p-table': () => {
    const k = new Kit().box(1.1, 0.03, 0.65, 0, 0.705, 0, '#d5dcde').block(1.04, 0.04, 0.59, 0, 0.67, 0, STEEL_D);
    for (const x of [-0.48, 0.48]) for (const z of [-0.26, 0.26]) k.tube(0.018, 0.018, 0.68, x, 0.34, z, STEEL);
    return k.rod([-0.48, 0.18, 0], [0.48, 0.18, 0], 0.012, STEEL).rod([-0.48, 0.18, -0.26], [-0.48, 0.18, 0.26], 0.012, STEEL).rod([0.48, 0.18, -0.26], [0.48, 0.18, 0.26], 0.012, STEEL);
  },
  'p-stool': () => {
    const k = new Kit().tube(0.16, 0.16, 0.03, 0, 0.435, 0, '#d5dcde').tube(0.15, 0.15, 0.02, 0, 0.415, 0, STEEL_D);
    around(4, (c, s) => k.rod([c * 0.11, 0.42, s * 0.11], [c * 0.155, 0.012, s * 0.155], 0.012, STEEL), Math.PI / 4);
    return k.add(flatRing(0.135, 0.008), 0, 0.17, 0, STEEL);
  },
  'p-stove': () => new Kit().tube(0.2, 0.17, 0.3, 0, 0.15, 0, CLAY).tube(0.21, 0.21, 0.04, 0, 0.3, 0, '#9a4f30').block(0.12, 0.09, 0.02, 0, 0.09, 0.18, '#f28a2e').tube(0.23, 0.23, 0.36, 0, 0.5, 0, STEEL).add(flatRing(0.23, 0.014), 0, 0.68, 0, STEEL_D).tube(0.21, 0.24, 0.03, 0, 0.7, 0, '#d5dcde').ball(0.025, 0, 0.73, 0, INK, 1, 8).add(new THREE.TorusGeometry(0.05, 0.01, 6, 12), 0.24, 0.6, 0, STEEL_D).add(new THREE.TorusGeometry(0.05, 0.01, 6, 12), -0.24, 0.6, 0, STEEL_D),
  'p-bowl': () => {
    const k = new Kit().tube(0.1, 0.05, 0.075, 0, 0.0375, 0, WHITE).add(flatRing(0.098, 0.005), 0, 0.075, 0, BLUE).tube(0.09, 0.09, 0.004, 0, 0.072, 0, '#d9a55c');
    for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.03 + (i % 3) * 0.012, 0.005, 5, 14).rotateX(Math.PI / 2), Math.cos(i * 2) * 0.025, 0.076, Math.sin(i * 2) * 0.025, '#fffaf0');
    for (const [x, z] of [[-0.04, 0.03], [0, 0.045], [0.035, 0.025]] as const) k.block(0.045, 0.008, 0.03, x, 0.083, z, '#a5604a');
    for (let i = 0; i < 9; i++) k.block(0.012, 0.006, 0.012, Math.cos(i * 2.4) * 0.055, 0.084, Math.sin(i * 2.4) * 0.055 - 0.01, i % 3 ? GREEN : LEAF2);
    return k.ball(0.012, -0.03, 0.086, -0.045, RED, 0.6, 6);
  },
  'p-quay': () => {
    const k = new Kit().tube(0.13, 0.08, 0.025, 0, 0.0125, 0, WHITE);
    for (let i = 0; i < 5; i++) k.add(new THREE.CapsuleGeometry(0.02, 0.17, 3, 8).rotateZ(Math.PI / 2).rotateY(i * 0.25 - 0.5), 0, 0.042 + (i > 2 ? 0.032 : 0), -0.045 + (i % 3) * 0.045, i % 2 ? BREAD : '#c47f38');
    return k;
  },
  'p-herbs': () => {
    const k = new Kit().tube(0.14, 0.1, 0.06, 0, 0.03, 0, BAMBOO).add(flatRing(0.14, 0.008), 0, 0.06, 0, WOOD);
    for (let i = 0; i < 26; i++) k.add(new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.55, 1), Math.cos(i * 2.4) * (0.02 + (i % 5) * 0.022), 0.07 + (i % 4) * 0.012, Math.sin(i * 2.4) * (0.02 + (i % 5) * 0.022), i % 3 ? LEAF : LEAF2);
    return k.ball(0.022, 0.06, 0.115, 0.03, '#c9d25a', 1, 8).rod([-0.07, 0.11, 0.02], [-0.02, 0.115, 0.06], 0.007, RED);
  },
  'p-chopsticks': () => {
    const k = new Kit().tube(0.042, 0.038, 0.13, 0, 0.065, 0, GU_L).add(flatRing(0.041, 0.004), 0, 0.1, 0, GOLD);
    for (let i = 0; i < 12; i++) k.rod([Math.cos(i * 2.4) * 0.02, 0.05, Math.sin(i * 2.4) * 0.02], [Math.cos(i * 2.4) * 0.036, 0.24 + (i % 3) * 0.008, Math.sin(i * 2.4) * 0.036], 0.0035, i % 4 ? WOOD : STEEL);
    return k;
  },
  'p-sauce': () => {
    const k = new Kit().box(0.28, 0.015, 0.17, 0, 0.0075, 0, STEEL).tube(0.022, 0.026, 0.12, -0.1, 0.075, -0.03, RED).tube(0.006, 0.018, 0.04, -0.1, 0.155, -0.03, GREEN).tube(0.022, 0.026, 0.12, -0.04, 0.075, -0.035, '#3a2018').tube(0.006, 0.018, 0.04, -0.04, 0.155, -0.035, YELLOW).tube(0.032, 0.026, 0.035, 0.03, 0.0325, 0.03, WHITE).tube(0.028, 0.028, 0.004, 0.03, 0.05, 0.03, RED).tube(0.036, 0.028, 0.03, 0.095, 0.03, -0.025, WHITE);
    for (let i = 0; i < 4; i++) k.ball(0.015, 0.095 + Math.cos(i * 1.57) * 0.015, 0.052, -0.025 + Math.sin(i * 1.57) * 0.015, '#9fbf4a', 1, 7);
    return k;
  },
  'p-noodles': () => {
    const k = new Kit().tube(0.17, 0.14, 0.05, 0, 0.025, 0, BAMBOO).add(flatRing(0.17, 0.009), 0, 0.05, 0, WOOD);
    for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.04, 0.014, 5, 12).rotateX(Math.PI / 2 + Math.sin(i) * 0.3), Math.cos(i * 2.4) * 0.028 * Math.sqrt(i), 0.07 + (i < 4 ? 0.02 : 0), Math.sin(i * 2.4) * 0.028 * Math.sqrt(i), i % 2 ? '#fffaf0' : '#f0e8d8');
    return k;
  },
  'p-sign': () => board(1.1, 0.56, RED, YELLOW).text('PHỞ', -0.14, -0.13, 0.042, 0.26, WHITE).add(new THREE.CylinderGeometry(0.13, 0.065, 0.1, 20).scale(1, 1, 0.2), 0.35, -0.08, 0.046, WHITE).block(0.24, 0.014, 0.03, 0.35, -0.028, 0.056, '#d9a55c').path([[0.31, 0.03, 0.04], [0.33, 0.07, 0.04], [0.31, 0.11, 0.04]], 0.007, WHITE).path([[0.38, 0.03, 0.04], [0.4, 0.07, 0.04], [0.38, 0.11, 0.04]], 0.007, WHITE),
  'p-menu': () => {
    const k = board(0.55, 0.75, '#24493c', WOOD).block(0.3, 0.035, 0.004, 0, 0.28, 0.039, YELLOW);
    for (let i = 0; i < 6; i++) k.block(0.2 + ((i * 7) % 4) * 0.025, 0.018, 0.004, -0.1, 0.18 - i * 0.085, 0.039, WHITE).block(0.07, 0.018, 0.004, 0.18, 0.18 - i * 0.085, 0.039, i % 2 ? YELLOW : WHITE);
    return k;
  },
  'p-fan': () => {
    const k = new Kit().box(0.12, 0.2, 0.05, 0, -0.12, 0.025, SKY).rod([0, -0.1, 0.05], [0, 0, 0.12], 0.022, SKY).ball(0.06, 0, 0.03, 0.14, SKY, 1, 12);
    for (const [r, z] of [[0.2, 0.2], [0.14, 0.23], [0.07, 0.24], [0.2, 0.16]] as const) k.ring(r, 0.005, 0, 0.03, z, STEEL);
    around(12, (c, s) => k.rod([0, 0.03, 0.245], [c * 0.2, 0.03 + s * 0.2, 0.2], 0.0025, STEEL));
    around(3, (c, s) => k.add(new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.62, 0.12).rotateZ(Math.atan2(s, c)), c * 0.09, 0.03 + s * 0.09, 0.195, BLUE));
    return k.tube(0.03, 0.03, 0.03, 0, 0.03, 0.24, WHITE, 'z');
  },

  // ---- Pavement café ----
  'c-stool': () => stool(RED, DEEP),
  'c-stoolb': () => stool(BLUE, '#235488'),
  'c-table': () => {
    const k = new Kit().box(0.55, 0.03, 0.55, 0, 0.405, 0, BLUE).block(0.5, 0.05, 0.5, 0, 0.375, 0, '#235488');
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod([x * 0.22, 0.38, z * 0.22], [x * 0.245, 0.005, z * 0.245], 0.022, BLUE);
    return k;
  },
  'c-cart': () => {
    const k = new Kit().box(1.2, 0.5, 0.55, 0, 0.55, 0, '#3d7f73').box(1.24, 0.04, 0.6, 0, 0.82, 0, WOOD).block(1.0, 0.3, 0.01, 0, 0.55, 0.278, WHITE).text('CÀ PHÊ', 0, 0.48, 0.288, 0.12, RED);
    for (const x of [-0.42, 0.42]) wheel(wheel(k, 0.17, x, 0.24), 0.17, x, -0.24);
    for (const x of [-0.57, 0.57]) for (const z of [-0.26, 0.26]) k.block(0.028, 0.86, 0.028, x, 1.27, z, WOOD_D);
    for (let i = 0; i < 8; i++) k.block(0.155, 0.025, 0.62, -0.5425 + i * 0.155, 1.72, 0, i % 2 ? WHITE : RED).block(0.155, 0.09, 0.012, -0.5425 + i * 0.155, 1.68, 0.31, i % 2 ? WHITE : RED);
    return k;
  },
  'c-deck': () => {
    const k = new Kit();
    for (const x of [-0.27, 0.27]) k.rod([x, 0.02, 0.42], [x, 0.92, -0.42], 0.018, WOOD).rod([x, 0.02, -0.36], [x, 0.42, 0.4], 0.018, WOOD).rod([x, 0.45, 0.02], [x, 0.45, 0.02 - 0.3], 0.014, WOOD);
    for (const [y, z] of [[0.92, -0.42], [0.42, 0.4]] as const) k.rod([-0.28, y, z], [0.28, y, z], 0.018, WOOD);
    const pts: [number, number][] = [[0.91, -0.41], [0.62, -0.26], [0.36, -0.06], [0.27, 0.12], [0.31, 0.28], [0.42, 0.4]];
    pts.slice(1).forEach(([y2, z2], i) => {
      const [y1, z1] = pts[i]!;
      for (let s = 0; s < 5; s++) k.add(new THREE.BoxGeometry(0.098, Math.hypot(y2 - y1, z2 - z1) + 0.01, 0.012).rotateX(Math.atan2(z2 - z1, y2 - y1)), -0.196 + s * 0.098, (y1 + y2) / 2, (z1 + z2) / 2, s % 2 ? WHITE : GREEN);
    });
    return k;
  },
  'c-phin': () => new Kit().tube(0.036, 0.03, 0.09, 0, 0.045, 0, GLASS).tube(0.0335, 0.031, 0.035, 0, 0.0225, 0, COFFEE).tube(0.055, 0.055, 0.006, 0, 0.093, 0, STEEL).tube(0.034, 0.03, 0.05, 0, 0.12, 0, STEEL).tube(0.038, 0.038, 0.008, 0, 0.148, 0, '#d5dcde').ball(0.007, 0, 0.157, 0, INK, 1, 6),
  'c-iced': () => {
    const k = new Kit().tube(0.038, 0.03, 0.13, 0, 0.065, 0, '#b98556').tube(0.0335, 0.031, 0.02, 0, 0.012, 0, WHITE).tube(0.034, 0.034, 0.004, 0, 0.131, 0, '#d8b088');
    for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.02, 0.02, 0.02).rotateY(i).rotateX(i * 0.5), Math.cos(i * 1.6) * 0.017, 0.134, Math.sin(i * 1.6) * 0.017, '#e8f4f6');
    return k.rod([0, 0.09, 0], [0.026, 0.2, 0.01], 0.004, RED);
  },
  'c-tea': () => new Kit().tube(0.07, 0.075, 0.2, -0.06, 0.1, 0, SKY).tube(0.072, 0.072, 0.025, -0.06, 0.21, 0, BLUE).add(new THREE.TorusGeometry(0.05, 0.01, 6, 14), -0.14, 0.11, 0, BLUE).tube(0.028, 0.024, 0.08, 0.07, 0.04, 0.04, '#dcc77a').tube(0.028, 0.024, 0.08, 0.1, 0.04, -0.04, '#dcc77a'),
  'c-chess': () => {
    const k = new Kit().box(0.36, 0.02, 0.38, 0, 0.01, 0, BAMBOO);
    for (let i = 0; i < 9; i++) k.block(0.0025, 0.002, 0.32, -0.144 + i * 0.036, 0.0208, 0, GU).block(0.29, 0.002, 0.0025, 0, 0.0208, -0.16 + i * 0.04, GU);
    for (let i = 0; i < 18; i++) k.add(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 12), -0.144 + ((i * 5) % 9) * 0.036, 0.027, -0.16 + ((i * 7) % 9) * 0.04, WHITE).add(new THREE.CylinderGeometry(0.009, 0.009, 0.003, 8), -0.144 + ((i * 5) % 9) * 0.036, 0.034, -0.16 + ((i * 7) % 9) * 0.04, i % 2 ? RED : INK);
    return k;
  },
  'c-radio': () => new Kit().box(0.3, 0.17, 0.09, 0, 0.085, 0, GU_L).block(0.13, 0.11, 0.006, -0.07, 0.085, 0.045, STRAW).block(0.12, 0.035, 0.006, 0.075, 0.12, 0.045, WHITE).block(0.004, 0.035, 0.003, 0.09, 0.12, 0.05, RED).tube(0.017, 0.017, 0.015, 0.045, 0.055, 0.05, GOLD, 'z').tube(0.017, 0.017, 0.015, 0.105, 0.055, 0.05, GOLD, 'z').rod([0.12, 0.16, -0.03], [0.145, 0.34, -0.03], 0.003, STEEL),
  'c-cage': () => {
    const k = new Kit().rod([0, 0.36, 0], [0, 0.36, 0.2], 0.01, INK).rod([0, 0.36, 0.2], [0, 0.29, 0.2], 0.005, INK).tube(0.17, 0.17, 0.03, 0, -0.29, 0.2, GU_L);
    for (const y of [-0.14, 0.02]) k.add(flatRing(0.17, 0.005), 0, y, 0.2, BAMBOO);
    around(18, (c, s) => k.path([[c * 0.17, -0.29, 0.2 + s * 0.17], [c * 0.17, 0.06, 0.2 + s * 0.17], [c * 0.12, 0.2, 0.2 + s * 0.12], [0, 0.28, 0.2]], 0.0035, BAMBOO));
    return k.rod([-0.16, -0.12, 0.2], [0.16, -0.12, 0.2], 0.006, WOOD).ball(0.04, 0, -0.07, 0.2, '#6d4a34', 1.15, 10).ball(0.027, 0, -0.01, 0.22, INK, 1, 9).add(new THREE.ConeGeometry(0.007, 0.022, 6).rotateX(Math.PI / 2), 0, -0.012, 0.255, YELLOW).block(0.02, 0.09, 0.012, 0, -0.13, 0.165, INK);
  },
  'c-cub': () => {
    const k = new Kit().ring(0.24, 0.035, -0.56, 0.275, 0, INK).ring(0.24, 0.035, 0.56, 0.275, 0, INK).ring(0.2, 0.012, -0.56, 0.275, 0, STEEL).ring(0.2, 0.012, 0.56, 0.275, 0, STEEL);
    for (const x of [-0.56, 0.56]) {
      k.tube(0.045, 0.045, 0.1, x, 0.275, 0, STEEL_D, 'z');
      around(8, (c, s) => k.rod([x, 0.275, 0], [x + c * 0.2, 0.275 + s * 0.2, 0], 0.004, STEEL));
    }
    k.add(new THREE.CylinderGeometry(0.31, 0.31, 0.12, 20, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), -0.56, 0.29, 0, '#4f9c9c').add(new THREE.CylinderGeometry(0.31, 0.31, 0.12, 20, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0.56, 0.29, 0, '#4f9c9c');
    k.path([[0.4, 0.86, 0], [0.24, 0.42, 0], [-0.12, 0.4, 0], [-0.46, 0.62, 0]], 0.055, '#4f9c9c').box(0.05, 0.5, 0.42, 0.3, 0.55, 0, WHITE).box(0.3, 0.2, 0.18, 0.05, 0.28, 0, STEEL_D).box(0.66, 0.08, 0.24, -0.3, 0.75, 0, INK).box(0.42, 0.18, 0.2, -0.34, 0.62, 0, '#4f9c9c');
    k.rod([0.56, 0.275, 0.07], [0.42, 0.86, 0.05], 0.018, STEEL).rod([0.56, 0.275, -0.07], [0.42, 0.86, -0.05], 0.018, STEEL).box(0.16, 0.14, 0.18, 0.43, 0.93, 0, '#4f9c9c').tube(0.055, 0.055, 0.03, 0.52, 0.93, 0, '#fff3c8', 'x').rod([0.38, 1.0, -0.3], [0.38, 1.0, 0.3], 0.013, STEEL);
    for (const z of [-0.28, 0.28]) k.rod([0.38, 1.0, z], [0.32, 1.0, z], 0.018, INK).rod([0.4, 1.0, z * 0.8], [0.42, 1.13, z * 0.9], 0.005, STEEL).tube(0.04, 0.04, 0.01, 0.42, 1.15, z * 0.9, STEEL, 'x');
    return k.rod([-0.05, 0.22, 0.13], [-0.66, 0.24, 0.13], 0.03, STEEL).rod([-0.05, 0.2, 0], [-0.1, 0.012, 0.18], 0.012, STEEL_D);
  },
  'c-sign': () => board(1.3, 0.42, COFFEE, GOLD).text('CÀ PHÊ', 0, -0.11, 0.042, 0.19, '#fbe7b8'),
  'c-bulbs': () => {
    const k = new Kit();
    let last: P3 = [-0.8, 0.1, 0.02];
    for (let i = 1; i <= 8; i++) {
      const x = -0.8 + i * 0.2;
      const p: P3 = [x, 0.1 - 0.14 * (1 - (x / 0.8) ** 2), 0.02];
      k.rod(last, p, 0.004, INK);
      if (i < 8) k.tube(0.012, 0.012, 0.03, p[0], p[1] - 0.015, 0.03, INK).ball(0.03, p[0], p[1] - 0.052, 0.032, ['#ffe08a', '#ffb45e', '#ff8f6b'][i % 3]!, 1.15, 10);
      last = p;
    }
    return k.ball(0.012, -0.8, 0.1, 0.012, INK, 1, 6).ball(0.012, 0.8, 0.1, 0.012, INK, 1, 6);
  },
  'c-tree': () => {
    const k = new Kit().box(0.44, 0.34, 0.44, 0, 0.17, 0, '#a9a49a').block(0.38, 0.01, 0.38, 0, 0.342, 0, SOIL).path([[0, 0.33, 0], [0.03, 0.8, 0], [0, 1.65, 0]], 0.026, '#7a5b42');
    for (let t = 0; t < 3; t++) {
      const y = 0.95 + t * 0.32;
      const r = 0.27 - t * 0.055;
      around(6, (c, s, i) => {
        k.rod([0, y - 0.05, 0], [c * r, y, s * r], 0.009, '#7a5b42');
        for (let j = 0; j < 3; j++) k.add(new THREE.SphereGeometry(0.07, 8, 5).scale(1.1, 0.28, 0.8), c * r * (0.55 + j * 0.25), y + 0.03 + (j % 2) * 0.03, s * r * (0.55 + j * 0.25), i === 2 && j === 2 ? '#c8643a' : (i + j) % 2 ? LEAF : LEAF2);
      }, t * 0.5);
    }
    return k;
  },

  // ---- Bánh mì ----
  'bm-cart': () => {
    const k = new Kit().box(1.4, 0.52, 0.6, 0, 0.56, 0, YELLOW).box(1.44, 0.04, 0.64, 0, 0.84, 0, '#d5dcde').block(1.2, 0.34, 0.01, 0, 0.56, 0.303, WHITE).text('BÁNH MÌ', 0, 0.47, 0.313, 0.14, RED);
    for (const x of [-0.5, 0.5]) wheel(wheel(k, 0.18, x, 0.26), 0.18, x, -0.26);
    for (const x of [-0.67, 0.02, 0.67]) for (const z of [-0.27, 0.27]) k.block(0.025, 0.62, 0.025, x, 1.17, z, STEEL_D);
    k.block(0.64, 0.56, 0.008, -0.325, 1.15, -0.27, GLASS).box(0.66, 0.02, 0.52, -0.325, 1.14, 0, STEEL);
    for (let i = 0; i < 10; i++) k.add(new THREE.CapsuleGeometry(0.045, 0.17, 4, 8).rotateX(Math.PI / 2), -0.58 + (i % 5) * 0.128, i < 5 ? 0.91 : 1.2, 0.08, i % 3 ? BREAD : '#c98238');
    ([[0.14, '#a8432f'], [0.31, '#e7c2a0'], [0.48, GREEN]] as const).forEach(([x, c]) => k.box(0.15, 0.06, 0.3, x, 0.88, 0.02, STEEL).block(0.13, 0.02, 0.27, x, 0.912, 0.02, c));
    for (let i = 0; i < 8; i++) k.block(0.18, 0.03, 0.66, -0.63 + i * 0.18, 1.5, 0, i % 2 ? WHITE : RED).block(0.18, 0.1, 0.012, -0.63 + i * 0.18, 1.46, 0.33, i % 2 ? WHITE : RED);
    return k;
  },
  'bm-cane': () => {
    const k = new Kit().box(0.9, 0.6, 0.46, 0, 0.46, 0, GREEN).box(0.94, 0.04, 0.5, 0, 0.78, 0, '#d5dcde').block(0.6, 0.2, 0.01, 0, 0.5, 0.235, WHITE).block(0.4, 0.05, 0.004, 0, 0.5, 0.242, LEAF2);
    for (const x of [-0.32, 0.32]) wheel(wheel(k, 0.14, x, 0.2), 0.14, x, -0.2);
    k.box(0.36, 0.34, 0.3, -0.18, 0.97, 0, STEEL).tube(0.06, 0.06, 0.32, -0.18, 1.04, 0.02, STEEL_D, 'z').tube(0.06, 0.06, 0.32, -0.18, 0.9, 0.02, STEEL_D, 'z').ring(0.15, 0.014, -0.18, 1.0, 0.2, RED);
    around(4, (c, s) => k.rod([-0.18, 1.0, 0.2], [-0.18 + c * 0.15, 1.0 + s * 0.15, 0.2], 0.008, RED));
    for (let i = 0; i < 7; i++) k.rod([0.14 + (i % 4) * 0.08, 0.8, -0.1 + (i >> 2) * 0.09], [0.12 + (i % 4) * 0.09, 1.42 - (i % 3) * 0.05, -0.14 + (i >> 2) * 0.09], 0.018, i % 2 ? '#a9b85a' : '#7f9a4a');
    return k.tube(0.05, 0.042, 0.13, 0.32, 0.865, 0.14, '#d9d98a');
  },
  'bm-grill': () => {
    const k = legs(new Kit(), 0.68, 0.36, 0.52, 0.035, INK).box(0.7, 0.16, 0.38, 0, 0.58, 0, '#4a4d50').block(0.62, 0.02, 0.3, 0, 0.665, 0, '#e8602a');
    for (let i = 0; i < 9; i++) k.block(0.006, 0.008, 0.36, -0.28 + i * 0.07, 0.69, 0, STEEL_D);
    for (let i = 0; i < 6; i++) {
      k.rod([-0.25 + i * 0.1, 0.71, -0.13], [-0.25 + i * 0.1, 0.71, 0.2], 0.004, BAMBOO);
      for (let j = 0; j < 4; j++) k.box(0.05, 0.028, 0.055, -0.25 + i * 0.1, 0.712, -0.09 + j * 0.062, (i + j) % 3 ? '#9a4a2c' : '#c46a3a');
    }
    return k;
  },
  'bm-cooler': () => new Kit().box(0.56, 0.32, 0.4, 0, 0.16, 0, WHITE).box(0.6, 0.08, 0.44, 0, 0.36, 0, '#fbfaf5').block(0.3, 0.12, 0.006, 0, 0.17, 0.201, SKY).block(0.2, 0.03, 0.004, 0, 0.17, 0.206, BLUE),
  'bm-rack': () => {
    const k = new Kit();
    for (const y of [0.1, 0.5, 0.9, 1.3]) {
      k.box(0.96, 0.02, 0.34, 0, y - 0.01, 0, BAMBOO);
      for (const z of [-0.17, 0.17]) k.tube(0.015, 0.015, 1, 0, y - 0.015, z, '#b98f4a', 'x');
    }
    for (const x of [-0.48, 0.48]) for (const z of [-0.17, 0.17]) k.tube(0.019, 0.019, 1.6, x, 0.8, z, '#c79f56');
    return k.rod([-0.48, 0.12, -0.17], [0.48, 1.28, -0.17], 0.009, '#b98f4a').rod([0.48, 0.12, -0.17], [-0.48, 1.28, -0.17], 0.009, '#b98f4a');
  },
  'bm-table': () => legs(new Kit(), 0.86, 0.5, 0.66, 0.05, WOOD_D).box(0.9, 0.04, 0.55, 0, 0.68, 0, WOOD).block(0.86, 0.004, 0.51, 0, 0.7, 0, '#e8d9b8').block(0.86, 0.005, 0.05, 0, 0.701, 0.12, RED).block(0.86, 0.005, 0.05, 0, 0.701, -0.12, RED),
  'bm-bench': () => legs(new Kit(), 0.92, 0.24, 0.4, 0.045, WOOD_D).box(1, 0.04, 0.28, 0, 0.42, 0, WOOD).box(0.84, 0.03, 0.03, 0, 0.2, 0, WOOD_D),
  'bm-basket': () => {
    const k = new Kit().tube(0.17, 0.14, 0.13, 0, 0.065, 0, BAMBOO).add(flatRing(0.17, 0.01), 0, 0.13, 0, WOOD).add(flatRing(0.158, 0.006), 0, 0.07, 0, WOOD);
    for (let i = 0; i < 9; i++) k.add(new THREE.CapsuleGeometry(0.036, 0.13, 3, 8).rotateX(0.35 * Math.sin(i * 2.4)).rotateZ(-0.35 * Math.cos(i * 2.4)), Math.cos(i * 2.4) * 0.085, 0.2 + (i % 3) * 0.012, Math.sin(i * 2.4) * 0.085, i % 3 ? BREAD : '#c98238');
    return k;
  },
  'bm-loaf': () => {
    const k = new Kit().block(0.3, 0.004, 0.15, 0, 0.002, 0, '#e9e4d6').add(new THREE.CapsuleGeometry(0.04, 0.17, 5, 12).rotateZ(Math.PI / 2).scale(1, 0.85, 1), 0, 0.038, -0.01, BREAD).add(new THREE.CapsuleGeometry(0.034, 0.16, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.6, 1), 0, 0.052, 0.018, '#e7b878');
    for (let i = 0; i < 7; i++) k.block(0.028, 0.014, 0.03, -0.09 + i * 0.03, 0.05, 0.042, [GREEN, '#a8432f', '#f0a04a', WHITE][i % 4]!);
    return k;
  },
  'bm-trays': () => {
    const k = new Kit().box(0.4, 0.05, 0.24, 0, 0.025, 0, STEEL);
    [['#a5604a', -0.13], ['#e7b9a5', 0], ['#f0a04a', 0.13]].forEach(([c, x]) => {
      for (let i = 0; i < 6; i++) k.block(0.1, 0.012, 0.045, x as number, 0.052 + (i % 2) * 0.006, -0.09 + i * 0.036, c as string);
    });
    return k;
  },
  'bm-oplah': () => new Kit().tube(0.11, 0.09, 0.03, -0.06, 0.015, 0, INK).add(new THREE.SphereGeometry(0.07, 12, 6).scale(1.1, 0.12, 0.9), -0.075, 0.034, 0.015, WHITE).add(new THREE.SphereGeometry(0.05, 12, 6).scale(1, 0.14, 1), -0.02, 0.035, -0.035, WHITE).ball(0.02, -0.08, 0.042, 0.02, '#f5a623', 0.7, 9).ball(0.018, -0.02, 0.042, -0.035, '#f5a623', 0.7, 9).rod([0.04, 0.024, 0], [0.17, 0.04, 0], 0.012, WOOD_D),
  'bm-chili': () => new Kit().tube(0.03, 0.032, 0.13, -0.04, 0.065, 0, RED).tube(0.012, 0.028, 0.03, -0.04, 0.145, 0, RED).tube(0.005, 0.014, 0.045, -0.04, 0.182, 0, GREEN).block(0.04, 0.05, 0.004, -0.04, 0.07, 0.031, WHITE).tube(0.03, 0.032, 0.11, 0.04, 0.055, 0.01, '#3a2018').tube(0.014, 0.016, 0.03, 0.04, 0.125, 0.01, YELLOW),
  'bm-sign': () => board(1.5, 0.46, RED, YELLOW).text('BÁNH MÌ', 0, -0.13, 0.042, 0.22, YELLOW),
  'bm-lantern': () => {
    const k = new Kit().rod([0, 0.3, 0], [0, 0.3, 0.17], 0.01, GU).rod([0, 0.3, 0.17], [0, 0.2, 0.17], 0.004, INK).ball(0.15, 0, 0.05, 0.17, '#f0a83a', 0.92, 18).tube(0.05, 0.05, 0.02, 0, 0.19, 0.17, GU).tube(0.05, 0.05, 0.02, 0, -0.09, 0.17, GU);
    around(10, (c, s) => k.path([[c * 0.045, 0.185, 0.17 + s * 0.045], [c * 0.13, 0.12, 0.17 + s * 0.13], [c * 0.152, 0.05, 0.17 + s * 0.152], [c * 0.13, -0.02, 0.17 + s * 0.13], [c * 0.045, -0.085, 0.17 + s * 0.045]], 0.0035, GU));
    for (let i = -2; i <= 2; i++) k.rod([i * 0.006, -0.1, 0.17], [i * 0.01, -0.26, 0.17], 0.004, RED);
    return k;
  },

  // ---- Barber ----
  'h-chair': () => {
    const k = new Kit().tube(0.26, 0.28, 0.04, 0, 0.02, 0, STEEL).tube(0.05, 0.06, 0.34, 0, 0.2, 0, STEEL_D).box(0.54, 0.13, 0.52, 0, 0.45, 0.02, DEEP).box(0.52, 0.56, 0.11, 0, 0.78, -0.25, DEEP, -0.14).box(0.3, 0.16, 0.09, 0, 1.14, -0.31, DEEP, -0.14).box(0.36, 0.03, 0.2, 0, 0.15, 0.4, STEEL, 0.3).rod([-0.12, 0.38, 0.24], [-0.12, 0.16, 0.38], 0.014, STEEL).rod([0.12, 0.38, 0.24], [0.12, 0.16, 0.38], 0.014, STEEL);
    for (const x of [-0.3, 0.3]) k.box(0.08, 0.05, 0.42, x, 0.68, 0, INK).rod([x, 0.66, 0.14], [x, 0.46, 0.14], 0.016, STEEL).rod([x, 0.66, -0.14], [x, 0.46, -0.14], 0.016, STEEL);
    return k;
  },
  'h-mirror': () => new Kit().box(1, 0.9, 0.025, 0, 0.06, 0.0125, WOOD).block(0.92, 0.82, 0.006, 0, 0.06, 0.027, '#cfe0e4').block(0.4, 0.012, 0.003, -0.12, 0.28, 0.032, WHITE).block(0.24, 0.012, 0.003, -0.16, 0.24, 0.032, WHITE).box(1, 0.03, 0.15, 0, -0.42, 0.075, WOOD).tube(0.022, 0.022, 0.09, -0.36, -0.36, 0.08, BLUE).tube(0.02, 0.02, 0.07, -0.3, -0.37, 0.08, GREEN).tube(0.026, 0.026, 0.06, 0.34, -0.375, 0.08, WHITE),
  'h-cabinet': () => {
    const k = legs(new Kit(), 0.96, 0.38, 0.12, 0.05, WOOD_D).box(1, 0.68, 0.42, 0, 0.46, 0, '#7fb0a8').box(1.04, 0.04, 0.45, 0, 0.82, 0, WHITE);
    for (const x of [-0.245, 0.245]) {
      k.block(0.45, 0.4, 0.012, x, 0.34, 0.213, '#6a9c94').block(0.45, 0.17, 0.012, x, 0.68, 0.213, '#6a9c94').box(0.12, 0.02, 0.02, x, 0.68, 0.225, STEEL).box(0.02, 0.12, 0.02, x * 0.25, 0.36, 0.225, STEEL);
    }
    return k;
  },
  'h-pole': () => {
    const k = new Kit().box(0.06, 0.6, 0.03, 0, 0, 0.015, STEEL).tube(0.055, 0.055, 0.42, 0, 0, 0.09, WHITE).ball(0.07, 0, 0.26, 0.09, STEEL, 0.8, 12).ball(0.07, 0, -0.26, 0.09, STEEL, 0.8, 12);
    for (let s = 0; s < 2; s++) {
      const pts: P3[] = [];
      for (let i = 0; i <= 16; i++) pts.push([Math.cos(i * 0.55 + s * Math.PI) * 0.052, -0.2 + i * 0.025, 0.09 + Math.sin(i * 0.55 + s * Math.PI) * 0.052]);
      k.path(pts, 0.013, s ? BLUE : RED);
    }
    return k;
  },
  'h-bench': () => {
    const k = new Kit().box(1.5, 0.04, 0.05, 0, 0.36, -0.05, STEEL_D);
    for (const x of [-0.6, 0.6]) k.rod([x, 0.36, -0.05], [x, 0.012, 0.2], 0.018, STEEL).rod([x, 0.36, -0.05], [x, 0.012, -0.24], 0.018, STEEL);
    [BLUE, WHITE, BLUE].forEach((c, i) => k.box(0.46, 0.04, 0.42, -0.5 + i * 0.5, 0.41, 0.02, c).box(0.46, 0.4, 0.04, -0.5 + i * 0.5, 0.63, -0.2, c, -0.15));
    return k;
  },
  'h-basin': () => new Kit().tube(0.09, 0.13, 0.6, 0, 0.3, -0.03, WHITE).add(new THREE.CylinderGeometry(0.24, 0.12, 0.2, 24).scale(1.05, 1, 0.9), 0, 0.68, 0, WHITE).add(new THREE.CylinderGeometry(0.2, 0.2, 0.006, 24).scale(1.05, 1, 0.9), 0, 0.782, 0, '#a9c8d0').path([[0, 0.78, -0.2], [0, 0.95, -0.2], [0, 0.97, -0.08], [0, 0.93, -0.06]], 0.013, STEEL).ball(0.022, 0.07, 0.8, -0.19, RED, 1, 8).ball(0.022, -0.07, 0.8, -0.19, BLUE, 1, 8),
  'h-fan': () => {
    const k = new Kit().tube(0.18, 0.2, 0.04, 0, 0.02, 0, '#4f9c9c').tube(0.016, 0.02, 0.96, 0, 0.5, 0, STEEL).ball(0.07, 0, 1.08, -0.05, '#4f9c9c', 1, 12);
    for (const [r, z] of [[0.2, 0.03], [0.2, -0.01], [0.13, 0.07], [0.06, 0.08]] as const) k.ring(r, 0.005, 0, 1.08, z, STEEL);
    around(14, (c, s) => k.rod([0, 1.08, 0.085], [c * 0.2, 1.08 + s * 0.2, 0.03], 0.0025, STEEL));
    around(4, (c, s) => k.add(new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.6, 0.12).rotateZ(Math.atan2(s, c)), c * 0.09, 1.08 + s * 0.09, 0.025, '#9fd0cf'));
    return k.tube(0.028, 0.028, 0.02, 0, 1.08, 0.085, WHITE, 'z');
  },
  'h-towels': () => {
    const k = new Kit().tube(0.01, 0.01, 0.7, 0, 0.22, 0.05, STEEL, 'x');
    for (const x of [-0.33, 0.33]) k.rod([x, 0.22, 0], [x, 0.22, 0.05], 0.01, STEEL);
    [PINK, SKY, WHITE].forEach((c, i) => k.box(0.19, 0.4 - (i % 2) * 0.06, 0.03, -0.22 + i * 0.22, 0.03 + (i % 2) * 0.03, 0.05, c).block(0.192, 0.025, 0.034, -0.22 + i * 0.22, -0.09 + (i % 2) * 0.06, 0.05, i === 2 ? RED : WHITE));
    return k;
  },
  'h-poster': () => {
    const k = board(0.7, 0.55, WHITE, INK);
    for (let i = 0; i < 6; i++) {
      const [x, y] = [-0.21 + (i % 3) * 0.21, i < 3 ? 0.11 : -0.13];
      k.block(0.18, 0.21, 0.002, x, y, 0.038, i % 2 ? '#dbe9ee' : '#f3dfc6').tube(0.045, 0.045, 0.006, x, y - 0.015, 0.041, '#e9b992', 'z').block(0.09, 0.035 + (i % 3) * 0.01, 0.01, x, y + 0.032, 0.044, i % 3 === 1 ? '#6b412a' : INK).block(0.03, 0.05, 0.008, x + (i % 2 ? 0.035 : -0.035), y + 0.05, 0.044, i % 3 === 1 ? '#6b412a' : INK);
    }
    return k;
  },
  'h-tools': () => new Kit().box(0.3, 0.02, 0.18, 0, 0.01, 0, STEEL).block(0.17, 0.008, 0.025, -0.05, 0.026, 0.05, INK).block(0.17, 0.008, 0.012, -0.05, 0.026, 0.028, '#5d6266').rod([-0.12, 0.028, -0.05], [0.04, 0.028, -0.01], 0.005, '#d5dcde').rod([-0.12, 0.028, -0.01], [0.04, 0.028, -0.05], 0.005, '#d5dcde').add(flatRing(0.018, 0.005), 0.06, 0.028, -0.002, RED).add(flatRing(0.018, 0.005), 0.06, 0.028, -0.058, RED).box(0.03, 0.02, 0.12, 0.12, 0.032, 0, GU_L),
  'h-clipper': () => new Kit().box(0.17, 0.045, 0.055, -0.01, 0.024, 0, INK).box(0.05, 0.05, 0.06, 0.08, 0.026, 0, STEEL).block(0.02, 0.01, 0.065, 0.11, 0.045, 0, '#d5dcde').block(0.05, 0.006, 0.02, -0.02, 0.049, 0, RED),
  'h-spray': () => new Kit().tube(0.035, 0.042, 0.14, 0, 0.07, 0, SKY).tube(0.015, 0.03, 0.04, 0, 0.16, 0, SKY).box(0.09, 0.03, 0.03, -0.015, 0.195, 0, WHITE).rod([-0.03, 0.18, 0], [-0.05, 0.13, 0], 0.007, WHITE),
  'h-talc': () => new Kit().tube(0.04, 0.04, 0.07, -0.05, 0.035, 0, PINK).tube(0.041, 0.041, 0.015, -0.05, 0.075, 0, WHITE).tube(0.018, 0.022, 0.06, 0.05, 0.03, 0, GU_L).ball(0.032, 0.05, 0.09, 0, WHITE, 1.3, 10),
  'h-sign': () => board(1.4, 0.44, WHITE, BLUE).text('HỚT TÓC', 0.06, -0.12, 0.042, 0.19, BLUE).block(0.04, 0.3, 0.012, -0.62, 0, 0.042, RED).block(0.04, 0.3, 0.012, 0.66, 0, 0.042, RED),

  // ---- Tết ----
  'e-mai': () => blossom('#c9a25c', '#6d4a34', [YELLOW, '#ffd95a', YELLOW], LEAF2),
  'e-dao': () => blossom(BLUE, '#5a3a30', [PINK, '#f2a9b8', '#d8607e'], LEAF),
  'e-quat': () => {
    const k = new Kit().tube(0.23, 0.17, 0.3, 0, 0.15, 0, RED).add(flatRing(0.225, 0.02), 0, 0.29, 0, GOLD).tube(0.2, 0.2, 0.01, 0, 0.3, 0, SOIL).tube(0.02, 0.025, 0.2, 0, 0.38, 0, '#6d4a34').add(new THREE.ConeGeometry(0.28, 0.78, 14), 0, 0.8, 0, '#3f7a45');
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const r = 0.285 * (1 - t) + 0.015;
      const [x, z] = [Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r];
      k.add(new THREE.IcosahedronGeometry(0.05, 0).scale(1, 0.7, 1), x * 0.95, 0.45 + t * 0.7, z * 0.95, i % 2 ? LEAF : '#4d8a4c');
      if (i % 5 !== 0) k.ball(0.024, Math.cos(i * 2.4 + 0.5) * (r + 0.02), 0.44 + t * 0.7, Math.sin(i * 2.4 + 0.5) * (r + 0.02), '#f08a24', 1, 7);
    }
    return k;
  },
  'e-altar': () => {
    const k = new Kit().box(1.5, 0.05, 0.5, 0, 1.025, 0, GU_L).box(1.4, 0.16, 0.44, 0, 0.92, 0, GU).box(1.36, 0.05, 0.4, 0, 0.14, 0, GU);
    for (const x of [-0.66, 0.66]) for (const z of [-0.18, 0.18]) k.box(0.08, 1, 0.08, x, 0.5, z, GU);
    for (let i = 0; i < 5; i++) k.block(0.22, 0.09, 0.012, -0.5 + i * 0.25, 0.92, 0.222, GOLD).block(0.18, 0.05, 0.012, -0.5 + i * 0.25, 0.92, 0.226, i % 2 ? GU_L : DEEP);
    return k.box(0.5, 0.004, 0.52, 0, 1.052, 0, RED).box(0.5, 0.2, 0.008, 0, 0.95, 0.258, RED).block(0.44, 0.02, 0.006, 0, 0.87, 0.264, GOLD);
  },
  'e-bench': () => {
    const k = legs(new Kit(), 1.86, 0.6, 0.4, 0.08, GU).box(1.9, 0.06, 0.64, 0, 0.41, 0, GU_L).box(1.9, 0.07, 0.05, 0, 1, -0.29, GU);
    for (const x of [-0.92, -0.31, 0.31, 0.92]) k.box(0.05, 0.6, 0.05, x, 0.72, -0.29, GU);
    for (const x of [-0.615, 0, 0.615]) k.box(0.4, 0.42, 0.02, x, 0.7, -0.29, GU_L).tube(0.1, 0.1, 0.012, x, 0.72, -0.275, '#e9e2d4', 'z').ring(0.1, 0.01, x, 0.72, -0.27, GOLD);
    for (const x of [-0.92, 0.92]) k.box(0.05, 0.05, 0.6, x, 0.68, 0, GU).box(0.05, 0.26, 0.05, x, 0.55, 0.26, GU);
    return k.box(1.7, 0.04, 0.52, 0, 0.455, 0.02, DEEP);
  },
  'e-table': () => legs(new Kit(), 1.04, 0.56, 0.42, 0.07, GU).box(1.1, 0.05, 0.62, 0, 0.445, 0, GU_L).box(1, 0.08, 0.5, 0, 0.38, 0, GU).block(0.9, 0.004, 0.42, 0, 0.471, 0, '#8a5638'),
  'e-cabinet': () => {
    const k = legs(new Kit(), 1.26, 0.38, 0.14, 0.06, GU).box(1.3, 0.9, 0.4, 0, 0.59, 0, GU).box(1.36, 0.05, 0.44, 0, 1.065, 0, GU_L).block(0.56, 0.7, 0.012, 0, 0.6, 0.202, GLASS);
    for (const x of [-0.46, 0.46]) k.box(0.32, 0.76, 0.015, x, 0.6, 0.202, GU_L).add(new THREE.TorusGeometry(0.09, 0.01, 6, 20), x, 0.68, 0.212, GOLD).block(0.18, 0.012, 0.006, x, 0.42, 0.212, GOLD);
    k.block(0.56, 0.02, 0.02, 0, 0.6, 0.21, GU).block(0.02, 0.7, 0.02, 0, 0.6, 0.21, GU);
    for (let i = 0; i < 6; i++) k.tube(0.035, 0.028, 0.06, -0.22 + (i % 3) * 0.09 + (i % 3 > 1 ? 0.18 : 0), i < 3 ? 0.31 : 0.65, 0.205, i % 2 ? BLUE : WHITE);
    return k;
  },
  'e-mat': () => {
    const k = new Kit().box(1.8, 0.014, 1.2, 0, 0.007, 0, '#ecd9a0');
    for (const z of [-0.52, 0.52]) k.block(1.76, 0.004, 0.08, 0, 0.0155, z, RED).block(1.76, 0.005, 0.02, 0, 0.0155, z * 0.86, GREEN);
    k.tube(0.24, 0.24, 0.003, 0, 0.0155, 0, RED).tube(0.19, 0.19, 0.003, 0, 0.0165, 0, '#ecd9a0').tube(0.1, 0.1, 0.003, 0, 0.0175, 0, RED);
    for (const x of [-0.6, 0.6]) k.tube(0.12, 0.12, 0.003, x, 0.0155, 0, GREEN).tube(0.07, 0.07, 0.003, x, 0.0165, 0, PINK);
    return k;
  },
  'e-chung': () => {
    const k = new Kit();
    for (const [x, y, z] of [[-0.085, 0, 0], [0.085, 0, 0], [0, 1, 0]] as const) k.box(0.15, 0.06, 0.15, x, 0.03 + y * 0.062, z, '#4f7a3c').block(0.154, 0.062, 0.008, x, 0.03 + y * 0.062, z, RED).block(0.008, 0.062, 0.154, x, 0.03 + y * 0.062, z, RED);
    return k;
  },
  'e-tetcake': () => {
    const k = new Kit();
    for (const [y, z] of [[0.036, -0.038], [0.036, 0.038]] as const) {
      k.add(new THREE.CapsuleGeometry(0.036, 0.18, 5, 12).rotateZ(Math.PI / 2), 0, y, z, z < 0 ? '#4f7a3c' : '#5f8a48');
      for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(0.0365, 0.003, 5, 16).rotateY(Math.PI / 2), -0.08 + i * 0.04, y, z, STRAW);
    }
    return k;
  },
  'e-fruit': () => {
    const k = new Kit().tube(0.07, 0.09, 0.05, 0, 0.025, 0, WHITE).tube(0.18, 0.08, 0.04, 0, 0.07, 0, WHITE).add(flatRing(0.18, 0.006), 0, 0.09, 0, BLUE);
    for (let i = 0; i < 9; i++) k.add(new THREE.CapsuleGeometry(0.018, 0.12, 3, 8).rotateX(-0.6).rotateY(i * 0.32 - 1.28), Math.sin(i * 0.32 - 1.28) * 0.09, 0.15 + (i % 2) * 0.03, -0.03 - Math.cos(i * 0.32 - 1.28) * 0.03, i % 3 ? '#8fae48' : '#a9bf54');
    k.ball(0.075, 0, 0.2, 0.02, '#c9cf5a', 1.05, 14).ball(0.042, -0.1, 0.125, 0.07, '#f08a24', 1, 10).ball(0.042, 0.1, 0.125, 0.07, RED, 1, 10).ball(0.04, 0, 0.12, 0.12, '#f08a24', 1, 10).ball(0.036, 0.07, 0.19, 0.06, '#c23a56', 1, 10).ball(0.036, -0.065, 0.19, 0.07, YELLOW, 1, 10);
    return k.rod([0, 0.27, 0.02], [0.01, 0.31, 0.02], 0.005, LEAF).block(0.05, 0.05, 0.003, 0, 0.2, 0.098, RED);
  },
  'e-candy': () => {
    const k = new Kit().tube(0.15, 0.15, 0.05, 0, 0.025, 0, DEEP).add(flatRing(0.148, 0.007), 0, 0.05, 0, GOLD).tube(0.035, 0.035, 0.012, 0, 0.055, 0, GOLD);
    for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(0.1, 0.012, 0.006).rotateY((-i * Math.PI) / 3), Math.cos((i * Math.PI) / 3) * 0.09, 0.053, Math.sin((i * Math.PI) / 3) * 0.09, GOLD);
    for (let i = 0; i < 24; i++) k.add(new THREE.IcosahedronGeometry(0.014, 0), Math.cos((((i >> 2) + 0.5) * Math.PI) / 3 + ((i & 1) - 0.5) * 0.35) * (0.075 + (i & 2) * 0.02), 0.058, Math.sin((((i >> 2) + 0.5) * Math.PI) / 3 + ((i & 1) - 0.5) * 0.35) * (0.075 + (i & 2) * 0.02), [WHITE, '#f08a24', LEAF2, PINK, YELLOW, '#9a653c'][i >> 2]!);
    return k;
  },
  'e-lixi': () => {
    const k = new Kit();
    for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.09, 0.005, 0.15).rotateY(i * 0.32 - 0.48), -0.05 + i * 0.033, 0.004 + i * 0.006, 0, i % 2 ? DEEP : RED).add(new THREE.CylinderGeometry(0.02, 0.02, 0.003, 12), -0.05 + i * 0.033, 0.008 + i * 0.006, 0, GOLD);
    return k;
  },
  'e-incense': () => {
    const k = new Kit().tube(0.075, 0.05, 0.09, 0, 0.065, 0, WHITE).tube(0.055, 0.06, 0.02, 0, 0.01, 0, BLUE).add(flatRing(0.076, 0.006), 0, 0.11, 0, BLUE).add(flatRing(0.068, 0.004), 0, 0.065, 0, BLUE).tube(0.068, 0.068, 0.006, 0, 0.108, 0, '#cfc4ae');
    for (const [x, z] of [[-0.018, 0], [0.018, 0], [0, 0.015]] as const) k.rod([x, 0.1, z], [x * 1.8, 0.29, z], 0.0025, '#c98f4a').ball(0.005, x * 1.8, 0.292, z, '#f0502a', 1, 6);
    return k;
  },
  'e-lion': () => {
    const k = new Kit().ball(0.18, 0, 0.19, 0, RED, 0.95, 18).box(0.3, 0.05, 0.2, 0, 0.09, 0.1, WHITE).box(0.26, 0.04, 0.17, 0, 0.08, 0.13, INK).box(0.3, 0.05, 0.22, 0, 0.03, 0.09, YELLOW).ball(0.035, 0, 0.19, 0.18, GREEN, 0.9, 10).add(new THREE.ConeGeometry(0.035, 0.13, 10), 0, 0.4, 0, GOLD);
    for (const x of [-0.085, 0.085]) k.ball(0.052, x, 0.25, 0.135, WHITE, 1, 12).ball(0.026, x, 0.25, 0.177, INK, 1, 8).add(new THREE.TorusGeometry(0.056, 0.014, 6, 16).rotateX(-0.2), x, 0.25, 0.14, YELLOW).ball(0.05, x * 2.1, 0.3, -0.01, YELLOW, 0.8, 10).ball(0.026, x * 0.5, 0.34, 0.09, GREEN, 1, 8);
    around(14, (c, s) => k.ball(0.026, c * 0.18, 0.13 + Math.abs(s) * 0.02, s * 0.17 - 0.02, WHITE, 0.8, 7));
    return k;
  },
  'e-pot': () => {
    const k = new Kit();
    around(3, (c, s) => k.box(0.12, 0.14, 0.12, c * 0.2, 0.07, s * 0.2, CLAY), Math.PI / 6);
    for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 8).rotateX(Math.PI / 2).rotateY(i * 0.8), 0, 0.035 + i * 0.012, 0.02, i % 2 ? WOOD : WOOD_D);
    for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.04, 0.13, 7), Math.cos(i * 2.4) * 0.09, 0.11, Math.sin(i * 2.4) * 0.09, i % 2 ? '#f7b538' : '#f0702a');
    k.tube(0.24, 0.24, 0.36, 0, 0.34, 0, STEEL_D).add(flatRing(0.24, 0.014), 0, 0.52, 0, STEEL).tube(0.22, 0.22, 0.01, 0, 0.515, 0, '#6f8f5a');
    for (const [x, z, t] of [[-0.09, 0.05, 0.3], [0.08, 0.06, -0.2], [0, -0.09, 0.8]] as const) k.add(new THREE.BoxGeometry(0.13, 0.05, 0.13).rotateY(t), x, 0.53, z, '#4f7a3c');
    return k;
  },
  'e-couplet': () => {
    const k = new Kit();
    for (const x of [-0.2, 0.2]) {
      k.block(0.2, 1.1, 0.01, x, 0, 0.01, RED).tube(0.012, 0.012, 0.24, x, 0.55, 0.014, GOLD, 'x').tube(0.012, 0.012, 0.24, x, -0.55, 0.014, GOLD, 'x');
      for (let i = 0; i < 4; i++) {
        const y = 0.36 - i * 0.24;
        k.block(0.13, 0.13, 0.004, x, y, 0.017, DEEP).block(0.09, 0.014, 0.005, x, y + 0.035, 0.02, GOLD).block(0.014, 0.09, 0.005, x + (i % 2 ? 0.02 : -0.02), y, 0.02, GOLD).block(0.07, 0.014, 0.005, x, y - 0.03 + (i % 3) * 0.012, 0.02, GOLD);
      }
    }
    return k;
  },
  'e-lantern': () => {
    const k = new Kit().rod([0, 0.34, 0], [0, 0.34, 0.18], 0.01, GOLD).rod([0, 0.34, 0.18], [0, 0.2, 0.18], 0.004, GOLD).ball(0.16, 0, 0.06, 0.18, RED, 0.82, 18).tube(0.065, 0.065, 0.025, 0, 0.195, 0.18, GOLD).tube(0.065, 0.065, 0.025, 0, -0.075, 0.18, GOLD);
    around(12, (c, s) => k.path([[c * 0.06, 0.185, 0.18 + s * 0.06], [c * 0.145, 0.12, 0.18 + s * 0.145], [c * 0.162, 0.06, 0.18 + s * 0.162], [c * 0.145, 0, 0.18 + s * 0.145], [c * 0.06, -0.065, 0.18 + s * 0.06]], 0.0035, DEEP));
    for (let i = -3; i <= 3; i++) k.rod([i * 0.008, -0.085, 0.18], [i * 0.012, -0.28, 0.18], 0.004, YELLOW);
    return k;
  },
  'e-dongho': () => {
    // Folk print: a sow with the two swirls, on dó paper.
    const k = board(0.62, 0.48, '#f0e0b8', GU).add(new THREE.SphereGeometry(0.13, 16, 10).scale(1.35, 0.85, 0.06), -0.02, 0, 0.038, '#d9604a').add(new THREE.SphereGeometry(0.075, 12, 8).scale(1.1, 0.95, 0.08), -0.19, 0.01, 0.04, '#d9604a').tube(0.024, 0.024, 0.006, -0.26, -0.005, 0.044, '#f0a48a', 'z').ball(0.008, -0.2, 0.035, 0.047, INK, 1, 6).add(new THREE.ConeGeometry(0.03, 0.06, 5).scale(1, 1, 0.2), -0.15, 0.085, 0.042, '#b8432f');
    for (const x of [-0.12, -0.06, 0.05, 0.11]) k.block(0.028, 0.08, 0.008, x, -0.12, 0.04, '#d9604a');
    for (const x of [-0.05, 0.08]) k.tube(0.05, 0.05, 0.006, x, 0.01, 0.046, YELLOW, 'z').add(new THREE.TorusGeometry(0.026, 0.006, 5, 12, 4.4), x, 0.01, 0.05, GREEN);
    return k.block(0.46, 0.012, 0.004, 0, -0.166, 0.039, GREEN).add(new THREE.TorusGeometry(0.03, 0.006, 5, 12, 4), 0.18, 0.05, 0.042, '#b8432f').block(0.1, 0.02, 0.004, 0.17, 0.17, 0.039, RED);
  },

  // ---- Rare ----
  'x-star': () => {
    const k = new Kit();
    const pt = (i: number, r: number): P3 => [Math.sin((i * Math.PI) / 5) * r, Math.cos((i * Math.PI) / 5) * r, 0.03];
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const [x, y] = pt(i, i % 2 ? 0.115 : 0.28);
      if (i) star.lineTo(x, y);
      else star.moveTo(x, y);
    }
    k.add(new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: false }), 0, 0, 0.01, RED).ring(0.29, 0.008, 0, 0, 0.03, BAMBOO).tube(0.075, 0.075, 0.012, 0, 0, 0.055, YELLOW, 'z');
    for (let i = 0; i < 10; i++) k.rod(pt(i, i % 2 ? 0.115 : 0.285), pt(i + 1, i % 2 ? 0.285 : 0.115), 0.007, YELLOW);
    for (let i = 0; i < 5; i++) k.rod(pt(i * 2, 0.29), [pt(i * 2, 0.34)[0], pt(i * 2, 0.34)[1], 0.03], 0.01, i % 2 ? GREEN : PINK);
    return k;
  },
  'x-puppet': () => new Kit().box(0.28, 0.03, 0.2, 0, 0.015, 0, GU).box(0.26, 0.006, 0.18, 0, 0.032, 0, '#5fa8a8').tube(0.05, 0.085, 0.16, 0, 0.11, 0, RED).tube(0.052, 0.056, 0.02, 0, 0.15, 0, GOLD).ball(0.05, 0, 0.23, 0, '#f0c49a', 1.05, 12).ball(0.054, 0, 0.245, -0.012, INK, 0.9, 12).ball(0.026, 0, 0.3, -0.01, INK, 1, 8).ball(0.006, -0.018, 0.235, 0.047, INK, 1, 6).ball(0.006, 0.018, 0.235, 0.047, INK, 1, 6).block(0.022, 0.005, 0.004, 0, 0.21, 0.047, RED).rod([-0.05, 0.17, 0], [-0.12, 0.13, 0.05], 0.018, RED).rod([0.05, 0.17, 0], [0.12, 0.2, 0.05], 0.018, RED).ball(0.016, -0.125, 0.128, 0.053, '#f0c49a', 1, 8).ball(0.016, 0.125, 0.205, 0.053, '#f0c49a', 1, 8).tube(0.05, 0.05, 0.004, 0.125, 0.25, 0.055, PINK, 'z'),
  'x-drum': () => {
    const k = new Kit();
    for (const s of [-1, 1]) k.rod([s * 0.32, 0.02, -0.24], [s * 0.32, 0.86, 0.16], 0.026, GU).rod([s * 0.32, 0.02, 0.24], [s * 0.32, 0.86, -0.16], 0.026, GU);
    k.rod([-0.32, 0.44, 0], [0.32, 0.44, 0], 0.022, GU).add(new THREE.SphereGeometry(0.35, 22, 12, 0, Math.PI * 2, 0.75, Math.PI - 1.5).rotateX(Math.PI / 2).scale(0.82, 0.82, 0.95), 0, 0.8, 0, RED).tube(0.2, 0.2, 0.5, 0, 0.8, 0, '#efe0bd', 'z').ring(0.2, 0.018, 0, 0.8, 0.245, GOLD).ring(0.2, 0.018, 0, 0.8, -0.245, GOLD);
    around(16, (c, s) => k.ball(0.01, c * 0.225, 0.8 + s * 0.225, 0.225, GOLD, 1, 6));
    return k.rod([0.05, 0.83, 0.27], [0.27, 1.05, 0.22], 0.012, WOOD).ball(0.026, 0.05, 0.83, 0.27, WHITE, 1, 8);
  },
  'x-cyclo': () => {
    const k = new Kit();
    for (const [x, z] of [[-0.42, 0.42], [0.42, 0.42], [0, -0.62]] as const) {
      k.add(new THREE.TorusGeometry(0.26, 0.022, 6, 24).rotateY(Math.PI / 2), x, 0.282, z, INK).tube(0.035, 0.035, 0.08, x, 0.282, z, STEEL, 'x');
      around(8, (c, s) => k.rod([x, 0.282, z], [x, 0.282 + c * 0.25, z + s * 0.25], 0.004, STEEL));
    }
    k.rod([-0.42, 0.282, 0.42], [0.42, 0.282, 0.42], 0.018, STEEL_D).box(0.66, 0.06, 0.56, 0, 0.46, 0.38, BLUE).box(0.6, 0.09, 0.5, 0, 0.52, 0.38, RED).box(0.62, 0.46, 0.07, 0, 0.76, 0.1, RED, -0.15).box(0.5, 0.03, 0.26, 0, 0.2, 0.78, WOOD);
    for (const x of [-0.34, 0.34]) k.box(0.04, 0.3, 0.52, x, 0.62, 0.36, BLUE).box(0.06, 0.03, 0.52, x, 0.78, 0.36, STEEL).rod([x, 0.46, 0.6], [x * 0.7, 0.2, 0.72], 0.014, STEEL_D).rod([x * 0.95, 0.95, 0.06], [x * 0.95, 1.36, 0.0], 0.012, STEEL);
    k.add(new THREE.CylinderGeometry(0.46, 0.46, 0.68, 14, 1, false, -0.35, 1.5).rotateZ(Math.PI / 2).rotateX(-0.3), 0, 0.98, 0.18, '#3d7f73').rod([0, 0.46, 0.1], [0, 0.4, -0.3], 0.024, STEEL_D).rod([0, 0.4, -0.3], [0, 0.282, -0.62], 0.02, STEEL_D).rod([0, 0.4, -0.3], [0, 0.94, -0.48], 0.02, STEEL_D).box(0.18, 0.06, 0.26, 0, 0.97, -0.5, INK).rod([0, 0.282, -0.62], [0, 0.8, -0.44], 0.014, STEEL_D).rod([-0.3, 1.02, 0.02], [0.3, 1.02, 0.02], 0.014, STEEL).tube(0.07, 0.07, 0.02, 0, 0.36, -0.3, STEEL, 'x').rod([-0.12, 0.28, -0.3], [0.12, 0.44, -0.3], 0.01, INK);
    return k;
  },
};
