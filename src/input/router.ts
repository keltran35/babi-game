/**
 * Decides what each pointer means: pen works, fingers move the camera, resting palms do nothing.
 * Free of DOM types so palm rejection can be unit tested.
 */
export interface PointerSample {
  id: number;
  type: 'pen' | 'touch' | 'mouse';
  x: number;
  y: number;
  pressure: number;
  /** Radians from the screen plane, π/2 = upright. */
  altitude: number;
  /** Radians, direction the pen leans towards on screen (0 = right, clockwise). */
  azimuth: number;
  /** Contact diameter in CSS px (touch only). */
  size: number;
  time: number;
}

export interface RouterHandlers {
  strokeStart(s: PointerSample): void;
  strokeMove(s: PointerSample): void;
  strokeEnd(): void;
  hover(s: PointerSample | null): void;
  /** Drag in px plus zoom ratio (> 1 = fingers spread); `at` is the middle of the fingers. */
  camera(dx: number, dy: number, zoom: number, at?: { x: number; y: number }): void;
  penDetected(): void;
  /** Quick tap with several fingers: 2 = undo, 3 = redo. */
  tap(fingers: number): void;
}

export type FingerMode = 'auto' | 'draw' | 'camera';

const DEAD_ZONE = 8; // px before a finger counts as moving
const PEN_GRACE_MS = 250; // palm often lifts and re-lands just after the pen
const PALM_SIZE = 70; // px
const TAP_MS = 350;

interface Finger {
  x: number;
  y: number;
}

export class PointerRouter {
  fingerMode: FingerMode = 'auto';
  penSeen = false;

  private strokeId: number | null = null;
  private strokeType: PointerSample['type'] | null = null;
  private orbitMouse: Finger & { id: number } | null = null;
  private penUpAt = -Infinity;
  private readonly fingers = new Map<number, Finger>();
  private readonly ignored = new Set<number>();
  private pending: PointerSample | null = null;
  private moving = false;
  private cx = 0;
  private cy = 0;
  private spread = 0;
  private tapCount = 0;
  private tapStart = 0;
  private tapValid = false;

  constructor(private readonly on: RouterHandlers) {}

  private get fingersDraw(): boolean {
    return this.fingerMode === 'draw' || (this.fingerMode === 'auto' && !this.penSeen);
  }

  down(s: PointerSample, button = 0): void {
    if (s.type === 'pen') this.penDown(s);
    else if (s.type === 'mouse') {
      if (button === 0 && this.strokeId === null) this.start(s);
      else if (button !== 0) this.orbitMouse = { id: s.id, x: s.x, y: s.y };
    } else this.touchDown(s);
  }

  move(s: PointerSample): void {
    if (s.id === this.strokeId) {
      this.on.strokeMove(s);
      return;
    }
    if (s.type === 'touch') {
      this.touchMove(s);
      return;
    }
    if (this.orbitMouse?.id === s.id) {
      this.on.camera(s.x - this.orbitMouse.x, s.y - this.orbitMouse.y, 1);
      this.orbitMouse.x = s.x;
      this.orbitMouse.y = s.y;
      return;
    }
    if (this.strokeId === null) this.on.hover(s);
  }

  up(s: PointerSample, cancelled = false): void {
    if (this.orbitMouse?.id === s.id) this.orbitMouse = null;
    this.ignored.delete(s.id);
    if (s.id === this.strokeId) {
      this.finishStroke();
      if (s.type === 'pen') this.penUpAt = s.time;
    }
    if (this.fingers.delete(s.id)) {
      if (this.pending?.id === s.id) {
        const tap = this.pending;
        this.pending = null;
        if (!cancelled) {
          this.start(tap);
          this.finishStroke();
        }
      }
      this.rebaseline();
      if (cancelled) this.tapValid = false;
      if (this.fingers.size === 0 && this.tapValid && this.tapCount > 1 && s.time - this.tapStart < TAP_MS) this.on.tap(this.tapCount);
    }
  }

  leave(): void {
    if (this.strokeId === null) this.on.hover(null);
  }

  /** Drops everything, e.g. when the app goes to the background. */
  reset(): void {
    if (this.strokeId !== null) this.finishStroke();
    this.fingers.clear();
    this.ignored.clear();
    this.pending = null;
    this.orbitMouse = null;
  }

  private penDown(s: PointerSample): void {
    if (!this.penSeen) {
      this.penSeen = true;
      this.on.penDetected();
    }
    // Whatever is already touching is the hand holding the pen.
    if (this.strokeId !== null) this.finishStroke();
    for (const id of this.fingers.keys()) this.ignored.add(id);
    this.tapValid = false;
    this.fingers.clear();
    this.pending = null;
    this.start(s);
  }

  private touchDown(s: PointerSample): void {
    const penBusy = this.strokeType === 'pen' || s.time - this.penUpAt < PEN_GRACE_MS;
    if (penBusy || (this.penSeen && s.size > PALM_SIZE)) {
      this.ignored.add(s.id);
      return;
    }
    if (this.strokeType === 'touch') {
      // A second finger turns a drawing gesture into a camera gesture.
      this.finishStroke();
      this.tapValid = false;
    }
    if (this.fingers.size === 0) {
      this.tapCount = 0;
      this.tapStart = s.time;
      this.tapValid = true;
    }
    this.fingers.set(s.id, { x: s.x, y: s.y });
    this.tapCount = Math.max(this.tapCount, this.fingers.size);
    this.pending = this.fingersDraw && this.fingers.size === 1 ? { ...s } : null;
    this.rebaseline();
  }

  private touchMove(s: PointerSample): void {
    const f = this.fingers.get(s.id);
    if (!f || this.ignored.has(s.id)) return;
    f.x = s.x;
    f.y = s.y;
    if (this.pending) {
      if (Math.hypot(s.x - this.pending.x, s.y - this.pending.y) < DEAD_ZONE) return;
      const first = this.pending;
      this.pending = null;
      this.start(first);
      this.on.strokeMove(s);
      return;
    }
    // One finger only orbits when fingers are not drawing.
    if (this.fingersDraw && this.fingers.size < 2) return;
    const { x, y, d } = this.measure();
    if (!this.moving) {
      if (Math.hypot(x - this.cx, y - this.cy) < DEAD_ZONE && Math.abs(d - this.spread) < DEAD_ZONE) return;
      this.moving = true;
      this.tapValid = false;
    } else {
      this.on.camera(x - this.cx, y - this.cy, this.spread > 0 && d > 0 ? d / this.spread : 1, { x, y });
    }
    this.cx = x;
    this.cy = y;
    this.spread = d;
  }

  private start(s: PointerSample): void {
    this.strokeId = s.id;
    this.strokeType = s.type;
    this.on.strokeStart(s);
  }

  private finishStroke(): void {
    this.strokeId = null;
    this.strokeType = null;
    this.on.strokeEnd();
  }

  private measure(): { x: number; y: number; d: number } {
    let x = 0;
    let y = 0;
    for (const f of this.fingers.values()) {
      x += f.x;
      y += f.y;
    }
    const n = this.fingers.size || 1;
    const [a, b] = [...this.fingers.values()];
    return { x: x / n, y: y / n, d: a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 };
  }

  private rebaseline(): void {
    const { x, y, d } = this.measure();
    this.cx = x;
    this.cy = y;
    this.spread = d;
    this.moving = false;
  }
}
