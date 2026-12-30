import type { Placed } from '../../core/items';
import type { LevelDef } from '../../core/room';
import { SCHEMA_VERSION, type SaveData } from '../../core/save';

/** Walls as the player sees them on the plan. */
export const OWN_WALLS = { north: 'Trên', west: 'Trái', east: 'Phải', south: 'Dưới' } as const;
export type OwnWall = keyof typeof OWN_WALLS;
export const OWN_SIZES = {
  n: { name: 'Nhỏ', width: 4, depth: 3.5 },
  v: { name: 'Vừa', width: 5.5, depth: 4.5 },
  l: { name: 'Lớn', width: 7, depth: 5.5 },
} as const;
export type OwnSize = keyof typeof OWN_SIZES;

export interface OwnSpec {
  n: number;
  size: OwnSize;
  /** Position in the list of ten styles, which never changes. */
  style: number;
  door: OwnWall;
  /** How many windows each wall has. */
  windows: Record<OwnWall, number>;
}

const WALLS = Object.keys(OWN_WALLS) as OwnWall[];
const ID = /^rieng-([1-9]\d{0,3})-([nvl])([0-9])([nwes])([0-2]{4})$/;
export const isOwn = (id: string) => ID.test(id);
export const ownNumber = (id: string) => Number(ID.exec(id)?.[1] ?? 0);

/** The number after the last one, or the first free one when numbers have run out. */
export function nextNumber(ids: readonly string[]): number {
  const taken = new Set(ids.map(ownNumber));
  const last = Math.max(0, ...taken);
  if (last < 9999) return last + 1;
  let n = 1;
  while (taken.has(n)) n++;
  return n;
}

/** Everything about the room is in its id, so a save, a file or a link is enough to rebuild it. */
export const ownId = (s: OwnSpec) => `rieng-${s.n}-${s.size}${s.style}${s.door[0]!}${WALLS.map((w) => s.windows[w]).join('')}`;

export function readOwn(id: string): OwnSpec | null {
  const m = ID.exec(id);
  if (!m) return null;
  return {
    n: Number(m[1]), size: m[2] as OwnSize, style: Number(m[3]), door: WALLS.find((w) => w[0] === m[4])!,
    windows: Object.fromEntries(WALLS.map((w, i) => [w, Number(m[5]![i])])) as Record<OwnWall, number>,
  };
}

const DOOR_AT = 0.3;
const DOOR_WIDE = 0.9;
const LEAST = 0.7;

/** Evenly spaced windows on what the door leaves free; null when that many do not fit. */
function windowsOn(wall: OwnWall, spec: OwnSpec, count: number, base: LevelDef): LevelDef['windows'] | null {
  const { width, depth } = OWN_SIZES[spec.size];
  const long = wall === 'north' || wall === 'south' ? width : depth;
  const side = base.shutters ? 0.5 : 0.3;
  const gap = base.shutters ? 1 : 0.4;
  const from = side + (spec.door === wall ? DOOR_AT + DOOR_WIDE : 0);
  const free = long - side - from - gap * (count - 1);
  const model = base.windows[0]!;
  const w = Math.min(model.w, free / count);
  if (count && w < LEAST) return null;
  const pad = (free - w * count) / (count + 1);
  return Array.from({ length: count }, (_, i) => ({ ...model, wall, w: round(w), x: round(from + pad + i * (w + gap + pad)) }));
}
const round = (v: number) => Math.floor(v * 100) / 100;

export const windowsFit = (spec: OwnSpec, wall: OwnWall, count: number, styles: readonly LevelDef[]) => windowsOn(wall, spec, count, styles[spec.style]!) !== null;

/** An empty room to decorate freely: clean, whole, nothing asked for. Changing this changes rooms players have made. */
export function makeOwn(spec: OwnSpec, styles: readonly LevelDef[]): LevelDef {
  const base = styles[spec.style]!;
  const { width, depth } = OWN_SIZES[spec.size];
  // A hand-written id may ask for more windows than there is room for.
  const windows = WALLS.flatMap((wall) => [spec.windows[wall], 1, 0].map((n) => (n <= spec.windows[wall] ? windowsOn(wall, spec, n, base) : null)).find((w) => w)!);
  return {
    ...base, id: ownId(spec), name: `Phòng riêng ${spec.n}`, blurb: 'Phòng trống, bày gì cũng được', seed: spec.n * 3001 + 7, free: true,
    room: { width, depth, height: base.room.height }, door: { wall: spec.door, x: DOOR_AT }, windows,
    damage: undefined, sets: undefined, done: undefined, floor: base.floors[0]!, mustLayFloor: false, trash: 0, boxes: [],
  };
}

export const REST_ID = 'goc-nghi';

/** The rest corner: always the same, always tidy. */
export function makeRest(styles: readonly LevelDef[]): LevelDef {
  const spec: OwnSpec = { n: 1, size: 'v', style: 6, door: 'south', windows: { north: 1, west: 0, east: 1, south: 0 } };
  return { ...makeOwn(spec, styles), id: REST_ID, name: 'Góc nghỉ', blurb: 'Ngồi ngắm và nghe tiếng mưa', wallColor: '#a9bcb4' };
}

const EAST = Math.PI / 2;
const FURNITURE: readonly (readonly [item: string, on: string, x: number, y: number, rot?: number, level?: number])[] = [
  ['w-rug-boho', 'floor', 2.95, 2.5], // x:0
  ['w-sofa3', 'floor', 3, 4.05],
  ['w-coffee-oval', 'floor', 2.95, 2.55], // x:2
  ['w-fireplace', 'floor', 0.23, 2.2, EAST], // x:3
  ['w-hanging', 'floor', 0.7, 3.8, EAST / 2],
  ['g-monstera', 'floor', 4.95, 3.95],
  ['w-paperlamp', 'floor', 1.65, 4.15],
  ['w-armchair', 'floor', 4.75, 2.3, -EAST],
  ['w-basket', 'floor', 0.35, 1.1],
  ['g-snake', 'floor', 0.3, 0.5],
  ['g-stand', 'floor', 5.3, 0.9, -EAST], // x:10
  ['p-cat-sleep', 'floor', 1.5, 1.7, 0.6],
  ['w-candles', 'x:2', -0.22, 0, 0, 0],
  ['mug', 'x:2', 0.2, 0.08, 0.5, 0],
  ['vase', 'x:3', 0.42, 0, 0, 0],
  ['candle', 'x:3', -0.4, 0, 0, 0],
  ['frame', 'x:3', -0.1, 0, 0, 0],
  ['g-terrarium', 'x:10', 0.2, 0, 0, 2],
  ['succulent', 'x:10', -0.2, 0, 0, 2],
  ['p-yarn', 'x:10', 0.15, 0, 0, 1],
  ['a-moon', 'west', 2.2, 1.75],
  ['g-hangpot', 'north', 4.85, 1.75],
];

/** The corner as it always looks. It is never saved: nothing done there can go wrong. */
export function restSave(): SaveData {
  const placed: Placed[] = FURNITURE.map(([item, on, x, y, rot = 0, level = 0], i) => ({ uid: `x:${i}`, item, on, x, y, rot, level }));
  return {
    meta: { schemaVersion: SCHEMA_VERSION, levelId: REST_ID, savedAt: 0, delivered: true, progress: 1, thumb: null, wishes: [], time: 'dusk', items: { trash: [], placed, stored: [] } },
    surfaces: {},
  };
}
