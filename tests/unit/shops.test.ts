import { levelById } from '../../src/content/levels';
import { shopOrderId } from '../../src/content/levels/orders';
import { checkRooms } from './rooms';
import { expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef } from '../../src/core/items';
import { buildSurfaces, type LevelDef } from '../../src/core/room';
import { makeWishes } from '../../src/core/wishes';
import { SHOPS, SHOP_NAMES } from '../../src/content/levels';

checkRooms(Array.from({ length: 40 }, (_, i) => levelById(shopOrderId(i + 1))!));

it('every kind of shop comes up in any six orders, and the same number is the same shop', () => {
  expect(new Set([1, 2, 3, 4, 5, 6].map((n) => levelById(shopOrderId(n))!.style)).size).toBe(6);
  expect(levelById(shopOrderId(9))).toEqual(levelById(shopOrderId(9)));
  for (const id of ['quan-0', 'quan-x', 'quan-']) expect(levelById(id)).toBeUndefined();
});

/** A shop with room to spare, and a way to put its things anywhere. */
function open(id: string) {
  const level: LevelDef = { ...SHOPS.find((s) => s.id === id)!, room: { width: 8, depth: 8, height: 3 } };
  const surfaces = buildSurfaces(level);
  const items = new RoomItems(level, surfaces, catalog as ItemDef[]);
  const wishes = makeWishes(level, catalog as ItemDef[], 10, SHOP_NAMES);
  let n = 0;
  return {
    put: (item: string, on: string, x: number, y: number) => {
      const uid = `x:${++n}`;
      items.put({ uid, item, on, x, y, rot: 0, level: 0 });
      return uid;
    },
    met: (wish: string) => wishes.find((w) => w.id === `set-${wish}`)!.met({ items, surfaces }),
  };
}

it('a customer order counts only on one and the same table', () => {
  const { put, met } = open('pho');
  const [a, b] = [put('p-table', 'floor', 2, 5), put('p-table', 'floor', 5, 5)];
  put('p-bowl', a, -0.3, 0);
  put('p-quay', a, 0, 0);
  put('p-bowl', b, 0, 0);
  expect(met('khach')).toBe(false);
  put('p-bowl', a, 0.3, 0);
  expect(met('khach')).toBe(true);
});

it('stools of either colour gather round a table', () => {
  const { put, met } = open('cafecoc');
  put('c-table', 'floor', 4, 4);
  for (const [x, y] of [[3.4, 4], [4.6, 4], [4, 3.4]] as const) put('c-stool', 'floor', x, y);
  put('c-stoolb', 'floor', 7, 7);
  expect(met('bancoc')).toBe(false);
  put('c-stoolb', 'floor', 4, 4.6);
  expect(met('bancoc')).toBe(true);
});

it.each([['north', 3, 7.7], ['south', 5, 0.3], ['west', 6, 6], ['east', 2, 6]] as const)('things on the %s wall are measured from where they hang', (wall, along, y) => {
  const x = { north: 3, south: 3, west: 0.3, east: 7.7 }[wall];
  const near = open('tet');
  near.put('e-altar', 'floor', x, y);
  near.put('e-couplet', wall, along, 1.8);
  expect(near.met('caudoi')).toBe(true);
  const far = open('tet');
  far.put('e-altar', 'floor', x, y);
  far.put('e-couplet', wall, along > 4 ? along - 3 : along + 3, 1.8);
  expect(far.met('caudoi')).toBe(false);
});

it('a sign has to hang high', () => {
  const { put, met } = open('taphoa');
  put('t-sign', 'west', 3, 1.5);
  expect(met('bien')).toBe(false);
  put('t-sign', 'east', 3, 2.3);
  expect(met('bien')).toBe(true);
});
