import { beforeEach, describe, expect, it } from 'vitest';
import level from '../../src/content/levels/attic.json';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef, type Placed } from '../../src/core/items';
import { buildSurfaces } from '../../src/core/room';

const surfaces = buildSurfaces(level);
let items: RoomItems;
const at = (uid: string, item: string, x: number, y: number, rot = 0, on = 'floor'): Placed => ({ uid, item, on, x, y, rot });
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
    expect(items.openBoxes()).toHaveLength(3);
    expect(items.packed('a')[0]).toEqual({ uid: 'a:0', item: 'rug' });
    level.boxes[0]!.items.forEach((item, i) => items.put(at(`a:${i}`, item, 2, 2)));
    expect(items.openBoxes().map((b) => b.id)).toEqual(['b', 'c']);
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
      trash: [0, 999],
      placed: [
        at('c:0', 'fan', 0, 0, 0, 'a:2'), at('a:2', 'desk', 2, 2), at('a:3', 'bed', 1, 1),
        at('zz', 'desk', 1, 1), at('a:1', 'bed', NaN, 1), at('c:1', 'thermos', 0, 0, 0, 'a:1'),
      ],
    });
    expect(items.trash.map((t) => t.id)).toEqual([0]);
    expect(items.placed.map((p) => p.uid).sort()).toEqual(['a:2', 'c:0']);
  });
});
