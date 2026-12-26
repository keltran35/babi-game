import { beforeEach, describe, expect, it } from 'vitest';
import { PointerRouter, type PointerSample } from '../../src/input/router';

const at = (id: number, type: PointerSample['type'], x: number, y: number, time = 1000, size = 20): PointerSample => ({
  id, type, x, y, time, size, pressure: 0.5, altitude: 1, azimuth: 0,
});

let log: string[];
let r: PointerRouter;
beforeEach(() => {
  log = [];
  r = new PointerRouter({
    strokeStart: (s) => log.push(`start:${s.type}`),
    strokeMove: () => log.push('move'),
    strokeEnd: () => log.push('end'),
    hover: (s) => log.push(s ? 'hover' : 'leave'),
    camera: (dx, dy, z) => log.push(`cam:${dx},${dy},${z.toFixed(2)}`),
    penDetected: () => log.push('pen!'),
    tap: (n) => log.push(`tap${n}`),
  });
});

describe('pen', () => {
  it('draws, and turns fingers into camera control', () => {
    r.down(at(1, 'pen', 0, 0));
    r.move(at(1, 'pen', 5, 0));
    r.up(at(1, 'pen', 5, 0));
    expect(log).toEqual(['pen!', 'start:pen', 'move', 'end']);
    log.length = 0;
    r.down(at(2, 'touch', 100, 100, 2000));
    r.move(at(2, 'touch', 120, 100, 2010));
    r.move(at(2, 'touch', 130, 100, 2020));
    expect(log).toEqual(['cam:10,0,1.00']);
  });

  it('ignores a palm that lands while drawing, until it lifts', () => {
    r.down(at(1, 'pen', 0, 0));
    log.length = 0;
    r.down(at(2, 'touch', 200, 200));
    r.move(at(2, 'touch', 260, 200));
    r.up(at(1, 'pen', 0, 0, 1100));
    r.move(at(2, 'touch', 320, 200, 3000));
    expect(log).toEqual(['end']);
  });

  it('ignores a palm that lands before the pen', () => {
    r.penSeen = true;
    r.down(at(2, 'touch', 200, 200));
    r.move(at(2, 'touch', 203, 200));
    r.down(at(1, 'pen', 0, 0));
    r.move(at(2, 'touch', 300, 200));
    expect(log).toEqual(['start:pen']);
  });

  it('ignores a palm that re-lands just after the pen lifts, and large contacts', () => {
    r.down(at(1, 'pen', 0, 0));
    r.up(at(1, 'pen', 0, 0, 1000));
    log.length = 0;
    r.down(at(2, 'touch', 0, 0, 1100));
    r.move(at(2, 'touch', 90, 0, 1200));
    r.down(at(3, 'touch', 0, 0, 5000, 120));
    r.move(at(3, 'touch', 90, 0, 5100));
    r.move(at(3, 'touch', 190, 0, 5200));
    expect(log).toEqual([]);
  });

  it('takes over from a finger that was drawing', () => {
    r.down(at(2, 'touch', 0, 0));
    r.move(at(2, 'touch', 20, 0));
    r.down(at(1, 'pen', 0, 0));
    r.move(at(2, 'touch', 60, 0));
    expect(log).toEqual(['start:touch', 'move', 'pen!', 'end', 'start:pen']);
  });
});

describe('fingers only', () => {
  it('one finger draws from where it landed; a tap is a dab', () => {
    r.down(at(1, 'touch', 0, 0));
    r.move(at(1, 'touch', 3, 0));
    expect(log).toEqual([]);
    r.move(at(1, 'touch', 12, 0));
    r.up(at(1, 'touch', 12, 0));
    r.down(at(2, 'touch', 0, 0));
    r.up(at(2, 'touch', 0, 0));
    expect(log).toEqual(['start:touch', 'move', 'end', 'start:touch', 'end']);
  });

  it('two fingers orbit and zoom without leaving a mark', () => {
    r.down(at(1, 'touch', 0, 0));
    r.down(at(2, 'touch', 100, 0));
    r.move(at(2, 'touch', 120, 0));
    r.move(at(2, 'touch', 240, 0));
    r.up(at(2, 'touch', 240, 0));
    r.move(at(1, 'touch', 50, 0));
    expect(log).toEqual(['cam:60,0,2.00']);
  });
});

describe('multi-finger tap', () => {
  const tap = (n: number, move = 0, hold = 100) => {
    for (let i = 0; i < n; i++) r.down(at(10 + i, 'touch', i * 80, 0, 5000 + i * 10));
    if (move) for (let i = 0; i < n; i++) r.move(at(10 + i, 'touch', i * 80 + move, 0, 5050));
    for (let i = 0; i < n; i++) r.up(at(10 + i, 'touch', i * 80 + move, 0, 5000 + hold));
  };
  it('reports two and three fingers, with or without a pen', () => {
    tap(2);
    r.penSeen = true;
    tap(3);
    expect(log).toEqual(['tap2', 'tap3']);
  });
  it('ignores drags, long presses, single fingers and palms around a pen', () => {
    r.penSeen = true;
    tap(2, 40);
    tap(2, 0, 900);
    tap(1);
    r.down(at(1, 'pen', 0, 0, 4990));
    tap(2);
    expect(log.filter((l) => l.startsWith('tap'))).toEqual([]);
  });
});

it('mouse: left draws, right orbits, no button hovers', () => {
  r.move(at(1, 'mouse', 0, 0));
  r.down(at(1, 'mouse', 0, 0), 0);
  r.up(at(1, 'mouse', 0, 0));
  r.down(at(1, 'mouse', 0, 0), 2);
  r.move(at(1, 'mouse', 10, 5));
  expect(log).toEqual(['hover', 'start:mouse', 'end', 'cam:10,5,1.00']);
});

it('reset ends the stroke', () => {
  r.down(at(1, 'pen', 0, 0));
  r.reset();
  r.move(at(1, 'pen', 9, 0));
  expect(log).toEqual(['pen!', 'start:pen', 'end', 'hover']);
});
