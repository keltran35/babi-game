import { mulberry32 } from '../../core/random';
import type { Damage } from '../../core/surfaceMask';
import type { ItemDef } from '../../core/items';
import type { LevelDef } from '../../core/room';
import catalog from '../catalog.json';

const ID = /^don-([1-9]\d{0,4})$/;
const CLIENTS = ['cô Lan', 'bác Tư', 'anh Minh', 'chị Hạ', 'chú Sáu', 'bé Na', 'thầy Quân', 'cô Mây', 'anh Khoa', 'bà Năm', 'chị Trúc', 'ông Bảy'];
const ROOMS: [name: string, want: string][] = [
  ['Phòng đọc của', 'Thật nhiều sách và một chỗ ngồi êm'], ['Góc trà của', 'Nơi ngồi uống trà cuối ngày'], ['Phòng khách của', 'Đủ chỗ cho bạn bè ghé chơi'],
  ['Studio của', 'Chỗ làm việc gọn và sáng'], ['Phòng nghỉ của', 'Yên tĩnh, dễ chịu, ít ồn ào'], ['Phòng trưng bày của', 'Nơi khoe bộ sưu tập nhỏ'],
];
const SHARED = ['mug', 'succulent', 'candle', 'vase', 'globe', 'frame', 'magazines'];
const BOOKS = ['book1', 'book2', 'book3', 'book4', 'book5', 'book6'];

export const isOrder = (id: string) => ID.test(id);
export const orderNumber = (id: string) => Number(ID.exec(id)![1]);
export const orderId = (n: number) => `don-${n}`;

/**
 * Order number `n`: always the same room for the same number, so only the number needs saving.
 * Changing this function changes rooms players have started; append, do not reorder random draws.
 */
export function makeOrder(n: number, styles: readonly LevelDef[]): LevelDef {
  const rnd = mulberry32(n * 7919 + 17);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]!;
  const shuffled = <T>(list: readonly T[]) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  };
  const round = (v: number) => Math.round(v * 10) / 10;

  // Seven is coprime to ten: every style comes up once per ten orders, neighbours never match.
  const base = styles[(n * 7) % styles.length]!;
  const [title, blurb] = ROOMS[(n * 5) % ROOMS.length]!;
  const width = round(4.4 + rnd() * 2.2);
  const depth = round(4 + rnd() * 0.9);
  const height = base.room.height;

  const model = base.windows[0]!;
  const windows: LevelDef['windows'] = [];
  const margin = base.shutters ? 0.75 : 0.45;
  for (const wall of shuffled(['north', 'west', 'east', 'south']).slice(0, 1 + Math.floor(rnd() * 3))) {
    const long = wall === 'north' || wall === 'south' ? width : depth;
    const w = Math.min(model.w, round(long - margin * 2));
    windows.push({ ...model, wall, w, x: round(margin + rnd() * (long - margin * 2 - w)) });
  }

  const damage: Partial<Record<string, Damage>> = {};
  for (const wall of shuffled(['north', 'west', 'east', 'south']).slice(0, 1 + Math.floor(rnd() * Math.min(4, 1 + n / 4)))) damage[wall] = rnd() < 0.5 ? 'paper' : 'cracks';

  // Furniture up to a share of the floor, starting with what the small things need to stand on.
  const pool = shuffled((catalog as ItemDef[]).filter((d) => d.style === base.style));
  const has = (d: ItemDef, t: string) => d.tags?.includes(t) ?? false;
  const large = pool.filter((d) => d.kind === 'floor');
  const first = (t: string) => large.filter((d) => has(d, t)).slice(0, 1);
  const order = [...new Set([...first('shelf'), ...first('table'), ...first('seat'), ...first('lamp'), ...first('plant'), ...large])];
  const big: string[] = [];
  let area = 0;
  for (const d of order) {
    if (area + d.w * d.d > width * depth * 0.23) continue;
    area += d.w * d.d;
    big.push(d.id);
    if (has(d, 'seat') && d.w < 0.7 && rnd() < 0.6) {
      area += d.w * d.d;
      big.push(d.id);
    }
  }
  const rug = pool.filter((d) => d.kind === 'flat').map((d) => d.id);
  const wall = pool.filter((d) => d.kind === 'wall').slice(0, 3).map((d) => d.id);
  const small = pool.filter((d) => d.kind === 'small').map((d) => d.id);
  const decor = shuffled([...small, ...shuffled(SHARED).slice(0, 5)]).slice(0, 10);
  const books = Array.from({ length: 6 + Math.floor(rnd() * 5) }, () => pick(BOOKS));

  const spots = [[1.2, 0.6], [2.4, 0.6], [3.6, 0.6], [width - 0.5, 1.8], [0.6, 1.9]] as const;
  const groups: [string, string[]][] = [['Đồ lớn', [...rug, ...big.slice(0, 4)]], ['Nội thất', [...big.slice(4), ...wall]], ['Decor', decor], ['Sách', books]];
  return {
    ...base, id: orderId(n), name: `${title} ${CLIENTS[(n * 7) % CLIENTS.length]!}`, blurb, seed: n * 1009 + 5,
    room: { width, depth, height }, windows, damage, mustLayFloor: true, floor: 9,
    paints: shuffled(base.paints), trash: 12 + Math.floor(rnd() * 14),
    boxes: groups.map(([label, items], i) => ({ id: 'abcd'[i]!, label, x: round(spots[i]![0]), y: spots[i]![1], items })),
  };
}
