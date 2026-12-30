import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog';
import colours from '../../src/content/colours.json';
import { ALL_NAMES } from '../../src/content/levels';
import { SHELVES, colourRank, shelfOf, sorted, sortedByHand } from '../../src/content/shelves';
import { itemGeometry, mainColour } from '../../src/render/models';

const on = (shelf: string) => CATALOG.filter((d) => shelfOf(d) === shelf).map((d) => d.id);

describe('the store room', () => {
  it('has one place for every piece', () => {
    expect(CATALOG.filter((d) => !shelfOf(d)).map((d) => `${d.id} ${d.name}`)).toEqual([]);
    for (const shelf of Object.keys(SHELVES)) expect(on(shelf).length, shelf).toBeGreaterThan(3);
  });

  // The one exception: a pumpkin that glows is still for the holidays.
  it('keeps every plant, lamp, bed and seat with its own kind', () => {
    for (const [tag, shelf] of [['plant', 'plants'], ['lamp', 'lamps'], ['bed', 'beds'], ['sofa', 'seats'], ['seat', 'seats']] as const)
      expect(CATALOG.filter((d) => d.id !== 'f-pumpkin' && d.tags?.includes(tag) && shelfOf(d) !== shelf).map((d) => `${d.id} ${d.name}`), tag).toEqual([]);
  });

  it('only sorts by hand what exists, and only once', () => {
    const ids = new Set(CATALOG.map((d) => d.id));
    expect(sortedByHand.filter((id) => !ids.has(id))).toEqual([]);
    expect(sortedByHand).toHaveLength(new Set(sortedByHand).size);
  });

  it('can be narrowed to any style a wish may ask for', () => {
    expect(CATALOG.filter((d) => !ALL_NAMES[d.style])).toEqual([]);
  });

  // After adding pieces: COLOURS=write npx vitest run shelves
  it('knows the main colour of every model', () => {
    const now = Object.fromEntries(CATALOG.map((d) => [d.id, mainColour(itemGeometry(d.id))]));
    if (process.env.COLOURS === 'write') writeFileSync('src/content/colours.json', `${JSON.stringify(now, null, 1)}\n`);
    else expect(colours).toEqual(now);
  });

  it('sorts without losing or doubling anything', () => {
    for (const by of ['set', 'colour', 'size', 'name'] as const) expect(new Set(sorted(CATALOG, by, colours)).size).toBe(CATALOG.length);
    const size = sorted(CATALOG, 'size', colours).map((d) => d.w * d.d * d.h);
    expect(size).toEqual([...size].sort((a, b) => a - b));
  });

  it('puts greys first, then neighbouring colours next to each other', () => {
    const rainbow = ['#111111', '#888888', '#ffffff', '#d03030', '#e08a30', '#d8c030', '#40a050', '#3070c0', '#8040b0'];
    expect([...rainbow].reverse().sort((a, b) => colourRank(a) - colourRank(b))).toEqual(rainbow);
    expect(Math.abs(colourRank('#d03033') - colourRank('#d03330'))).toBeLessThan(1); // both sides of red
  });
});
