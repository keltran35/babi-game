import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { levelById } from '../../src/content/levels';
import { buildSurfaces } from '../../src/core/room';
import type { PointerSample } from '../../src/input/router';
import { Crowd } from '../../src/render/crowd';
import { itemGeometry } from '../../src/render/models';
import type { Aimer } from '../../src/tools/aimer';
import { LayTool } from '../../src/tools/layTool';
import { StrokeTool } from '../../src/tools/strokeTool';

const surfaces = () => {
  const all = buildSurfaces(levelById('attic')!);
  for (const s of all) {
    s.repairDone = s.cleanDone = true;
    s.mask.settle(0, 255);
    s.mask.settle(3, 255);
  }
  return all;
};
const aimer = (surface: ReturnType<typeof surfaces>[number]) => {
  const hit = (x: number, y: number) => ({ surface, x, y, distance: 1 });
  return { pick: hit, project: (_: unknown, x: number, y: number) => hit(x, y) } as unknown as Aimer;
};
const pen = (x: number, y: number) => ({ x, y, pressure: 0.5, altitude: Math.PI / 2, azimuth: 0, type: 'pen' }) as unknown as PointerSample;

describe('tool sizes', () => {
  const dab = (size: number) => {
    const wall = surfaces().find((s) => s.id === 'north')!;
    const t = new StrokeTool(aimer(wall));
    t.tool = 'paint';
    t.size.paint = size;
    t.start(pen(1, 1.5));
    return t.changed;
  };
  it('a larger roller covers more', () => {
    expect(dab(0.4)).toBeGreaterThan(0);
    expect(dab(1)).toBeGreaterThan(dab(0.4) * 2);
    expect(dab(2.5)).toBeGreaterThan(dab(1) * 3);
  });

  const lay = (size: number, x: number, y: number) => {
    const floor = surfaces().find((s) => s.kind === 'floor')!;
    const t = new LayTool(aimer(floor));
    t.size.tile = size;
    t.start(pen(x, y));
    return [Math.round(floor.mask.layProgress() * floor.width * floor.height * 4), floor.mask.base[(Math.floor((y / floor.height) * 256) * 256 + Math.floor((x / floor.width) * 256)) * 4 + 1]] as const;
  };
  it('lays one tile, or a block around the pen', () => {
    for (const x of [1.02, 1.25, 1.48]) expect(lay(1, x, 1.25)).toEqual([1, 255]);
    expect(lay(2, 1.3, 1.3)).toEqual([4, 255]);
    expect(lay(3, 1.3, 1.3)).toEqual([9, 255]);
    expect(lay(4, 1.99, 1.3)).toEqual([16, 255]);
    expect(lay(2, 0.05, 0.05)).toEqual([1, 255]); // the rest is behind the walls
  });
});

describe('crowd', () => {
  it('holds hundreds of pieces of many kinds, and reuses the space of those taken away', () => {
    const c = new Crowd(new THREE.MeshBasicMaterial(), true);
    const g = ['bed', 'desk', 'k-fridge', 'w-sofa3', 'm2-piano', 'plant'].map((id) => [id, itemGeometry(id)] as const);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 400; i++) {
      const [id, geometry] = g[i % g.length]!;
      c.add(`x:${i}`, id, geometry);
      c.place(`x:${i}`, m.makeTranslation(i, 0, 0));
    }
    expect(c.mesh.instanceCount).toBe(400);
    const room = c.mesh.geometry.getAttribute('position').count;
    for (let round = 0; round < 60; round++) {
      c.add('dyed', `bed#${round}`, g[0]![1]);
      c.remove('dyed');
    }
    expect(c.mesh.geometry.getAttribute('position').count).toBeLessThanOrEqual(room * 2);
    for (let i = 0; i < 400; i++) c.remove(`x:${i}`);
    expect(c.mesh.instanceCount).toBe(0);
    expect(c.mesh.visible).toBe(false);
    c.dispose();
  });
});
