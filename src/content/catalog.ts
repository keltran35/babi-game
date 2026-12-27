import type { ItemDef } from '../core/items';
import first from './catalog.json';
import plus from './catalogPlus.json';

/**
 * Everything the store room hands out. Rooms and orders are drawn from catalog.json alone,
 * so new pieces go into catalogPlus.json: they never change a room someone has started.
 */
export const CATALOG = [...first, ...plus] as ItemDef[];
