import { tileNoise } from './random';

/**
 * CPU-side state of one cleanable/paintable rectangle. It is the single source of truth for the
 * picture (uploaded as a texture), the progress numbers and, later, the save file.
 *
 * `data` is RGBA8: R = dirt, G = fresh paint coverage, B = wetness, A = unused.
 * `base` is RGBA8 sRGB: the colour under the fresh paint.
 */
export const MASK_SIZE = 256;
const N = MASK_SIZE * MASK_SIZE;

export const Channel = { Dirt: 0, Paint: 1 } as const;
export type Channel = (typeof Channel)[keyof typeof Channel];

const DIRT_DONE = 56; // dirt at or below this reads as clean
const PAINT_DONE = 170; // paint at or above this reads as covered

export interface Stamp {
  /** Metres from the surface's lower-left corner. */
  x: number;
  y: number;
  /** Half-extents in metres along and across `angle`. */
  rx: number;
  ry: number;
  angle: number;
  /** 0..1, how much of the change one stamp applies at its centre. */
  strength: number;
  /** 0 = hard edge, 1 = fades from the centre. */
  softness: number;
}

export type Rgb = readonly [number, number, number];

export class SurfaceMask {
  readonly data = new Uint8Array(N * 4);
  readonly base = new Uint8Array(N * 4);
  dataVersion = 0;
  baseVersion = 0;
  wet = false;

