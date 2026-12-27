import { openingOf, yardOf, type Area, type Opening } from './openings';
import { mulberry32 } from './random';
import { hitPlane, pickSurface, type LevelDef, type Surface, type Vec3 } from './room';

/** floor: stands on the floor; flat: lies under everything; small: floor or furniture tops; wall: hangs. */
export type ItemKind = 'floor' | 'flat' | 'small' | 'wall';

export interface ItemDef {
  id: string;
  name: string;
  style: string;
  kind: ItemKind;
  w: number;
  d: number;
  h: number;
  /** Heights of usable boards, lowest first, if things can stand on it. More than one = open-fronted shelf. */
  tops?: number[];
  /** Thickness of solid side panels; boards below the top one end there. */
  side?: number;
  /** Something closes the last board from above at this height. */
  ceiling?: number;
  /** What it counts as when the owner's wishes are checked. */
  tags?: string[];
  /** Hearts needed before the store room hands it out. */
  hearts?: number;
}

/**
 * Where an unpacked item is. `x`,`y` are metres on what `on` names:
 * "floor" or a wall id → that surface's coordinates; another item's uid → offset from its centre.
 */
export interface Placed {
  uid: string;
  item: string;
  on: string;
  x: number;
  y: number;
  /** Radians, counter-clockwise seen from above. Always 0 on walls. */
  rot: number;
  /** Which board of the furniture named by `on`; 0 elsewhere. */
  level: number;
  /** New main colour, #rrggbb. */
  color?: string;
}

export interface TrashPiece {
  id: number;
  kind: number;
  x: number;
  y: number;
  rot: number;
}

export interface ItemsSnapshot {
  trash: number[];
  placed: Placed[];
  /** Box items the player put away for good. */
  stored: string[];
}

export const BOX_SIZE = 0.6;
export const TRASH_KINDS = 4;
const GRID = 0.05;
const TURN = Math.PI / 12;
const FINE = 0.01; // small things on furniture
const SLACK = 0.003; // touching is fine
const EDGE = 1e-6; // rounding
const EXTRA = /^x:(\d+)$/;
const BOARD = 0.03; // thickness of a shelf board
const FRAME = 0.1; // window frame around the glass
export const SHUTTER = 0.3; // width of an open shutter
export const AWNING = 0.34; // how far an awning reaches above the window
const HEX = /^#[0-9a-f]{6}$/;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
}

const snap = (v: number, step: number) => Math.round(v / step) * step;
export const snapTurn = (rot: number) => snap(rot, TURN);

/** Trash, moving boxes and furniture, with the rules for what fits where. */
export class RoomItems {
  private readonly defs: Map<string, ItemDef>;
  private readonly allTrash: TrashPiece[];
  private trashLeft: Set<number>;
  private placedList: Placed[] = [];
  private stored = new Set<string>();
  private boxes: LevelDef['boxes'];
  /** Boxes are delivered once cleaning and painting are done. */
  delivered = false;
  readonly total: number;
  private readonly opening: Opening | null;
  /** Where things can stand outside. */
  readonly yard: Area | null;

  constructor(readonly level: LevelDef, private readonly surfaces: readonly Surface[], catalog: readonly ItemDef[]) {
    this.defs = new Map(catalog.map((d) => [d.id, d]));
    this.opening = openingOf(level);
    this.yard = yardOf(level);
    for (const b of level.boxes)
      for (const id of b.items) if (!this.defs.has(id)) throw new Error(`Box ${b.id}: unknown item "${id}"`);
    this.total = level.boxes.reduce((n, b) => n + b.items.length, 0);
    this.boxes = level.boxes;
    this.allTrash = scatter(level);
    this.trashLeft = new Set(this.allTrash.map((t) => t.id));
  }

  get placed(): readonly Placed[] {
    return this.placedList;
  }

  get trash(): readonly TrashPiece[] {
    return this.allTrash.filter((t) => this.trashLeft.has(t.id));
  }

