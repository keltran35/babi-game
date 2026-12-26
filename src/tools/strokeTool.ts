import { DEFAULT_TUNING, StrokePath, brushShape, pressureCurve, type BrushId, type BrushShape, type BrushTuning } from '../core/brush';
import { Channel } from '../core/surfaceMask';
import { hexToRgb, type Surface, type SurfaceHit } from '../core/room';
import type { Aimer } from './aimer';
import type { PointerSample } from '../input/router';

export type { BrushId };
const CHANNEL = { clean: Channel.Dirt, paint: Channel.Paint, repair: Channel.Damage } as const;
export type Refusal = 'broken' | 'sound' | 'floor-paint' | 'glass-paint' | 'dirty' | 'littered';

/** Everything the tool model needs to follow the pen. */
export interface BrushPose {
  surface: Surface;
  x: number;
  y: number;
  shape: BrushShape;
  angle: number;
  press: number;
  drawing: boolean;
}

/** Cleaning and painting: maps pen samples to brush stamps on the surface where the stroke began. */
export class StrokeTool {
  tool: BrushId = 'clean';
  color = '#ffffff';
  followPen = true;
  readonly tuning: Record<BrushId, BrushTuning> = structuredClone(DEFAULT_TUNING);
  pose: BrushPose | null = null;
  /** Metres travelled since last read; drives sound. */
  travelled = 0;
  pressureSupported: () => boolean = () => false;
  /** Litter has to go before the floor can be mopped. */
  floorBlocked: () => boolean = () => false;
  /** Called just before a stroke changes `surface`. */
  onBegin: (surface: Surface) => void = () => {};
  /** How much the current or last stroke changed; 0 = nothing worth undoing. */
  changed = 0;
  onRefused: (why: Refusal) => void = () => {};

  /** Tool and colour are fixed for the length of a stroke, even if the other hand picks new ones. */
  private held: { tool: BrushId; color: string } | null = null;
  private path: StrokePath | null = null;
  private angle = Math.PI / 2;

  constructor(private readonly aimer: Aimer) {}

  get active(): Surface | null {
    return this.path?.surface ?? null;
  }

  get currentTool(): BrushId {
    return this.held?.tool ?? this.tool;
  }

  get currentColor(): string {
    return this.held?.color ?? this.color;
  }

  start(p: PointerSample): void {
    const hit = this.aimer.pick(p.x, p.y);
    if (!hit) return;
    const s = hit.surface;
    const why = this.refusal(s);
    if (why) {
      this.pose = null;
      this.onRefused(why);
      return;
    }
    this.onBegin(s);
    if (this.tool === 'paint') this.loadPaint(s);
    this.held = { tool: this.tool, color: this.color };
    this.path = new StrokePath(s, CHANNEL[this.tool]);
    const { shape, press } = this.shape(p);
    this.leanAngle(p, hit, 1);
    this.changed = this.path.begin(hit.x, hit.y, shape, this.angle, this.tuning[this.tool].softness);
    this.pose = { surface: s, x: hit.x, y: hit.y, shape, angle: this.angle, press, drawing: true };
  }

  move(p: PointerSample): void {
    if (!this.path) return;
    const hit = this.aimer.project(this.path.surface, p.x, p.y);
    if (!hit) return;
    const { shape, press } = this.shape(p);
    const prev = this.pose!;
    const dx = hit.x - prev.x;
    const dy = hit.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (!this.leanAngle(p, hit, 0.25) && len > 0.002)
      this.turnTo(Math.atan2(dy, dx) + Math.PI / 2, Math.min(1, len / 0.06));
    this.changed += this.path.moveTo(hit.x, hit.y, shape, this.angle, this.tuning[this.currentTool].softness);
    this.travelled += len;
    this.pose = { surface: hit.surface, x: hit.x, y: hit.y, shape, angle: this.angle, press, drawing: true };
  }

  end(): void {
    this.held = null;
    this.path = null;
    this.pose = null;
  }

  hover(p: PointerSample | null): void {
    const hit = p && this.aimer.pick(p.x, p.y);
    if (!p || !hit) {
      this.pose = null;
      return;
    }
    const { shape, press } = this.shape({ ...p, pressure: 0.4 });
    this.leanAngle(p, hit, 0.3);
    this.pose = { surface: hit.surface, x: hit.x, y: hit.y, shape, angle: this.angle, press, drawing: false };
  }

  private refusal(s: Surface): Refusal | null {
    if (this.tool === 'repair') return s.repairDone ? 'sound' : null;
    if (!s.repairDone) return 'broken';
    if (this.tool === 'clean') return s.kind === 'floor' && this.floorBlocked() ? 'littered' : null;
    if (s.kind === 'floor') return 'floor-paint';
    if (s.kind === 'glass') return 'glass-paint';
    return s.cleanDone ? null : 'dirty';
  }

  private loadPaint(s: Surface): void {
    const next = hexToRgb(this.color);
    if (s.paint && s.paint.some((c, i) => c !== next[i])) {
      if (s.paintDone) s.mask.settle(Channel.Paint, 255); // it may still be auto-finishing
      s.mask.bakePaint(s.paint);
      // Wallpaper still covers its part; a wall that stays covered is not finished a second time.
      s.paintDone = s.mask.paintProgress() >= 0.95;
    }
    s.paint = next;
  }

  private shape(p: PointerSample): { shape: BrushShape; press: number } {
    const t = this.tuning[this.currentTool];
    const press = pressureCurve(p.pressure, t.pressureGamma, p.type === 'pen' && this.pressureSupported());
    return { shape: brushShape(this.currentTool, t, press, p.altitude), press };
  }

  /** Aligns the brush across the pen's shaft. Returns false when the pen is too upright to tell. */
  private leanAngle(p: PointerSample, hit: SurfaceHit, blend: number): boolean {
    if (!this.followPen || p.type !== 'pen' || p.altitude > 1.25) return false;
    const b = this.aimer.project(hit.surface, p.x + Math.cos(p.azimuth) * 24, p.y + Math.sin(p.azimuth) * 24);
    if (!b) return false;
    this.turnTo(Math.atan2(b.y - hit.y, b.x - hit.x) + Math.PI / 2, blend);
    return true;
  }

  /** The footprint looks the same after half a turn, so take the short way round. */
  private turnTo(angle: number, blend: number): void {
    let d = (angle - this.angle) % Math.PI;
    if (d > Math.PI / 2) d -= Math.PI;
    if (d < -Math.PI / 2) d += Math.PI;
    this.angle += d * blend;
  }
}
