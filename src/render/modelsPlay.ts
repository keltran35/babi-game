import * as THREE from 'three';
import { Kit, inside, legs } from './kit';

/** For fun: children, pets, pictures, music and parties. Same conventions as models.ts; itemGeometry centres them. */

type P3 = [number, number, number];
const around = (n: number, f: (cos: number, sin: number, i: number) => void, turn = 0) => {
  for (let i = 0; i < n; i++) f(Math.cos((i / n) * Math.PI * 2 + turn), Math.sin((i / n) * Math.PI * 2 + turn), i);
};
const hoop = (r: number, t: number) => new THREE.TorusGeometry(r, t, 6, 24).rotateX(Math.PI / 2);
const slab = (r: number, h: number, seg = 32) => new THREE.CylinderGeometry(r, r, h, seg);
const cone = (r: number, h: number, seg = 12) => new THREE.ConeGeometry(r, h, seg);
const disk = (r: number, seg = 24) => new THREE.CircleGeometry(r, seg);
const ovoid = (x: number, y: number, z: number) => new THREE.SphereGeometry(1, 14, 10).scale(x, y, z);

const WOOD = '#b07a4b';
const OAK = '#d9b988';
const DARK = '#6b4530';
const WHITE = '#f6f1e6';
const CREAM = '#efe2c8';
const INK = '#2d2f33';
const METAL = '#a9b1b4';
const BRASS = '#cda253';
const LEAF = '#5f8a55';
const LEAF2 = '#8bb06f';
const DEEP = '#2f5d47';
const RED = '#cf4f3f';
const PINK = '#eba9a6';
const ROSE = '#d9788a';
const YELLOW = '#efbf55';
const BLUE = '#4f7fae';
const SKY = '#a8cfdc';
const MINT = '#a5d2bf';
const LILAC = '#b3a2cf';
const ORANGE = '#e08a45';
const RAINBOW = [RED, ORANGE, YELLOW, LEAF2, BLUE, LILAC] as const;

/** Framed picture; draw on z = 0.025. */
const framed = (w: number, h: number, frame: string, paper: string, mat = 0.03) => new Kit().box(w, h, 0.02, 0, 0, 0.01, frame).block(w - 0.04, h - 0.04, 0.004, 0, 0, 0.021, WHITE).block(w - 0.04 - mat * 2, h - 0.04 - mat * 2, 0.003, 0, 0, 0.0235, paper);
const flat = (k: Kit, g: THREE.BufferGeometry, x: number, y: number, color: string, layer = 0) => k.add(g, x, y, 0.0256 + layer * 0.0006, color);
const tri = (a: [number, number], b: [number, number], c: [number, number]) => new THREE.ShapeGeometry(new THREE.Shape([a, b, c].map(([x, y]) => new THREE.Vector2(x, y))));
const star = (r: number, depth = 0.02) => {
  const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.48 : r), Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.48 : r))));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
};
/** Sitting plush animal: body, head, limbs; ears are added by the caller around the head at y 0.27. */
const plush = (fur: string, belly: string) => {
  const k = new Kit().ball(0.1, 0, 0.1, 0, fur, 1.05).add(ovoid(0.07, 0.075, 0.03), 0, 0.1, 0.075, belly).ball(0.085, 0, 0.255, 0.01, fur, 0.92).add(ovoid(0.036, 0.027, 0.03), 0, 0.235, 0.08, belly).ball(0.011, 0, 0.248, 0.107, INK, 0.8, 7);
  for (const s of [-1, 1]) k.ball(0.009, s * 0.032, 0.272, 0.083, INK, 1.2, 7).add(ovoid(0.036, 0.034, 0.06), s * 0.07, 0.035, 0.09, fur).ball(0.024, s * 0.07, 0.038, 0.142, belly, 1, 8).add(ovoid(0.028, 0.06, 0.03).rotateZ(s * 0.6), s * 0.105, 0.145, 0.03, fur);
  return k;
};
/** Sitting cat. */
const cat = (fur: string, light: string, stripe: string) => {
  const k = new Kit().add(ovoid(0.095, 0.14, 0.11), 0, 0.14, -0.02, fur).add(ovoid(0.055, 0.09, 0.04), 0, 0.14, 0.068, light).add(ovoid(0.085, 0.075, 0.078), 0, 0.31, 0.04, fur).add(ovoid(0.035, 0.024, 0.02), 0, 0.29, 0.108, light).ball(0.008, 0, 0.302, 0.127, ROSE, 0.8, 6);
  for (const s of [-1, 1]) k.add(cone(0.032, 0.06, 4).rotateY(Math.PI / 4), s * 0.05, 0.39, 0.03, fur).add(ovoid(0.012, 0.016, 0.006), s * 0.034, 0.32, 0.112, INK).rod([s * 0.045, 0.16, 0.07], [s * 0.045, 0.02, 0.095], 0.022, fur).ball(0.026, s * 0.045, 0.02, 0.105, light, 0.7, 8).ball(0.05, s * 0.07, 0.05, 0, fur, 0.95, 10);
  for (const y of [0.35, 0.37]) k.block(0.012, 0.008, 0.03, 0, y, 0.085 - (y - 0.35), stripe);
  return k.path([[0, 0.04, -0.11], [0.12, 0.03, -0.12], [0.17, 0.04, -0.03], [0.15, 0.05, 0.05]], 0.02, fur).ball(0.023, 0.15, 0.05, 0.055, stripe, 1, 8);
};
/** Standing dog. */
const dog = (fur: string, light: string, ear: string, collar: string) => {
  const k = new Kit().add(ovoid(0.085, 0.085, 0.17), 0, 0.22, -0.03, fur).add(ovoid(0.065, 0.06, 0.07), 0, 0.2, 0.09, light).add(ovoid(0.075, 0.07, 0.075), 0, 0.36, 0.14, fur).add(ovoid(0.04, 0.034, 0.055), 0, 0.34, 0.21, light).ball(0.014, 0, 0.355, 0.262, INK, 0.85, 8).add(hoop(0.062, 0.011).rotateX(0.5), 0, 0.29, 0.11, collar).ball(0.013, 0, 0.268, 0.168, BRASS, 1, 7);
  for (const s of [-1, 1]) {
    k.ball(0.009, s * 0.03, 0.378, 0.208, INK, 1.2, 7).add(ovoid(0.018, 0.055, 0.034).rotateZ(s * 0.35), s * 0.08, 0.355, 0.13, ear);
    for (const z of [-0.14, 0.07]) k.rod([s * 0.048, 0.18, z], [s * 0.048, 0.02, z], 0.024, fur).ball(0.029, s * 0.048, 0.02, z + 0.01, light, 0.7, 8);
  }
  return k.path([[0, 0.25, -0.18], [0, 0.32, -0.235], [0, 0.39, -0.23]], 0.016, fur);
};
const gift = (k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, paper: string, ribbon: string) => {
  k.box(w, h, d, x, y + h / 2, z, paper).block(w + 0.006, h + 0.004, 0.028, x, y + h / 2, z, ribbon).block(0.028, h + 0.004, d + 0.006, x, y + h / 2, z, ribbon);
  for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.028, 0.009, 5, 12).rotateY(0.4 * s), x + s * 0.028, y + h + 0.025, z, ribbon);
  return k;
};

