import { describe, expect, it } from 'vitest';
import level from '../../src/content/levels/attic.json';
import { History } from '../../src/core/history';
import { SCHEMA_VERSION, SaveError, captureSurface, readSave, restoreSurface, type SaveData } from '../../src/core/save';
import { buildSurfaces } from '../../src/core/room';
import { Channel } from '../../src/core/surfaceMask';
import { packSave, unpackSave } from '../../src/save/saveFile';

const make = (): SaveData => {
  const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
  wall.mask.stamp(Channel.Dirt, { x: 1, y: 1, rx: 0.5, ry: 0.5, angle: 0, strength: 1, softness: 0 });
  wall.paint = [10, 20, 30];
  return {
    meta: { schemaVersion: SCHEMA_VERSION, levelId: 'attic', savedAt: 1, delivered: false, items: { trash: [1], placed: [] } },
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
    expect(reason({ ...ok, meta: { ...ok.meta, items: { trash: [], placed: [null] } } })).toBe('damaged');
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
