import { describe, expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { LEVELS, STYLE_NAMES, levelById } from '../../src/content/levels';
import { orderId } from '../../src/content/levels/orders';
import { RoomItems, type ItemDef, type Placed } from '../../src/core/items';
import { buildSurfaces, type LevelDef, type Surface } from '../../src/core/room';
import { Channel } from '../../src/core/surfaceMask';
import { hueOf, makeWishes } from '../../src/core/wishes';

const defs = catalog as ItemDef[];
// A big plain room with one of everything a wish can ask for.
const items = ['s-bed', 'desk', 'chair', 'shelf', 'plant', 'rug', 'lamp', 'book1', 'book2', 'book3', 'book4', 'book5', 'book6', 'mug', 'teaset', 'vase', 'globe', 'candle', 'frame', 'clock', 'hat', 'picture'];
const level: LevelDef = { ...LEVELS[0]!, seed: 7, room: { width: 8, depth: 8, height: 3 }, windows: [{ wall: 'north', x: 5, y: 1, w: 1, h: 1, cols: 1, rows: 1 }], boxes: [{ id: 'a', label: '', x: 7, y: 7, items }] };
const HEX: Record<string, string> = { red: '#d04030', yellow: '#e0c030', green: '#40a050', blue: '#3060c0', purple: '#a040a0' };

interface Ctx { items: RoomItems; surfaces: Surface[]; put(item: string, on: string, x: number, y: number, more?: Partial<Placed>): string }
const setup = (): Ctx => {
  const surfaces = buildSurfaces(level);
  const room = new RoomItems(level, surfaces, defs);
  let extra = 0;
  return { items: room, surfaces, put: (item, on, x, y, more = {}) => {
    const i = items.indexOf(item);
    const uid = i >= 0 && !room.find(`a:${i}`) ? `a:${i}` : `x:${++extra}`;
    room.put({ uid, item, on, x, y, rot: 0, level: 0, ...more });
    return uid;
  } };
};
const paint = (s: Surface, hex: string) => {
  s.paint = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  s.mask.settle(Channel.Paint, 255);
  s.paintDone = true;
};
const wall = (c: Ctx, id: string) => c.surfaces.find((s) => s.id === id)!;

/** How a player would grant each wish. */
const DO: Record<string, (c: Ctx, id: string) => void> = {
  books: (c) => { const s = c.put('shelf', 'floor', 2, 7.8); ['book1', 'book2', 'book3', 'book4', 'book5', 'book6'].forEach((b, i) => c.put(b, s, -0.3 + i * 0.08, 0, { level: i % 2 })); },
  sorted: (c) => { const s = c.put('shelf', 'floor', 2, 7.8); ['book6', 'book3', 'book1', 'book5'].forEach((b, i) => c.put(b, s, -0.3 + i * 0.08, 0, { level: 1 })); },
  light: (c) => { const d = c.put('desk', 'floor', 2, 2); c.put('chair', 'floor', 2, 1.4); c.put('lamp', d, 0, 0); },
  nook: (c) => { const d = c.put('desk', 'floor', 2, 2); c.put('chair', 'floor', 2, 1.4); c.put('lamp', d, 0.4, 0); ['book1', 'book2', 'book3'].forEach((b, i) => c.put(b, d, i * 0.1 - 0.3, 0)); },
  facing: (c) => { c.put('desk', 'floor', 2, 2); c.put('chair', 'floor', 2, 1.4, { rot: Math.PI }); },
  sunny: (c) => void c.put('plant', 'floor', 5.5, 7.5),
  corner: (c) => void c.put('plant', 'floor', 0.3, 7.7),
  rug: (c) => { c.put('rug', 'floor', 3, 3); c.put('desk', 'floor', 3.3, 3); },
  gallery: (c) => ['clock', 'hat', 'picture'].forEach((w, i) => c.put(w, 'west', 1 + i, 1.6)),
  headboard: (c) => void c.put('s-bed', 'floor', 3, 8 - 1.03),
  bedside: (c) => { c.put('s-bed', 'floor', 3, 6.9); c.put('lamp', 'floor', 4, 7.5); },
  tea: (c) => { const d = c.put('desk', 'floor', 2, 2); c.put('mug', d, 0, 0); c.put('teaset', d, 0.3, 0); },
  display: (c) => { const d = c.put('desk', 'floor', 2, 2); ['mug', 'vase', 'globe', 'candle'].forEach((w, i) => c.put(w, d, -0.4 + i * 0.25, 0)); },
  open: (c) => items.forEach((it, i) => c.put(it, 'floor', 0.3 + (i % 8), i < 11 ? 0.3 : 7.7)),
  paper: (c) => void wall(c, 'west').mask.hang(0, 8, 2),
  twotone: (c) => { paint(wall(c, 'west'), '#d04030'); paint(wall(c, 'east'), '#3060c0'); },
  wall: (c, id) => paint(wall(c, 'west'), HEX[id.split('-')[1]!]!),
  floors: (c) => { wall(c, 'floor').mask.lay(0, 0, 4, 8, 2); wall(c, 'floor').mask.lay(4, 0, 4, 8, 3); },
  dye: (c, id) => ['desk', 'chair', 'shelf', 'plant'].forEach((it, i) => c.items.dye(c.put(it, 'floor', 1 + i, 1), HEX[id.split('-')[1] ?? 'red']!)),
  mix: (c, id) => { const d = defs.find((x) => x.style === id.split('-')[1] && x.kind === 'floor')!; [1, 3, 5].forEach((x) => c.put(d.id, 'floor', x, 4)); },
  green: (c) => [1, 2, 3, 4].forEach((x) => c.put('plant', 'floor', x, 4)),
};

describe('wishes', () => {
  // Several seeds, because each room draws its own colours and only one wish per theme.
  const all = new Map([1, 2, 3, 4, 5, 6].flatMap((seed) => makeWishes({ ...level, seed }, defs, 99, STYLE_NAMES).map((w) => [w.id, w] as const)));

  it('covers every kind of wish', () => {
    expect(new Set([...all.keys()].map((id) => id.split('-')[0]))).toEqual(new Set(Object.keys(DO)));
  });

  it.each([...all.values()])('$id: not granted for free, granted when done', (wish) => {
    const c = setup();
    expect(wish.met(c)).toBe(false);
    DO[wish.id.split('-')[0]!]!(c, wish.id);
    expect(wish.met(c)).toBe(true);
  });

  it('two colours on one wall count as two', () => {
    const c = setup();
    const w = wall(c, 'west');
    w.mask.stamp(Channel.Paint, { x: 0, y: 1, rx: w.width / 2, ry: 9, angle: 0, strength: 1, softness: 0 });
    w.mask.bakePaint([208, 64, 48]);
    w.paint = [48, 96, 192];
    w.mask.closeGaps();
    expect(all.get('twotone')!.met(c)).toBe(false); // not finished yet
    w.paintDone = true;
    expect(all.get('twotone')!.met(c)).toBe(false); // the gap took the first colour: one colour
    w.mask.stamp(Channel.Paint, { x: w.width, y: 1, rx: w.width / 2, ry: 9, angle: 0, strength: 1, softness: 0 });
    expect(all.get('twotone')!.met(c)).toBe(true);
  });

  it('a room keeps its list', () => {
    const ids = () => makeWishes(level, defs, 8, STYLE_NAMES).map((w) => w.id);
    expect(ids()).toEqual(ids());
  });

  it('names colour families, not greys', () => {
    for (const [id, hex] of Object.entries(HEX)) expect(hueOf([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number])).toBe(id);
    expect(hueOf([200, 200, 205])).toBeNull();
  });
});

describe('orders', () => {
  it('are the same room every time, and ten in a row show ten styles', () => {
    expect(levelById(orderId(12))).toEqual(levelById(orderId(12)));
    expect(new Set(Array.from({ length: 10 }, (_, i) => levelById(orderId(i + 1))!.style)).size).toBe(10);
  });

  it('refuse made-up ids', () => {
    for (const id of ['don-0', 'don-x', 'don-', 'don-123456', 'nowhere', null]) expect(levelById(id)).toBeUndefined();
  });
});
