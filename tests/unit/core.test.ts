import { captureSurface, restoreSurface } from '../../src/core/save';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/content/levels';
import { Channel, MASK_SIZE, SurfaceMask, type Stamp } from '../../src/core/surfaceMask';
import { StrokePath, brushShape, pressureCurve, DEFAULT_TUNING } from '../../src/core/brush';
import type { PointerSample } from '../../src/input/router';
import type { Aimer } from '../../src/tools/aimer';
import { StrokeTool } from '../../src/tools/strokeTool';
import { buildSurfaces, hitPlane, pickSurface } from '../../src/core/room';

const level = LEVELS[0]!;
const stamp = (over: Partial<Stamp> = {}): Stamp => ({
  x: 1, y: 1, rx: 0.3, ry: 0.3, angle: 0, strength: 1, softness: 0, ...over,
});
const paintAt = (m: SurfaceMask, x: number, y: number) =>
  m.data[(Math.floor((y / m.height) * MASK_SIZE) * MASK_SIZE + Math.floor((x / m.width) * MASK_SIZE)) * 4 + 1]!;

describe('SurfaceMask', () => {
  it('paints under the brush only, at the right scale on a non-square wall', () => {
    const m = new SurfaceMask(4, 2, [0, 0, 0]);
    m.stamp(Channel.Paint, stamp());
    expect(paintAt(m, 1, 1)).toBe(255);
    expect(paintAt(m, 1.28, 1)).toBe(255);
    expect(paintAt(m, 1.35, 1)).toBe(0);
    expect(paintAt(m, 1, 1.35)).toBe(0);
  });

  it('survives stamps hanging off or beyond the edge', () => {
    const m = new SurfaceMask(4, 2, [0, 0, 0]);
    expect(m.stamp(Channel.Paint, stamp({ x: 0, y: 0 }))).toBeGreaterThan(0);
    expect(m.stamp(Channel.Paint, stamp({ x: -9, y: 40 }))).toBe(0);
    expect(m.data.length).toBe(MASK_SIZE * MASK_SIZE * 4);
  });

  it('starts at 0% clean, reaches 100% and ignores excluded area', () => {
    const m = new SurfaceMask(2, 2, [0, 0, 0]);
    m.exclude(0, 0, 1, 2);
    m.fillDirt(3, 0.95);
    expect(m.cleanProgress()).toBe(0);
    m.stamp(Channel.Dirt, stamp({ x: 1.5, y: 1, rx: 3, ry: 3 }));
    expect(m.cleanProgress()).toBe(1);
    expect(paintAt(m, 0.5, 1)).toBe(0);
  });

  it('auto-finishes the remainder', () => {
    const m = new SurfaceMask(2, 2, [0, 0, 0]);
    m.fillDirt(3, 0.95);
    let guard = 0;
    while (!m.settle(Channel.Dirt, 20)) expect(++guard).toBeLessThan(20);
    expect(m.cleanProgress()).toBe(1);
  });

  it('keeps the old colour under a new coat', () => {
    const m = new SurfaceMask(2, 2, [10, 10, 10]);
    m.stamp(Channel.Paint, stamp({ x: 0.5 }));
    const done = m.paintProgress();
    m.bakePaint([200, 100, 50]);
    expect(m.paintProgress()).toBeCloseTo(done, 2); // still painted, only no longer fresh
    const o = (128 * MASK_SIZE + 64) * 4;
    expect([...m.base.slice(o, o + 3)]).toEqual([200, 100, 50]);
    expect([...m.base.slice(o + 128 * 4, o + 128 * 4 + 3)]).toEqual([10, 10, 10]);
  });

  it('dries, then stops asking for uploads', () => {
    const m = new SurfaceMask(2, 2, [0, 0, 0]);
    m.stamp(Channel.Paint, stamp());
    for (let i = 0; i < 60; i++) m.dry(5);
    const v = m.dataVersion;
    m.dry(5);
    expect(m.dataVersion).toBe(v);
  });
});

