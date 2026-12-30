import { expect, it } from 'vitest';
import { collection, favourites } from '../../src/save/collection';

it('favourites from two open tabs add up', () => {
  const [a, b] = [favourites(), favourites()];
  expect(b.toggle('bonsai')).toBe(true);
  expect(a.toggle('lamp')).toBe(true);
  expect(b.toggle('bonsai')).toBe(false);
  const later = favourites();
  expect([later.has('bonsai'), later.has('lamp')]).toEqual([false, true]);
});

it('the collection starts with what already stands in the rooms, and never shrinks', () => {
  const room = { progress: 1, thumb: null, wishes: [], placed: ['mug', 'lamp', 'mug'] } as never;
  collection(new Map([['attic', room]])).add(['vase']);
  const later = collection(new Map());
  expect(['mug', 'lamp', 'vase', 'desk'].map((id) => later.has(id))).toEqual([true, true, true, false]);
});
