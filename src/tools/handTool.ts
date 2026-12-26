import { snapTurn, type ItemsSnapshot, type Placed, type RoomItems, type TrashPiece } from '../core/items';
import type { PointerSample } from '../input/router';
import { ItemsView } from '../render/itemsView';
import type { Aimer } from './aimer';

const SWEEP_RADIUS = 0.2;
const DRAG_START = 7; // px
const RING_REACH = 0.14; // metres either side of the ring

type Mode =
  | { kind: 'sweep'; at: [number, number] | null }
  /** Pressed on something, not moved yet. */
  | { kind: 'press'; x: number; y: number; uid: string | null; box: string | null }
  | { kind: 'drag'; uid: string; offset: [number, number]; ok: boolean; last: PointerSample }
  | { kind: 'turn'; uid: string; grab: number; rot: number };

export interface HandEvents {
  /** Something changed for good; `before` is the state to return to on undo. */
  commit(before: ItemsSnapshot): void;
  collected(pieces: TrashPiece[]): void;
  unpacked(name: string): void;
  dropped(uid: string): void;
  noRoom(): void;
  boxTapped(): void;
}

/** Bare hand: sweeps up litter, pulls items out of boxes, moves and turns furniture. */
export class HandTool {
  selected: string | null = null;
  private mode: Mode | null = null;
  private before: ItemsSnapshot | null = null;

  constructor(
    private readonly items: RoomItems,
    private readonly view: ItemsView,
    private readonly aimer: Aimer,
    private readonly on: HandEvents,
  ) {}

  get busy(): boolean {
    return this.mode !== null;
  }

  /** State without the unfinished gesture: what a save should contain. */
  get settled(): ItemsSnapshot {
    return this.before ?? this.items.snapshot();
  }

  start(p: PointerSample): void {
    this.before = this.items.snapshot();
    // Whatever is under the pen wins over the ring around it; only the knob beats everything.
    const ring = this.grabRing(p);
    const hit = ring?.knob ? null : this.view.pick(this.aimer.cast(p.x, p.y));
    if (ring && !hit) {
      this.mode = ring.turn;
      return;
    }
    if (hit) {
      this.mode = { kind: 'press', x: p.x, y: p.y, uid: hit.type === 'item' ? hit.uid : null, box: hit.type === 'box' ? hit.id : null };
      return;
    }
    this.select(null);
    const sweep: Extract<Mode, { kind: 'sweep' }> = { kind: 'sweep', at: null };
    this.mode = sweep;
    this.sweep(sweep, p);
  }

  move(p: PointerSample): void {
    const m = this.mode;
    if (!m) return;
    if (m.kind === 'sweep') this.sweep(m, p);
    else if (m.kind === 'turn') this.turn(m, p);
    else if (m.kind === 'drag') this.drag(m, p);
    else if (Math.hypot(p.x - m.x, p.y - m.y) >= DRAG_START) this.pickUp(m, p);
  }

  end(): void {
    const m = this.mode;
    const before = this.before!;
    this.mode = this.before = null;
    if (!m) return;
    if (m.kind === 'press') {
      if (m.box) this.on.boxTapped();
      this.select(m.uid);
      return;
    }
    if (m.kind === 'sweep') {
      if (this.items.trash.length !== before.trash.length) this.on.commit(before);
      return;
    }
    const now = this.items.find(m.uid)!;
    if (!this.items.fits(now)) {
      this.items.restore(before);
      this.on.noRoom();
      this.select(this.items.find(m.uid) ? m.uid : null);
      return;
    }
    this.select(m.uid);
    this.view.bounce(m.uid);
    if (changed(before.placed.find((q) => q.uid === m.uid), now)) this.on.commit(before);
    this.on.dropped(m.uid);
  }

  select(uid: string | null): void {
    this.selected = uid;
    this.view.sync(null, true, uid);
  }

  /** Turns the held or selected item by 45°. */
  rotate(): void {
    const m = this.mode;
    if (m?.kind === 'drag') {
      const held = this.items.find(m.uid)!;
      this.items.put({ ...held, rot: snapTurn(held.rot + Math.PI / 4) });
      this.drag(m, m.last);
      return;
    }
    const p = !m && this.selected ? this.items.find(this.selected) : undefined;
    if (!p || this.items.def(p).kind === 'wall') return;
    const next = this.items.settle({ ...p, rot: snapTurn(p.rot + Math.PI / 4) });
    if (!this.items.fits(next)) {
      this.on.noRoom();
      return;
    }
    const before = this.items.snapshot();
    this.items.put(next);
    this.select(p.uid);
    this.view.bounce(p.uid);
    this.on.commit(before);
  }

  /** Puts the selected item away. */
  store(): void {
    if (this.mode || !this.selected) return;
    const before = this.items.snapshot();
    this.items.store(this.selected);
    this.select(null);
    this.on.commit(before);
  }

