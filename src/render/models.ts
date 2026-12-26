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
    const spines = [RED, TEAL, YELLOW, CREAM, GREEN, '#8b6fa0'];
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 7 - row; i++) {
        const h = 0.22 + ((i * 7 + row * 3) % 5) * 0.02;
        k.box(0.055, h, 0.2, -0.34 + i * 0.066 + (row % 2) * 0.24, 0.08 + row * 0.4055 + h / 2, 0.01, spines[(i + row * 2) % 6]!);
      }
    return k;
  },
  cabinet: () => legs(new Kit(), 0.86, 0.41, 0.14, 0.06, DARK)
    .box(0.9, 0.66, 0.45, 0, 0.45, 0, DARK)
    .box(0.92, 0.035, 0.45, 0, 0.785, 0, WOOD)
    .box(0.4, 0.54, 0.02, -0.215, 0.45, 0.225, WOOD)
    .box(0.4, 0.54, 0.02, 0.215, 0.45, 0.225, WOOD)
    .box(0.28, 0.4, 0.012, -0.215, 0.45, 0.236, '#bcd3c9')
    .box(0.28, 0.4, 0.012, 0.215, 0.45, 0.236, '#bcd3c9')
    .ball(0.02, -0.035, 0.45, 0.245, YELLOW)
    .ball(0.02, 0.035, 0.45, 0.245, YELLOW),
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
    .box(0.12, 0.14, 0.006, 0, -0.09, 0.014, DARK).box(0.24, 0.018, 0.006, 0, -0.2, 0.014, METAL).ball(0.05, 0, 0.14, 0.012, YELLOW, 1, 10),
};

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