  get trashProgress(): number {
    return this.allTrash.length ? 1 - this.trashLeft.size / this.allTrash.length : 1;
  }

  def(p: Pick<Placed, 'item'>): ItemDef {
    return this.defs.get(p.item)!;
  }

  find(uid: string): Placed | undefined {
    return this.placedList.find((p) => p.uid === uid);
  }

  /** Items still inside a box, in unpacking order. */
  packed(boxId: string): { uid: string; item: string }[] {
    const box = this.level.boxes.find((b) => b.id === boxId);
    if (!box) return [];
    return box.items.map((item, i) => ({ uid: `${boxId}:${i}`, item })).filter((c) => !this.find(c.uid) && !this.stored.has(c.uid));
  }

  /** Items taken out of boxes so far, whether still in the room or not. */
  get unpacked(): number {
    return this.total - this.level.boxes.reduce((n, b) => n + this.packed(b.id).length, 0);
  }

  /** Adds a piece from the store room at a free spot near the middle, or on a wall in view. Null when nothing fits. */
  addExtra(item: string, inView: (wall: string) => boolean = () => true): Placed | null {
    const def = this.defs.get(item);
    const extras = this.placedList.flatMap((p) => EXTRA.exec(p.uid)?.[1] ?? []).map(Number);
    if (!def) return null;
    const base = { uid: `x:${Math.max(0, ...extras) + 1}`, item, on: 'floor', x: 0, y: 0, rot: 0, level: 0 };
    for (const spot of def.kind === 'wall' ? this.wallSpots(base, inView) : this.standingSpots(base, def)) {
      const s = this.clamp(spot);
      if (!this.fits(s)) continue;
      this.placedList.push(s);
      return s;
    }
    return null;
  }

  /** Eye height first, then wherever there is room. */
  private *wallSpots(base: Placed, inView: (wall: string) => boolean): Iterable<Placed> {
    for (const y of [1.6, 2.1, 1.1, 1.85, 1.35, 2.4, 0.8, 0.5])
      for (const s of this.surfaces) if (s.kind === 'wall' && inView(s.id)) for (let x = 0.2; x < s.width; x += 0.2) yield { ...base, on: s.id, x, y };
  }

  /** The middle of the room outwards, then the gaps between things, on top of them, and outside. */
  private *standingSpots(base: Placed, def: ItemDef): Iterable<Placed> {
    const { width: W, depth: D } = this.level.room;
    const inside = { x0: 0, x1: W, y0: 0, y1: D };
    const floor = this.blocked('floor', 0, def);
    const grid = (a: Area, step: number, turned = false) => {
      const [cx, cy] = [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2];
      const [hx, hy] = turned ? [def.d / 2, def.w / 2] : [def.w / 2, def.d / 2];
      const spots: Placed[] = [];
      for (let i = a.x0 + step; i < a.x1; i += step)
        for (let j = a.y0 + step; j < a.y1; j += step) {
          const [x, y] = [within(i, a.x0 + hx, a.x1 - hx), within(j, a.y0 + hy, a.y1 - hy)];
          if (!floor(x, y, hx, hy)) spots.push({ ...base, x, y, rot: turned ? Math.PI / 2 : 0 });
        }
      return spots.sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
    };
    yield* grid(inside, 0.3);
    yield* grid(inside, 0.1);
    yield* grid(inside, 0.1, true);
    if (def.kind === 'small')
      for (const q of [...this.placedList]) {
        const b = this.def(q);
        for (const level of b.tops?.keys() ?? []) {
          const taken = this.blocked(q.uid, level, def);
          const [mx, my] = [Math.max(0, (b.w - def.w) / 2), Math.max(0, (b.d - def.d) / 2)];
          for (let x = -mx; x <= mx; x += 0.05) for (let y = -my; y <= my; y += 0.05) if (!taken(x, y, def.w / 2, def.d / 2)) yield { ...base, on: q.uid, x, y, level };
        }
      }
    if (this.yard) yield* grid(this.yard, 0.1);
  }

