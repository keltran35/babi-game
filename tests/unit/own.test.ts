import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog';
import { STYLES, levelById, wishCount } from '../../src/content/levels';
import { OWN_SIZES, REST_ID, makeOwn, ownId, readOwn, restSave, windowsFit, type OwnSpec, type OwnWall } from '../../src/content/levels/own';
import { RoomItems } from '../../src/core/items';
import { openingOf } from '../../src/core/openings';
import { buildSurfaces } from '../../src/core/room';
import { shutterRoom } from './rooms';

const walls: OwnWall[] = ['north', 'west', 'east', 'south'];

describe('rooms of one\'s own', () => {
  it('are fully described by their id', () => {
    const spec: OwnSpec = { n: 12, size: 'l', style: 9, door: 'east', windows: { north: 2, west: 0, east: 1, south: 2 } };
    expect(ownId(spec)).toBe('rieng-12-l9e2012');
    expect(readOwn('rieng-12-l9e2012')).toEqual(spec);
    expect(levelById('rieng-12-l9e2012')).toEqual(makeOwn(spec, STYLES));
    for (const bad of ['rieng-0-l9e2012', 'rieng-1-x9e2012', 'rieng-1-l9e3012', 'rieng-1-l9e2012/', '']) expect(levelById(bad)).toBeUndefined();
  });

  it('keep door and windows apart and inside the walls, whatever is chosen', () => {
    for (const size of Object.keys(OWN_SIZES) as (keyof typeof OWN_SIZES)[]) for (let style = 0; style < 10; style++) for (const door of walls) {
      const spec: OwnSpec = { n: 1, size, style, door, windows: { north: 2, west: 2, east: 2, south: 2 } };
      const level = makeOwn(spec, STYLES);
      const beside = level.shutters ? shutterRoom : 0.1;
      const opening = openingOf(level)!;
      expect(opening.wall).toBe(door);
      for (const wall of walls) {
        const long = wall === 'north' || wall === 'south' ? level.room.width : level.room.depth;
        const taken = level.windows.filter((w) => w.wall === wall).map((w) => [w.x - beside, w.x + w.w + beside]);
        expect(taken.length, `${size}${style}${door} ${wall}`).toBeGreaterThan(0);
        expect(taken.length === 2).toBe(windowsFit(spec, wall, 2, STYLES));
        if (door === wall) taken.push([opening.x, opening.x + opening.w]);
        taken.sort((a, b) => a[0]! - b[0]!);
        expect(taken[0]![0]).toBeGreaterThanOrEqual(0);
        expect(taken.at(-1)![1]).toBeLessThanOrEqual(long);
        for (let i = 1; i < taken.length; i++) expect(taken[i]![0]).toBeGreaterThanOrEqual(taken[i - 1]![1]! - 1e-6);
      }
    }
  });

  it('start clean and ask for nothing', () => {
    const level = levelById('rieng-1-v3w1000')!;
    expect(wishCount(level)).toBe(0);
    for (const s of buildSurfaces(level)) expect([s.cleanDone, s.repairDone, s.mask.cleanProgress(), s.mask.data.some((v) => v > 0)]).toEqual([true, true, 1, false]);
  });

  it('the rest corner is furnished so that nothing overlaps', () => {
    const level = levelById(REST_ID)!;
    const items = new RoomItems(level, buildSurfaces(level), CATALOG);
    const { placed } = restSave().meta.items;
    items.restore(restSave().meta.items);
    expect(items.placed).toHaveLength(placed.length);
    expect(items.placed.filter((p) => !items.fits(p)).map((p) => p.item)).toEqual([]);
  });
});
