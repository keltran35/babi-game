import { describe, expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { CATALOG } from '../../src/content/catalog';
import plus from '../../src/content/catalogPlus.json';
import { FLOORS } from '../../src/render/floors';
import { PAPERS } from '../../src/render/papers';
import { ALL_NAMES, LEVELS, STYLES, STYLE_NAMES, levelById, wishCount } from '../../src/content/levels';
import { createHash } from 'node:crypto';
import { orderId } from '../../src/content/levels/orders';
import { makeWishes } from '../../src/core/wishes';
import type { ItemDef } from '../../src/core/items';
import { checkRooms } from './rooms';
import { itemGeometry } from '../../src/render/models';

const defs = catalog as ItemDef[];

describe.each(CATALOG)('item $id', (def) => {
  it('has a model that matches its footprint', () => {
    const g = itemGeometry(def.id);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const size = { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z };
    for (const k of ['w', 'h', 'd'] as const) {
      expect(size[k], k).toBeLessThanOrEqual(def[k] + 0.03);
      if (def.kind !== 'wall' || k !== 'd') expect(size[k], k).toBeGreaterThan(def[k] * 0.7);
    }
    if (def.kind === 'wall') expect(b.min.z).toBeGreaterThan(-0.01);
    else expect(Math.abs(b.min.y)).toBeLessThan(0.012);
    expect(ALL_NAMES[def.style]).toBeTruthy();
  });
});


it('rooms and orders that players may have started never change', () => {
  const all = [...STYLES, ...Array.from({ length: 60 }, (_, i) => levelById(orderId(i + 1))!)];
  const print = JSON.stringify(all.map((l) => [l, makeWishes(l, defs, wishCount(l), STYLE_NAMES).map((w) => [w.id, w.text])]));
  expect(createHash('sha256').update(print).digest('hex').slice(0, 16)).toBe('e3c02a39e0060569');
});

it('has no two items with the same id', () => {
  expect(new Set(CATALOG.map((d) => d.id)).size).toBe(CATALOG.length);
});

it('makes the same wishes whether or not the later pieces are known', () => {
  for (const l of LEVELS) expect(makeWishes(l, CATALOG, wishCount(l), STYLE_NAMES).map((w) => w.id)).toEqual(makeWishes(l, defs, wishCount(l), STYLE_NAMES).map((w) => w.id));
});

it('keeps the numbers of patterns that saves refer to, and gives each its own name', () => {
  expect([FLOORS[0], FLOORS[18], PAPERS[0], PAPERS[14]].map((p) => p!.name)).toEqual(['Gạch bông hoa', 'Gạch bông lá', 'Giấy cũ', 'Ca rô bếp']);
  for (const list of [FLOORS, PAPERS]) expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
  expect(PAPERS.length).toBeLessThan(253); // higher numbers mean paint
});

checkRooms(LEVELS);

describe('new models', () => {
  it('keep every shelf as high as the rules think it is', () => {
    for (const def of plus as ItemDef[]) {
      if ((def.tops?.length ?? 0) < 2) continue;
      const pos = itemGeometry(def.id).getAttribute('position');
      def.tops!.slice(0, -1).forEach((top, i) => {
        const allowed = def.tops![i + 1]! - 0.03;
        // Straight up from the middle of the board, a little off centre to miss the edges of triangles.
        const [x, z] = [0.0137 + def.w * 0.21, 0.0171];
        let above = Infinity;
        for (let t = 0; t < pos.count; t += 3) {
          const [a, b, c] = [t, t + 1, t + 2].map((k) => [pos.getX(k), pos.getY(k), pos.getZ(k)] as const);
          const area = (b![2] - c![2]) * (a![0] - c![0]) + (c![0] - b![0]) * (a![2] - c![2]);
          if (Math.abs(area) < 1e-12) continue;
          const u = ((b![2] - c![2]) * (x - c![0]) + (c![0] - b![0]) * (z - c![2])) / area;
          const v = ((c![2] - a![2]) * (x - c![0]) + (a![0] - c![0]) * (z - c![2])) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const y = u * a![1] + v * b![1] + (1 - u - v) * c![1];
          if (y > top + 0.012) above = Math.min(above, y);
        }
        expect(above, `${def.id}, board ${i}`).toBeGreaterThan(allowed - 0.02);
      });
    }
  });

  it('have the head of every bed at the back, on a short side', () => {
    for (const def of CATALOG) if (def.tags?.includes('bed')) expect(def.d, def.id).toBeGreaterThan(def.w);
  });
});