  /**
   * A quick no for spots that surely overlap something, given half sizes along the axes. Searching a crowded
   * room looks at tens of thousands of spots; only the rest are worth the exact answer of `fits`.
   */
  private blocked(on: string, level: number, def: ItemDef): (x: number, y: number, hx: number, hy: number) => boolean {
    const there = this.placedList
      .filter((q) => q.on === on && q.level === level && (on !== 'floor' || (this.def(q).kind === 'flat') === (def.kind === 'flat')))
      .map((q) => {
        const { w, d } = this.def(q);
        const quarter = q.rot / (Math.PI / 2);
        // Standing askew: the square that is inside it whichever way it is turned.
        if (Math.abs(quarter - Math.round(quarter)) > 1e-6) return [q.x, q.y, Math.min(w, d) / 2 / Math.SQRT2, Math.min(w, d) / 2 / Math.SQRT2] as const;
        return Math.round(quarter) % 2 ? ([q.x, q.y, d / 2, w / 2] as const) : ([q.x, q.y, w / 2, d / 2] as const);
      });
    return (x, y, hx, hy) => there.some((q) => Math.abs(x - q[0]) < hx + q[2] - SLACK * 2 && Math.abs(y - q[1]) < hy + q[3] - SLACK * 2);
  }

  has(p: Pick<Placed, 'item'>, tag: string): boolean {
    return this.def(p).tags?.includes(tag) ?? false;
  }

  isExtra(p: Placed): boolean {
    return EXTRA.test(p.uid);
  }

  /** Null brings back the original colour. */
  dye(uid: string, color: string | null): void {
    const p = this.find(uid);
    if (!p) return;
    if (color) p.color = color;
    else delete p.color;
  }

  /** Puts an item, and whatever stands on it, away. */
  store(uid: string): void {
    for (const p of this.placedList.filter((q) => q.uid === uid || q.on === uid)) if (!EXTRA.test(p.uid)) this.stored.add(p.uid);
    this.placedList = this.placedList.filter((q) => q.uid !== uid && q.on !== uid);
  }

  openBoxes(): LevelDef['boxes'] {
    return this.delivered ? this.boxes.filter((b) => this.packed(b.id).length > 0) : [];
  }