  private readonly excluded = new Uint8Array(N);
  private playable = N;
  private initiallyClean = 0;
  private clean = 0;
  private painted = 0;
  private laid = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    baseColor: Rgb,
  ) {
    for (let i = 0; i < N; i++) {
      this.base[i * 4] = baseColor[0];
      this.base[i * 4 + 1] = baseColor[1];
      this.base[i * 4 + 2] = baseColor[2];
      this.base[i * 4 + 3] = 255;
    }
    this.recount();
  }

  /** Marks a rectangle (metres) the player can never reach, e.g. wall behind a window. */
  exclude(x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < MASK_SIZE; j++)
      for (let i = 0; i < MASK_SIZE; i++) {
        const px = ((i + 0.5) / MASK_SIZE) * this.width;
        const py = ((j + 0.5) / MASK_SIZE) * this.height;
        if (px >= x && px <= x + w && py >= y && py <= y + h) {
          const k = j * MASK_SIZE + i;
          this.excluded[k] = 1;
          this.data[k * 4] = 0;
        }
      }
    this.recount();
  }

  fillDirt(seed: number, amount: number): void {
    const noise = tileNoise(MASK_SIZE, seed, 4, 4);
    for (let k = 0; k < N; k++) {
      if (this.excluded[k]) continue;
      const up = Math.floor(k / MASK_SIZE) / MASK_SIZE;
      const v = (0.45 + noise[k]! * 0.9 - up * 0.15) * amount;
      this.data[k * 4] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
    this.recount();
    this.initiallyClean = this.clean;
  }

  cleanProgress(): number {
    const todo = this.playable - this.initiallyClean;
    return todo <= 0 ? 1 : Math.max(0, (this.clean - this.initiallyClean) / todo);
  }

  paintProgress(): number {
    return this.painted / this.playable;
  }

  /** Applies one brush stamp. Returns how much changed (0 when it only touched finished area). */
  stamp(channel: Channel, s: Stamp): number {
    const sx = MASK_SIZE / this.width;
    const sy = MASK_SIZE / this.height;
    const reach = Math.max(s.rx, s.ry);
    const x0 = Math.max(0, Math.floor((s.x - reach) * sx));
    const x1 = Math.min(MASK_SIZE - 1, Math.ceil((s.x + reach) * sx));
    const y0 = Math.max(0, Math.floor((s.y - reach) * sy));
    const y1 = Math.min(MASK_SIZE - 1, Math.ceil((s.y + reach) * sy));
    const cos = Math.cos(s.angle);
    const sin = Math.sin(s.angle);
    const inner = Math.min(0.98, 1 - s.softness);
    let changed = 0;
    for (let j = y0; j <= y1; j++) {
      const dy = (j + 0.5) / sy - s.y;
      for (let i = x0; i <= x1; i++) {
        const k = j * MASK_SIZE + i;
        if (this.excluded[k]) continue;
        const dx = (i + 0.5) / sx - s.x;
        const a = (dx * cos + dy * sin) / s.rx;
        const b = (-dx * sin + dy * cos) / s.ry;
        // Superellipse: reads as a rounded pad rather than a dot.
        const d = Math.sqrt(Math.sqrt(a * a * a * a + b * b * b * b));
        if (d >= 1) continue;
        const falloff = d <= inner ? 1 : 1 - (d - inner) / (1 - inner);
        const delta = Math.round(255 * s.strength * falloff);
        if (delta > 0) {
          changed += this.apply(k, channel, delta);
          this.data[k * 4 + 2] = Math.max(this.data[k * 4 + 2]!, Math.round(255 * falloff));
        }
      }
    }
    this.wet = true;
    this.dataVersion++;
    return changed / 255;
  }

  /** Nudges every remaining texel towards done, used to auto-finish a surface. Returns true when complete. */
  settle(channel: Channel, step: number): boolean {
    let left = 0;
    for (let k = 0; k < N; k++) {
      if (this.excluded[k]) continue;
      this.apply(k, channel, step);
      const v = this.data[k * 4 + channel]!;
      if (channel === Channel.Dirt ? v > 0 : v < 255) left++;
    }
    this.dataVersion++;
    return left === 0;
  }

  /** Lets wet paint and wiped floors dry. */
  dry(step: number): void {
    if (!this.wet) return;
    let any = false;
    for (let i = 2; i < N * 4; i += 4) {
      const v = this.data[i]!;
      if (v === 0) continue;
      const next = v > step ? v - step : 0;
      this.data[i] = next;
      if (next > 0) any = true;
    }
    this.wet = any;
    this.dataVersion++;
  }

  /**
   * Floors use `base` differently: R = pattern index, G = 255 once newly laid.
   * Lays one rectangle (metres); returns how many texels changed.
   */
  lay(x: number, y: number, w: number, h: number, pattern: number): number {
    const at = (v: number, size: number) => Math.min(MASK_SIZE, Math.max(0, Math.round((v / size) * MASK_SIZE)));
    let changed = 0;
    for (let j = at(y, this.height); j < at(y + h, this.height); j++)
      for (let i = at(x, this.width); i < at(x + w, this.width); i++) {
        const k = j * MASK_SIZE + i;
        if (this.base[k * 4 + 1] === 255 && this.base[k * 4] === pattern) continue;
        if (this.base[k * 4 + 1] !== 255) this.laid++;
        this.base[k * 4] = pattern;
        this.base[k * 4 + 1] = 255;
        this.data[k * 4 + 2] = 255; // glints as it settles
        changed++;
      }
    if (changed) {
      this.wet = true;
      this.dataVersion++;
      this.baseVersion++;
    }
    return changed;
  }

  /** Lays every square that is still old floor. */
  layRest(pattern: number): void {
    for (let k = 0; k < N; k++) {
      if (this.base[k * 4 + 1] === 255) continue;
      this.base[k * 4] = pattern;
      this.base[k * 4 + 1] = 255;
      this.data[k * 4 + 2] = 255;
    }
    this.laid = N;
    this.wet = true;
    this.dataVersion++;
    this.baseVersion++;
  }

  layProgress(): number {
    return this.laid / N;
  }

  /** Merges fresh paint of `color` into the base so a new colour can go on top. */
  bakePaint(color: Rgb): void {
    for (let k = 0; k < N; k++) {
      const p = this.data[k * 4 + 1]! / 255;
      if (p > 0) {
        const t = Math.min(1, Math.max(0, (p - 0.3) / 0.35)); // same edge as the shader
        for (let c = 0; c < 3; c++) {
          const o = k * 4 + c;
          this.base[o] = Math.round(this.base[o]! * (1 - t) + color[c]! * t);
        }
        this.data[k * 4 + 1] = 0;
      }
    }
    this.painted = 0;
    this.dataVersion++;
    this.baseVersion++;
  }

  /** Copies everything except wetness, compactly. */
  capture(): { mask: Uint8Array; base: Uint8Array } {
    const mask = new Uint8Array(N * 2);
    const base = new Uint8Array(N * 3);
    for (let k = 0; k < N; k++) {
      mask[k * 2] = this.data[k * 4]!;
      mask[k * 2 + 1] = this.data[k * 4 + 1]!;
      base[k * 3] = this.base[k * 4]!;
      base[k * 3 + 1] = this.base[k * 4 + 1]!;
      base[k * 3 + 2] = this.base[k * 4 + 2]!;
    }
    return { mask, base };
  }

  restore(mask: Uint8Array, base: Uint8Array): void {
    for (let k = 0; k < N; k++) {
      this.data[k * 4] = mask[k * 2]!;
      this.data[k * 4 + 1] = mask[k * 2 + 1]!;
      this.data[k * 4 + 2] = 0;
      this.base[k * 4] = base[k * 3]!;
      this.base[k * 4 + 1] = base[k * 3 + 1]!;
      this.base[k * 4 + 2] = base[k * 3 + 2]!;
    }
    this.wet = false;
    this.baseVersion++;
    this.recount();
  }

  private apply(k: number, channel: Channel, delta: number): number {
    const o = k * 4 + channel;
    const before = this.data[o]!;
    if (channel === Channel.Dirt) {
      const after = before > delta ? before - delta : 0;
      this.data[o] = after;
      if (before > DIRT_DONE && after <= DIRT_DONE) this.clean++;
      return before - after;
    }
    const after = before + delta < 255 ? before + delta : 255;
    this.data[o] = after;
    if (before < PAINT_DONE && after >= PAINT_DONE) this.painted++;
    return after - before;
  }

  private recount(): void {
    this.playable = this.clean = this.painted = this.laid = 0;
    for (let k = 0; k < N; k++) {
      if (this.base[k * 4 + 1] === 255) this.laid++;
      if (this.excluded[k]) continue;
      this.playable++;
      if (this.data[k * 4]! <= DIRT_DONE) this.clean++;
      if (this.data[k * 4 + 1]! >= PAINT_DONE) this.painted++;
    }
    this.initiallyClean = Math.min(this.initiallyClean, this.clean);
    this.dataVersion++;
  }
}
