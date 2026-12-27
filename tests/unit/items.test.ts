import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/content/levels';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef, type Placed } from '../../src/core/items';
import { buildSurfaces } from '../../src/core/room';

const level = LEVELS[0]!;
const surfaces = buildSurfaces(level);
let items: RoomItems;
const at = (uid: string, item: string, x: number, y: number, rot = 0, on = 'floor'): Placed => ({ uid, item, on, x, y, rot, level: 0 });
beforeEach(() => {
  items = new RoomItems(level, surfaces, catalog as ItemDef[]);
});

describe('trash', () => {
  it('is the same every time, avoids the bag, and is swept by proximity', () => {
    const again = new RoomItems(level, surfaces, catalog as ItemDef[]);
    expect(items.trash).toEqual(again.trash);
    expect(items.trash).toHaveLength(level.trash);
    const t = items.trash[0]!;
    expect(items.sweep([t.x + 0.05, t.y], [t.x + 0.05, t.y], 0.1).map((p) => p.id)).toEqual([t.id]);
    expect(items.sweep([t.x, t.y], [t.x, t.y], 0.1)).toEqual([]);
    expect(items.trashProgress).toBeCloseTo(1 / level.trash);
    const u = items.trash[0]!;
    expect(items.sweep([u.x - 9, u.y], [u.x + 9, u.y], 0.05).map((p) => p.id)).toContain(u.id); // one fast swipe
  });
});

describe('boxes', () => {
  it('appear on delivery, hand items out in order and fold when empty', () => {
    expect(items.openBoxes()).toEqual([]);
    items.delivered = true;
    expect(items.openBoxes()).toHaveLength(level.boxes.length);
    expect(items.packed('a')[0]).toEqual({ uid: 'a:0', item: 'rug' });
    level.boxes[0]!.items.forEach((item, i) => items.put(at(`a:${i}`, item, 2, 2)));
    expect(items.openBoxes().map((b) => b.id)).toEqual(['b', 'c', 'd', 'e']);
  });
});

describe('boxes added by an update', () => {
  const d = level.boxes.find((b) => b.id === 'd')!;
  it('step aside for furniture that already stands there', () => {
    items.delivered = true;
    const cabinet = at('b:1', 'cabinet', 4.4, 1.8);
    items.put(cabinet);
    expect(items.fits(cabinet)).toBe(false);
    items.clearBoxes();
    expect(items.fits(cabinet)).toBe(true);
    const moved = items.openBoxes().find((b) => b.id === 'd')!;
    expect(Math.hypot(moved.x - d.x, moved.y - d.y)).toBeLessThan(1.5);
    for (const o of items.openBoxes()) if (o.id !== 'd') expect(Math.max(Math.abs(o.x - moved.x), Math.abs(o.y - moved.y))).toBeGreaterThan(0.59);
  });

  it('stay put when nothing is in the way', () => {
    items.delivered = true;
    items.clearBoxes();
    expect(items.openBoxes()).toEqual(level.boxes);
  });
});