  /**
   * Moves boxes that would stand inside furniture. Needed after loading: an update can add boxes
   * to a room that is already furnished.
   */
  clearBoxes(): void {
    this.boxes = this.level.boxes;
    const { width: W, depth: D } = this.level.room;
    const h = BOX_SIZE / 2;
    const at = (x: number, y: number): Rect => ({ x, y, w: BOX_SIZE, h: BOX_SIZE, rot: 0 });
    for (const b of this.openBoxes()) {
      const taken = [
        ...this.placedList.filter((p) => p.on === 'floor' && this.def(p).kind !== 'flat').map((p) => this.rect(p)),
        ...this.openBoxes().filter((o) => o.id !== b.id).map((o) => at(o.x, o.y)),
      ];
      const free = (x: number, y: number) => !taken.some((r) => overlap(at(x, y), r));
      if (free(b.x, b.y)) continue;
      const spots: [number, number][] = [];
      for (let x = h; x <= W - h; x += 0.1) for (let y = h; y <= D - h; y += 0.1) spots.push([x, y]);
      const spot = spots.filter(([x, y]) => free(x, y)).sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.y) - Math.hypot(q[0] - b.x, q[1] - b.y))[0];
      if (spot) this.boxes = this.boxes.map((o) => (o.id === b.id ? { ...o, x: spot[0], y: spot[1] } : o));
      // Packed to the walls: the store room has the same pieces.
      else for (const c of this.packed(b.id)) this.stored.add(c.uid);
    }
  }

  /** Moves what hung where a door is now, in rooms saved before there were doors. What fits nowhere goes back in its box, or stays if it has none. */
  clearDoorway(): void {
    for (const p of this.placedList.filter((q) => this.def(q).kind === 'wall' && this.inDoorway(q))) {
      const spots = [p];
      const walls = this.surfaces.filter((s) => s.kind === 'wall').sort((a, b) => Number(b.id === p.on) - Number(a.id === p.on));
      for (const s of walls) for (const y of [p.y, 1.6, s.height]) for (let x = 0; x <= s.width; x += 0.1) spots.push({ ...p, on: s.id, x, y });
      this.placedList = this.placedList.filter((q) => q !== p);
      const free = spots.map((s) => this.settle(s)).find((s) => this.fits(s));
      if (free) this.placedList.push(free);
      else if (this.isExtra(p)) this.placedList.push(p);
    }
  }

  private inDoorway(p: Placed): boolean {
    const o = this.opening;
    return o !== null && p.on === o.wall && overlap(this.rect(p), { x: o.x + o.w / 2, y: o.h / 2, w: o.w + FRAME * 2, h: o.h + FRAME * 2, rot: 0 });
  }

  /** Beyond the front wall of a room that has something out there. */
  isOutside(x: number, y: number): boolean {
    const { width: W, depth: D } = this.level.room;
    return this.yard !== null && { south: y < -EDGE, north: y > D + EDGE, west: x < -EDGE, east: x > W + EDGE }[this.opening!.wall]!;
  }

  inYard(x: number, y: number): boolean {
    const a = this.yard;
    return a !== null && x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1;
  }

  /** Removes trash within `radius` of the floor path from a to b, so fast sweeps miss nothing. */
  sweep(a: readonly [number, number], b: readonly [number, number], radius: number): TrashPiece[] {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const got = this.trash.filter((t) => {
      const k = len2 === 0 ? 0 : within(((t.x - a[0]) * dx + (t.y - a[1]) * dy) / len2, 0, 1);
      return Math.hypot(t.x - a[0] - dx * k, t.y - a[1] - dy * k) <= radius;
    });
    for (const t of got) this.trashLeft.delete(t.id);
    return got;
  }

  put(p: Placed): void {
    const i = this.placedList.findIndex((q) => q.uid === p.uid);
    if (i >= 0) this.placedList[i] = { ...p };
    else this.placedList.push({ ...p });
  }

  snapshot(): ItemsSnapshot {
    return { trash: [...this.trashLeft], placed: this.placedList.map((p) => ({ ...p })), stored: [...this.stored] };
  }

  /** Accepts a snapshot from undo or from a save file; anything that does not fit this level is dropped. */
  restore(s: ItemsSnapshot): void {
    const trash = new Set(this.allTrash.map((t) => t.id));
    this.trashLeft = new Set(s.trash.filter((id) => trash.has(id)));
    const known = new Map<string, string>(this.level.boxes.flatMap((b) => b.items.map((item, i) => [`${b.id}:${i}`, item] as const)));
    this.stored = new Set(s.stored.filter((uid) => known.has(uid)));
    this.placedList = [];
    const onItem = (p: Placed) => Number(known.has(p.on) || EXTRA.test(p.on));
    // Furniture first, so things standing on it find it.
    const order = [...s.placed].sort((a, b) => onItem(a) - onItem(b));
    for (const p of order) {
      const extra = EXTRA.test(p.uid);
      if (extra ? !this.defs.has(p.item) : known.get(p.uid) !== p.item || this.stored.has(p.uid)) continue;
      if (this.find(p.uid) || ![p.x, p.y, p.rot, p.level].every(Number.isFinite)) continue;
      if (this.supports(p)) this.placedList.push({ uid: p.uid, item: p.item, on: p.on, x: p.x, y: p.y, rot: p.rot, level: p.level, ...(typeof p.color === 'string' && HEX.test(p.color) && { color: p.color }) });
    }
  }

  /** Floor position, height and heading of an item that is not on a wall. */
  stand(p: Placed): { x: number; y: number; height: number; rot: number } {
    const base = this.find(p.on);
    if (!base) return { x: p.x, y: p.y, height: 0, rot: p.rot };
    const c = Math.cos(base.rot);
    const s = Math.sin(base.rot);
    return {
      x: base.x + p.x * c - p.y * s,
      y: base.y + p.x * s + p.y * c,
      height: this.def(base).tops?.[p.level] ?? 0,
      rot: base.rot + p.rot,
    };
  }

  /** Where the item would go if held under this ray; null when the ray misses everything useful. */
  aim(p: Placed, from: Vec3, dir: Vec3, offset: readonly [number, number] = [0, 0]): Placed | null {
    const def = this.def(p);
    const floor = this.surfaces.find((s) => s.kind === 'floor')!;
    if (def.kind === 'wall') {
      const hit = pickSurface(this.surfaces, from, dir);
      const wall = hit && hit.surface.kind !== 'floor' ? this.surfaces.find((s) => s.id === hit.surface.parent && s.kind === 'wall')! : null;
      if (wall) {
        const h = hitPlane(wall, from, dir)!;
        return this.settle({ ...p, on: wall.id, x: h.x, y: h.y, rot: 0, level: 0 });
      }
      return hit ? this.settle(this.ontoNearestWall(p, hit.x, hit.y, from)) : null;
    }
    // Pointing at a wall means up against it, not at what stands on the street behind it.
    const seen = this.yard && pickSurface(this.surfaces, from, dir);
    const wall = seen && seen.surface.kind !== 'floor' ? seen : null;
    if (def.kind === 'small') {
      let best: { p: Placed; t: number } | null = null;
      for (const q of this.placedList) {
        if (q.uid === p.uid) continue;
        const spot = this.shelfHit(q, floor, from, dir);
        if (spot && spot.t < (wall?.distance ?? Infinity) && (!best || spot.t < best.t)) best = { p: { ...p, on: q.uid, x: spot.x, y: spot.y, level: spot.level }, t: spot.t };
      }
      if (best) return this.settle(best.p);
    }
    const hit = hitPlane(floor, from, dir);
    if (!hit) return null;
    const to = { ...p, on: 'floor', x: hit.x + offset[0], y: hit.y + offset[1], level: 0 };
    if (wall) {
      to.x = within(to.x, 0, this.level.room.width);
      to.y = within(to.y, 0, this.level.room.depth);
    }
    return this.settle(to);
  }

  /** Which board of a piece of furniture a ray points at, in the furniture's own coordinates. */
  private shelfHit(q: Placed, floor: Surface, from: Vec3, dir: Vec3): { x: number; y: number; level: number; t: number } | null {
    const def = this.def(q);
    if (!def.tops) return null;
    const c = Math.cos(q.rot);
    const s = Math.sin(q.rot);
    const local = (fx: number, fy: number): [number, number] => [fx * c + fy * s, -fx * s + fy * c];
    const [ox, oy] = local(from[0] - floor.origin[0] - q.x, floor.origin[2] - from[2] - q.y);
    const [dx, dy] = local(dir[0], -dir[2]);
    const last = def.tops.length - 1;
    const over = (def.tops[last]! - from[1]) / dir[1];
    if (over > 0) {
      const x = ox + dx * over;
      const y = oy + dy * over;
      if (Math.abs(x) <= def.w / 2 && Math.abs(y) <= def.d / 2) return { x, y, level: last, t: over };
    }
    // Lower boards are reached through the open front (-y), so judge by where the ray enters it.
    if (last === 0 || dy < 1e-4) return null;
    const t = (-def.d / 2 - oy) / dy;
    const x = ox + dx * t;
    const h = from[1] + dir[1] * t;
    if (t <= 0 || Math.abs(x) > def.w / 2 || h < 0 || h > def.tops[last]!) return null;
    let level = 0;
    while (level < last - 1 && def.tops[level + 1]! <= h) level++;
    return { x, y: 0, level, t };
  }

  /** Snaps to the grid, keeps the item inside its support, and slides it to a free spot if one is close. */
  settle(p: Placed): Placed {
    const onItem = this.find(p.on) !== undefined;
    const at = (x: number, y: number, step = GRID) => this.clamp({ ...p, x: snap(x, step), y: snap(y, step) });
    const want = at(p.x, p.y, onItem ? FINE : GRID);
    if (this.fits(want)) return want;
    // Sliding aside must not carry a thing through the front wall.
    const out = p.on === 'floor' && this.isOutside(want.x, want.y);
    const sameSide = (c: Placed) => p.on !== 'floor' || this.isOutside(c.x, c.y) === out;
    // On a shelf, sideways first and in fine steps: books end up snug against each other.
    if (onItem)
      for (let i = 1; i <= 40; i++)
        for (const side of [i, -i]) {
          const c = at(p.x + side * FINE, p.y, FINE);
          if (this.fits(c)) return c;
        }
    for (let r = 1; r <= 7; r++) {
      let best: Placed | null = null;
      let bestD = Infinity;
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const c = at(p.x + i * GRID, p.y + j * GRID);
          const d = Math.hypot(c.x - p.x, c.y - p.y);
          if (d < bestD && sameSide(c) && this.fits(c)) {
            best = c;
            bestD = d;
          }
        }
      if (best) return best;
    }
    return want;
  }

  /** True when the item is inside its support and touches nothing it should not. */
  fits(p: Placed): boolean {
    if (!this.supports(p)) return false;
    const def = this.def(p);
    const me = this.rect(p);
    const c = this.clamp(p);
    if (Math.hypot(c.x - p.x, c.y - p.y) > SLACK) return false;
    if (p.on === 'floor' && this.isOutside(p.x, p.y)) {
      const { x0, x1, y0, y1 } = this.yard!;
      if (extent(me, 1, 0) * 2 > x1 - x0 + SLACK || extent(me, 0, 1) * 2 > y1 - y0 + SLACK) return false; // a bed is too long for the pavement
    }
    const base = this.find(p.on);
    if (base) {
      const tops = this.def(base).tops!;
      const above = tops[p.level + 1] ?? this.def(base).ceiling;
      if (above !== undefined && def.h > above - tops[p.level]! - BOARD) return false; // too tall for this shelf
    }
    for (const q of this.placedList) {
      if (q.uid === p.uid || q.on !== p.on || q.level !== p.level) continue;
      if (p.on === 'floor' && (this.def(q).kind === 'flat') !== (def.kind === 'flat')) continue;
      const other = this.rect(q);
      // Most things are nowhere near: rooms can hold hundreds.
      if (Math.abs(me.x - other.x) + Math.abs(me.y - other.y) > me.w + me.h + other.w + other.h) continue;
      if (overlap(me, other)) return false;
    }
    if (p.on === 'floor' && def.kind !== 'flat')
      for (const b of this.openBoxes()) {
        // The box this item is the last content of folds away as it leaves.
        if (this.packed(b.id).every((c) => c.uid === p.uid)) continue;
        if (overlap(me, { x: b.x, y: b.y, w: BOX_SIZE, h: BOX_SIZE, rot: 0 })) return false;
      }
    if (def.kind === 'wall')
      for (const w of this.level.windows) {
        const up = this.level.awning ? AWNING : 0;
        if (w.wall === p.on && overlap(me, { x: w.x + w.w / 2, y: w.y + (w.h + up) / 2, w: w.w + (this.level.shutters ? SHUTTER + FRAME : FRAME) * 2, h: w.h + up + FRAME * 2, rot: 0 }))
          return false;
      }
    return def.kind !== 'wall' || !this.inDoorway(p);
  }

  private supports(p: Placed): boolean {
    const kind = this.def(p).kind;
    if (kind === 'wall') return this.surfaces.some((s) => s.kind === 'wall' && s.id === p.on);
    if (p.on === 'floor') return true;
    const base = kind === 'small' ? this.find(p.on) : undefined;
    return base !== undefined && base.uid !== p.uid && this.def(base).tops?.[p.level] !== undefined;
  }

  private rect(p: Placed): Rect {
    const def = this.def(p);
    return { x: p.x, y: p.y, w: def.w, h: def.kind === 'wall' ? def.h : def.d, rot: p.rot };
  }

  private clamp(p: Placed): Placed {
    const r = this.rect(p);
    const c = Math.abs(Math.cos(r.rot));
    const s = Math.abs(Math.sin(r.rot));
    const hx = (r.w * c + r.h * s) / 2;
    const hy = (r.w * s + r.h * c) / 2;
    const base = this.find(p.on);
    const b = base && this.def(base);
    const surface = this.surfaces.find((q) => q.id === p.on);
    const side = b?.side && p.level < b.tops!.length - 1 ? b.side : 0;
    const out = p.on === 'floor' && this.isOutside(p.x, p.y) ? this.yard : null;
    const [x0, x1, y0, y1] = out ? [out.x0, out.x1, out.y0, out.y1] : b ? [side - b.w / 2, b.w / 2 - side, -b.d / 2, b.d / 2] : [0, surface?.width ?? 0, 0, surface?.height ?? 0];
    return { ...p, x: within(p.x, x0 + hx, x1 - hx), y: within(p.y, y0 + hy, y1 - hy) };
  }

  /** While a wall item is held over the floor, it previews on the closest wall the camera can see. */
  private ontoNearestWall(p: Placed, x: number, y: number, from: Vec3): Placed {
    const { width: W, depth: D } = this.level.room;
    const options = [
      { id: 'south', d: y, at: W - x },
      { id: 'north', d: D - y, at: x },
      { id: 'west', d: x, at: y },
      { id: 'east', d: W - x, at: D - y },
    ].filter(({ id }) => {
      const s = this.surfaces.find((q) => q.id === id)!;
      return s.normal.reduce((n, c, i) => n + c * (from[i]! - s.origin[i]!), 0) > 0;
    });
    options.sort((a, b) => a.d - b.d);
    const w = options[0];
    return w ? { ...p, on: w.id, x: w.at, y: 1.6, rot: 0, level: 0 } : { ...p, on: 'north', x, y: 1.6, rot: 0, level: 0 };
  }
}

const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/** Separating-axis test for two rotated rectangles. */
function overlap(a: Rect, b: Rect): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const rot of [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2]) {
    const ax = Math.cos(rot);
    const ay = Math.sin(rot);
    const gap = Math.abs(dx * ax + dy * ay) - extent(a, ax, ay) - extent(b, ax, ay);
    if (gap > -SLACK) return false;
  }
  return true;
}

function extent(r: Rect, ax: number, ay: number): number {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  return (Math.abs(c * ax + s * ay) * r.w + Math.abs(-s * ax + c * ay) * r.h) / 2;
}

function scatter(level: LevelDef): TrashPiece[] {
  const rnd = mulberry32(level.seed + 77);
  const { width: W, depth: D } = level.room;
  const out: TrashPiece[] = [];
  for (let guard = 0; out.length < level.trash && guard < 5000; guard++) {
    const x = 0.25 + rnd() * (W - 0.5);
    const y = 0.25 + rnd() * (D - 0.5);
    if (Math.hypot(x - level.bag.x, y - level.bag.y) < 0.7) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 0.35)) continue;
    out.push({ id: out.length, kind: out.length % TRASH_KINDS, x, y, rot: rnd() * Math.PI * 2 });
  }
  return out;
}
