import { describe, expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { LEVELS, SHOPS, STYLES, levelById } from '../../src/content/levels';
import { orderId, shopOrderId } from '../../src/content/levels/orders';
import { RoomItems, type ItemDef } from '../../src/core/items';
import { extentOf, openingOf, yardOf } from '../../src/core/openings';
import { buildSurfaces, pickSurface, type LevelDef, type Vec3 } from '../../src/core/room';
import { captureSurface, catchUp, restoreSurface } from '../../src/core/save';
import { Channel } from '../../src/core/surfaceMask';

const defs = catalog as ItemDef[];
const numbers = Array.from({ length: 300 }, (_, i) => i + 1);
const pho = SHOPS.find((s) => s.id === 'pho')!;
const attic = STYLES.find((s) => s.id === 'attic')!;
const open = (level: LevelDef) => {
  const surfaces = buildSurfaces(level);
  const items = new RoomItems(level, surfaces, defs);
  return { surfaces, items };
};

describe('ways in and out', () => {
  it('every room has one, clear of windows and corners', () => {
    for (const level of [...LEVELS, ...numbers.flatMap((n) => [levelById(orderId(n))!, levelById(shopOrderId(n))!])]) {
      const o = openingOf(level)!;
      expect(o, level.id).toBeTruthy();
      const long = o.wall === 'north' || o.wall === 'south' ? level.room.width : level.room.depth;
      expect(o.x, level.id).toBeGreaterThan(0.1);
      expect(o.x + o.w, level.id).toBeLessThan(long - 0.1);
      expect(o.h, level.id).toBeLessThanOrEqual(level.room.height - 0.3);
      for (const w of level.windows.filter((q) => q.wall === o.wall)) expect(o.x + o.w <= w.x || o.x >= w.x + w.w, level.id).toBe(true);
    }
  });

  it('homes have a door the player sees at once; shops open onto the street in front', () => {
    for (const l of STYLES) expect([openingOf(l)!.through, ['west', 'north'].includes(openingOf(l)!.wall)], l.id).toEqual([false, true]);
    for (const l of SHOPS) expect([openingOf(l)!.through, openingOf(l)!.wall], l.id).toEqual([true, 'south']);
    expect(extentOf(attic)).toEqual({ ...attic.room, x: 0, z: 0 });
    expect(extentOf(pho).depth).toBeGreaterThan(pho.room.depth + 2);
    expect(extentOf(pho).z).toBeGreaterThan(1);
  });

  it('one points through an open front, not through a closed door', () => {
    const at = (level: LevelDef, height: number) => {
      const o = openingOf(level)!;
      const { surfaces } = open(level);
      const s = surfaces.find((q) => q.id === o.wall)!;
      const to = [0, 1, 2].map((k) => s.origin[k]! + s.u[k]! * (o.x + o.w / 2) + s.v[k]! * height);
      const dir = s.normal.map((n) => -n) as unknown as Vec3;
      return pickSurface([s], to.map((v, k) => v + s.normal[k]! * 2) as unknown as Vec3, dir);
    };
    expect(at(pho, 1)).toBeNull();
    expect(at(pho, 2.7)).not.toBeNull();
    expect(at(attic, 1)).not.toBeNull();
  });
});

describe('things outside', () => {
  const stool = { uid: 'x:1', item: 'p-stool', on: 'floor', rot: 0, level: 0 };

  it('stand on the pavement, and never in the wall or on the road', () => {
    const { items } = open(pho);
    const yard = yardOf(pho)!;
    const out = items.settle({ ...stool, x: 3, y: -1 });
    expect(items.fits(out)).toBe(true);
    expect(out.y).toBeCloseTo(-1);
    for (const y of [-0.04, -5]) {
      const p = items.settle({ ...stool, x: 3, y });
      expect(items.fits(p)).toBe(true);
      expect(p.y + 0.16).toBeLessThanOrEqual(yard.y1 + 0.004);
      expect(p.y - 0.16).toBeGreaterThanOrEqual(yard.y0 - 0.004);
    }
    expect(items.fits(items.settle({ ...stool, item: 'm-bed', x: 3, y: -1 }))).toBe(false); // too long, and would reach into the wall
    expect(items.settle({ ...stool, x: 3, y: 0.01 }).y).toBeGreaterThan(0.15);
    // A home has no outside: things stay in.
    expect(open(attic).items.settle({ ...stool, item: 'stool', x: 2, y: -1 }).y).toBeGreaterThan(0);
  });

  it('go out only where one can point: against the inside of the front wall they stay in', () => {
    const { items } = open(pho);
    const { width: W, depth: D } = pho.room;
    const aim = (x: number, height: number) => {
      const from: Vec3 = [0, 6, -9];
      const to = [x - W / 2, height, D / 2];
      return items.aim({ ...stool, x: 1, y: 1 }, from, to.map((v, k) => v - from[k]!) as unknown as Vec3)!;
    };
    expect(aim(0.3, 1).y).toBeGreaterThan(0); // the pillar
    expect(aim(3, 0.6).y).toBeLessThan(0); // the way out
  });

  it('are not reached through the wall, whether by sliding aside or by pointing', () => {
    const { items } = open(pho);
    const { width: W, depth: D } = pho.room;
    items.put({ ...stool, uid: 'x:5', x: 0.3, y: 0.16 });
    const beside = items.settle({ ...stool, x: 0.3, y: 0.05 });
    expect(items.fits(beside)).toBe(true);
    expect(beside.y).toBeGreaterThan(0);

    items.put({ ...stool, uid: 'x:6', item: 'p-table', x: 0.6, y: -0.9 });
    const from: Vec3 = [0.6 - W / 2, 3, -D / 2];
    const to: Vec3 = [0.6 - W / 2, 0.72, D / 2 + 0.9];
    const bowl = items.aim({ ...stool, uid: 'x:7', item: 'p-bowl', x: 1, y: 1 }, from, to.map((v, k) => v - from[k]!) as unknown as Vec3)!;
    expect([items.isOutside(bowl.x, bowl.y), bowl.on]).toEqual([false, 'floor']);
  });

  it('survive saving', () => {
    const { items } = open(pho);
    const p = items.settle({ ...stool, x: 3, y: -1 });
    items.put(p);
    const again = open(pho).items;
    again.restore(items.snapshot());
    again.clearDoorway();
    expect(again.placed).toEqual([p]);
  });
});

describe('rooms saved before there were doors', () => {
  it('move a picture off the door, and keep everything else', () => {
    const { items } = open(attic);
    const o = openingOf(attic)!;
    const hung = { uid: 'x:1', item: 'picture', on: o.wall, x: o.x + o.w / 2, y: 1.6, rot: 0, level: 0 };
    const chair = { uid: 'x:2', item: 'chair', on: 'floor', x: 2, y: 2, rot: 0, level: 0 };
    items.restore({ trash: [], stored: [], placed: [hung, chair] });
    expect(items.fits(items.find('x:1')!)).toBe(false);
    items.clearDoorway();
    const now = items.find('x:1')!;
    expect(items.fits(now)).toBe(true);
    expect(now.on).toBe(o.wall);
    expect(items.find('x:2')).toEqual(chair);
  });

  it('never lose a piece from the store room, even with no other place to hang it', () => {
    const { items } = open(attic);
    const o = openingOf(attic)!;
    const placed = [{ uid: 'x:1', item: 'x-star', on: o.wall, x: o.x + o.w / 2, y: 1.6, rot: 0, level: 0 }];
    items.restore({ trash: [], stored: [], placed });
    items.fits = () => false;
    items.clearDoorway();
    expect(items.placed).toEqual(placed);
  });

  it('do not get stuck on dirt that was only where the door is', () => {
    const o = openingOf(attic)!;
    const make = () => buildSurfaces(attic).find((s) => s.id === o.wall)!;
    const old = make();
    old.repairDone = true;
    old.mask.settle(Channel.Damage, 255);
    old.mask.settle(Channel.Dirt, 255);
    const save = captureSurface(old);
    for (let j = 0; j < 100; j++) for (let i = Math.ceil((o.x / old.width) * 256) + 1; i < 120; i++) if (i < ((o.x + o.w) / old.width) * 256 - 1) save.mask[(j * 256 + i) * 3] = 255;
    const wall = make();
    restoreSurface(wall, save);
    expect(wall.mask.data[(50 * 256 + Math.round(((o.x + o.w / 2) / old.width) * 256)) * 4]).toBe(0);
    expect(wall.cleanDone).toBe(false);
    catchUp(wall);
    expect(wall.cleanDone).toBe(true);
  });
});