describe('brush', () => {
  it('leaves no gap when the pen jumps across the wall', () => {
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    const path = new StrokePath(wall, Channel.Paint);
    const shape = { rx: 0.2, ry: 0.08, strength: 0.5 };
    path.begin(0.5, 1, shape, Math.PI / 2, 0.3);
    path.moveTo(4.5, 1, shape, Math.PI / 2, 0.3);
    for (let x = 0.5; x < 4.5; x += 0.05) expect(paintAt(wall.mask, x, 1)).toBeGreaterThan(170);
  });

  it('gives the same coverage whether a line arrives in one event or many', () => {
    const run = (steps: number) => {
      const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
      const path = new StrokePath(wall, Channel.Paint);
      const shape = { rx: 0.2, ry: 0.08, strength: 0.1 };
      path.begin(0.5, 1, shape, 0, 0.3);
      for (let i = 1; i <= steps; i++) path.moveTo(0.5 + (3 * i) / steps, 1, shape, 0, 0.3);
      return wall.mask.data.reduce((n, v, i) => (i % 4 === 1 ? n + v : n), 0);
    };
    expect(run(200) / run(1)).toBeCloseTo(1, 1);
  });

  it('stays instant when a stroke shoots off towards the horizon and back', () => {
    const wall = buildSurfaces(level).find((s) => s.id === 'south')!;
    const path = new StrokePath(wall, Channel.Paint);
    const shape = { rx: 0.2, ry: 0.08, strength: 1 };
    path.begin(1, 1, shape, Math.PI / 2, 0);
    const t = performance.now();
    path.moveTo(1e7, 1, shape, Math.PI / 2, 0);
    path.moveTo(1e7, 9e6, shape, Math.PI / 2, 0);
    expect(performance.now() - t).toBeLessThan(100);
    expect(paintAt(wall.mask, 4.9, 1)).toBeGreaterThan(170);
  });

  it('pressure and lean grow the brush; pens without pressure get a neutral value', () => {
    const t = DEFAULT_TUNING.clean;
    const light = brushShape('clean', t, pressureCurve(0.1, 0.6, true), Math.PI / 2);
    const hard = brushShape('clean', t, pressureCurve(0.9, 0.6, true), Math.PI / 2);
    expect(hard.rx).toBeGreaterThan(light.rx);
    expect(hard.strength).toBeGreaterThan(light.strength);
    expect(brushShape('clean', t, 0.6, 0.5).rx).toBeGreaterThan(brushShape('clean', t, 0.6, 1.5).rx);
    expect(pressureCurve(0, 0.6, false)).toBe(0.6);
  });
});

