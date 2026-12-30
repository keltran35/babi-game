import { createHash } from 'node:crypto';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { describe, expect, it } from 'vitest';
import { tileNoise } from '../../src/core/random';
import { SurfaceMask } from '../../src/core/surfaceMask';
import { roundedBox } from '../../src/render/kit';

describe('quick versions give the same result', () => {
  it.each([[0.5, 0.12, 0.5, 3, 0.055], [1.4, 0.03, 0.6, 2, 0.01], [0.04, 0.7, 0.04, 2, 0.0133], [0.1, 0.1, 0.1, 2, 9]] as const)('rounded box %f x %f x %f', (w, h, d, segments, r) => {
    const [mine, theirs] = [roundedBox(w, h, d, segments, r), new RoundedBoxGeometry(w, h, d, segments, r)];
    for (const name of ['position', 'normal']) {
      const [a, b] = [mine, theirs].map((g) => Float32Array.from(g.getAttribute(name).array)) as [Float32Array, Float32Array];
      expect(a.length).toBe(b.length);
      expect(a.reduce((worst, v, i) => Math.max(worst, Math.abs(v - b[i]!)), 0)).toBeLessThan(1e-6);
    }
  });

  it('dirt lies exactly where it always did', () => {
    const print = (seed: number, cells: number, octaves: number) => createHash('sha1').update(new Uint8Array(tileNoise(256, seed, cells, octaves).buffer)).digest('hex').slice(0, 12);
    expect([print(7, 8, 5), print(1234, 4, 4)]).toEqual(['1ef5e2edc080', 'a2eb490ad2e1']);
  });

  it('a new surface knows its numbers without counting', () => {
    for (const colour of [[200, 180, 160], [255, 255, 255], [3, 0, 0]] as const) {
      const mask = new SurfaceMask(3, 2, colour);
      const numbers = () => [mask.cleanProgress(), mask.paintProgress(), mask.layProgress(), mask.repairProgress(), mask.paperShare()];
      const before = numbers();
      mask.exclude(9, 9, 1, 1); // nothing there, but it counts again
      expect(numbers()).toEqual(before);
      expect(mask.base.every((v, i) => v === [...colour, 255][i % 4])).toBe(true);
    }
  });
});
