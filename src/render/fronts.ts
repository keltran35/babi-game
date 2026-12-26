import * as THREE from 'three';
import { ROAD, WALL, reachOf, type Opening, type Outside } from '../core/openings';
import type { LevelDef } from '../core/room';
import { Kit } from './kit';

/** Everything here is in the wall's own space: x from its middle, y up, z into the room. */

const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

/** A closed door in its frame, drawn to suit the style of the room. */
export function doorGeometry(level: LevelDef, o: Opening, wallWidth: number): THREE.BufferGeometry {
  const k = new Kit();
  const x = o.x + o.w / 2 - wallWidth / 2;
  const { w, h } = o;
  const T = 0.06;
  const frame = level.frame;
  const leaf = level.skirting === frame ? shade(frame, 1.25) : level.skirting;
  for (const s of [-1, 1]) k.block(T, h + T, 0.09, x + s * (w / 2 + T / 2), (h + T) / 2, 0.04, frame);
  k.block(w, T, 0.09, x, h + T / 2, 0.04, frame);
  k.block(w, 0.03, 0.1, x, 0.015, 0.045, shade(frame, 0.8));
  const knob = (at: number, color = '#d9b45c') => k.tube(0.045, 0.045, 0.012, at, 1, 0.05, shade(color, 0.8), 'z').ball(0.032, at, 1, 0.085, color, 1, 10);

  if (level.style === 'japanese') {
    // Two paper screens that slide past each other.
    for (const s of [-1, 1]) {
      const at = x + (s * w) / 4;
      const z = s < 0 ? 0.03 : 0.05;
      k.block(w / 2 + 0.02, h, 0.016, at, h / 2, z, '#f6efdd');
      for (const e of [-1, 1]) k.block(0.035, h, 0.028, at + e * (w / 4 - 0.01), h / 2, z, frame);
      for (const y of [0.05, 0.62, h - 0.03]) k.block(w / 2, y === 0.62 ? 0.04 : 0.06, 0.028, at, y, z, frame);
      k.block(0.014, h - 0.62, 0.024, at, (h + 0.62) / 2, z, frame);
      for (let y = 0.95; y < h - 0.1; y += 0.3) k.block(w / 2, 0.014, 0.024, at, y, z, frame);
      k.block(w / 2, 0.55, 0.022, at, 0.33, z, shade(frame, 1.5));
    }
  } else if (level.style === 'industrial') {
    k.block(w, h, 0.04, x, h / 2, 0.02, '#7c4a3a');
    for (const y of [0.1, 0.75, 1.4, h - 0.06]) k.block(w, 0.09, 0.02, x, y, 0.05, '#5b3a30');
    for (const s of [-1, 1]) for (const y of [0.1, 0.75, 1.4, h - 0.06]) for (const i of [0.36, 0.12]) k.tube(0.014, 0.014, 0.014, x + s * i, y, 0.065, '#a9a39a', 'z');
    k.block(0.03, 0.34, 0.05, x + w / 2 - 0.12, 1.08, 0.09, '#c9c4ba');
  } else if (['hanoi', 'indochine', 'mediterranean'].includes(level.style)) {
    // Double doors, louvred above and panelled below.
    for (const s of [-1, 1]) {
      const at = x + (s * w) / 4;
      const wide = w / 2 - 0.008;
      k.block(wide, h, 0.03, at, h / 2, 0.015, shade(leaf, 0.75));
      for (const e of [-1, 1]) k.block(0.055, h, 0.045, at + e * (wide / 2 - 0.0275), h / 2, 0.03, leaf);
      for (const y of [0.06, 0.8, h - 0.04]) k.block(wide, 0.09, 0.045, at, y, 0.03, leaf);
      for (let y = 0.9; y < h - 0.12; y += 0.075) k.block(wide - 0.11, 0.045, 0.035, at, y, 0.028, leaf);
      k.block(wide - 0.18, 0.5, 0.04, at, 0.43, 0.025, leaf);
    }
    knob(x + 0.05);
  } else if (['bauhaus', 'minimal', 'nordic'].includes(level.style)) {
    const plain = level.style === 'bauhaus' ? '#c8412f' : level.style === 'nordic' ? '#8fa8a0' : shade(frame, 1.12);
    k.block(w, h, 0.04, x, h / 2, 0.02, plain);
    if (level.style === 'bauhaus') k.tube(0.17, 0.17, 0.02, x, 1.6, 0.045, '#2b2b2e', 'z').tube(0.14, 0.14, 0.022, x, 1.6, 0.048, '#dcebee', 'z');
    else k.block(0.13, 1.2, 0.012, x - w / 4, 1.3, 0.043, '#dcebee');
    k.block(0.12, 0.022, 0.022, x + w / 2 - 0.12, 1, 0.085, '#d8d8d4').block(0.022, 0.022, 0.05, x + w / 2 - 0.07, 1, 0.06, '#d8d8d4');
  } else {
    // Four raised panels.
    k.block(w, h, 0.035, x, h / 2, 0.018, leaf);
    for (const s of [-1, 1])
      for (const [y, tall] of [[0.52, 0.72], [1.48, 0.9]] as const) {
        k.block(w / 2 - 0.13, tall, 0.012, x + s * (w / 4 - 0.02), y, 0.038, shade(leaf, 0.78));
        k.block(w / 2 - 0.2, tall - 0.07, 0.02, x + s * (w / 4 - 0.02), y, 0.042, shade(leaf, 1.08));
      }
    knob(x + w / 2 - 0.09);
  }
  return k.build();
}

