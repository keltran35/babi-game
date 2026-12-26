import { expect, it } from 'vitest';
import { LEVELS } from '../../src/content/levels';
import { hexToHsv, hsvToHex } from '../../src/ui/color';

it('colours survive the trip through the mixer', () => {
  for (const hex of ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#7f7f7f', ...LEVELS.flatMap((l) => l.paints)])
    expect(hsvToHex(hexToHsv(hex))).toBe(hex);
});
