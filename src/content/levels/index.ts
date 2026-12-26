import type { LevelDef } from '../../core/room';
import attic from './attic.json';
import artdeco from './artdeco.json';
import bacau from './bacau.json';
import bauhaus from './bauhaus.json';
import diatrunghai from './diatrunghai.json';
import indochine from './indochine.json';
import industrial from './industrial.json';
import minimal from './minimal.json';
import nhat from './nhat.json';
import retro from './retro.json';
import { isOrder, makeOrder, orderNumber } from './orders';

/** Hand-made rooms, in menu order. To add one: a JSON file, its furniture in catalog.json and models. */
export const LEVELS = [attic, bauhaus, industrial, minimal, indochine, nhat, bacau, retro, diatrunghai, artdeco] as LevelDef[];

export const STYLE_NAMES: Record<string, string> = {
  hanoi: 'Hà Nội xưa', bauhaus: 'Bauhaus', industrial: 'Industrial', minimal: 'Minimal', indochine: 'Indochine', japanese: 'Nhật Bản',
  nordic: 'Bắc Âu', retro: 'Retro 70s', mediterranean: 'Địa Trung Hải', deco: 'Art Deco', any: 'Sách & decor', rare: 'Đồ hiếm',
};

/** A room by id: hand-made, or an order generated on the spot. */
export function levelById(id: string | null): LevelDef | undefined {
  if (id && isOrder(id)) return makeOrder(orderNumber(id), LEVELS);
  return LEVELS.find((l) => l.id === id);
}

/** Orders grow more demanding; the hand-made rooms have the longest lists. */
export const wishCount = (level: LevelDef) => (isOrder(level.id) ? Math.min(8, 4 + Math.floor(orderNumber(level.id) / 4)) : 10);
