import { Channel, type Stamp } from './surfaceMask';
import type { Surface } from './room';

export type BrushId = 'clean' | 'paint' | 'repair';

export interface BrushTuning {
  radius: number; // metres
  strength: number;
  softness: number;
  pressureGamma: number; // < 1 makes light pressure count for more
}

export const DEFAULT_TUNING: Record<BrushId, BrushTuning> = {
  clean: { radius: 0.2, strength: 0.22, softness: 0.55, pressureGamma: 0.6 },
  repair: { radius: 0.17, strength: 0.55, softness: 0.12, pressureGamma: 0.6 },
  paint: { radius: 0.22, strength: 0.3, softness: 0.3, pressureGamma: 0.6 },
};

/** Tools the player can resize: brushes by a factor, tiles and wallpaper by how many pieces go down at once. */
export type Sized = BrushId | 'tile' | 'paper';
const BRUSH_SIZE = { min: 0.4, max: 2.5, step: 0.05, start: 1 };
export const SIZES: Record<Sized, { min: number; max: number; step: number; start: number }> = {
  clean: BRUSH_SIZE, repair: BRUSH_SIZE, paint: BRUSH_SIZE,
  tile: { min: 1, max: 4, step: 1, start: 1 },
  paper: { min: 1, max: 4, step: 1, start: 1 },
};

/** Devices without pressure report 0 or a constant 0.5; both land on the neutral middle. */
export function pressureCurve(pressure: number, gamma: number, supported: boolean): number {
  if (!supported) return 0.6;
  return Math.pow(Math.min(1, Math.max(0, pressure)), gamma);
}

export interface BrushShape {
  rx: number;
  ry: number;
  strength: number;
}

/**
 * Turns pen state into a brush footprint. `press` is the output of pressureCurve; `altitude` is the pen's
 * angle from the screen in radians (π/2 = upright).
 */
export function brushShape(tool: BrushId, t: BrushTuning, press: number, altitude: number): BrushShape {
  const lean = Math.min(1, Math.max(0, (Math.PI / 2 - altitude - 0.35) / 0.8));
  const r = t.radius * (0.7 + 0.5 * press) * (1 + 0.45 * lean);
  const strength = Math.min(1, t.strength * (0.45 + 0.95 * press));
  // Roller and scraper are wide bars, the cloth a slightly oblong pad.
  return tool !== 'clean' ? { rx: r, ry: t.radius * 0.38, strength } : { rx: r, ry: r * 0.78, strength };
}

/** Lays evenly spaced stamps along the pen's path so fast strokes stay unbroken. */
export class StrokePath {
  private x = 0;
  private y = 0;
  private left = 0;
  private readonly s: Stamp = { x: 0, y: 0, rx: 0, ry: 0, angle: 0, strength: 0, softness: 0 };

  constructor(readonly surface: Surface, private readonly channel: Channel) {}

  begin(x: number, y: number, shape: BrushShape, angle: number, softness: number): number {
    this.x = x;
    this.y = y;
    this.left = 0;
    return this.put(x, y, shape, angle, softness);
  }

  moveTo(x: number, y: number, shape: BrushShape, angle: number, softness: number): number {
    const dx = x - this.x;
    const dy = y - this.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return 0;
    const spacing = Math.max(0.01, Math.min(shape.rx, shape.ry) * 0.35);
    const first = Math.max(0, spacing - this.left);
    this.left = first > len ? this.left + len : (len - first) % spacing;
    // Near a surface's horizon one pixel can span kilometres: only walk the part that touches the surface.
    const reach = Math.max(shape.rx, shape.ry);
    const [from, to] = clip(this.x, this.y, dx, dy, reach, this.surface.width, this.surface.height);
    let changed = 0;
    const last = Math.min(len, to * len);
    for (let at = first + Math.max(0, Math.ceil((from * len - first) / spacing)) * spacing; at <= last; at += spacing)
      changed += this.put(this.x + (dx * at) / len, this.y + (dy * at) / len, shape, angle, softness);
    this.x = x;
    this.y = y;
    return changed;
  }

  private put(x: number, y: number, b: BrushShape, angle: number, softness: number): number {
    const s = this.s;
    s.x = x;
    s.y = y;
    s.rx = b.rx;
    s.ry = b.ry;
    s.angle = angle;
    s.strength = b.strength;
    s.softness = softness;
    return this.surface.mask.stamp(this.channel, s);
  }
}

/** Range of t in 0..1 where (x,y) + t(dx,dy) is within `pad` of the w × h rectangle; empty when from > to. */
function clip(x: number, y: number, dx: number, dy: number, pad: number, w: number, h: number): [number, number] {
  let from = 0;
  let to = 1;
  for (const [p, d, max] of [[x, dx, w], [y, dy, h]] as const) {
    if (d === 0) {
      if (p < -pad || p > max + pad) return [1, 0];
      continue;
    }
    const a = (-pad - p) / d;
    const b = (max + pad - p) / d;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return [from, to];
}