/** What frames an open front: a rolled-up shutter, or a timber frame with an airy grille above. */
export function frontGeometry(level: LevelDef, o: Opening, wallWidth: number): THREE.BufferGeometry {
  const k = new Kit();
  const x = o.x + o.w / 2 - wallWidth / 2;
  const { w, h } = o;
  if (level.style === 'tet' || level.style === 'cafecoc') {
    const c = level.frame;
    for (const s of [-1, 1]) k.block(0.09, h, WALL + 0.08, x + s * (w / 2 - 0.045), h / 2, -WALL / 2, c);
    k.block(w, 0.09, WALL + 0.08, x, h - 0.045, -WALL / 2, c).block(w, 0.06, WALL, x, h - 0.38, -WALL / 2, c);
    const n = Math.round(w / 0.14);
    for (let i = 1; i < n; i++) k.block(0.025, 0.3, 0.03, x - w / 2 + (i * w) / n, h - 0.22, -WALL / 2, c);
  } else {
    const steel = '#aeb6b4';
    k.block(w + 0.1, 0.26, 0.2, x, h - 0.1, 0.06, shade(steel, 0.85));
    for (let i = 0; i < 4; i++) k.block(w - 0.06, 0.05, 0.03, x, h - 0.26 - i * 0.06, -WALL / 2, i % 2 ? steel : shade(steel, 0.9));
    k.block(w - 0.06, 0.03, 0.06, x, h - 0.49, -WALL / 2, shade(steel, 0.6));
    for (const s of [-1, 1]) k.block(0.05, h, 0.07, x + s * (w / 2 - 0.025), h / 2, -WALL / 2, shade(steel, 0.7));
  }
  return k.build();
}

const PAVING: Record<string, [string, string]> = {
  taphoa: ['#c9b9a0', '#bda88c'], pho: ['#c98f78', '#d9b79a'], cafecoc: ['#b9b5a6', '#a9a898'], banhmi: ['#d9b36a', '#c9a05c'], hottoc: ['#b7c0ba', '#a6b1ac'],
};

/** The ground outside, cut off cleanly like the rest of the model: pavement, kerb and road, or a tiled yard. */
export function outsideGeometry(level: LevelDef, outside: Outside, o: Opening, wallWidth: number): THREE.BufferGeometry {
  const k = new Kit();
  const wide = wallWidth + WALL * 2;
  const end = reachOf(outside);
  const deep = end - WALL;
  const middle = -WALL - deep / 2;
  const [a, b] = outside === 'yard' ? ['#c08468', '#b47659'] : PAVING[level.style] ?? ['#c4beb0', '#b5afa2'];
  // Joints show the bed between the tiles; tiles end level with the floor inside.
  k.block(wide, 0.24, deep, 0, -0.13, middle, shade(a, 0.62));
  const size = outside === 'yard' ? 0.3 : 0.4;
  const [nx, nz] = [Math.round(wide / size), Math.round(deep / size)];
  const [sx, sz] = [wide / nx, deep / nz];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      k.block(sx - 0.014, 0.012, sz - 0.014, (i + 0.5) * sx - wide / 2, -0.008, -WALL - (j + 0.5) * sz, (i + j) % 2 ? a : b);
  if (outside === 'yard') {
    // A knee-high wall with a gap to walk through.
    const gap = 1.7;
    const middleX = o.x + o.w / 2 - wallWidth / 2;
    for (const s of [-1, 1]) {
      const from = middleX + (s * gap) / 2;
      const to = (s * wide) / 2;
      const len = Math.abs(to - from);
      k.block(len, 0.26, 0.12, (from + to) / 2, 0.13, -end - 0.06, '#e8d9b8').block(len + 0.03, 0.04, 0.17, (from + to) / 2, 0.28, -end - 0.06, '#b4553c');
      k.block(0.2, 0.5, 0.2, from + s * 0.1, 0.25, -end - 0.06, '#e8d9b8').block(0.25, 0.05, 0.25, from + s * 0.1, 0.52, -end - 0.06, '#b4553c');
    }
    k.block(wide, 0.24, 0.16, 0, -0.121, -end - 0.08, shade(a, 0.62));
    return k.build();
  }
  const stones = Math.round(wide / 0.8);
  for (let i = 0; i < stones; i++) k.block(wide / stones - 0.012, 0.25, 0.14, ((i + 0.5) * wide) / stones - wide / 2, -0.123, -end - 0.07, '#cfcabd');
  const road = ROAD - 0.14;
  k.block(wide, 0.12, road, 0, -0.19, -end - 0.14 - road / 2, '#5d5c5e');
  k.block(0.5, 0.004, 0.16, wide / 2 - 0.9, -0.128, -end - 0.25, '#3a3a3c');
  for (let i = 0; i < 6; i++) k.block(0.03, 0.006, 0.13, wide / 2 - 1.1 + i * 0.08, -0.126, -end - 0.25, '#8d8c8a');
  for (let at = -wide / 2 + 0.5; at < wide / 2 - 0.3; at += 1.4) k.block(0.7, 0.004, 0.07, at + 0.1, -0.128, -end - 0.14 - road + 0.09, '#e9e2cf');
  return k.build();
}