describe('placement', () => {
  it('keeps furniture inside the room, also when rotated', () => {
    expect(items.settle(at('a:1', 'bed', -3, 99))).toMatchObject({ x: 0.65, y: 3 });
    const r = items.settle(at('a:1', 'bed', -3, 2, Math.PI / 2));
    expect(r.x).toBeCloseTo(1);
    expect(items.fits(at('a:1', 'bed', 0.65, 2, Math.PI / 2))).toBe(false);
  });

  it('rejects overlap but allows touching, and slides to a near free spot', () => {
    items.put(at('a:2', 'desk', 2, 2));
    expect(items.fits(at('a:3', 'chair', 2.2, 2.2))).toBe(false);
    expect(items.fits(at('a:3', 'chair', 2, 2 - 0.3 - 0.225))).toBe(true);
    const s = items.settle(at('a:3', 'chair', 2, 1.6));
    expect(items.fits(s)).toBe(true);
    expect(Math.hypot(s.x - 2, s.y - 1.6)).toBeLessThan(0.4);
  });

  it('sees through the corners of rotated boxes', () => {
    items.put(at('a:1', 'bed', 2.5, 2, Math.PI / 4));
    // Inside the bed's bounding box, but clear of the bed itself.
    expect(items.fits(at('a:3', 'chair', 1.4, 1.2))).toBe(true);
    expect(items.fits(at('a:3', 'chair', 2.5, 2))).toBe(false);
  });

  it('puts the rug under furniture', () => {
    items.put(at('a:1', 'bed', 2, 2));
    expect(items.fits(at('a:0', 'rug', 2, 2))).toBe(true);
  });

  it('is blocked by boxes that still hold something else', () => {
    items.delivered = true;
    const b = level.boxes[0]!;
    expect(items.fits(at('b:3', 'plant', b.x, b.y))).toBe(false);
    [0, 1, 2].forEach((i) => items.put(at(`a:${i}`, b.items[i]!, 2.5, 3)));
    expect(items.fits(at('a:3', 'chair', b.x, b.y))).toBe(true); // last one out
  });

  it('small things stand on furniture and follow it', () => {
    items.put(at('a:2', 'desk', 2, 2, Math.PI / 2));
    const down = items.aim(at('c:0', 'fan', 0, 0), [-2.5 + 2, 5, 2 - 2.3], [0, -1, 0])!;
    expect(down.on).toBe('a:2');
    items.put(down);
    expect(items.stand(down)).toMatchObject({ height: 0.75 });
    expect(items.stand(down).y).toBeCloseTo(2.3);
    items.put(at('a:2', 'desk', 3, 2, Math.PI / 2));
    expect(items.stand(items.find('c:0')!).x).toBeCloseTo(3);
  });

  it('wall items avoid the window and other wall items', () => {
    expect(items.fits(at('b:2', 'picture', 2.5, 1.6, 0, 'north'))).toBe(false);
    expect(items.fits(at('b:2', 'picture', 0.8, 1.6, 0, 'north'))).toBe(true);
    const held = items.aim(at('b:2', 'picture', 0, 0), [0, 1.6, 8], [0, 0, -1])!;
    expect(held.on).toBe('north');
    const overFloor = items.aim(at('b:2', 'picture', 0, 0), [0, 5, 0], [0, -1, 0])!;
    expect(surfaces.some((s) => s.kind === 'wall' && s.id === overFloor.on)).toBe(true);
  });

  it('restore keeps valid entries and drops foreign or broken ones', () => {
    items.restore({
      trash: [0, 999], stored: ['b:0', 'nope'],
      placed: [
        at('c:0', 'fan', 0, 0, 0, 'a:2'), at('a:2', 'desk', 2, 2), at('a:3', 'bed', 1, 1),
        at('zz', 'desk', 1, 1), at('a:1', 'bed', NaN, 1), at('c:1', 'thermos', 0, 0, 0, 'a:1'),
      ],
    });
    expect(items.trash.map((t) => t.id)).toEqual([0]);
    expect(items.placed.map((p) => p.uid).sort()).toEqual(['a:2', 'c:0']);
    expect(items.snapshot().stored).toEqual(['b:0']);
  });
});

describe('shelves', () => {
  const shelf = at('b:0', 'shelf', 2.5, 3.8);
  /** Looks from the camera's usual height at a point on the shelf's front. */
  const lookAt = (x: number, h: number) => {
    const from = [x - 2.5, 5, 6] as const;
    const to = [x - 2.5, h, 2 - (3.8 - 0.16)] as const;
    const d = to.map((v, i) => v - from[i]!) as [number, number, number];
    const n = Math.hypot(...d);
    return [from, d.map((v) => v / n) as unknown as [number, number, number]] as const;
  };

  it('books go on the board the pen points at and line up side by side', () => {
    items.put(shelf);
    const aim = (uid: string, item: string, h: number) => items.aim(at(uid, item, 0, 0), ...lookAt(2.5, h))!;
    const first = aim('d:0', 'book1', 0.65);
    expect([first.on, first.level]).toEqual(['b:0', 1]);
    items.put(first);
    const second = aim('d:1', 'book2', 0.65);
    expect(items.fits(second)).toBe(true);
    expect(Math.abs(second.x - first.x)).toBeLessThan(0.075); // snug, no wide gap
    expect(aim('d:2', 'book3', 1).level).toBe(2);
    expect(items.fits(aim('c:0', 'fan', 0.65))).toBe(false); // too tall for the board
  });
});

