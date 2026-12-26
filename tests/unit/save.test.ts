import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/content/levels';
import { History } from '../../src/core/history';
import { SCHEMA_VERSION, SaveError, captureSurface, readSave, restoreSurface, type SaveData, type SurfaceSave } from '../../src/core/save';
import { expand, squeeze } from '../../src/core/rle';
import { buildSurfaces } from '../../src/core/room';
import { Channel } from '../../src/core/surfaceMask';
import catalog from '../../src/content/catalog.json';
import { RoomItems, type ItemDef } from '../../src/core/items';
import { packSave, unpackSave } from '../../src/save/saveFile';

const level = LEVELS[0]!;
/** A surface as versions 1 to 3 stored it: 2 mask bytes and 3 colour bytes per texel. */
const old = (s: SurfaceSave) => {
  const drop = (d: Uint8Array, of: number) => d.filter((_, i) => i % of !== of - 1);
  return { mask: drop(s.mask, 3), base: drop(s.base, 4), paint: s.paint, cleanDone: s.cleanDone, paintDone: s.paintDone };
};
const oldAll = (all: Record<string, SurfaceSave>) => Object.fromEntries(Object.entries(all).map(([id, s]) => [id, old(s)]));
const make = (): SaveData => {
  const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
  wall.mask.stamp(Channel.Dirt, { x: 1, y: 1, rx: 0.5, ry: 0.5, angle: 0, strength: 1, softness: 0 });
  wall.paint = [10, 20, 30];
  return {
    meta: { schemaVersion: SCHEMA_VERSION, levelId: 'attic', savedAt: 1, delivered: false, progress: 0, thumb: null, wishes: [], items: { trash: [1], placed: [], stored: [] } },
    surfaces: { south: captureSurface(wall) },
  };
};

describe('save', () => {
  it('keeps the time of day', async () => {
    const data = make();
    data.meta.time = 'night';
    expect((await unpackSave(await packSave(data))).meta.time).toBe('night');
  });

  it('survives a round trip through a file', async () => {
    const data = make();
    const back = await unpackSave(await packSave(data));
    expect(back).toEqual(data);
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    restoreSurface(wall, back.surfaces.south!);
    expect(captureSurface(wall)).toEqual(data.surfaces.south);
    expect(wall.mask.cleanProgress()).toBeGreaterThan(0);
  });

  it('packs for storage without loss, whether uniform or noisy', () => {
    const noisy = captureSurface(buildSurfaces(level).find((s) => s.id === 'north')!);
    const flat = new Uint8Array(noisy.mask.length).fill(7);
    for (const [data, planes] of [[noisy.mask, 3], [noisy.base, 4], [flat, 3], [Uint8Array.from({ length: 600 }, (_, i) => (i * 97) % 251), 3]] as const)
      expect(expand(squeeze(data, planes), planes, data.length)).toEqual(data);
    expect(squeeze(flat, 3).length).toBeLessThan(flat.length / 100);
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
    const v1 = {
      surfaces: oldAll({ ...v2.surfaces, floor }),
      meta: {
        schemaVersion: 1, levelId: 'attic', savedAt: 1, delivered: true,
        items: { trash: [], placed: [{ uid: 'b:0', item: 'shelf', on: 'floor', x: 1, y: 1, rot: 0 }, { uid: 'c:0', item: 'fan', on: 'b:0', x: 0, y: 0, rot: 0 }] },
      },
    };
    const data = readSave(v1);
    expect(data.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.meta.items.placed.map((p) => p.level)).toEqual([0, 4]);
    expect(data.surfaces.floor!.base.every((b, i) => b === (i % 4 === 3 ? 255 : 0))).toBe(true);
    expect(data.surfaces.south!.repairDone).toBe(true);
    expect(data.meta.wishes).toEqual([]);
    const items = new RoomItems(level, buildSurfaces(level), catalog as ItemDef[]);
    items.restore(data.meta.items);
    expect(items.placed).toHaveLength(2);
  });

  it('repairs a version 2 save that kept a version 1 floor, and leaves new squares alone', () => {
    const v2 = make();
    const floor = captureSurface(buildSurfaces(level).find((x) => x.id === 'floor')!);
    floor.base.fill(255);
    floor.base.set([3, 255, 255, 255], 0);
    const data = readSave({ surfaces: oldAll({ ...v2.surfaces, floor }), meta: { ...v2.meta, schemaVersion: 2 } });
    expect([...data.surfaces.floor!.base.slice(0, 8)]).toEqual([3, 255, 255, 255, 0, 0, 0, 255]);
  });

  it('upgrades version 4: walls are to be looked over for earlier colours', () => {
    const v4 = make();
    v4.meta.schemaVersion = 4;
    const data = readSave(v4);
    expect(data.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.surfaces.south!.unmarked).toBe(true);
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    restoreSurface(wall, data.surfaces.south!);
    expect(captureSurface(wall).unmarked).toBeUndefined();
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
