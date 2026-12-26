import type { LevelDef } from '../../core/room';
import attic from './attic.json';
import bauhaus from './bauhaus.json';
import industrial from './industrial.json';
import minimal from './minimal.json';

/** Playable rooms, in menu order. To add one: a JSON file, its furniture in catalog.json and models. */
export const LEVELS = [attic, bauhaus, industrial, minimal] as LevelDef[];

export const STYLE_NAMES: Record<string, string> = {
  hanoi: 'Hà Nội xưa', bauhaus: 'Bauhaus', industrial: 'Industrial', minimal: 'Minimal', any: 'Sách & decor',
};
