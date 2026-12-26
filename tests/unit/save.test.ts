import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/content/levels';
import { History } from '../../src/core/history';
import { SCHEMA_VERSION, SaveError, captureSurface, readSave, restoreSurface, type SaveData } from '../../src/core/save';
import { buildSurfaces } from '../../src/core/room';
import { Channel } from '../../src/core/surfaceMask';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef } from '../../src/core/items';
import { packSave, unpackSave } from '../../src/save/saveFile';

const level = LEVELS[0]!;
const make = (): SaveData => {
  const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
  wall.mask.stamp(Channel.Dirt, { x: 1, y: 1, rx: 0.5, ry: 0.5, angle: 0, strength: 1, softness: 0 });
  wall.paint = [10, 20, 30];
  return {
    meta: { schemaVersion: SCHEMA_VERSION, levelId: 'attic', savedAt: 1, delivered: false, progress: 0, thumb: null, items: { trash: [1], placed: [], stored: [] } },
    surfaces: { south: captureSurface(wall) },
  };
};

describe('save', () => {
  it('survives a round trip through a file', async () => {
    const data = make();
    const back = await unpackSave(await packSave(data));
    expect(back).toEqual(data);
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    restoreSurface(wall, back.surfaces.south!);
    expect(captureSurface(wall)).toEqual(data.surfaces.south);
    expect(wall.mask.cleanProgress()).toBeGreaterThan(0);
  });

  it('completes a surface saved mid auto-finish', () => {
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    restoreSurface(wall, { ...captureSurface(wall), cleanDone: true });
    expect(wall.mask.cleanProgress()).toBe(1);
  });

  it('upgrades version 1: floor pattern, shelf boards', () => {
    const v2 = make();
    const floor = captureSurface(buildSurfaces(level).find((x) => x.id === 'floor')!);
    floor.base.fill(255);
    const old = {
      surfaces: { ...v2.surfaces, floor },
      meta: {
        schemaVersion: 1, levelId: 'attic', savedAt: 1, delivered: true,
        items: { trash: [], placed: [{ uid: 'b:0', item: 'shelf', on: 'floor', x: 1, y: 1, rot: 0 }, { uid: 'c:0', item: 'fan', on: 'b:0', x: 0, y: 0, rot: 0 }] },
      },
    };
    const data = readSave(old);
    expect(data.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.meta.items.placed.map((p) => p.level)).toEqual([0, 4]);
    expect(data.surfaces.floor!.base.every((b) => b === 0)).toBe(true);
    const items = new RoomItems(level, buildSurfaces(level), catalog as ItemDef[]);
    items.restore(data.meta.items);
    expect(items.placed).toHaveLength(2);
  });

  it('repairs a version 2 save that kept a version 1 floor, and leaves new squares alone', () => {
    const v2 = make();
    const floor = captureSurface(buildSurfaces(level).find((x) => x.id === 'floor')!);
    floor.base.fill(255);
    floor.base.set([3, 255, 255], 0);
    const data = readSave({ surfaces: { ...v2.surfaces, floor }, meta: { ...v2.meta, schemaVersion: 2 } });
    expect([...data.surfaces.floor!.base.slice(0, 6)]).toEqual([3, 255, 255, 0, 0, 0]);
    expect(data.surfaces.floor!.base.indexOf(255, 3)).toBe(-1);
  });

  it('refuses newer and damaged saves', () => {
    const reason = (raw: unknown) => {
      try {
        readSave(raw);
      } catch (e) {
        return (e as SaveError).reason;
      }
    };
    const ok = make();
    expect(reason(ok)).toBeUndefined();
    expect(reason({ ...ok, meta: { ...ok.meta, schemaVersion: SCHEMA_VERSION + 1 } })).toBe('newer');
    expect(reason(null)).toBe('damaged');
    expect(reason({ ...ok, surfaces: { south: { ...ok.surfaces.south, mask: new Uint8Array(3) } } })).toBe('damaged');
    expect(reason({ ...ok, meta: { ...ok.meta, items: { trash: [], placed: [null], stored: [] } } })).toBe('damaged');
  });
});

it('history swaps back and forth, forgets redo after a new action, and is bounded', () => {
  let v = 0;
  const h = new History(2);
  const set = (n: number) => {
    let other = v;
    v = n;
    h.push(() => ([v, other] = [other, v]));
  };
  set(1);
  set(2);
  set(3);
  h.undo();
  expect(v).toBe(2);
  h.redo();
  expect(v).toBe(3);
  h.undo();
  set(9);
  expect(h.canRedo).toBe(false);
  h.undo();
  h.undo();
  expect(h.undo()).toBe(false);
  expect(v).toBe(1);
});
