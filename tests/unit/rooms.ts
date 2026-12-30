import { describe, expect, it } from 'vitest';
import catalog from '../../src/content/catalog.json';
import { LEVELS, lenders, wishCount } from '../../src/content/levels';
import { makeWishes } from '../../src/core/wishes';
import { RoomItems, type ItemDef, type Placed } from '../../src/core/items';
import { buildSurfaces, type LevelDef } from '../../src/core/room';

const defs = catalog as ItemDef[];

/** Checks every hand-made or generated room must pass. Split over several files so they run side by side. */
export const checkRooms = (levels: readonly LevelDef[]) => describe.each([...levels])('room $id $name', (level) => {
  it('can be finished: every item has somewhere to go, in unpacking order', () => {
    const surfaces = buildSurfaces(level);
    const items = new RoomItems(level, surfaces, defs);
    items.delivered = true;
    expect(items.trash).toHaveLength(level.trash);
    const { width: W, depth: D } = level.room;
    const place = (uid: string, item: string): boolean => {
      const def = defs.find((d) => d.id === item)!;
      const base = { uid, item, level: 0 };
      const tries: Placed[] = [];
      if (def.kind === 'wall') for (const s of surfaces.filter((q) => q.kind === 'wall')) for (let x = 0; x <= s.width; x += 0.1) tries.push({ ...base, on: s.id, x, y: 1.6, rot: 0 });
      else {
        if (def.kind === 'small')
          for (const q of items.placed) for (let l = 0; l < (items.def(q).tops?.length ?? 0); l++) tries.push({ ...base, on: q.uid, x: 0, y: 0, rot: 0, level: l });
        for (const rot of [0, Math.PI / 2]) for (let y = D; y >= 0; y -= 0.1) for (let x = 0; x <= W; x += 0.1) tries.push({ ...base, on: 'floor', x, y, rot });
      }
      for (const t of tries) {
        const s = items.settle(t);
        if (!items.fits(s)) continue;
        items.put(s);
        return true;
      }
      return false;
    };
    for (const b of level.boxes) for (const c of items.packed(b.id)) expect(place(c.uid, c.item), c.item).toBe(true);
    expect(items.unpacked).toBe(items.total);
    expect(items.total).toBeGreaterThanOrEqual(LEVELS.includes(level) ? 30 : 22);
    // Books and decor belong on furniture, not on the floor.
    const small = items.placed.filter((p) => items.def(p).kind === 'small');
    expect(small.filter((p) => p.on === 'floor').map((p) => p.item)).toEqual([]);
  });

  it('has a full, varied list of wishes', () => {
    const wishes = makeWishes(level, defs, wishCount(level), lenders(level));
    expect(wishes.filter((w) => w.id.startsWith('set-')).length).toBeGreaterThanOrEqual(level.sets ? (LEVELS.includes(level) ? level.sets.length : 1) : 0);
    expect(wishes).toHaveLength(wishCount(level));
    expect(new Set(wishes.map((w) => w.text)).size).toBe(wishes.length);
  });
});

/** Wall that an open shutter covers beside its window. */
export const shutterRoom = 0.45;