it('books stop at the side panels, except on the open top', () => {
  items.put(at('b:0', 'shelf', 2.5, 3.8));
  const book = (level: number) => items.settle({ ...at('d:0', 'book1', 5, 0, 0, 'b:0'), level });
  expect(book(1).x).toBeCloseTo(0.45 - 0.04 - 0.02);
  expect(book(4).x).toBeCloseTo(0.45 - 0.02);
});

it('a new colour is kept by saves, junk is not', () => {
  items.put(at('a:2', 'desk', 2, 2));
  items.dye('a:2', '#aa3311');
  const s = items.snapshot();
  items.dye('a:2', null);
  expect(items.find('a:2')).not.toHaveProperty('color');
  items.restore(s);
  expect(items.find('a:2')!.color).toBe('#aa3311');
  items.restore({ ...s, placed: [{ ...s.placed[0]!, color: 'url(x)' }] });
  expect(items.find('a:2')).not.toHaveProperty('color');
});

it('a closed last board has a height limit and side panels too', () => {
  items.put({ ...at('x:1', 'a-shelf', 2.5, 3.8) });
  expect(items.fits({ ...at('x:2', 'x-ship', 0, 0, 0, 'x:1'), level: 3 })).toBe(false);
  expect(items.fits({ ...at('x:2', 'mug', 0, 0, 0, 'x:1'), level: 3 })).toBe(true);
  items.put({ ...at('x:3', 'd-shelf', 1, 3.8) });
  expect(items.settle({ ...at('x:4', 'book1', 5, 0, 0, 'x:3'), level: 3 }).x).toBeCloseTo(0.5 - 0.05 - 0.02);
});

describe('store room', () => {
  it('hangs things only on walls in view', () => {
    expect(items.addExtra('clock', (w) => w === 'east')!.on).toBe('east');
    expect(items.addExtra('clock', () => false)).toBeNull();
  });

  it('adds extras without a limit, and storing takes along what stands on top', () => {
    items.put(at('a:2', 'desk', 2, 2));
    items.put({ ...at('c:0', 'fan', 0, 0), on: 'a:2' });
    items.store('a:2');
    expect(items.placed).toEqual([]);
    expect(items.packed('a').map((p) => p.item)).not.toContain('desk');
    let n = 0;
    while (n < 200 && items.addExtra('book1')) n++;
    expect(n).toBe(200);
    const again = new RoomItems(level, surfaces, catalog as ItemDef[]);
    again.restore(items.snapshot());
    expect(again.placed).toHaveLength(200);
  });

  it('finds the last gaps: between things, turned, on furniture, and higher or lower on the wall', () => {
    let beds = 0;
    while (items.addExtra('bed')) beds++;
    expect(beds).toBeGreaterThan(2);
    for (const p of items.placed) expect(items.fits(p)).toBe(true);
    const clocks = [];
    for (let c = items.addExtra('clock', (w) => w === 'east'); c; c = items.addExtra('clock', (w) => w === 'east')) clocks.push(c.y);
    expect(new Set(clocks).size).toBeGreaterThan(2);
    items.put(at('a:2', 'desk', 2, 2));
    // Nothing free on the floor any more: small things go on top.
    const rest = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const p = items.addExtra('globe');
      if (!p) break;
      rest.add(p.on === 'floor' ? 'floor' : 'top');
    }
    expect(items.addExtra('globe')).toBeNull();
    expect(rest).toContain('top');
    // The quick look over the room must not have skipped a spot that was free.
    const def = items.def({ item: 'globe' });
    for (let x = def.w / 2; x <= 5 - def.w / 2; x += 0.1) for (let y = def.d / 2; y <= 4 - def.d / 2; y += 0.1) for (const rot of [0, Math.PI / 2]) expect(items.fits({ ...at('x:9999', 'globe', x, y), rot })).toBe(false);
  });
});