export const PLAY_MODELS: Record<string, () => Kit> = {
  // ---- Children's room ----
  // Lying along x here; turned so the pillow ends up at the back, as on every other bed.
  'c-bed-house': () => {
    const k = new Kit().box(1.9, 0.12, 0.95, 0, 0.2, 0, WHITE).box(1.8, 0.13, 0.85, 0, 0.31, 0, '#fbf8f0').box(1.15, 0.05, 0.89, 0.32, 0.375, 0, SKY).box(0.32, 0.1, 0.55, -0.72, 0.42, 0, YELLOW);
    for (const x of [-0.92, 0.92]) {
      for (const z of [-0.45, 0.45]) k.box(0.05, 1.2, 0.05, x, 0.6, z, OAK).rod([x, 1.19, z], [x, 1.58, 0], 0.025, OAK);
      k.rod([x, 1.19, -0.45], [x, 1.19, 0.45], 0.022, OAK);
    }
    for (const [y, z] of [[1.19, -0.45], [1.19, 0.45], [1.58, 0]] as const) k.rod([-0.94, y, z], [0.94, y, z], 0.024, OAK);
    for (let i = 0; i < 9; i++) k.add(tri([-0.06, 0], [0.06, 0], [0, -0.12]), -0.8 + i * 0.2, 1.17, 0.476, RAINBOW[i % 6]!).add(inside(tri([-0.06, 0], [0.06, 0], [0, -0.12])), -0.8 + i * 0.2, 1.17, 0.474, RAINBOW[i % 6]!);
    return k.turn(-Math.PI / 2);
  },
  'c-bunk': () => {
    const k = new Kit();
    for (const x of [-0.97, 0.97]) for (const z of [-0.47, 0.47]) k.box(0.06, 1.65, 0.06, x, 0.825, z, MINT);
    for (const [y, c] of [[0.3, ROSE], [1.15, YELLOW]] as const) k.box(1.94, 0.12, 0.94, 0, y, 0, MINT).box(1.84, 0.13, 0.86, 0, y + 0.11, 0, WHITE).box(1.2, 0.05, 0.9, 0.3, y + 0.17, 0, c).box(0.3, 0.09, 0.55, -0.74, y + 0.21, 0, CREAM);
    k.box(1.3, 0.05, 0.04, 0.3, 1.5, 0.47, MINT).box(1.94, 0.05, 0.04, 0, 1.5, -0.47, MINT);
    for (let i = 0; i < 5; i++) k.rod([-0.84, 0.25 + i * 0.27, 0.5], [-0.46, 0.25 + i * 0.27, 0.5], 0.016, OAK);
    for (const x of [-0.86, -0.44]) k.box(0.045, 1.6, 0.045, x, 0.8, 0.5, OAK);
    return k.turn(-Math.PI / 2);
  },
  'c-crib': () => {
    const k = legs(new Kit(), 1.1, 0.62, 0.9, 0.05, WHITE).box(1.06, 0.04, 0.58, 0, 0.35, 0, WHITE).box(1, 0.1, 0.54, 0, 0.42, 0, '#f3e3d8').box(0.55, 0.04, 0.56, 0.2, 0.48, 0, MINT);
    for (const z of [-0.285, 0.285]) {
      k.box(1.08, 0.04, 0.035, 0, 0.88, z, WHITE).box(1.08, 0.04, 0.035, 0, 0.34, z, WHITE);
      for (let i = 0; i < 12; i++) k.block(0.018, 0.52, 0.018, -0.47 + i * 0.0855, 0.61, z, WHITE);
    }
    for (const x of [-0.525, 0.525]) k.box(0.03, 0.54, 0.56, x, 0.62, 0, WHITE);
    return k.add(star(0.09), -0.51, 0.7, 0.31, YELLOW).turn(-Math.PI / 2);
  },
  'c-teepee': () => {
    const k = new Kit();
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.rod([x * 0.52, 0.005, z * 0.52], [-x * 0.08, 1.62, -z * 0.08], 0.016, OAK);
    const wall = (turn: number, open: boolean) => {
      const face = (a: [number, number], b: [number, number], c: [number, number], color: string) => {
        for (const back of [false, true]) k.add((back ? inside(tri(a, b, c)) : tri(a, b, c)).translate(0, 0, back ? 0.008 : 0.012).rotateX(-0.34).translate(0, 0, 0.5).rotateY(turn), 0, 0.02, 0, back ? '#ddd0b8' : color);
      };
      if (!open) return face([-0.5, 0], [0.5, 0], [0, 1.45], '#f3ead7');
      face([-0.5, 0], [-0.3, 0], [0, 1.45], '#f3ead7');
      face([0.3, 0], [0.5, 0], [0, 1.45], '#f3ead7');
    };
    [0, 1, 2, 3].forEach((i) => wall((i * Math.PI) / 2, i === 0));
    k.add(slab(0.42, 0.05), 0, 0.025, 0, PINK).box(0.26, 0.24, 0.1, 0.1, 0.17, -0.2, YELLOW, -0.3);
    return k.add(star(0.08), 0, 1.5, 0.12, YELLOW);
  },
  'c-round': () => {
    const k = new Kit().add(slab(0.38, 0.035, 36), 0, 0.4825, 0, WHITE);
    around(4, (c, s, i) => k.rod([c * 0.24, 0.47, s * 0.24], [c * 0.3, 0.005, s * 0.3], 0.024, RAINBOW[i]!), Math.PI / 4);
    return k;
  },
  'c-chair-bear': () => {
    const k = new Kit().box(0.32, 0.05, 0.3, 0, 0.285, 0, OAK).box(0.3, 0.28, 0.035, 0, 0.46, -0.13, '#c08a5a');
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) k.rod([x * 0.12, 0.27, z * 0.11], [x * 0.145, 0.005, z * 0.135], 0.018, OAK);
      k.tube(0.06, 0.06, 0.035, x * 0.12, 0.61, -0.13, '#c08a5a', 'z').tube(0.035, 0.035, 0.004, x * 0.12, 0.61, -0.111, CREAM, 'z').ball(0.012, x * 0.055, 0.5, -0.112, INK, 1, 8);
    }
    return k.add(ovoid(0.045, 0.034, 0.012), 0, 0.445, -0.112, CREAM).ball(0.012, 0, 0.458, -0.1, INK, 0.8, 7);
  },
  'c-blocks': () => {
    const k = new Kit();
    for (const [x, y, z, c, t] of [[-0.09, 0, 0.02, RED, 0.2], [0.01, 0, -0.01, BLUE, -0.1], [0.11, 0, 0.03, YELLOW, 0.3], [-0.04, 0.08, 0.005, LEAF2, 0.1], [0.055, 0.08, 0.01, ORANGE, -0.25], [0.005, 0.16, 0.005, LILAC, 0.15]] as const) k.add(new THREE.BoxGeometry(0.078, 0.078, 0.078).rotateY(t), x, y + 0.04, z, c);
    return k.add(cone(0.05, 0.07, 4).rotateY(Math.PI / 4), 0.005, 0.235, 0.005, RED);
  },
  'c-train': () => {
    const k = new Kit().box(0.15, 0.05, 0.09, -0.16, 0.055, 0, RED).tube(0.034, 0.034, 0.1, -0.19, 0.1, 0, BLUE, 'x').box(0.06, 0.1, 0.085, -0.115, 0.125, 0, RED).box(0.075, 0.014, 0.1, -0.115, 0.18, 0, YELLOW).tube(0.017, 0.012, 0.045, -0.215, 0.15, 0, INK);
    for (const [x, c, load] of [[0.02, YELLOW, LEAF2], [0.17, LEAF2, ORANGE]] as const) k.box(0.12, 0.05, 0.09, x, 0.06, 0, c).ball(0.03, x - 0.025, 0.1, 0, load, 1, 8).ball(0.03, x + 0.028, 0.1, 0.005, RED, 1, 8).block(0.04, 0.01, 0.01, x - 0.075, 0.045, 0, INK);
    for (const x of [-0.21, -0.12, -0.015, 0.055, 0.135, 0.205]) for (const z of [-1, 1]) k.tube(0.024, 0.024, 0.014, x, 0.024, z * 0.05, INK, 'z').tube(0.01, 0.01, 0.018, x, 0.024, z * 0.05, YELLOW, 'z');
    return k;
  },
  'c-rainbow': () => {
    const k = new Kit();
    [RED, ORANGE, YELLOW, '#8fbf9f', '#7fa9c9'].forEach((c, i) => k.add(new THREE.TorusGeometry(0.17 - i * 0.031, 0.0145, 6, 22, Math.PI).scale(1, 1, 2), 0, 0.0, 0, c));
    return k;
  },
  'c-bear': () => {
    const k = plush('#b98455', '#ecd3ac');
    for (const s of [-1, 1]) k.ball(0.033, s * 0.065, 0.325, 0, '#b98455', 1, 10).ball(0.02, s * 0.064, 0.325, 0.022, '#ecd3ac', 1, 8);
    return k.add(new THREE.OctahedronGeometry(0.02).scale(1.3, 0.8, 0.6), -0.024, 0.178, 0.09, RED).add(new THREE.OctahedronGeometry(0.02).scale(1.3, 0.8, 0.6), 0.024, 0.178, 0.09, RED);
  },
  'c-bunny': () => {
    const k = plush('#f2e4dc', '#ffffff');
    for (const s of [-1, 1]) k.add(ovoid(0.024, 0.085, 0.015).rotateZ(-s * 0.16), s * 0.045, 0.4, 0, '#f2e4dc').add(ovoid(0.013, 0.06, 0.006).rotateZ(-s * 0.16), s * 0.045, 0.4, 0.013, PINK);
    return k;
  },
  'c-dino': () => {
    const k = new Kit().add(ovoid(0.09, 0.09, 0.14), 0, 0.15, -0.02, LEAF2).path([[0, 0.17, 0.08], [0, 0.26, 0.15], [0, 0.33, 0.16]], 0.036, LEAF2).add(ovoid(0.045, 0.042, 0.065), 0, 0.35, 0.185, LEAF2).path([[0, 0.14, -0.13], [0, 0.09, -0.22], [0, 0.05, -0.29]], 0.026, LEAF2).add(ovoid(0.06, 0.06, 0.1), 0, 0.12, 0.01, '#dbe6b8');
    for (const s of [-1, 1]) {
      k.ball(0.009, s * 0.036, 0.37, 0.215, INK, 1, 7);
      for (const z of [-0.09, 0.06]) k.tube(0.03, 0.034, 0.09, s * 0.055, 0.045, z, LEAF2);
    }
    for (const [y, z, r] of [[0.4, 0.155, 0.018], [0.32, 0.105, 0.022], [0.26, 0.04, 0.026], [0.255, -0.04, 0.028], [0.215, -0.12, 0.024], [0.14, -0.2, 0.018]] as const) k.add(cone(r, r * 2.2, 4), 0, y, z, ORANGE);
    return k;
  },
  'c-rocket': () => {
    const k = new Kit().tube(0.07, 0.06, 0.22, 0, 0.2, 0, WHITE).add(cone(0.07, 0.13, 18), 0, 0.375, 0, RED).tube(0.045, 0.055, 0.03, 0, 0.075, 0, METAL).tube(0.03, 0.03, 0.02, 0, 0.24, 0.062, BRASS, 'z').tube(0.022, 0.022, 0.024, 0, 0.24, 0.063, SKY, 'z').tube(0.0705, 0.069, 0.02, 0, 0.295, 0, RED);
    around(3, (c, s) => k.path([[c * 0.055, 0.17, s * 0.055], [c * 0.12, 0.08, s * 0.12], [c * 0.12, 0.012, s * 0.12]], 0.015, RED), Math.PI / 6);
    return k.add(cone(0.03, 0.06, 8).rotateX(Math.PI), 0, 0.03, 0, YELLOW);
  },
  'c-horse': () => {
    const k = new Kit().add(ovoid(0.1, 0.1, 0.2), 0, 0.42, 0, OAK).path([[0, 0.46, 0.14], [0, 0.6, 0.22], [0, 0.68, 0.25]], 0.05, OAK).add(ovoid(0.045, 0.05, 0.095).rotateX(0.35), 0, 0.68, 0.31, OAK).box(0.17, 0.03, 0.16, 0, 0.53, -0.02, RED).rod([-0.13, 0.63, 0.23], [0.13, 0.63, 0.23], 0.012, RED);
    for (const s of [-1, 1]) {
      k.path([[s * 0.13, 0.1, -0.36], [s * 0.13, 0.03, -0.18], [s * 0.13, 0.018, 0], [s * 0.13, 0.03, 0.18], [s * 0.13, 0.1, 0.36]], 0.018, RED).add(cone(0.018, 0.05, 6), s * 0.028, 0.76, 0.25, OAK).ball(0.009, s * 0.042, 0.7, 0.32, INK, 1, 7);
      for (const z of [-0.13, 0.13]) k.rod([s * 0.06, 0.4, z], [s * 0.13, 0.03, z * 1.3], 0.022, OAK);
    }
    for (let i = 0; i < 6; i++) k.ball(0.026, 0, 0.76 - i * 0.045, 0.2 - i * 0.022, DARK, 1, 7);
    return k.path([[0, 0.47, -0.19], [0, 0.43, -0.27], [0, 0.32, -0.29]], 0.02, DARK);
  },
  'c-chest': () => new Kit().box(0.7, 0.32, 0.4, 0, 0.18, 0, SKY).box(0.74, 0.05, 0.44, 0, 0.365, 0, WHITE).add(star(0.08), 0, 0.19, 0.205, YELLOW).add(star(0.045), -0.22, 0.22, 0.205, WHITE).add(star(0.045), 0.22, 0.15, 0.205, WHITE).box(0.6, 0.03, 0.3, 0, 0.015, 0, WHITE),
  'c-slide': () => {
    const k = new Kit().box(0.44, 0.04, 0.34, 0, 0.8, -0.48, YELLOW);
    for (const s of [-1, 1]) k.box(0.04, 1.1, 0.04, s * 0.2, 0.55, -0.62, BLUE).box(0.04, 0.8, 0.04, s * 0.2, 0.4, -0.33, BLUE).rod([s * 0.2, 0.84, -0.31], [s * 0.2, 0.09, 0.62], 0.024, RED).rod([s * 0.2, 1.08, -0.62], [s * 0.2, 0.86, -0.33], 0.018, BLUE);
    for (let i = 0; i < 4; i++) k.box(0.38, 0.03, 0.05, 0, 0.16 + i * 0.18, -0.62, YELLOW);
    return k.add(new THREE.BoxGeometry(0.4, 0.02, 1.2).rotateX(0.677), 0, 0.435, 0.155, ORANGE).box(0.4, 0.02, 0.18, 0, 0.06, 0.68, ORANGE);
  },
  'c-rug-road': () => {
    const k = new Kit().block(1.5, 0.012, 1, 0, 0.006, 0, '#8fb979').block(1.3, 0.003, 0.15, 0, 0.0135, 0.3, '#6a6e74').block(1.3, 0.003, 0.15, 0, 0.0135, -0.3, '#6a6e74').block(0.15, 0.003, 0.75, -0.575, 0.0132, 0, '#6a6e74').block(0.15, 0.003, 0.75, 0.575, 0.0132, 0, '#6a6e74').add(slab(0.15, 0.003, 20), -0.1, 0.0135, 0, '#7fb8cf');
    for (let i = -4; i <= 4; i++) for (const z of [-0.3, 0.3]) k.block(0.07, 0.002, 0.012, i * 0.13, 0.0158, z, WHITE);
    for (const [x, z, c] of [[0.22, 0.02, RED], [0.36, -0.08, YELLOW], [-0.36, 0.08, ORANGE]] as const) k.block(0.12, 0.004, 0.1, x, 0.013, z, c).block(0.06, 0.0045, 0.05, x, 0.0133, z, WHITE);
    return k;
  },
  'c-rug-star': () => new Kit().add(star(0.7, 0.014).rotateX(-Math.PI / 2), 0, 0.007, 0, YELLOW).add(star(0.55, 0.016).rotateX(-Math.PI / 2), 0, 0.008, 0, '#f7dc94'),
  'c-nightlight': () => new Kit().add(slab(0.075, 0.03), 0, 0.015, 0, OAK).add(new THREE.TorusGeometry(0.085, 0.028, 10, 26, Math.PI * 1.25).rotateZ(Math.PI * 0.38), 0, 0.14, 0, '#ffe59a').add(star(0.03, 0.015), 0.03, 0.16, 0, '#fff3c4'),
  'c-mobile': () => {
    const k = new Kit().block(0.06, 0.06, 0.02, 0, 0.3, 0.01, OAK).rod([0, 0.3, 0.01], [0, 0.3, 0.2], 0.01, OAK).add(hoop(0.15, 0.008), 0, 0.18, 0.17, OAK);
    around(3, (c, s) => k.rod([0, 0.3, 0.17], [c * 0.15, 0.18, 0.17 + s * 0.15], 0.003, CREAM));
    around(5, (c, s, i) => {
      const [x, z, y] = [c * 0.15, 0.17 + s * 0.15, 0.02 - (i % 2) * 0.09];
      k.rod([x, 0.18, z], [x, y, z], 0.002, CREAM);
      if (i % 2) k.add(star(0.045, 0.014), x, y - 0.03, z, YELLOW);
      else k.ball(0.035, x, y - 0.02, z, WHITE, 0.8, 8).ball(0.026, x + 0.03, y - 0.026, z, WHITE, 0.8, 8).ball(0.026, x - 0.03, y - 0.026, z, WHITE, 0.8, 8);
    });
    return k;
  },
  'c-bunting': () => {
    const k = new Kit();
    let last: P3 = [-0.8, 0.16, 0.015];
    for (let i = 0; i <= 10; i++) {
      const at: P3 = [-0.8 + i * 0.16, 0.16 - Math.sin((i / 10) * Math.PI) * 0.13, 0.015];
      if (i) k.rod(last, at, 0.005, CREAM).add(tri([0.062, 0], [-0.062, 0], [0, -0.15]), (last[0] + at[0]) / 2, (last[1] + at[1]) / 2, 0.017, RAINBOW[i % 6]!);
      last = at;
    }
    return k;
  },

  // ---- Pets ----
  'p-cat-orange': () => cat('#dd9550', '#f8ead2', '#b9702f'),
  'p-cat-grey': () => cat('#8d939b', '#e9e9e6', '#646a73'),
  'p-cat-black': () => cat('#3b3a40', '#565560', '#e3c25a'),
  'p-cat-sleep': () => {
    const k = new Kit().add(ovoid(0.17, 0.075, 0.14), 0, 0.075, 0, '#efe6d6').add(ovoid(0.07, 0.055, 0.065), 0.11, 0.075, 0.09, '#efe6d6').path([[-0.14, 0.04, -0.03], [-0.13, 0.03, 0.11], [0, 0.028, 0.16], [0.06, 0.03, 0.17]], 0.022, '#c98a55').add(ovoid(0.09, 0.03, 0.08), -0.04, 0.128, -0.02, '#c98a55');
    for (const s of [-1, 1]) k.add(cone(0.024, 0.042, 4).rotateY(Math.PI / 4), 0.11 + s * 0.034, 0.133, 0.075, s > 0 ? '#c98a55' : '#efe6d6').block(0.022, 0.004, 0.004, 0.11 + s * 0.025, 0.08, 0.155, INK);
    return k;
  },
  'p-dog-shiba': () => {
    const k = dog('#d9914e', '#fbf0dc', '#c57c3c', RED);
    return k.add(cone(0.026, 0.055, 4), -0.045, 0.44, 0.13, '#d9914e').add(cone(0.026, 0.055, 4), 0.045, 0.44, 0.13, '#d9914e');
  },
  'p-dog-spot': () => dog('#f6f1e6', '#ffffff', INK, BLUE).ball(0.03, 0.07, 0.25, -0.08, INK, 1, 8).ball(0.034, -0.06, 0.26, 0, INK, 0.9, 8).ball(0.026, 0.03, 0.295, -0.02, INK, 0.5, 8),
  'p-corgi': () => {
    const k = new Kit().add(ovoid(0.095, 0.09, 0.19), 0, 0.17, -0.03, '#dd9a52').add(ovoid(0.075, 0.075, 0.07), 0, 0.15, 0.12, WHITE).add(ovoid(0.078, 0.068, 0.078), 0, 0.3, 0.17, '#dd9a52').add(ovoid(0.038, 0.034, 0.05), 0, 0.28, 0.24, WHITE).block(0.02, 0.05, 0.01, 0, 0.335, 0.238, WHITE).ball(0.013, 0, 0.293, 0.288, INK, 0.85, 8).ball(0.045, 0, 0.21, -0.215, WHITE, 1, 10);
    for (const s of [-1, 1]) {
      k.add(cone(0.032, 0.085, 4), s * 0.05, 0.395, 0.155, '#dd9a52').ball(0.009, s * 0.034, 0.318, 0.238, INK, 1.2, 7);
      for (const z of [-0.14, 0.08]) k.tube(0.027, 0.027, 0.08, s * 0.05, 0.05, z, '#dd9a52').ball(0.03, s * 0.05, 0.02, z + 0.008, WHITE, 0.7, 8);
    }
    return k;
  },
  'p-parrot': () => {
    const k = new Kit().add(slab(0.13, 0.02), 0, 0.01, 0, WOOD).tube(0.012, 0.012, 0.42, 0, 0.22, 0, WOOD).rod([-0.12, 0.42, 0], [0.12, 0.42, 0], 0.012, WOOD);
    k.add(ovoid(0.05, 0.085, 0.05), 0, 0.51, 0, LEAF2).ball(0.043, 0, 0.605, 0.012, RED, 1, 12).add(cone(0.016, 0.04, 8).rotateX(2.2), 0, 0.597, 0.06, YELLOW).add(ovoid(0.018, 0.09, 0.014).rotateX(0.3), 0, 0.39, -0.045, BLUE);
    for (const s of [-1, 1]) k.add(ovoid(0.016, 0.07, 0.038), s * 0.048, 0.5, -0.01, BLUE).ball(0.007, s * 0.028, 0.617, 0.042, INK, 1, 6);
    return k;
  },
  'p-fishtank': () => {
    const k = new Kit().box(0.5, 0.03, 0.26, 0, 0.015, 0, INK).block(0.47, 0.03, 0.23, 0, 0.045, 0, '#e3cf9d').block(0.47, 0.25, 0.008, 0, 0.185, -0.112, '#7fc0d2').box(0.5, 0.03, 0.26, 0, 0.32, 0, INK);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.block(0.012, 0.29, 0.012, x * 0.24, 0.17, z * 0.12, INK);
    for (const [x, y, z, c, s] of [[-0.12, 0.2, 0.03, ORANGE, 1], [0.08, 0.15, 0.05, '#f0d05a', -1], [0.02, 0.26, -0.02, RED, 1]] as const) k.add(ovoid(0.036, 0.022, 0.012), x, y, z, c).add(cone(0.02, 0.03, 4).rotateZ((s * Math.PI) / 2 * -1), x - s * 0.045, y, z, c).ball(0.004, x + s * 0.02, y + 0.005, z + 0.012, INK, 1, 6);
    for (const [x, h] of [[-0.18, 0.18], [-0.15, 0.13], [0.17, 0.2], [0.2, 0.12]] as const) k.path([[x, 0.05, -0.05], [x + 0.012, 0.05 + h / 2, -0.05], [x - 0.006, 0.05 + h, -0.05]], 0.007, LEAF);
    return k.ball(0.03, 0.05, 0.065, -0.03, '#9b8f84', 0.7, 8);
  },
  'p-dish': () => new Kit().tube(0.075, 0.095, 0.05, 0, 0.025, 0, BLUE).tube(0.062, 0.062, 0.006, 0, 0.05, 0, '#8a5a3a').ball(0.05, 0, 0.05, 0, '#a5703f', 0.45, 9).ball(0.018, -0.03, 0.067, 0.02, '#8a5a3a', 0.8, 6).ball(0.018, 0.028, 0.068, -0.01, '#8a5a3a', 0.8, 6),
  'p-bed': () => new Kit().add(hoop(0.27, 0.075).scale(1, 0.95, 1), 0, 0.072, 0, '#c9a98a').add(slab(0.26, 0.05), 0, 0.03, 0, CREAM).ball(0.2, 0, 0.055, 0, CREAM, 0.2, 16),
  'p-tower': () => {
    const k = new Kit().box(0.55, 0.04, 0.45, 0, 0.02, 0, CREAM).tube(0.04, 0.04, 0.62, -0.18, 0.34, -0.1, OAK).tube(0.04, 0.04, 1.15, 0.17, 0.6, -0.08, OAK).box(0.3, 0.26, 0.28, -0.1, 0.17, 0.04, '#cbb393').tube(0.08, 0.08, 0.004, -0.1, 0.18, 0.181, DARK, 'z').box(0.34, 0.035, 0.3, -0.12, 0.66, -0.05, CREAM).add(hoop(0.13, 0.04), 0.13, 1.2, -0.05, '#cbb393').add(slab(0.13, 0.03), 0.13, 1.18, -0.05, CREAM);
    for (let i = 0; i < 9; i++) k.add(hoop(0.041, 0.006), 0.17, 0.38 + i * 0.028, -0.08, '#c9a466');
    return k.rod([-0.2, 0.64, 0.08], [-0.2, 0.46, 0.09], 0.003, INK).ball(0.026, -0.2, 0.44, 0.09, ROSE, 1, 8);
  },
  'p-house': () => {
    const k = new Kit().box(0.6, 0.4, 0.6, 0, 0.22, 0, '#d9705f').box(0.64, 0.04, 0.64, 0, 0.02, 0, WHITE);
    for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(0.46, 0.035, 0.72).rotateZ(-s * 0.66), s * 0.175, 0.52, 0, WHITE);
    for (const z of [-0.29, 0.29]) k.add(new THREE.CylinderGeometry(0.001, 0.3, 0.24, 4, 1).scale(1, 1, 0.09), 0, 0.53, z, '#d9705f');
    return k.block(0.24, 0.2, 0.01, 0, 0.14, 0.302, '#4a3028').tube(0.12, 0.12, 0.01, 0, 0.24, 0.302, '#4a3028', 'z').box(0.2, 0.05, 0.015, 0, 0.44, 0.305, CREAM);
  },
  'p-cage': () => {
    const k = new Kit().add(slab(0.16, 0.035), 0, 0.0175, 0, BRASS).ring(0.022, 0.005, 0, 0.52, 0, BRASS).rod([-0.1, 0.17, 0], [0.1, 0.17, 0], 0.007, WOOD).add(ovoid(0.034, 0.045, 0.034), 0, 0.215, 0, YELLOW).ball(0.027, 0, 0.27, 0.01, YELLOW, 1, 10).add(cone(0.008, 0.02, 6).rotateX(Math.PI / 2), 0, 0.27, 0.042, ORANGE);
    around(14, (c, s) => k.path([[c * 0.152, 0.035, s * 0.152], [c * 0.152, 0.34, s * 0.152], [c * 0.09, 0.46, s * 0.09], [0, 0.5, 0]], 0.003, BRASS));
    return k.add(hoop(0.153, 0.005), 0, 0.2, 0, BRASS).add(hoop(0.153, 0.005), 0, 0.34, 0, BRASS);
  },
  'p-yarn': () => {
    const k = new Kit();
    for (const [x, z, r, c, d] of [[-0.06, 0, 0.055, ROSE, '#c05f73'], [0.05, 0.03, 0.045, SKY, '#7fb0c2'], [0.02, -0.06, 0.04, YELLOW, '#d3a03a']] as const) {
      k.ball(r, x, r, z, c, 1, 12);
      for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(r * 1.01, r * 0.05, 5, 18).rotateX(i * 0.8).rotateY(i * 0.5), x, r, z, d);
    }
    return k;
  },

  // ---- Pictures and walls ----
  'a-sunset': () => {
    const k = framed(0.9, 0.6, OAK, '#f4cfa0');
    flat(k, new THREE.PlaneGeometry(0.8, 0.2), 0, -0.15, '#d9775a');
    flat(k, disk(0.12), 0.08, 0.02, '#f0813f', 1);
    flat(k, new THREE.PlaneGeometry(0.8, 0.14), 0, -0.18, '#4f7f92', 2);
    [0.22, 0.14, 0.08].forEach((w, i) => flat(k, new THREE.PlaneGeometry(w, 0.008), 0.08, -0.135 - i * 0.03, '#f4cfa0', 3));
    return k;
  },
  'a-mountain': () => {
    const k = framed(0.6, 0.85, INK, '#e8dfcc');
    flat(k, disk(0.075), 0.1, 0.2, RED);
    flat(k, tri([-0.25, -0.12], [0.12, -0.12], [-0.08, 0.16]), 0, 0, '#a9bcb8', 1);
    flat(k, tri([-0.08, -0.16], [0.25, -0.16], [0.12, 0.08]), 0, 0, '#7a9a96', 2);
    flat(k, tri([-0.25, -0.375], [0.25, -0.375], [0.25, -0.12]), 0, 0, '#4b6b66', 3);
    return flat(k, tri([-0.25, -0.375], [0.16, -0.375], [-0.25, -0.16]), 0, 0, '#35504c', 4);
  },
  'a-abstract': () => {
    const k = framed(0.7, 0.9, OAK, '#f3e9da');
    flat(k, disk(0.15), -0.07, 0.16, '#d98f6a');
    flat(k, disk(0.19), 0.06, -0.1, '#9db4a2', 1);
    flat(k, disk(0.1), -0.13, -0.2, INK, 2);
    return flat(k, new THREE.TorusGeometry(0.2, 0.005, 4, 30, 4).scale(1, 1, 0.05), 0.02, 0.03, INK, 3);
  },
  'a-face': () => {
    const k = framed(0.5, 0.7, INK, '#f0d9c6');
    const line = (points: [number, number][]) => points.slice(1).forEach((p, i) => k.rod([...points[i]!, 0.026], [...p, 0.026], 0.0035, INK));
    line([[-0.08, 0.24], [-0.02, 0.17], [0.0, 0.08], [0.07, -0.02], [0.02, -0.04], [0.04, -0.09], [-0.01, -0.11], [0.03, -0.16], [-0.04, -0.22], [-0.12, -0.2]]);
    line([[-0.13, 0.1], [-0.08, 0.12], [-0.03, 0.09]]);
    line([[-0.12, 0.05], [-0.07, 0.03], [-0.04, 0.05]]);
    flat(k, disk(0.045), 0.13, 0.19, ROSE);
    return flat(k, disk(0.03), 0.16, 0.13, YELLOW, 1);
  },
  'a-botanic': () => {
    const k = framed(0.45, 0.62, OAK, '#f6f1e3').rod([0, -0.2, 0.026], [0.01, 0.19, 0.026], 0.004, LEAF);
    for (let i = 0; i < 9; i++) flat(k, disk(0.055, 14).scale(0.32, 1, 1).translate(0, 0.055, 0).rotateZ((i % 2 ? 1 : -1) * 1), 0, -0.15 + i * 0.038, i % 3 ? LEAF : LEAF2, 1);
    return k;
  },
  'a-cat': () => {
    const k = framed(0.5, 0.6, '#c9705a', MINT);
    flat(k, disk(0.15), 0, -0.16, '#e3a05c');
    flat(k, disk(0.1), 0, 0.02, '#e3a05c', 1);
    for (const s of [-1, 1]) {
      flat(k, tri([-0.04, 0], [0.04, 0], [0, 0.075]), s * 0.06, 0.08, '#e3a05c', 2);
      flat(k, disk(0.013, 10), s * 0.038, 0.035, INK, 3);
      for (const y of [-0.005, -0.022]) k.rod([s * 0.05, y, 0.028], [s * 0.13, y * 1.6, 0.028], 0.0015, INK);
    }
    return flat(k, disk(0.011, 8), 0, 0.005, ROSE, 3);
  },
  'a-wave': () => {
    const k = framed(1.1, 0.6, WHITE, '#efe4cf', 0.02);
    for (const [y, c, r] of [[-0.02, '#a9c9d0', 0.14], [-0.1, '#5f94ab', 0.15], [-0.18, '#2f5f7f', 0.16]].map((x, i) => [...x, i] as unknown as [number, string, number])) {
      const layer = c === '#a9c9d0' ? 0 : c === '#5f94ab' ? 1 : 2;
      flat(k, new THREE.PlaneGeometry(1.02, y + 0.26), 0, (y - 0.26) / 2, c, layer * 2);
      for (let i = 0; i < 5; i++) flat(k, new THREE.CircleGeometry(r * 0.72, 18, 0, Math.PI), -0.4 + i * 0.2, y - 0.002, i % 2 ? c : WHITE, layer * 2 + (i % 2 ? 1 : 0.5));
    }
    return flat(k, disk(0.06), 0.36, 0.17, RED, 7);
  },
  'a-gallery': () => {
    const k = new Kit();
    const pic = (x: number, y: number, w: number, h: number, f: string, c: string, art: (px: number, py: number) => void) => {
      k.box(w, h, 0.02, x, y, 0.01, f).block(w - 0.04, h - 0.04, 0.005, x, y, 0.0215, c);
      art(x, y);
    };
    pic(-0.38, 0.12, 0.34, 0.44, OAK, '#f3e9da', (x, y) => { flat(k, disk(0.09), x, y + 0.03, '#d98f6a'); flat(k, new THREE.PlaneGeometry(0.2, 0.03), x, y - 0.12, INK); });
    pic(-0.38, -0.27, 0.34, 0.26, INK, SKY, (x, y) => { flat(k, tri([-0.14, -0.1], [0.1, -0.1], [-0.02, 0.07]), x, y, '#6f94a0'); flat(k, disk(0.025), x + 0.09, y + 0.05, YELLOW); });
    pic(0.04, 0.16, 0.4, 0.3, WHITE, '#e4746a', (x, y) => flat(k, disk(0.09, 5), x, y, CREAM));
    pic(0.04, -0.22, 0.4, 0.38, OAK, '#f7f2e4', (x, y) => { for (let i = -2; i <= 2; i++) flat(k, disk(0.08, 12).scale(0.3, 1, 1).translate(0, 0.08, 0).rotateZ(i * 0.5), x, y - 0.1, i % 2 ? LEAF : LEAF2, i + 3); });
    pic(0.42, 0.02, 0.28, 0.62, INK, '#efe0c0', (x, y) => { flat(k, disk(0.07), x, y + 0.14, '#4f7470'); flat(k, disk(0.07), x, y, YELLOW); flat(k, disk(0.07), x, y - 0.14, RED); });
    return k;
  },
  'a-macrame': () => {
    const k = new Kit().rod([-0.32, 0.36, 0.03], [0.32, 0.36, 0.03], 0.014, WOOD).path([[-0.28, 0.36, 0.02], [0, 0.5, 0.012], [0.28, 0.36, 0.02]], 0.005, CREAM);
    for (let i = -10; i <= 10; i++) {
      const drop = 0.32 + (10 - Math.abs(i)) * 0.045;
      k.block(0.018, drop, 0.012, i * 0.027, 0.35 - drop / 2, 0.028, i % 2 ? CREAM : '#e2d1b0');
    }
    for (let r = 0; r < 4; r++) for (let i = -3 + r; i <= 3 - r; i += 1) k.add(new THREE.OctahedronGeometry(0.03).scale(1, 1, 0.5), i * 0.07, 0.22 - r * 0.08, 0.038, '#f6ecd6');
    return k;
  },
  'a-plates': () => {
    const k = new Kit();
    for (const [x, y, r, a, b] of [[-0.2, 0.1, 0.13, WHITE, BLUE], [0.1, 0.17, 0.11, YELLOW, RED], [0.24, -0.06, 0.12, WHITE, LEAF], [-0.02, -0.12, 0.1, '#5f94ab', WHITE], [-0.27, -0.16, 0.08, PINK, RED]] as const) {
      k.tube(r, r * 0.8, 0.02, x, y, 0.01, a, 'z').tube(r * 0.74, r * 0.74, 0.004, x, y, 0.021, b, 'z').tube(r * 0.62, r * 0.62, 0.004, x, y, 0.0225, a, 'z');
      around(6, (c, s) => k.add(disk(r * 0.13, 8), x + c * r * 0.34, y + s * r * 0.34, 0.0252, b));
    }
    return k;
  },
  'a-moon': () => {
    const k = new Kit().rod([-0.45, 0.16, 0.02], [0.45, 0.16, 0.02], 0.01, WOOD);
    for (let i = -3; i <= 3; i++) {
      const y = -0.12 + Math.abs(i) * 0.05;
      const r = 0.062 - Math.abs(i) * 0.009;
      k.rod([i * 0.135, 0.16, 0.02], [i * 0.135, y + r, 0.02], 0.002, BRASS).tube(r, r, 0.01, i * 0.135, y, 0.02, BRASS, 'z');
      if (i) k.tube(r * 0.98, r * 0.98, 0.004, i * 0.135 - Math.sign(i) * r * (0.85 - Math.abs(i) * 0.2), y, 0.026, '#6b5a3a', 'z');
    }
    return k;
  },
  'a-neon-heart': () => {
    const pts = Array.from({ length: 25 }, (_, i): P3 => {
      const t = (i / 24) * Math.PI * 2;
      return [0.0125 * 16 * Math.sin(t) ** 3, 0.0125 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), 0.035];
    });
    return new Kit().path(pts, 0.011, '#ff8fa3').block(0.012, 0.012, 0.03, 0, 0.06, 0.015, INK).block(0.012, 0.012, 0.03, 0, -0.2, 0.015, INK);
  },
  'a-neon-star': () => {
    const pts = Array.from({ length: 11 }, (_, i): P3 => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.1 : 0.22), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.1 : 0.22), 0.035]);
    return new Kit().path(pts, 0.011, '#ffe27a').block(0.012, 0.012, 0.03, 0, 0.2, 0.015, INK).block(0.012, 0.012, 0.03, 0, -0.09, 0.015, INK);
  },
  'a-sconce': () => new Kit().box(0.09, 0.2, 0.02, 0, 0, 0.01, BRASS).path([[0, -0.03, 0.02], [0, -0.05, 0.1], [0, 0.0, 0.13]], 0.009, BRASS).tube(0.055, 0.085, 0.14, 0, 0.09, 0.13, '#fff1cc'),
  'a-clock-cat': () => {
    const k = new Kit().tube(0.14, 0.14, 0.03, 0, 0, 0.015, INK, 'z').tube(0.115, 0.115, 0.004, 0, 0, 0.032, WHITE, 'z');
    for (const s of [-1, 1]) k.add(cone(0.05, 0.09, 4), s * 0.08, 0.145, 0.015, INK);
    around(12, (c, s, i) => k.block(i % 3 ? 0.006 : 0.012, i % 3 ? 0.006 : 0.012, 0.003, c * 0.095, s * 0.095, 0.035, INK));
    return k.rod([0, 0, 0.037], [0.05, 0.035, 0.037], 0.004, INK).rod([0, 0, 0.037], [-0.02, 0.08, 0.037], 0.003, RED).path([[0, -0.13, 0.015], [0.02, -0.2, 0.015], [-0.02, -0.27, 0.015], [0.02, -0.32, 0.015]], 0.011, INK);
  },
  'a-mirror-wave': () => {
    const blob = (r: number) => {
      const s = new THREE.Shape(Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const q = r * (1 + 0.07 * Math.sin(a * 6));
        return new THREE.Vector2(Math.cos(a) * q * 0.68, Math.sin(a) * q);
      }));
      return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
    };
    return new Kit().add(blob(0.42), 0, 0, 0, PINK).add(blob(0.36), 0, 0, 0.006, '#d3e4e6').add(new THREE.PlaneGeometry(0.03, 0.4).rotateZ(-0.5), -0.05, 0.02, 0.0268, '#eaf4f4');
  },
  'a-shelf-ledge': () => {
    const k = new Kit().box(0.8, 0.02, 0.1, 0, -0.18, 0.05, WHITE).box(0.8, 0.045, 0.015, 0, -0.165, 0.095, WHITE).box(0.8, 0.06, 0.015, 0, -0.15, 0.008, WHITE);
    for (const [x, w, h, f, c] of [[-0.25, 0.2, 0.28, INK, '#f0d9c6'], [-0.02, 0.24, 0.34, OAK, MINT], [0.24, 0.18, 0.22, BRASS, '#e4746a']] as const) k.box(w, h, 0.016, x, -0.17 + h / 2, 0.05, f, -0.12).box(w - 0.04, h - 0.04, 0.004, x, -0.17 + h / 2, 0.06, c, -0.12);
    return k;
  },
  'a-easel': () => {
    const k = new Kit().rod([-0.28, 0.005, 0.18], [-0.05, 1.45, -0.08], 0.018, OAK).rod([0.28, 0.005, 0.18], [0.05, 1.45, -0.08], 0.018, OAK).rod([0, 0.005, -0.32], [0, 1.4, -0.1], 0.016, OAK).box(0.62, 0.035, 0.08, 0, 0.6, 0.1, OAK);
    const canvas = (g: THREE.BufferGeometry, x: number, y: number, z: number, c: string) => k.add(g.translate(x, y, z).rotateX(-0.17), 0, 0.9, 0.045, c);
    canvas(new THREE.BoxGeometry(0.62, 0.52, 0.025), 0, 0, 0, WHITE);
    canvas(new THREE.PlaneGeometry(0.58, 0.2), 0, -0.14, 0.014, '#8fb979');
    canvas(new THREE.PlaneGeometry(0.58, 0.28), 0, 0.1, 0.014, SKY);
    canvas(disk(0.05), 0.18, 0.14, 0.0155, YELLOW);
    canvas(tri([-0.16, 0], [0.16, 0], [0, 0.16]), -0.1, -0.04, 0.0155, '#6f94a0');
    return k;
  },
  'a-bust': () => new Kit().box(0.16, 0.05, 0.14, 0, 0.025, 0, INK).tube(0.03, 0.06, 0.04, 0, 0.07, 0, WHITE).add(ovoid(0.105, 0.055, 0.06), 0, 0.12, 0, WHITE).tube(0.034, 0.042, 0.08, 0, 0.18, 0, WHITE).add(ovoid(0.055, 0.075, 0.062), 0, 0.27, 0.008, WHITE).add(ovoid(0.062, 0.05, 0.066), 0, 0.31, -0.012, '#e9e2d2').add(ovoid(0.009, 0.02, 0.016), 0, 0.265, 0.068, WHITE).ball(0.03, 0, 0.32, -0.075, '#e9e2d2', 1, 8),
  'a-sculpture': () => new Kit().box(0.12, 0.03, 0.12, 0, 0.015, 0, INK).add(new THREE.TorusKnotGeometry(0.065, 0.02, 70, 8, 2, 3), 0, 0.145, 0, '#d98f6a'),

  // ---- Music and games ----
  'm2-piano': () => {
    const k = new Kit().box(1.4, 1.05, 0.34, 0, 0.565, -0.12, '#5a3526').box(1.44, 0.035, 0.38, 0, 1.105, -0.12, '#6b412f').box(1.4, 0.09, 0.28, 0, 0.66, 0.16, '#5a3526').block(1.24, 0.022, 0.15, 0, 0.716, 0.2, WHITE).box(1.4, 0.04, 0.34, 0, 0.02, -0.12, '#3f2419');
    for (const s of [-1, 1]) k.box(0.08, 0.6, 0.08, s * 0.64, 0.31, 0.24, '#5a3526').box(0.08, 0.1, 0.28, s * 0.66, 0.74, 0.16, '#5a3526');
    for (let i = 0; i < 29; i++) {
      const x = -0.6 + i * 0.0428;
      k.block(0.002, 0.001, 0.15, x, 0.7275, 0.2, METAL);
      if (![2, 6].includes(i % 7)) k.block(0.02, 0.014, 0.09, x + 0.0214, 0.733, 0.17, INK);
    }
    return k.block(0.34, 0.2, 0.012, 0, 0.9, 0.06, WHITE).box(0.5, 0.02, 0.06, 0, 0.79, 0.07, '#6b412f');
  },
  'm2-stool': () => legs(new Kit(), 0.66, 0.3, 0.42, 0.045, '#5a3526').box(0.7, 0.05, 0.34, 0, 0.43, 0, '#5a3526').box(0.66, 0.05, 0.31, 0, 0.47, 0, '#b3523f'),
  'm2-guitar': () => {
    const k = new Kit().add(slab(0.17, 0.09, 26).rotateX(Math.PI / 2), 0, 0.2, 0, '#d18f4a').add(slab(0.13, 0.088, 24).rotateX(Math.PI / 2), 0, 0.4, 0, '#d18f4a').add(slab(0.05, 0.002, 20).rotateX(Math.PI / 2), 0, 0.36, 0.0465, DARK).box(0.12, 0.022, 0.012, 0, 0.17, 0.048, DARK).box(0.05, 0.5, 0.03, 0, 0.74, 0.03, DARK).box(0.075, 0.13, 0.025, 0, 1.03, 0.022, WOOD);
    for (let i = 0; i < 6; i++) k.block(0.0025, 0.8, 0.002, -0.0125 + i * 0.005, 0.575, 0.051, CREAM);
    for (const s of [-1, 1]) {
      for (const y of [0.99, 1.03, 1.07]) k.ball(0.011, s * 0.047, y, 0.022, METAL, 1, 6);
      k.rod([s * 0.13, 0.005, 0.1], [s * 0.06, 0.12, -0.06], 0.011, INK);
    }
    return k.rod([0, 0.005, -0.16], [0, 0.45, -0.055], 0.011, INK);
  },
  'm2-drums': () => {
    const k = new Kit().tube(0.27, 0.27, 0.36, 0, 0.29, 0, RED, 'z').tube(0.255, 0.255, 0.004, 0, 0.29, 0.183, WHITE, 'z').add(new THREE.TorusGeometry(0.27, 0.014, 6, 28), 0, 0.29, 0.18, METAL).add(new THREE.TorusGeometry(0.27, 0.014, 6, 28), 0, 0.29, -0.18, METAL);
    for (const [x, y, z, r, h] of [[-0.17, 0.68, 0.0, 0.13, 0.17], [0.17, 0.68, 0.0, 0.14, 0.18], [0.47, 0.42, -0.2, 0.18, 0.26], [-0.45, 0.5, -0.24, 0.17, 0.13]] as const) {
      k.tube(r, r, h, x, y, z, RED).tube(r * 0.96, r * 0.96, 0.006, x, y + h / 2, z, WHITE).add(hoop(r, 0.009), x, y + h / 2, z, METAL);
      if (Math.abs(x) > 0.3) around(3, (c, s) => k.rod([x + c * r * 0.6, y - h / 2, z + s * r * 0.6], [x + c * r, 0.005, z + s * r], 0.01, METAL));
      else k.rod([x, y - h / 2, z], [x * 0.4, 0.54, 0], 0.012, METAL);
    }
    for (const [x, y, z, r] of [[-0.5, 1.02, 0.1, 0.2], [0.5, 1.08, 0.1, 0.22]] as const) {
      k.add(cone(r, 0.035, 26), x, y, z, BRASS).rod([x, y, z], [x, 0.2, z], 0.01, METAL);
      around(3, (c, s) => k.rod([x, 0.22, z], [x + c * 0.15, 0.005, z + s * 0.15], 0.009, METAL));
    }
    return k.add(slab(0.15, 0.06), 0, 0.47, -0.48, INK).tube(0.02, 0.02, 0.44, 0, 0.22, -0.48, METAL).tube(0.05, 0.15, 0.03, 0, 0.015, -0.48, METAL);
  },
  'm2-ukulele': () => new Kit().block(0.02, 0.05, 0.02, 0, 0.21, 0.01, DARK).add(slab(0.09, 0.05, 22).rotateX(Math.PI / 2), 0, -0.2, 0.03, '#5fa3a0').add(slab(0.07, 0.049, 20).rotateX(Math.PI / 2), 0, -0.09, 0.03, '#5fa3a0').add(slab(0.026, 0.002, 16).rotateX(Math.PI / 2), 0, -0.11, 0.056, INK).box(0.06, 0.012, 0.008, 0, -0.215, 0.057, DARK).box(0.03, 0.27, 0.018, 0, 0.09, 0.045, DARK).box(0.045, 0.075, 0.016, 0, 0.255, 0.04, OAK),
  'm2-turntable': () => {
    const k = new Kit().box(0.42, 0.08, 0.34, 0, 0.055, 0, WOOD).add(slab(0.14, 0.01, 32), -0.05, 0.1, 0, INK).add(slab(0.045, 0.012, 20), -0.05, 0.101, 0, '#e4746a').tube(0.004, 0.004, 0.016, -0.05, 0.112, 0, METAL).tube(0.022, 0.026, 0.03, 0.15, 0.11, -0.11, METAL).path([[0.15, 0.125, -0.11], [0.14, 0.125, 0.05], [0.07, 0.112, 0.07]], 0.006, METAL).tube(0.014, 0.014, 0.012, 0.16, 0.1, 0.12, BRASS);
    for (const r of [0.07, 0.095, 0.12]) k.add(hoop(r, 0.0012), -0.05, 0.1055, 0, '#5a5d62');
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.tube(0.02, 0.02, 0.018, x * 0.17, 0.009, z * 0.13, INK);
    return k;
  },
  'm2-speaker': () => {
    const k = legs(new Kit(), 0.28, 0.26, 0.1, 0.03, WOOD).box(0.32, 0.6, 0.3, 0, 0.4, 0, WOOD).block(0.28, 0.56, 0.006, 0, 0.4, 0.15, INK);
    for (const [y, r] of [[0.29, 0.11], [0.52, 0.065]] as const) k.add(new THREE.TorusGeometry(r, 0.012, 6, 26), 0, y, 0.156, METAL).tube(r * 0.95, r * 0.6, 0.01, 0, y, 0.156, '#55595e', 'z').ball(r * 0.36, 0, y, 0.157, CREAM, 1, 10);
    return k;
  },
  'm2-vinyls': () => {
    const k = new Kit().box(0.36, 0.02, 0.34, 0, 0.01, 0, OAK);
    for (const x of [-1, 1]) k.box(0.018, 0.2, 0.34, x * 0.172, 0.1, 0, OAK);
    for (const z of [-0.16, 0.16]) k.box(0.36, 0.13, 0.018, 0, 0.075, z, OAK);
    for (let i = 0; i < 9; i++) k.add(new THREE.BoxGeometry(0.3, 0.3, 0.012).rotateX(-0.12), 0, 0.175, -0.12 + i * 0.027, [...RAINBOW, INK, CREAM, MINT][(i * 4) % 9]!);
    return k;
  },
  'm2-gramophone': () => {
    const k = new Kit().box(0.32, 0.13, 0.32, 0, 0.065, 0, DARK).box(0.34, 0.02, 0.34, 0, 0.13, 0, WOOD).add(slab(0.13, 0.01, 28), 0, 0.146, 0.01, INK).add(slab(0.04, 0.012, 18), 0, 0.147, 0.01, RED).path([[-0.02, 0.17, 0.05], [-0.05, 0.2, -0.12], [-0.02, 0.3, -0.17], [0, 0.42, -0.12]], 0.013, BRASS).rod([0.16, 0.07, 0], [0.22, 0.07, 0], 0.007, METAL).rod([0.22, 0.07, 0], [0.22, 0.02, 0], 0.007, METAL);
    const horn = () => new THREE.CylinderGeometry(0.2, 0.02, 0.3, 18, 3, true).rotateX(0.75);
    return k.add(horn(), 0, 0.53, 0, BRASS).add(inside(horn()), 0, 0.53, 0.002, '#e2bd74');
  },
  'm2-mic': () => new Kit().add(slab(0.14, 0.025), 0, 0.0125, 0, INK).tube(0.01, 0.01, 1.3, 0, 0.67, 0, METAL).rod([0, 1.32, 0], [0, 1.4, 0.07], 0.01, METAL).add(new THREE.CylinderGeometry(0.02, 0.014, 0.12, 14).rotateX(0.9), 0, 1.41, 0.1, INK).ball(0.032, 0, 1.45, 0.15, METAL, 1, 12),
  'm2-arcade': () => {
    const k = new Kit().box(0.6, 0.85, 0.62, 0, 0.425, 0, '#3e4a7a').box(0.6, 0.82, 0.3, 0, 1.22, -0.16, '#3e4a7a').box(0.6, 0.2, 0.42, 0, 1.6, -0.1, RED).box(0.52, 0.42, 0.02, 0, 1.2, 0.0, INK, -0.2).box(0.44, 0.34, 0.012, 0, 1.2, 0.014, '#7fd0c4', -0.2).box(0.6, 0.05, 0.3, 0, 0.88, 0.16, INK, 0.12).block(0.5, 0.12, 0.004, 0, 1.6, 0.112, YELLOW);
    k.rod([-0.16, 0.9, 0.16], [-0.16, 0.99, 0.17], 0.008, METAL).ball(0.024, -0.16, 1.0, 0.17, RED, 1, 10);
    [YELLOW, LEAF2, SKY].forEach((c, i) => k.tube(0.018, 0.018, 0.02, 0.04 + i * 0.07, 0.905, 0.17, c));
    for (const [x, y, c] of [[-0.1, 1.27, YELLOW], [0, 1.27, YELLOW], [0.1, 1.27, YELLOW], [0.02, 1.13, RED]] as const) k.block(0.04, 0.03, 0.006, x, y, 0.022 - (y - 1.2) * 0.2, c);
    for (const s of [-1, 1]) k.block(0.006, 0.6, 0.12, s * 0.302, 0.45, 0, YELLOW);
    return k.block(0.16, 0.2, 0.006, 0, 0.35, 0.312, INK);
  },
  'm2-console': () => new Kit().box(0.26, 0.05, 0.18, -0.03, 0.025, -0.04, WHITE).block(0.14, 0.004, 0.02, -0.03, 0.052, -0.02, INK).block(0.02, 0.012, 0.006, 0.06, 0.025, 0.052, RED).box(0.15, 0.028, 0.07, 0.02, 0.014, 0.12, LILAC).block(0.028, 0.006, 0.009, -0.025, 0.031, 0.12, INK).block(0.009, 0.006, 0.028, -0.025, 0.031, 0.12, INK).ball(0.008, 0.062, 0.03, 0.112, RED, 0.8, 7).ball(0.008, 0.048, 0.03, 0.128, YELLOW, 0.8, 7).path([[0.02, 0.012, 0.085], [0.09, 0.006, 0.07], [0.09, 0.012, 0.04]], 0.003, INK),
  'm2-chess': () => {
    const k = new Kit().box(0.34, 0.025, 0.34, 0, 0.0125, 0, DARK);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) k.block(0.038, 0.003, 0.038, -0.133 + c * 0.038, 0.0262, -0.133 + r * 0.038, CREAM);
    for (const [r, color] of [[0, INK], [1, INK], [6, WHITE], [7, WHITE]] as const)
      for (let c = 0; c < 8; c++) {
        const [x, z, h] = [-0.133 + c * 0.038, -0.133 + r * 0.038, r % 7 ? 0.03 : 0.042 + (c === 3 || c === 4 ? 0.014 : 0)];
        k.add(new THREE.CylinderGeometry(0.006, 0.013, h, 7), x, 0.026 + h / 2, z, color).add(new THREE.IcosahedronGeometry(0.0095, 0), x, 0.03 + h, z, color);
      }
    return k;
  },
  'm2-pooltable': () => {
    const k = legs(new Kit(), 1.7, 0.86, 0.68, 0.13, '#6b3f2a').box(1.8, 0.14, 1, 0, 0.7, 0, '#7f4c32').block(1.62, 0.006, 0.82, 0, 0.774, 0, '#3f8a5f');
    for (const s of [-1, 1]) k.box(1.8, 0.05, 0.08, 0, 0.795, s * 0.46, '#7f4c32').box(0.08, 0.05, 1, s * 0.86, 0.795, 0, '#7f4c32');
    for (const x of [-0.8, 0, 0.8]) for (const z of [-0.4, 0.4]) k.tube(0.04, 0.04, 0.012, x, 0.778, z, INK);
    let n = 0;
    for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) k.ball(0.024, 0.3 + r * 0.043, 0.801, (i - r / 2) * 0.05, [...RAINBOW, INK, ROSE, DEEP, DARK][n++]!, 1, 8);
    return k.ball(0.024, -0.45, 0.801, 0, WHITE, 1, 8).rod([-0.75, 0.83, 0.3], [0.25, 0.815, 0.12], 0.009, OAK);
  },
  'm2-dartboard': () => {
    const k = new Kit().tube(0.24, 0.24, 0.03, 0, 0, 0.015, INK, 'z');
    for (let i = 0; i < 20; i++) {
      k.add(new THREE.CircleGeometry(0.19, 2, (i * Math.PI) / 10, Math.PI / 10), 0, 0, 0.031, i % 2 ? CREAM : '#3a3b40');
      for (const [a, b] of [[0.18, 0.192], [0.1, 0.112]] as const) k.add(new THREE.RingGeometry(a, b, 2, 1, (i * Math.PI) / 10, Math.PI / 10), 0, 0, 0.0318, i % 2 ? LEAF : RED);
    }
    k.tube(0.022, 0.022, 0.004, 0, 0, 0.032, LEAF, 'z').tube(0.01, 0.01, 0.004, 0, 0, 0.034, RED, 'z');
    for (const [x, y, c] of [[0.05, 0.07, RED], [-0.03, 0.02, BLUE]] as const) k.rod([x, y, 0.03], [x + 0.005, y + 0.01, 0.1], 0.004, METAL).add(cone(0.014, 0.035, 4).rotateX(-Math.PI / 2), x + 0.006, y + 0.012, 0.11, c);
    return k;
  },
  'm2-disco': () => new Kit().block(0.06, 0.06, 0.02, 0, 0.26, 0.01, INK).rod([0, 0.26, 0.01], [0, 0.26, 0.17], 0.009, INK).rod([0, 0.26, 0.16], [0, 0.08, 0.16], 0.004, INK).add(new THREE.IcosahedronGeometry(0.13, 2), 0, -0.05, 0.16, '#cfd6da').add(hoop(0.131, 0.005), 0, -0.05, 0.16, '#9fc7d6').add(hoop(0.113, 0.005), 0, 0.02, 0.16, '#e2b3c4').add(hoop(0.113, 0.005), 0, -0.12, 0.16, '#e6cf8a'),

  // ---- Parties ----
  'f-xmas': () => {
    const k = new Kit().tube(0.15, 0.12, 0.2, 0, 0.1, 0, RED).tube(0.05, 0.05, 0.2, 0, 0.25, 0, DARK);
    for (const [y, r, h] of [[0.55, 0.45, 0.5], [0.85, 0.36, 0.46], [1.14, 0.27, 0.42], [1.4, 0.17, 0.34]] as const) k.add(cone(r, h, 16), 0, y, 0, y === 0.85 || y === 1.4 ? '#3f7355' : DEEP);
    for (let i = 0; i < 24; i++) {
      const [t, a] = [i / 24, i * 2.4];
      const r = 0.4 - t * 0.31;
      k.ball(0.027, Math.cos(a) * r, 0.42 + t * 0.98, Math.sin(a) * r, [RED, YELLOW, '#dfe6ea', '#e0914f'][i % 4]!, 1, 7);
    }
    return k.add(star(0.09, 0.03), 0, 1.63, 0, '#ffd75e');
  },
  'f-gifts': () => {
    const k = new Kit();
    gift(k, -0.12, 0, 0, 0.26, 0.2, 0.24, RED, YELLOW);
    gift(k, 0.14, 0, 0.03, 0.2, 0.15, 0.2, MINT, WHITE);
    return gift(k, -0.1, 0.2, 0, 0.17, 0.11, 0.15, YELLOW, RED);
  },
  'f-gift': () => gift(new Kit(), 0, 0, 0, 0.2, 0.14, 0.17, LILAC, WHITE),
  'f-balloons': () => {
    const k = new Kit();
    gift(k, 0, 0, 0, 0.13, 0.1, 0.13, WHITE, ROSE);
    for (const [x, y, z, c] of [[-0.17, 1.3, 0, ROSE], [0.15, 1.36, 0.04, SKY], [0, 1.58, -0.04, YELLOW], [0.02, 1.2, 0.15, MINT], [-0.03, 1.38, -0.18, LILAC]] as const) k.rod([0, 0.1, 0], [x, y - 0.17, z], 0.0025, CREAM).ball(0.135, x, y, z, c, 1.2, 14).add(cone(0.018, 0.03, 6), x, y - 0.165, z, c);
    return k;
  },
  'f-birthday': () => {
    const k = new Kit().add(slab(0.17, 0.012), 0, 0.006, 0, WHITE).add(slab(0.14, 0.09, 28), 0, 0.057, 0, PINK).add(slab(0.095, 0.075, 24), 0, 0.139, 0, WHITE).add(hoop(0.14, 0.01), 0, 0.1, 0, WHITE).add(hoop(0.095, 0.009), 0, 0.176, 0, ROSE);
    around(12, (c, s, i) => k.ball(0.012, c * 0.142, 0.055, s * 0.142, RAINBOW[i % 6]!, 1, 6));
    around(5, (c, s, i) => k.tube(0.006, 0.006, 0.055, c * 0.055, 0.203, s * 0.055, RAINBOW[i]!).add(cone(0.007, 0.022, 6), c * 0.055, 0.242, s * 0.055, '#ffc04a'));
    return k;
  },
  'f-pumpkin': () => {
    const k = new Kit();
    around(9, (c, s) => k.add(ovoid(0.06, 0.09, 0.06), c * 0.065, 0.09, s * 0.065, '#e0813a'));
    k.path([[0, 0.17, 0], [0.01, 0.21, 0], [0.035, 0.235, 0]], 0.014, LEAF);
    for (const s of [-1, 1]) k.add(cone(0.024, 0.036, 3).rotateX(0.05), s * 0.046, 0.115, 0.108, '#ffe08a');
    return k.block(0.085, 0.018, 0.03, 0, 0.062, 0.108, '#ffe08a').block(0.018, 0.018, 0.034, 0.02, 0.074, 0.108, '#e0813a');
  },
  'f-ghost': () => {
    const k = new Kit().tube(0.06, 0.09, 0.15, 0, 0.085, 0, '#fbf8f2').ball(0.062, 0, 0.17, 0, '#fbf8f2', 1.05, 16);
    around(8, (c, s) => k.ball(0.028, c * 0.068, 0.02, s * 0.068, '#fbf8f2', 0.75, 7));
    for (const s of [-1, 1]) k.add(ovoid(0.01, 0.015, 0.006), s * 0.022, 0.18, 0.06, INK).ball(0.022, s * 0.078, 0.125, 0.02, '#fbf8f2', 1, 8);
    return k.add(ovoid(0.009, 0.012, 0.006), 0, 0.152, 0.063, INK).add(cone(0.045, 0.09, 12), 0.012, 0.265, 0, LILAC);
  },
  'f-snowman': () => {
    const k = new Kit().ball(0.17, 0, 0.15, 0, '#fbfaf6', 0.95, 18).ball(0.125, 0, 0.38, 0, '#fbfaf6', 0.95, 16).ball(0.09, 0, 0.56, 0, '#fbfaf6', 1, 16).add(cone(0.016, 0.09, 8).rotateX(Math.PI / 2), 0, 0.56, 0.125, ORANGE).tube(0.1, 0.1, 0.012, 0, 0.635, 0, INK).tube(0.065, 0.065, 0.1, 0, 0.69, 0, INK).tube(0.067, 0.067, 0.02, 0, 0.655, 0, RED).add(hoop(0.09, 0.022), 0, 0.485, 0, RED).box(0.045, 0.14, 0.02, 0.05, 0.42, 0.115, RED);
    for (const s of [-1, 1]) k.ball(0.01, s * 0.03, 0.59, 0.083, INK, 1, 7).path([[s * 0.11, 0.4, 0], [s * 0.21, 0.47, 0], [s * 0.26, 0.53, 0.01]], 0.007, DARK);
    for (const y of [0.42, 0.36, 0.3]) k.ball(0.011, 0, y, y === 0.3 ? 0.12 : 0.121, INK, 1, 7);
    return k;
  },
  'f-wreath': () => {
    const k = new Kit().add(new THREE.TorusGeometry(0.17, 0.035, 7, 26), 0, 0, 0.035, DEEP);
    around(26, (c, s, i) => k.add(new THREE.IcosahedronGeometry(0.036, 0), c * (0.17 + (i % 3 - 1) * 0.026), s * (0.17 + (i % 3 - 1) * 0.026), 0.05, i % 2 ? DEEP : '#4f8a63'));
    around(9, (c, s) => k.ball(0.015, c * 0.17, s * 0.17, 0.085, RED, 1, 7), 0.2);
    for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.036, 0.013, 6, 14).scale(1.3, 0.85, 1), s * 0.045, -0.17, 0.085, YELLOW).add(new THREE.BoxGeometry(0.022, 0.1, 0.008).rotateZ(s * 0.3), s * 0.024, -0.225, 0.08, YELLOW);
    return k;
  },
  'f-stockings': () => {
    const k = new Kit().rod([-0.4, 0.17, 0.02], [0.4, 0.17, 0.02], 0.007, DARK);
    [[-0.26, RED, WHITE], [0, DEEP, YELLOW], [0.26, WHITE, RED]].forEach(([x, c, cuff]) => k.box(0.1, 0.2, 0.04, x as number, 0.03, 0.028, c as string).box(0.16, 0.085, 0.042, (x as number) + 0.03, -0.09, 0.028, c as string).box(0.12, 0.06, 0.05, x as number, 0.13, 0.028, cuff as string));
    return k;
  },
  'f-lights': () => {
    const k = new Kit();
    let last: P3 | null = null;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const at: P3 = [-0.85 + t * 1.7, 0.1 - Math.abs(Math.sin(t * Math.PI * 2)) * 0.16, 0.02];
      if (last) k.rod(last, at, 0.004, INK);
      if (i % 2) k.add(ovoid(0.018, 0.027, 0.018), at[0], at[1] - 0.034, 0.024, ['#ffd98a', '#ffb3a0', '#cfe8a8', '#aedcf0'][((i - 1) / 2) % 4]!).tube(0.009, 0.009, 0.014, at[0], at[1] - 0.007, 0.022, INK);
      last = at;
    }
    return k;
  },
  'f-fans': () => {
    const k = new Kit();
    for (const [x, y, r, a, b] of [[-0.28, 0.06, 0.17, ROSE, WHITE], [0.05, 0.12, 0.2, YELLOW, ORANGE], [0.33, -0.02, 0.15, SKY, WHITE], [-0.07, -0.16, 0.12, MINT, YELLOW], [0.17, -0.18, 0.09, LILAC, WHITE]] as const) {
      for (let i = 0; i < 20; i++) k.add(new THREE.CircleGeometry(r, 1, (i * Math.PI) / 10, Math.PI / 10), x, y, 0.01 + r * 0.12, i % 2 ? a : b);
      k.tube(r * 0.24, r * 0.24, 0.008, x, y, 0.014 + r * 0.12, a, 'z').block(0.02, 0.02, 0.02, x, y, 0.01, a);
    }
    return k;
  },
  'f-lantern-star': () => {
    const k = new Kit().rod([0, 0.26, 0.05], [0, 0.4, 0.02], 0.004, DARK).block(0.03, 0.03, 0.02, 0, 0.4, 0.01, DARK).add(star(0.24, 0.05), 0, 0.02, 0.05, '#f0584a').add(star(0.15, 0.056), 0, 0.02, 0.05, '#ffd75e').add(new THREE.TorusGeometry(0.25, 0.007, 6, 30), 0, 0.02, 0.05, BRASS);
    around(5, (c, s) => k.add(new THREE.CircleGeometry(0.02, 8), c * 0.055, 0.02 + s * 0.055, 0.0795, '#8fd0a0'), Math.PI / 2);
    for (const x of [-0.03, 0, 0.03]) k.rod([x, -0.23, 0.05], [x * 1.4, -0.34, 0.05], 0.004, YELLOW);
    return k;
  },
  'f-mooncakes': () => {
    const k = new Kit().add(slab(0.15, 0.012, 28), 0, 0.006, 0, '#4f7f92').add(hoop(0.145, 0.006), 0, 0.013, 0, WHITE);
    for (const [x, z, y, c] of [[-0.058, 0.035, 0, '#c98744'], [0.058, 0.035, 0, '#b8743a'], [0, -0.06, 0, '#e9d9b0'], [0, 0.006, 0.042, '#d39550']] as const) {
      k.add(slab(0.05, 0.04, 16), x, y + 0.033, z, c).add(hoop(0.045, 0.004), x, y + 0.054, z, '#9a5c2c');
      around(6, (cx, s) => k.block(0.012, 0.004, 0.012, x + cx * 0.025, y + 0.055, z + s * 0.025, '#9a5c2c'));
    }
    return k;
  },
};