  /** Brings a piece from the store room and selects it. */
  fetch(item: string, inView: (wall: string) => boolean): void {
    if (this.mode) return;
    const before = this.items.snapshot();
    const p = this.items.addExtra(item, inView);
    if (!p) {
      this.on.noRoom();
      return;
    }
    this.select(p.uid);
    this.view.bounce(p.uid);
    this.on.commit(before);
    this.on.dropped(p.uid);
  }

  canRotate(): boolean {
    const p = this.selected ? this.items.find(this.selected) : undefined;
    return p !== undefined && this.items.def(p).kind !== 'wall';
  }

  private sweep(m: Extract<Mode, { kind: 'sweep' }>, p: PointerSample): void {
    const at = this.floorAt(p, 0);
    if (!at) return;
    const got = this.items.sweep(m.at ?? at, at, SWEEP_RADIUS);
    m.at = at;
    if (!got.length) return;
    this.view.collect(got);
    this.on.collected(got);
  }

  private pickUp(m: Extract<Mode, { kind: 'press' }>, p: PointerSample): void {
    let held: Placed;
    let offset: [number, number] = [0, 0];
    if (m.box) {
      const next = this.items.packed(m.box)[0];
      if (!next) return;
      held = { ...next, on: 'floor', x: 0, y: 0, rot: 0, level: 0 };
      this.on.unpacked(this.items.def(held).name);
    } else {
      held = this.items.find(m.uid!)!;
      const at = this.floorAt({ ...p, x: m.x, y: m.y }, 0);
      // Keep the grabbed point under the pen instead of jumping to the item's centre.
      if (at && held.on === 'floor' && this.items.def(held).kind !== 'small') offset = [held.x - at[0], held.y - at[1]];
    }
    const drag: Extract<Mode, { kind: 'drag' }> = { kind: 'drag', uid: held.uid, offset, ok: true, last: p };
    this.mode = drag;
    this.drag(drag, p, held);
  }

  /** The held item lives in the room state while dragging, so things standing on it come along. */
  private drag(m: Extract<Mode, { kind: 'drag' }>, p: PointerSample, held = this.items.find(m.uid)!): void {
    m.last = p;
    // Aiming at nothing (above the horizon) leaves the item where it was.
    const next = this.items.aim(held, ...this.aimer.line(p.x, p.y), m.offset) ?? held;
    this.items.put(next);
    m.ok = this.items.fits(next);
    this.view.sync(m.uid, m.ok, m.uid);
  }

  private grabRing(p: PointerSample): { turn: Extract<Mode, { kind: 'turn' }>; knob: boolean } | null {
    const item = this.selected ? this.items.find(this.selected) : undefined;
    if (!item) return null;
    const def = this.items.def(item);
    if (def.kind === 'wall') return null;
    const c = this.items.stand(item);
    const at = this.floorAt(p, c.height);
    if (!at) return null;
    const radius = ItemsView.ringRadius(def.w, def.d);
    if (Math.abs(Math.hypot(at[0] - c.x, at[1] - c.y) - radius) > RING_REACH) return null;
    // The knob sits at the item's front, which is -y in floor coordinates.
    const knob = Math.hypot(at[0] - c.x - Math.sin(c.rot) * radius, at[1] - c.y + Math.cos(c.rot) * radius) <= RING_REACH;
    return { turn: { kind: 'turn', uid: item.uid, grab: Math.atan2(at[1] - c.y, at[0] - c.x), rot: item.rot }, knob };
  }

  private turn(m: Extract<Mode, { kind: 'turn' }>, p: PointerSample): void {
    const item = this.items.find(m.uid)!;
    // Always measure from where the item stood when grabbed: near a wall it slides as it turns.
    const home = this.before!.placed.find((q) => q.uid === m.uid)!;
    const c = this.items.stand(home);
    const at = this.floorAt(p, c.height);
    if (!at) return;
    const rot = snapTurn(m.rot + Math.atan2(at[1] - c.y, at[0] - c.x) - m.grab);
    if (rot === item.rot) return;
    const next = this.items.settle({ ...home, rot });
    this.items.put(next);
    this.view.sync(m.uid, this.items.fits(next), m.uid);
  }

  /** Floor coordinates where the pen's ray crosses a horizontal plane. */
  private floorAt(p: PointerSample, height: number): [number, number] | null {
    const [o, d] = this.aimer.line(p.x, p.y);
    const t = (height - o[1]) / d[1];
    if (!(t > 0) || t > 100) return null;
    const { width: W, depth: D } = this.items.level.room;
    return [o[0] + d[0] * t + W / 2, D / 2 - (o[2] + d[2] * t)];
  }
}

function changed(a: Placed | undefined, b: Placed): boolean {
  return !a || a.on !== b.on || a.x !== b.x || a.y !== b.y || a.rot !== b.rot || a.level !== b.level;
}
