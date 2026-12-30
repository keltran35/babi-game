import type { ItemDef } from '../core/items';

/**
 * How the store room is sorted: by what a thing is. Every piece lies in exactly one place, so a plant is
 * always under plants, whatever style or theme it came with. Order here is the order of the tabs.
 */
export const SHELVES = {
  seats: 'Ghế & sofa', tables: 'Bàn & quầy', beds: 'Giường', storage: 'Tủ, kệ & rương', lamps: 'Đèn & nến', plants: 'Cây cối & hoa',
  rugs: 'Thảm & chiếu', hung: 'Tranh & đồ treo', decor: 'Đồ trang trí', kitchen: 'Bếp & món ăn', books: 'Sách & góc học',
  fun: 'Nhạc, tivi & trò chơi', toys: 'Đồ chơi', pets: 'Thú cưng', party: 'Tết & lễ hội', shop: 'Hàng quán', yard: 'Sân & ngoài trời',
} as const;
export type Shelf = keyof typeof SHELVES;

/** What the tags cannot tell. */
const BY_HAND: Partial<Record<Shelf, string>> = {
  storage: 'cabinet i-locker i-crate i-drum n-cabinet j-tansu s-sideboard r-console d-chest a-cabinet w-tvstand w-basket s-cubes e-cabinet h-cabinet',
  lamps: 'candle s-candles w-candles r-lava',
  plants: 'vase n-vase m-branch s-wreath f-wreath',
  decor: 'frame fan h-fan i-toolbox m-stones j-daruma j-neko r-phone a-gazelle a-bust a-sculpture a-easel x-ship x-puppet x-fireplace w-fireplace w-throw d-amphora x-clock',
  kitchen: 'k-fridge k-stove k-counter k-sink k-shelf k-pans k-toaster k-coffee k-mixer k-bread k-jars p-herbs p-chopsticks p-sauce p-noodles bm-basket bm-loaf bm-trays e-pot',
  books: 'magazines globe i-typewriter s-imac s-laptop s-keyboard s-penpot s-microscope s-telescope x-telescope s-whiteboard s-map',
  fun: 'radio r-tv r-record w-tv c-radio c-chess x-gramophone x-guitar x-piano x-arcade x-drum m2-piano m2-guitar m2-drums m2-ukulele m2-mic m2-turntable m2-gramophone m2-vinyls m2-speaker m2-arcade m2-console m2-chess m2-pooltable m2-dartboard m2-disco',
  toys: 'b-blocks s-horse c-teepee c-chest c-slide c-horse c-blocks c-train c-rainbow c-rocket c-bear c-bunny c-dino c-mobile c-bunting',
  pets: 'x-cat x-aquarium c-cage p-cat-orange p-cat-grey p-cat-black p-cat-sleep p-dog-shiba p-dog-spot p-corgi p-parrot p-fishtank p-cage p-dish p-bed p-tower p-house p-yarn',
  party: 'e-altar e-chung e-tetcake e-fruit e-candy e-lixi e-incense e-lion e-couplet f-gifts f-gift f-balloons f-birthday f-pumpkin f-ghost f-snowman f-stockings f-fans f-mooncakes',
  shop: 't-fridge t-sacks t-snacks t-sign t-broom t-scale p-stall p-stove p-sign p-menu c-cart c-sign bm-cart bm-cane bm-grill bm-cooler bm-sign h-basin h-pole h-poster h-towels h-sign h-tools h-clipper h-spray h-talc',
  yard: 'c-cub x-cyclo g-parasol g-watering g-fountain g-gnome',
};
const placed = new Map(Object.entries(BY_HAND).flatMap(([shelf, ids]) => ids.split(' ').map((id) => [id, shelf as Shelf] as const)));
export const sortedByHand: readonly string[] = [...placed.keys()];

const BY_TAG: readonly (readonly [string, Shelf])[] = [
  ['plant', 'plants'], ['lamp', 'lamps'], ['bed', 'beds'], ['sofa', 'seats'], ['seat', 'seats'], ['table', 'tables'], ['shelf', 'storage'], ['book', 'books'], ['hang', 'shop'], ['tableware', 'kitchen'],
];

/** Undefined for a new piece nobody has sorted yet; a test looks out for those. */
export function shelfOf(d: Pick<ItemDef, 'id' | 'kind' | 'tags'>): Shelf | undefined {
  return placed.get(d.id) ?? (d.kind === 'flat' ? 'rugs' : undefined) ?? BY_TAG.find(([tag]) => d.tags?.includes(tag))?.[1] ?? (d.kind === 'wall' ? 'hung' : undefined);
}

export const SORTS = { set: 'Theo bộ', colour: 'Theo màu', size: 'Nhỏ đến lớn', name: 'Theo tên' } as const;
export type Sort = keyof typeof SORTS;

/** Greys from dark to light, then around the colour circle in twelve steps, dark to light in each. */
export function colourRank(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const light = (r + g + b) / 3;
  if (max === 0 || d / max < 0.18) return light;
  const h = ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6;
  return 1 + (Math.floor(h * 12 + 0.5) % 12) * 2 + light;
}

export function sorted(defs: readonly ItemDef[], by: Sort, colours: Readonly<Record<string, string>>): ItemDef[] {
  const list = [...defs];
  if (by === 'colour') list.sort((a, b) => colourRank(colours[a.id] ?? '#888888') - colourRank(colours[b.id] ?? '#888888'));
  if (by === 'size') list.sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h);
  if (by === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  return list;
}
