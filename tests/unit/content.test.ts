import { describe, expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { ALL_NAMES, LEVELS, STYLES, STYLE_NAMES, levelById, wishCount } from '../../src/content/levels';
import { createHash } from 'node:crypto';
import { orderId } from '../../src/content/levels/orders';
import { makeWishes } from '../../src/core/wishes';
import type { ItemDef } from '../../src/core/items';
import { checkRooms } from './rooms';
import { itemGeometry } from '../../src/render/models';

const defs = catalog as ItemDef[];

describe.each(defs)('item $id', (def) => {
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
  expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
});

checkRooms(LEVELS);
