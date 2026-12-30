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
import taphoa from './taphoa.json';
import pho from './pho.json';
import cafecoc from './cafecoc.json';
import banhmi from './banhmi.json';
import hottoc from './hottoc.json';
import tet from './tet.json';
import { REST_ID, makeOwn, makeRest, readOwn } from './own';
import { isOrder, isShopOrder, makeOrder, makeShopOrder, orderNumber } from './orders';

/** The ten styles. Orders are drawn from this list by position, so its length and order are fixed for good. */
export const STYLES = [attic, bauhaus, industrial, minimal, indochine, nhat, bacau, retro, diatrunghai, artdeco] as LevelDef[];
/** Vietnamese shops and Tết. Shop orders depend on this list the same way. */
export const SHOPS = [taphoa, pho, cafecoc, banhmi, hottoc, tet] as unknown as LevelDef[];
/** Hand-made rooms, in menu order. */
export const LEVELS = [...STYLES, ...SHOPS];

/** Names of the ten styles. The wishes of existing rooms are drawn from these: do not add any. */
export const STYLE_NAMES: Record<string, string> = {
  hanoi: 'Hà Nội xưa', bauhaus: 'Bauhaus', industrial: 'Industrial', minimal: 'Minimal', indochine: 'Indochine', japanese: 'Nhật Bản',
  nordic: 'Bắc Âu', retro: 'Retro 70s', mediterranean: 'Địa Trung Hải', deco: 'Art Deco', any: 'Sách & decor', rare: 'Đồ hiếm',
};
export const SHOP_NAMES: Record<string, string> = { taphoa: 'Tạp hoá', pho: 'Tiệm phở', cafecoc: 'Cà phê cóc', banhmi: 'Xe bánh mì', hottoc: 'Hớt tóc', tet: 'Ngày Tết' };
/** Themes that belong to no room: only the store room has them. New ones can be added freely. */
export const THEME_NAMES: Record<string, string> = {
  cozy: 'Góc ấm cúng', kitchen: 'Bếp & bàn ăn', garden: 'Cây & sân vườn', study: 'Góc làm việc', kids: 'Phòng bé', pets: 'Thú cưng',
  art: 'Tranh & tường', music: 'Nhạc & giải trí', party: 'Lễ hội',
};
export const ALL_NAMES: Record<string, string> = { ...STYLE_NAMES, ...SHOP_NAMES, ...THEME_NAMES };
/** Where the wishes of a room may ask to borrow things from. */
export const lenders = (level: LevelDef) => (level.style in SHOP_NAMES ? SHOP_NAMES : STYLE_NAMES);

/** A room by id: hand-made, or an order generated on the spot. */
export function levelById(id: string | null): LevelDef | undefined {
  if (id && isShopOrder(id)) return makeShopOrder(orderNumber(id), SHOPS);
  if (id && isOrder(id)) return makeOrder(orderNumber(id), STYLES);
  if (id === REST_ID) return makeRest(STYLES);
  const own = id && readOwn(id);
  if (own) return makeOwn(own, STYLES);
  return LEVELS.find((l) => l.id === id);
}

/** Orders grow more demanding; the hand-made rooms have the longest lists. */
export const wishCount = (level: LevelDef) => (level.free ? 0 : isOrder(level.id) ? Math.min(8, 4 + Math.floor(orderNumber(level.id) / 4)) : 10);
