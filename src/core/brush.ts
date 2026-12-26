import { Channel, type Stamp } from './surfaceMask';
import type { Surface } from './room';

export interface BrushTuning {
  radius: number; // metres
  strength: number;
  softness: number;
  pressureGamma: number; // < 1 makes light pressure count for more
}

export const DEFAULT_TUNING: Record<'clean' | 'paint', BrushTuning> = {
  clean: { radius: 0.2, strength: 0.22, softness: 0.55, pressureGamma: 0.6 },
  paint: { radius: 0.22, strength: 0.3, softness: 0.3, pressureGamma: 0.6 },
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
export function brushShape(tool: 'clean' | 'paint', t: BrushTuning, press: number, altitude: number): BrushShape {
  const lean = Math.min(1, Math.max(0, (Math.PI / 2 - altitude - 0.35) / 0.8));
  const r = t.radius * (0.7 + 0.5 * press) * (1 + 0.45 * lean);
  const strength = Math.min(1, t.strength * (0.45 + 0.95 * press));
  // The roller is a wide bar, the cloth a slightly oblong pad.
  return tool === 'paint' ? { rx: r, ry: t.radius * 0.38, strength } : { rx: r, ry: r * 0.78, strength };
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
    let changed = 0;
    let at = Math.max(0, spacing - this.left);
    for (; at <= len; at += spacing)
      changed += this.put(this.x + (dx * at) / len, this.y + (dy * at) / len, shape, angle, softness);
    this.left = len - (at - spacing);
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