describe('room', () => {
  const surfaces = buildSurfaces(level);
  const get = (id: string) => surfaces.find((s) => s.id === id)!;

  it('every surface has u × v = normal and faces the room centre', () => {
    for (const { u, v, normal: n, origin: o } of surfaces) {
      expect([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((x) => x + 0)).toEqual([...n].map((x) => x + 0));
      expect((0 - o[0]) * n[0] + (1 - o[1]) * n[1] + (0 - o[2]) * n[2]).toBeGreaterThan(0);
    }
  });

  it('picks glass in front of its wall, and never a wall seen from behind', () => {
    expect(pickSurface(surfaces, [0, 1.6, 8], [0, 0, -1])?.surface.id).toBe('glass0');
    expect(pickSurface(surfaces, [2, 0.5, 8], [0, 0, -1])?.surface.id).toBe('north');
  });

  it('a locked stroke may slide past the edge', () => {
    expect(hitPlane(get('north'), [9, 1, 8], [0, 0, -1])!.x).toBeCloseTo(11.5);
  });

  it('rejects a window that does not fit', () => {
    expect(() => buildSurfaces({ ...level, windows: [{ wall: 'north', x: 4.5, y: 1, w: 2, h: 1, cols: 1, rows: 1 }] })).toThrow(/does not fit/);
  });
});

it('laying the rest keeps finished squares and fills every gap', () => {
  const m = new SurfaceMask(2, 2, [0, 0, 0]);
  m.lay(0, 0, 1, 2, 3);
  expect(m.layProgress()).toBeCloseTo(0.5);
  m.layRest(5);
  expect(m.layProgress()).toBe(1);
  expect([m.base[0], m.base[255 * 4], m.base[255 * 4 + 1]]).toEqual([3, 5, 255]);
});

describe('walls', () => {
  it.each(['paper', 'cracks'] as const)('%s is repaired only where the tool goes, never behind a window', (kind) => {
    const m = new SurfaceMask(4, 2, [0, 0, 0]);
    m.exclude(1, 0, 1, 2);
    m.breakUp(kind, 5);
    expect(m.repairProgress()).toBe(0);
    m.stamp(Channel.Damage, stamp({ x: 3.5, y: 1, rx: 0.5, ry: 2 }));
    expect(m.repairProgress()).toBeGreaterThan(0.05);
    expect(m.repairProgress()).toBeLessThan(0.7);
    m.settle(Channel.Damage, 255);
    expect(m.repairProgress()).toBe(1);
  });

  it('wallpaper counts as covering, survives paint finishing next to it, and can be painted over', () => {
    const m = new SurfaceMask(2, 2, [0, 0, 0]);
    m.hang(0, 1, 4);
    expect([m.paintProgress(), m.paperShare()]).toEqual([0.5, 0.5]);
    m.stamp(Channel.Paint, stamp({ x: 1.6, rx: 0.35, ry: 3 }));
    m.settle(Channel.Paint, 255);
    expect(m.paintProgress()).toBe(1);
    expect(m.paperShare()).toBeCloseTo(0.5, 1);
    m.stamp(Channel.Paint, stamp({ x: 0.5, rx: 0.8, ry: 3 }));
    expect(m.paperShare()).toBeLessThan(0.1);
    m.bakePaint([200, 0, 0]);
    expect(m.paintProgress()).toBeGreaterThan(0.9); // an earlier colour is still paint
    m.hangRest(2);
    expect(m.paintProgress()).toBe(1);
    const again = new SurfaceMask(2, 2, [0, 0, 0]);
    const c = m.capture();
    again.restore(c.mask, c.base);
    expect(again.paperShare()).toBe(m.paperShare());
  });
});

it('the last strip of paper leaves the painted part of the wall painted', () => {
  const m = new SurfaceMask(2, 2, [0, 0, 0]);
  m.stamp(Channel.Paint, stamp({ x: 0.7, rx: 0.7, ry: 3 })); // painted, with a thin gap and a soft patch
  m.data[(100 * MASK_SIZE + 60) * 4 + 1] = 0;
  m.data[(100 * MASK_SIZE + 61) * 4 + 1] = 120;
  const c = m.capture();
  m.restore(c.mask, c.base); // counts again after the poking above
  m.hang(1.5, 0.5, 4);
  const before = m.paperShare();
  m.hangRest(4);
  expect(m.paintProgress()).toBe(1);
  expect(m.paperShare()).toBeCloseTo(before, 1);
  for (const i of [60, 61]) expect(m.base[(100 * MASK_SIZE + i) * 4 + 3]).toBe(255);
});

describe('a wall in several colours', () => {
  const RED = [200, 0, 0] as const;
  const BLUE = [0, 0, 200] as const;
  const colourAt = (m: SurfaceMask, x: number, y: number, fresh: readonly number[]) => {
    const o = (Math.floor((y / m.height) * MASK_SIZE) * MASK_SIZE + Math.floor((x / m.width) * MASK_SIZE)) * 4;
    return m.data[o + 1]! >= 170 ? [...fresh] : [...m.base.subarray(o, o + 3)];
  };
  /** Red on the left with a missed spot, blue on the right with another. */
  const make = () => {
    const m = new SurfaceMask(2, 2, [150, 150, 140]);
    m.stamp(Channel.Paint, stamp({ x: 0.5, y: 1, rx: 0.5, ry: 4 }));
    m.data[(128 * MASK_SIZE + 60) * 4 + 1] = 0;
    m.bakePaint(RED);
    m.stamp(Channel.Paint, stamp({ x: 1.51, y: 1, rx: 0.5, ry: 4 }));
    m.data[(128 * MASK_SIZE + 200) * 4 + 1] = 0;
    const c = m.capture();
    m.restore(c.mask, c.base);
    return m;
  };

  it('counts every colour towards the painting', () => {
    expect(make().paintProgress()).toBeGreaterThan(0.97);
  });

  it('is finished without the last colour creeping over the others', () => {
    const m = make();
    m.closeGaps();
    expect(m.paintProgress()).toBe(1);
    expect(colourAt(m, (60.5 / 256) * 2, 1.004, BLUE)).toEqual(RED);
    expect(colourAt(m, (200.5 / 256) * 2, 1.004, BLUE)).toEqual(BLUE);
    expect(colourAt(m, 0.3, 0.3, BLUE)).toEqual(RED);
    const shares = Object.fromEntries(m.colours(BLUE).map(([c, share]) => [c.join(), share]));
    expect(shares[RED.join()]).toBeCloseTo(0.5, 1);
    expect(shares[BLUE.join()]).toBeCloseTo(0.5, 1);
  });

  it('is recognised in a save made before mixed colours counted', () => {
    const wall = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    wall.repairDone = wall.cleanDone = true;
    wall.mask.settle(Channel.Dirt, 255);
    wall.mask.stamp(Channel.Paint, stamp({ x: wall.width / 4, rx: wall.width / 4, ry: 9 }));
    wall.mask.bakePaint(RED);
    wall.paint = BLUE;
    wall.mask.stamp(Channel.Paint, stamp({ x: wall.width * 0.75, rx: wall.width / 4 + 0.02, ry: 9 }));
    const old = { ...captureSurface(wall), unmarked: true as const };
    for (let i = 3; i < old.base.length; i += 4) old.base[i] = 255;
    const again = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    restoreSurface(again, old);
    expect(again.paintDone).toBe(true);
    expect(again.mask.colours(BLUE).filter(([, share]) => share > 0.4)).toHaveLength(2);
    // A wall nobody touched stays bare.
    const bare = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    restoreSurface(bare, { ...captureSurface(buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!), unmarked: true });
    expect(bare.mask.paintProgress()).toBe(0);
  });

  const at = (m: SurfaceMask, i: number) => [...m.base.subarray((128 * MASK_SIZE + i) * 4, (128 * MASK_SIZE + i) * 4 + 4)];
  /** Red over the left half, with a gap at 60 whose rim is only partly covered. */
  const rimmed = () => {
    const m = new SurfaceMask(2, 2, [150, 150, 140]);
    m.stamp(Channel.Paint, stamp({ x: 0.5, y: 1, rx: 0.5, ry: 4 }));
    for (let j = 125; j <= 131; j++) for (let i = 57; i <= 63; i++) m.data[(j * MASK_SIZE + i) * 4 + 1] = j === 128 && i === 60 ? 0 : i % 2 ? 100 : 135;
    m.bakePaint(RED);
    return m;
  };

  it('keeps faint paint on show when the colour changes', () => {
    const m = rimmed();
    expect(at(m, 59)[0]).toBeGreaterThan(150);
    expect(at(m, 59)[0]).toBeLessThan(200);
  });

  it('fills a gap with the pure colour, not with its pale rim', () => {
    const m = rimmed();
    m.closeGaps();
    for (let i = 57; i <= 63; i++) expect(at(m, i).slice(0, 3)).toEqual(RED);
  });

  it('does the same on a wall from an older save, and keeps a small dab of another colour', () => {
    const m = rimmed();
    m.base.set(BLUE, (30 * MASK_SIZE + 30) * 4);
    for (let i = 3; i < m.base.length; i += 4) m.base[i] = 255; // nothing was marked back then
    m.recognisePaint();
    m.closeGaps();
    for (let i = 57; i <= 63; i++) expect(at(m, i).slice(0, 3)).toEqual(RED);
    expect([...m.base.subarray((30 * MASK_SIZE + 30) * 4, (30 * MASK_SIZE + 30) * 4 + 3)]).toEqual(BLUE);
  });

  it('firms up soft edges next to the paint still fresh', () => {
    const m = make();
    m.base.set([100, 70, 70, 253], (128 * MASK_SIZE + 200) * 4);
    m.closeGaps();
    expect(m.paintProgress()).toBe(1);
    expect(colourAt(m, (200.5 / 256) * 2, 1.004, BLUE)).toEqual(BLUE);
  });

  it('keeps light paint of the current colour when it finishes', () => {
    const m = new SurfaceMask(2, 2, [150, 150, 140]);
    m.stamp(Channel.Paint, stamp({ x: 1, y: 1, rx: 1.2, ry: 4 }));
    m.bakePaint(RED);
    for (let i = 100; i < 104; i++) {
      m.base.set([150, 150, 140, 255], (128 * MASK_SIZE + i) * 4);
      m.data[(128 * MASK_SIZE + i) * 4 + 1] = 150;
    }
    m.closeGaps();
    for (let i = 100; i < 104; i++) expect(m.data[(128 * MASK_SIZE + i) * 4 + 1]).toBe(255);
  });

  it('hangs a strip that was left out in one piece, and no paper on a painted band', () => {
    const m = new SurfaceMask(6.4, 3, [150, 150, 140]);
    m.hang(0, 1, 1);
    m.hang(1.5, 4.9, 2);
    m.stamp(Channel.Paint, stamp({ x: 4, y: 0.5, rx: 1, ry: 0.3 }));
    m.bakePaint(RED);
    m.base.set([170, 70, 60, 253], (43 * MASK_SIZE + 160) * 4); // a soft edge beside fresh blue
    m.data[(43 * MASK_SIZE + 161) * 4 + 1] = 255;
    m.hangRest(3);
    for (let i = 41; i < 59; i++) expect(at(m, i)[3]).toBe(3);
    expect(at(m, 38)[3]).toBe(1);
    expect(at(m, 62)[3]).toBe(2);
    expect(m.base[(43 * MASK_SIZE + 160) * 4 + 3]).toBeGreaterThanOrEqual(253);
    expect(m.paintProgress()).toBe(1);
  });

  it('leaves light strokes on a finished wall alone on undo and on a change of colour', () => {
    const wall = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    wall.repairDone = wall.cleanDone = wall.paintDone = true;
    wall.mask.settle(Channel.Dirt, 255);
    wall.mask.settle(Channel.Paint, 255);
    wall.mask.bakePaint(RED);
    wall.paint = BLUE;
    wall.mask.data[(128 * MASK_SIZE + 60) * 4 + 1] = 140;
    restoreSurface(wall, captureSurface(wall));
    expect(wall.mask.data[(128 * MASK_SIZE + 60) * 4 + 1]).toBe(140);
  });

  it('older saves: faint paint is still to be painted, and a wall caught finishing ends in its one colour', () => {
    const m = rimmed();
    for (let i = 3; i < m.base.length; i += 4) m.base[i] = 255;
    m.recognisePaint();
    expect(at(m, 59)[3]).toBe(255); // under half covered
    expect(at(m, 58)[3]).toBe(253);
    const wall = () => buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    const a = wall();
    a.repairDone = a.cleanDone = a.paintDone = true;
    a.paint = BLUE;
    a.mask.settle(Channel.Paint, 255);
    a.mask.base.set(RED, (128 * MASK_SIZE + 60) * 4);
    a.mask.data[(128 * MASK_SIZE + 60) * 4 + 1] = 20;
    const b = wall();
    restoreSurface(b, { ...captureSurface(a), unmarked: true });
    expect(b.mask.data[(128 * MASK_SIZE + 60) * 4 + 1]).toBe(255);
  });

  it('a dab in a missing strip stays, and the strip still counts as missing', () => {
    const m = new SurfaceMask(6.4, 3, [150, 150, 140]);
    m.hang(0, 1, 1);
    m.hang(1.5, 4.9, 2);
    m.stamp(Channel.Paint, stamp({ x: 1.25, y: 0.5, rx: 0.06, ry: 0.06 }));
    expect(m.missingStrips()).toEqual([[40, 60]]);
    m.hangRest(3);
    for (const i of [41, 58]) expect(at(m, i)[3]).toBe(3);
    expect(m.data[(43 * MASK_SIZE + 50) * 4 + 1]).toBeGreaterThan(200);
    expect(m.paintProgress()).toBe(1);
  });

  it('a bare gap between painted parts is painted, not papered', () => {
    const m = new SurfaceMask(6.4, 3, [150, 150, 140]);
    m.stamp(Channel.Paint, stamp({ x: 1, y: 1, rx: 1.2, ry: 9 }));
    m.stamp(Channel.Paint, stamp({ x: 4, y: 1, rx: 1.4, ry: 9 }));
    m.hang(5.4, 1, 2);
    m.hangRest(2);
    expect(at(m, 96)[3]).toBe(255);
    expect(m.data[(128 * MASK_SIZE + 96) * 4 + 1]).toBe(255);
  });

  it('older saves: a papered wall keeps its earlier dabs, and pale or similar paints are told apart', () => {
    const wall = () => buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    const a = wall();
    a.repairDone = a.cleanDone = a.paintDone = true;
    a.paint = BLUE;
    a.mask.hang(0, a.width, 2);
    a.mask.base.set([...RED, 255], (128 * MASK_SIZE + 60) * 4);
    const b = wall();
    restoreSurface(b, { ...captureSurface(a), unmarked: true });
    expect(at(b.mask, 60)).toEqual([...RED, 254]);
    expect(b.mask.data[(128 * MASK_SIZE + 60) * 4 + 1]).toBe(0);

    const m = new SurfaceMask(2, 2, [150, 150, 140]);
    for (let k = 0; k < MASK_SIZE * 100; k++) m.base.set(k < MASK_SIZE * 50 ? [50, 50, 47] : [110, 110, 103], k * 4);
    m.base.set([225, 225, 210], (128 * MASK_SIZE + 60) * 4); // lighter than the wall
    m.base.set([114, 114, 107], (128 * MASK_SIZE + 61) * 4); // nearly all of the paler paint
    m.recognisePaint();
    expect(at(m, 60)[3]).toBe(254);
    expect(at(m, 61)[3]).toBe(253);
  });

  it('is never finished by undo', () => {
    const wall = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
    wall.repairDone = wall.cleanDone = true;
    wall.mask.hang(0, wall.width * 0.96, 2);
    restoreSurface(wall, captureSurface(wall));
    expect(wall.paintDone).toBe(false);
    expect(wall.mask.paintProgress()).toBeLessThan(1);
  });
});

it('a dab of new colour on a papered wall does not finish the wall again', () => {
  const wall = buildSurfaces(LEVELS[0]!).find((s) => s.id === 'south')!;
  wall.repairDone = wall.cleanDone = wall.paintDone = true;
  wall.paint = [200, 0, 0];
  wall.mask.hang(0, wall.width, 2);
  const hit = { surface: wall, x: 2, y: 1, distance: 1 };
  const brush = new StrokeTool({ pick: () => hit, project: () => hit } as unknown as Aimer);
  brush.tool = 'paint';
  brush.color = '#0000ff';
  brush.start({ id: 1, type: 'pen', x: 0, y: 0, pressure: 0.5, altitude: 1.5, azimuth: 0 } as unknown as PointerSample);
  expect(wall.paintDone).toBe(true);
  expect(wall.paint).toEqual([0, 0, 255]);
});
