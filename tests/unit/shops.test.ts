import { levelById } from '../../src/content/levels';
import { shopOrderId } from '../../src/content/levels/orders';
import { checkRooms } from './rooms';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef } from '../../src/core/items';
import { buildSurfaces, type LevelDef } from '../../src/core/room';
import { makeWishes } from '../../src/core/wishes';
import { SHOPS, SHOP_NAMES, wishCount } from '../../src/content/levels';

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

it('the altar is set on the altar, not on the tea table', () => {
  const { put, met } = open('tet');
  const [table, altar] = [put('e-table', 'floor', 2, 5), put('e-altar', 'floor', 5, 7)];
  const set = (on: string) => [['e-fruit', -0.35], ['e-incense', 0], ['e-chung', 0.35]].forEach(([item, x]) => put(item as string, on, x as number, 0));
  set(table);
  expect(met('bantho')).toBe(false);
  set(altar);
  expect(met('bantho')).toBe(true);
});

const defs = new Map((catalog as ItemDef[]).map((d) => [d.id, d]));
it.each(SHOPS.flatMap((s) => s.sets!.filter((w) => w.together).map((w) => [s.id, w.id] as const)))('%s: everything for "%s" fits where the owner wants it', (shop, id) => {
  const level: LevelDef = { ...SHOPS.find((s) => s.id === shop)!, room: { width: 8, depth: 8, height: 3 } };
  const wish = level.sets!.find((w) => w.id === id)!;
  const stock = level.boxes.flatMap((b) => b.items).map((i) => defs.get(i)!);
  const is = (d: ItemDef, name: string) => d.id === name || !!d.tags?.includes(name);
  const surfaces = buildSurfaces(level);
  const items = new RoomItems(level, surfaces, catalog as ItemDef[]);
  const stand = stock.find((d) => (wish.on ? is(d, wish.on) : d.tags?.includes('table')))!;
  items.put({ uid: 'x:0', item: stand.id, on: 'floor', x: 4, y: 4, rot: 0, level: 0 });
  let n = 0;
  for (const [name, count] of Object.entries(wish.together!))
    for (const d of stock.filter((q) => is(q, name)).slice(0, count)) {
      const uid = `x:${++n}`;
      const steps = Array.from({ length: Math.ceil(stand.w / 0.02) }, (_, i) => i * 0.02 - stand.w / 2);
      const spot = stand.tops!.flatMap((_, level) => steps.map((x) => items.settle({ uid, item: d.id, on: 'x:0', x, y: 0, rot: 0, level }))).find((p) => items.fits(p));
      expect(spot, d.id).toBeTruthy();
      items.put(spot!);
    }
  expect(makeWishes(level, catalog as ItemDef[], 10, SHOP_NAMES).find((w) => w.id === `set-${id}`)!.met({ items, surfaces })).toBe(true);
});

it('shops and shop orders that players may have started never change', () => {
  const all = [...SHOPS, ...Array.from({ length: 60 }, (_, i) => levelById(shopOrderId(i + 1))!)];
  const print = JSON.stringify(all.map((l) => [l, makeWishes(l, catalog as ItemDef[], wishCount(l), SHOP_NAMES).map((w) => [w.id, w.text])]));
  expect(createHash('sha256').update(print).digest('hex').slice(0, 16)).toBe('824bdd0c8293423e');
});

it('a sign has to hang high', () => {
  const { put, met } = open('taphoa');
  put('t-sign', 'west', 3, 1.5);
  expect(met('bien')).toBe(false);
  put('t-sign', 'east', 3, 2.3);
  expect(met('bien')).toBe(true);
});
