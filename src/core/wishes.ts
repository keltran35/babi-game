import { mulberry32 } from './random';
import type { ItemDef, Placed, RoomItems } from './items';
import type { LevelDef, SetWish, Surface } from './room';

export interface WishContext {
  items: RoomItems;
  surfaces: readonly Surface[];
}

/** Something the owner would like. Once granted it stays granted, so the room can be rearranged freely. */
export interface Wish {
  id: string;
  text: string;
  met(c: WishContext): boolean;
}

interface Candidate extends Wish {
  /** Offered only when the delivered items can make it true. */
  when: boolean;
}

const HUES = [
  { id: 'red', name: 'đỏ hoặc cam', from: 345, to: 40 },
  { id: 'yellow', name: 'vàng', from: 40, to: 68 },
  { id: 'green', name: 'xanh lá', from: 68, to: 165 },
  { id: 'blue', name: 'xanh dương', from: 165, to: 255 },
  { id: 'purple', name: 'tím hoặc hồng', from: 255, to: 345 },
] as const;

/** Colour family of an sRGB colour; null for greys and near-blacks. */
export function hueOf([r, g, b]: readonly [number, number, number]): string | null {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (max < 50 || d / max < 0.18) return null;
  const h = ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60;
  return HUES.find((x) => (x.from < x.to ? h >= x.from && h < x.to : h >= x.from || h < x.to))!.id;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Picks `count` wishes for a room. The same room always gets the same ones. */
export function makeWishes(level: LevelDef, catalog: readonly ItemDef[], count: number, styleNames: Readonly<Record<string, string>>): Wish[] {
  const rnd = mulberry32(level.seed + 4242);
  const defs = new Map(catalog.map((d) => [d.id, d]));
  const mine = level.boxes.flatMap((b) => b.items).map((id) => defs.get(id)!);
  const n = (tag: string) => mine.filter((d) => d.tags?.includes(tag)).length;
  const kind = (k: ItemDef['kind']) => mine.filter((d) => d.kind === k).length;
  const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]!;

  const tagged = (c: WishContext, tag: string) => c.items.placed.filter((p) => c.items.has(p, tag));
  const { width: W, depth: D } = level.room;
  /** Floor point below a place `along` metres on a wall. */
  const under = (wall: string, along: number) => {
    const [x, y] = wall === 'north' ? [along, D] : wall === 'south' ? [W - along, 0] : wall === 'west' ? [0, along] : [W, D - along];
    return { x, y };
  };
  const spot = (c: WishContext, p: Placed) => (c.items.def(p).kind === 'wall' ? under(p.on, p.x) : c.items.stand(p));
  const gap = (c: WishContext, a: Placed, b: Placed) => {
    const [p, q] = [spot(c, a), spot(c, b)];
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  const near = (a: string, b: string, d: number) => (c: WishContext) =>
    tagged(c, a).some((p) => tagged(c, b).some((q) => p !== q && gap(c, p, q) <= d));
  /** Largest group of things standing on the same piece (and board, if asked). */
  const grouped = (c: WishContext, test: (p: Placed) => boolean, perBoard = false) => {
    const groups = new Map<string, Placed[]>();
    for (const p of c.items.placed) {
      if (!test(p) || !c.items.find(p.on)) continue;
      const key = perBoard ? `${p.on}/${p.level}` : p.on;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    return [...groups.values()];
  };
  const wallsOf = (c: WishContext) => c.surfaces.filter((s) => s.kind === 'wall' && s.paintDone);
  /** How much of a wall is painted in shades of one colour. */
  const hueShare = (s: Surface, hue: string) => s.mask.colours(s.paint).reduce((sum, [c, share]) => (hueOf(c) === hue ? sum + share : sum), 0);

  const books = Math.min(8, Math.floor(n('book') * 0.7));
  const gallery = Math.min(4, kind('wall'));
  const wallColour = pick(HUES);
  const dyeColour = pick(HUES);
  const dyes = 2 + Math.floor(rnd() * 3);
  const other = pick(Object.keys(styleNames).filter((s) => s !== level.style && s !== 'any' && s !== 'rare'));

  const all: Candidate[] = [
    { id: 'books', when: books >= 3 && n('shelf') > 0, text: `Cất ${books} cuốn sách trên cùng một kệ`, met: (c) => grouped(c, (p) => c.items.has(p, 'book')).some((g) => g.length >= books) },
    {
      id: 'sorted', when: n('book') >= 5 && n('shelf') > 0, text: 'Xếp 4 cuốn sách trên một tầng, cao dần hoặc thấp dần',
      met: (c) => grouped(c, (p) => c.items.has(p, 'book'), true).some((g) => {
        const h = [...g].sort((a, b) => a.x - b.x).map((p) => c.items.def(p).h);
        if (h.length < 4 || new Set(h).size < 3) return false;
        return h.every((v, i) => i === 0 || v >= h[i - 1]!) || h.every((v, i) => i === 0 || v <= h[i - 1]!);
      }),
    },
    { id: 'light', when: n('lamp') > 0 && n('seat') > 0, text: 'Đặt đèn ngay cạnh một chỗ ngồi', met: near('lamp', 'seat', 1.1) },
    {
      id: 'nook', when: n('lamp') > 0 && n('seat') > 0 && n('book') >= 3, text: 'Góc đọc sách: ghế, đèn và 3 cuốn sách ở gần nhau',
      met: (c) => tagged(c, 'seat').some((s) => tagged(c, 'lamp').some((l) => gap(c, s, l) <= 1.5) && tagged(c, 'book').filter((b) => gap(c, s, b) <= 1.5).length >= 3),
    },
    {
      id: 'facing', when: n('seat') > 0 && n('table') > 0, text: 'Kê ghế quay mặt vào bàn',
      met: (c) => tagged(c, 'seat').some((s) => tagged(c, 'table').some((t) => {
        const d = gap(c, s, t);
        return d > 0 && d <= 1.4 && (Math.sin(s.rot) * (t.x - s.x) - Math.cos(s.rot) * (t.y - s.y)) / d > 0.75;
      })),
    },
    {
      id: 'sunny', when: n('plant') > 0 && level.windows.length > 0, text: 'Đặt cây gần cửa sổ để đón nắng',
      met: (c) => tagged(c, 'plant').some((p) => {
        const at = c.items.stand(p);
        return level.windows.some((w) => {
          const { x, y } = under(w.wall, w.x + w.w / 2);
          return Math.hypot(at.x - x, at.y - y) <= 1.1;
        });
      }),
    },
    {
      id: 'corner', when: n('plant') > 0, text: 'Cho một góc phòng có cây xanh',
      met: (c) => tagged(c, 'plant').some((p) => {
        const at = c.items.stand(p);
        return !c.items.isOutside(at.x, at.y) && Math.min(at.x, W - at.x) <= 0.6 && Math.min(at.y, D - at.y) <= 0.6;
      }),
    },
    {
      id: 'rug', when: kind('flat') > 0 && n('table') + n('bed') + n('sofa') > 0, text: 'Trải thảm dưới bàn, giường hoặc sofa',
      met: (c) => c.items.placed.some((r) => c.items.def(r).kind === 'flat' && c.items.placed.some((p) => {
        if (p.on !== 'floor' || !['table', 'bed', 'sofa'].some((t) => c.items.has(p, t))) return false;
        const [dx, dy] = [p.x - r.x, p.y - r.y];
        const def = c.items.def(r);
        return Math.abs(dx * Math.cos(r.rot) + dy * Math.sin(r.rot)) <= def.w / 2 && Math.abs(dy * Math.cos(r.rot) - dx * Math.sin(r.rot)) <= def.d / 2;
      })),
    },
    {
      id: 'gallery', when: gallery >= 2, text: `Treo ${gallery} món trên cùng một bức tường`,
      met: (c) => c.surfaces.some((s) => s.kind === 'wall' && c.items.placed.filter((p) => p.on === s.id).length >= gallery),
    },
    {
      id: 'headboard', when: n('bed') > 0, text: 'Kê đầu giường sát tường',
      met: (c) => tagged(c, 'bed').some((b) => {
        const d = c.items.def(b).d / 2;
        const [x, y] = [b.x - Math.sin(b.rot) * d, b.y + Math.cos(b.rot) * d];
        return !c.items.isOutside(b.x, b.y) && Math.min(x, y, W - x, D - y) <= 0.12;
      }),
    },
    { id: 'bedside', when: n('bed') > 0 && n('lamp') > 0, text: 'Có đèn ngủ cạnh giường', met: near('lamp', 'bed', 1.5) },
    { id: 'tea', when: n('tableware') >= 2 && n('table') > 0, text: 'Bày 2 món trà nước trên cùng một bàn', met: (c) => grouped(c, (p) => c.items.has(p, 'tableware') && c.items.has(c.items.find(p.on) ?? p, 'table')).some((g) => g.length >= 2) },
    {
      id: 'display', when: kind('small') - n('book') >= 5, text: 'Bày 4 món decor lên cùng một món đồ',
      met: (c) => grouped(c, (p) => !c.items.has(p, 'book')).some((g) => g.length >= 4),
    },
    {
      id: 'open', when: true, text: 'Dọn hết đồ khỏi thùng mà giữa phòng vẫn thoáng',
      met: (c) => c.items.unpacked === c.items.total && c.items.placed.every((p) => {
        if (p.on !== 'floor' || c.items.def(p).kind === 'flat') return true;
        const [dx, dy] = [W / 2 - p.x, D / 2 - p.y];
        const def = c.items.def(p);
        const x = Math.max(0, Math.abs(dx * Math.cos(p.rot) + dy * Math.sin(p.rot)) - def.w / 2);
        const y = Math.max(0, Math.abs(dy * Math.cos(p.rot) - dx * Math.sin(p.rot)) - def.d / 2);
        return Math.hypot(x, y) >= 0.55;
      }),
    },
    { id: 'paper', when: true, text: 'Dán giấy kín ít nhất một bức tường', met: (c) => c.surfaces.some((s) => s.kind === 'wall' && s.mask.paperShare() >= 0.9) },
    { id: 'twotone', when: true, text: 'Dùng ít nhất hai màu sơn khác nhau cho tường', met: (c) => new Set(wallsOf(c).flatMap((s) => s.mask.colours(s.paint).filter(([, share]) => share >= 0.1).map(([col]) => col.join()))).size >= 2 },
    { id: `wall-${wallColour.id}`, when: true, text: `Có một bức tường màu ${wallColour.name}`, met: (c) => wallsOf(c).some((s) => hueShare(s, wallColour.id) >= 0.5) },
    { id: 'floors', when: true, text: 'Lát sàn phối hai mẫu khác nhau', met: (c) => c.surfaces.find((s) => s.kind === 'floor')!.mask.floorPatterns(0.12) >= 2 },
    { id: 'dye', when: true, text: `Sơn lại ${dyes} món đồ`, met: (c) => c.items.placed.filter((p) => p.color).length >= dyes },
    { id: `dye-${dyeColour.id}`, when: true, text: `Có một món đồ được sơn màu ${dyeColour.name}`, met: (c) => c.items.placed.some((p) => p.color && hueOf(rgb(p.color)) === dyeColour.id) },
    { id: `mix-${other}`, when: true, text: `Thêm 3 món ${level.sets ? 'của' : 'phong cách'} ${styleNames[other]} từ Kho đồ`, met: (c) => c.items.placed.filter((p) => c.items.isExtra(p) && c.items.def(p).style === other).length >= 3 },
    { id: 'green', when: true, text: 'Phòng có ít nhất 4 chậu cây', met: (c) => tagged(c, 'plant').length >= 4 },
  ];
  const usable = all.filter((w) => w.when);
  for (let i = usable.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [usable[i], usable[j]] = [usable[j]!, usable[i]!];
  }
  // What makes a shop a shop comes first.
  const is = (d: ItemDef, name: string) => d.id === name || (d.tags?.includes(name) ?? false);
  const own = (name: string) => mine.filter((d) => is(d, name)).length;
  const possible = (s: SetWish) =>
    Object.entries(s.together ?? {}).every(([name, k]) => own(name) >= k) && (!s.on || own(s.on) > 0) && (!s.around || (own(s.around.center) > 0 && own(s.around.item) >= s.around.count)) && (!s.high || own(s.high.item) > 0);
  const special = (level.sets ?? []).filter(possible).map((s): Candidate => ({
    id: `set-${s.id}`, text: s.text, when: true,
    met: (c) => {
      const all = (name: string) => c.items.placed.filter((p) => is(c.items.def(p), name));
      const { together, on, around, high } = s;
      const right = (p: Placed) => !on || is(c.items.def(c.items.find(p.on)!), on);
      if (together && !grouped(c, () => true).some((g) => right(g[0]!) && Object.entries(together).every(([name, k]) => g.filter((p) => is(c.items.def(p), name)).length >= k))) return false;
      if (around && !all(around.center).some((p) => all(around.item).filter((q) => q !== p && gap(c, p, q) <= around.within).length >= around.count)) return false;
      return !high || all(high.item).some((p) => p.y >= high.y);
    },
  }));
  // Two wishes about the same thing in one room feel like a repeat.
  const picked: Candidate[] = special.slice(0, count);
  for (const w of usable) {
    const family = w.id.split('-')[0];
    if (picked.length < count && !picked.some((p) => p.id.split('-')[0] === family)) picked.push(w);
  }
  return picked;
}
