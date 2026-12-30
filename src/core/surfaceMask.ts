import { mulberry32, tileNoise } from './random';

/**
 * CPU-side state of one cleanable/paintable rectangle. It is the single source of truth for the
 * picture (uploaded as a texture), the progress numbers and, later, the save file.
 *
 * `data` is RGBA8: R = dirt, G = fresh paint coverage, B = wetness, A = damage still to repair.
 * `base` is RGBA8 sRGB: the colour under the fresh paint; A = wallpaper pattern, TINTED, PAINTED or NO_PAPER.
 */
export const MASK_SIZE = 256;
const N = MASK_SIZE * MASK_SIZE;
/** Bytes per texel in a captured mask: dirt, paint, damage. */
export const MASK_BYTES = 3;

export const Channel = { Dirt: 0, Paint: 1, Damage: 3 } as const;
/** Old wallpaper to scrape off, or cracks to fill. */
export type Damage = 'paper' | 'cracks';
/** Still the wall as it was found. */
export const NO_PAPER = 255;
/** Painted in an earlier colour, which `base` now holds. */
export const PAINTED = 254;
/** Painted too, but a soft edge: a blend that must never be used to fill a gap. */
export const TINTED = 253;
export type Channel = (typeof Channel)[keyof typeof Channel];

const DAMAGE_DONE = 56;
const DIRT_DONE = 56; // dirt at or below this reads as clean
const PAINT_DONE = 170; // paint at or above this reads as covered
const PAINT_SHOWS = 122; // from here on more paint than wall shows
const MISSED_STRIP = 0.25; // metres; anything narrower is a slip of the brush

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
  private shares: { key: string; list: [Rgb, number][] } = { key: '', list: [] };
  private papered = 0;
  private broken = 0;
  private initiallyBroken = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    private readonly baseColor: Rgb,
  ) {
    this.base.set([...baseColor, NO_PAPER]);
    for (let done = 4; done < N * 4; done *= 2) this.base.copyWithin(done, 0, done);
    // What recount() would find, without looking: a room has seven of these and opens with all of them.
    this.clean = N;
    this.laid = baseColor[1] === 255 ? N : 0;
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
      const up = (k >> 8) / MASK_SIZE; // the row
      const v = (0.45 + noise[k]! * 0.9 - up * 0.15) * amount;
      this.data[k * 4] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
    this.recount();
    this.initiallyClean = this.clean;
  }

  /** Covers the wall in old wallpaper, or runs cracks and holes through it. */
  breakUp(kind: Damage, seed: number): void {
    const hurt = (k: number, v: number) => {
      if (!this.excluded[k]) this.data[k * 4 + 3] = Math.max(this.data[k * 4 + 3]!, v);
    };
    if (kind === 'paper') {
      const noise = tileNoise(MASK_SIZE, seed, 4, 4);
      for (let k = 0; k < N; k++) hurt(k, noise[k]! > 0.68 ? 0 : 255); // some of it has already fallen off
    } else {
      const rnd = mulberry32(seed);
      const dot = (x: number, y: number, r: number) => {
        const sx = MASK_SIZE / this.width;
        const sy = MASK_SIZE / this.height;
        for (let j = Math.max(0, Math.floor((y - r) * sy)); j <= Math.min(MASK_SIZE - 1, (y + r) * sy); j++)
          for (let i = Math.max(0, Math.floor((x - r) * sx)); i <= Math.min(MASK_SIZE - 1, (x + r) * sx); i++)
            if (Math.hypot((i + 0.5) / sx - x, (j + 0.5) / sy - y) <= r) hurt(j * MASK_SIZE + i, 255);
      };
      // A jagged line that thins out and forks, like settling plaster.
      const run = (x: number, y: number, a: number, length: number, r: number) => {
        let bend = 0;
        for (let d = 0; d < length; d += 0.016) {
          if (rnd() < 0.22) bend = (rnd() - 0.5) * 1.9;
          x += Math.cos(a + bend) * 0.016;
          y += Math.sin(a + bend) * 0.016;
          dot(x, y, r * (1 - (d / length) * 0.55));
          if (r > 0.014 && rnd() < 0.035) run(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.5), length * 0.35, r * 0.7);
        }
      };
      const cracks = Math.max(3, Math.round(this.width * 0.8));
      for (let c = 0; c < cracks; c++) {
        const x = ((c + 0.2 + rnd() * 0.6) / cracks) * this.width;
        const y = this.height * (0.3 + rnd() * 0.45);
        const a = rnd() * Math.PI * 2;
        run(x, y, a, 0.5 + rnd() * 0.5, 0.02);
        run(x, y, a + Math.PI + (rnd() - 0.5), 0.4 + rnd() * 0.4, 0.02);
        // Where plaster fell off: a ragged patch, not a round hole.
        if (rnd() < 0.55) for (let i = 0; i < 9; i++) dot(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.14, 0.02 + rnd() * 0.045);
      }
    }
    this.recount();
    this.initiallyBroken = this.broken;
  }

  repairProgress(): number {
    return this.initiallyBroken === 0 ? 1 : 1 - this.broken / this.initiallyBroken;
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
      // Paint that finishes itself must not creep over wallpaper or the other colours.
      if (channel === Channel.Paint && this.base[k * 4 + 3] !== NO_PAPER && this.data[k * 4 + 1]! < 128) continue;
      this.apply(k, channel, step);
      const v = this.data[k * 4 + channel]!;
      if (channel === Channel.Paint ? v < 255 : v > 0) left++;
    }
    this.dataVersion++;
    return left === 0;
  }

  /**
   * Finishes the wall in one go: what the brush missed takes the nearest colour or paper, so the last
   * colour never lands in the middle of another. Soft edges firm up the same way.
   */
  closeGaps(): void {
    const from = new Int32Array(N).fill(-1);
    const queue = new Int32Array(N);
    let end = 0;
    for (let k = 0; k < N; k++) {
      if (this.excluded[k]) continue;
      const fresh = this.data[k * 4 + 1]! >= PAINT_SHOWS;
      if (fresh) this.data[k * 4 + 1] = 255;
      if (fresh || this.base[k * 4 + 3]! < TINTED || this.base[k * 4 + 3] === PAINTED) from[(queue[end++] = k)] = k;
    }
    for (let q = 0; q < end; q++) {
      const k = queue[q]!;
      const i = k % MASK_SIZE;
      const source = from[k]!;
      for (const n of [i > 0 ? k - 1 : -1, i < MASK_SIZE - 1 ? k + 1 : -1, k - MASK_SIZE, k + MASK_SIZE < N ? k + MASK_SIZE : -1]) {
        if (n < 0 || from[n] !== -1) continue;
        from[n] = source;
        queue[end++] = n;
        if (this.excluded[n]) continue;
        const fresh = this.data[source * 4 + 1] === 255;
        if (!fresh) this.base.copyWithin(n * 4, source * 4, source * 4 + 4);
        this.data[n * 4 + 1] = fresh ? 255 : 0;
        this.data[n * 4 + 2] = 255;
      }
    }
    this.recount();
    this.touched();
  }

  /** Colours on the wall and the share of it each one covers. `fresh` is the colour of the paint on top. */
  colours(fresh: Rgb | null): readonly [Rgb, number][] {
    const key = `${this.dataVersion}/${this.baseVersion}/${fresh}`;
    if (this.shares.key === key) return this.shares.list;
    const count = new Map<number, number>();
    const top = fresh && fresh[0] * 65536 + fresh[1] * 256 + fresh[2];
    for (let k = 0; k < N; k++) {
      if (this.excluded[k]) continue;
      const o = k * 4;
      const c = this.data[o + 1]! >= PAINT_DONE ? top : this.base[o + 3] === PAINTED ? this.base[o]! * 65536 + this.base[o + 1]! * 256 + this.base[o + 2]! : null;
      if (c !== null) count.set(c, (count.get(c) ?? 0) + 1);
    }
    this.shares = { key, list: [...count].map(([c, n]) => [[c >> 16, (c >> 8) & 255, c & 255], n / this.playable]) };
    return this.shares.list;
  }

  /**
   * Saves from before mixed colours counted: anything that no longer has the old wall's colour was painted.
   * Rare colours part-way between the wall and a common one are the soft edges of its strokes; mostly wall stays wall.
   */
  recognisePaint(): void {
    const wall = this.baseColor;
    const count = new Map<number, number>();
    const at = (k: number) => this.base[k * 4]! * 65536 + this.base[k * 4 + 1]! * 256 + this.base[k * 4 + 2]!;
    const rgb = (c: number) => [c >> 16, (c >> 8) & 255, c & 255] as const;
    for (let k = 0; k < N; k++) {
      if (this.base[k * 4 + 3] !== NO_PAPER) continue;
      const c = at(k);
      count.set(c, (count.get(c) ?? 0) + 1);
    }
    const common = [...count].filter(([, n]) => n >= N / 100).map(([c]) => rgb(c));
    /** How much of `paint` is in `c`; 0 when it is not a mix of that and the wall. */
    const blend = (c: Rgb, paint: Rgb) => {
      const line = paint.map((v, i) => v - wall[i]!);
      const long = line.reduce((d, v) => d + v * v, 0);
      if (long < 150) return 0;
      const t = line.reduce((d, v, i) => d + v * (c[i]! - wall[i]!), 0) / long;
      return t > 0 && t < 0.98 && c.every((v, i) => Math.abs(wall[i]! + line[i]! * t - v) <= 2) ? t : 0;
    };
    const kind = new Map<number, number>();
    for (const [packed, n] of count) {
      const c = rgb(packed);
      const t = n >= N / 100 ? 1 : Math.max(0, ...common.map((p) => blend(c, p))) || 1; // no mix at all: a colour of its own
      const bare = t <= 0.5 || c.reduce((d, v, i) => d + Math.abs(v - wall[i]!), 0) <= 12;
      kind.set(packed, bare ? NO_PAPER : t < 1 ? TINTED : PAINTED);
    }
    for (let k = 0; k < N; k++) if (this.base[k * 4 + 3] === NO_PAPER) this.base[k * 4 + 3] = kind.get(at(k))!;
    this.recount();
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

  /** Hangs a full-height strip of wallpaper (metres). Returns how many texels changed. */
  hang(x: number, w: number, pattern: number): number {
    const at = (v: number) => Math.min(MASK_SIZE, Math.max(0, Math.round((v / this.width) * MASK_SIZE)));
    let changed = 0;
    for (let j = 0; j < MASK_SIZE; j++) for (let i = at(x); i < at(x + w); i++) if (this.paperAt(j * MASK_SIZE + i, pattern)) changed++;
    if (changed) this.touched();
    return changed;
  }

  /** Finishes a wall while papering: strips still missing get `pattern` whole, smaller gaps whatever is beside them. */
  hangRest(pattern: number): void {
    for (const [from, to] of this.missingStrips())
      for (let j = 0; j < MASK_SIZE; j++)
        for (let i = from; i < to; i++) if (!this.covered(j * MASK_SIZE + i)) this.paperAt(j * MASK_SIZE + i, pattern);
    this.closeGaps();
  }

  /** Columns [from, to) still mostly bare, wide enough to have been left on purpose, next to a papered part. */
  missingStrips(): [number, number][] {
    const bare = new Int32Array(MASK_SIZE); // above 0: mostly bare
    const paper = new Int32Array(MASK_SIZE); // above 0: mostly paper
    for (let k = 0; k < N; k++) {
      if (this.excluded[k]) continue;
      bare[k % MASK_SIZE]! += this.covered(k) ? -1 : 1;
      paper[k % MASK_SIZE]! += this.showsPaper(k) ? 1 : -1;
    }
    const strips: [number, number][] = [];
    for (let i = 0; i < MASK_SIZE; i++) {
      const from = i;
      while (i < MASK_SIZE && bare[i]! > 0) i++;
      const wide = ((i - from) / MASK_SIZE) * this.width >= MISSED_STRIP;
      if (wide && ((from > 0 && paper[from - 1]! > 0) || (i < MASK_SIZE && paper[i]! > 0))) strips.push([from, i]);
    }
    return strips;
  }

  /** Share of the wall that shows new wallpaper. */
  paperShare(): number {
    return this.papered / this.playable;
  }

  /** Patterns of a newly laid floor that cover at least `share` of it. */
  floorPatterns(share: number): number {
    return [...this.laidPatterns().values()].filter((c) => c >= N * share).length;
  }

  /** The pattern most of the new floor is laid in; null while there is none. */
  mainPattern(): number | null {
    return [...this.laidPatterns()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }

  private laidPatterns(): Map<number, number> {
    const n = new Map<number, number>();
    for (let k = 0; k < N; k++) if (this.base[k * 4 + 1] === 255) n.set(this.base[k * 4]!, (n.get(this.base[k * 4]!) ?? 0) + 1);
    return n;
  }

  private paperAt(k: number, pattern: number): boolean {
    if (this.excluded[k] || (this.base[k * 4 + 3] === pattern && this.data[k * 4 + 1] === 0)) return false;
    if (!this.covered(k)) this.painted++;
    if (!this.showsPaper(k)) this.papered++;
    this.base[k * 4 + 3] = pattern;
    this.data[k * 4 + 1] = 0;
    this.data[k * 4 + 2] = 255;
    return true;
  }

  private touched(): void {
    this.wet = true;
    this.dataVersion++;
    this.baseVersion++;
  }

  private covered(k: number): boolean {
    return this.data[k * 4 + 1]! >= PAINT_DONE || this.base[k * 4 + 3] !== NO_PAPER;
  }

  private showsPaper(k: number): boolean {
    return this.base[k * 4 + 3]! < TINTED && this.data[k * 4 + 1]! < PAINT_DONE;
  }

  /** Merges fresh paint of `color` into the base so a new colour can go on top. It still counts as painted. */
  bakePaint(color: Rgb): void {
    for (let k = 0; k < N; k++) {
      const p = this.data[k * 4 + 1]! / 255;
      if (p > 0) {
        let t = Math.min(1, Math.max(0, (p - 0.3) / 0.35)); // same edge as the shader
        const under = this.base[k * 4 + 3]!;
        if (under < TINTED) t = t > 0.5 ? 1 : 0; // paper cannot show through a blend
        for (let c = 0; c < 3; c++) {
          const o = k * 4 + c;
          this.base[o] = Math.round(this.base[o]! * (1 - t) + color[c]! * t);
        }
        if (t === 1) this.base[k * 4 + 3] = PAINTED;
        else if (t > 0 && (under === PAINTED || t > 0.5)) this.base[k * 4 + 3] = TINTED;
        this.data[k * 4 + 1] = 0;
      }
    }
    this.recount();
    this.baseVersion++;
  }

  /** Copies everything except wetness, compactly. */
  capture(): { mask: Uint8Array; base: Uint8Array } {
    const mask = new Uint8Array(N * MASK_BYTES);
    const base = this.base.slice();
    for (let k = 0; k < N; k++) {
      mask[k * 3] = this.data[k * 4]!;
      mask[k * 3 + 1] = this.data[k * 4 + 1]!;
      mask[k * 3 + 2] = this.data[k * 4 + 3]!;
    }
    return { mask, base };
  }

  restore(mask: Uint8Array, base: Uint8Array): void {
    for (let k = 0; k < N; k++) {
      // Doors came later than some saves: nothing is left to do where they are.
      const there = this.excluded[k] ? 0 : 1;
      this.data[k * 4] = mask[k * 3]! * there;
      this.data[k * 4 + 1] = mask[k * 3 + 1]!;
      this.data[k * 4 + 2] = 0;
      this.data[k * 4 + 3] = mask[k * 3 + 2]! * there;
    }
    this.base.set(base);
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
    if (channel === Channel.Damage) {
      const after = before > delta ? before - delta : 0;
      this.data[o] = after;
      if (before > DAMAGE_DONE && after <= DAMAGE_DONE) this.broken--;
      return before - after;
    }
    const after = before + delta < 255 ? before + delta : 255;
    this.data[o] = after;
    if (before < PAINT_DONE && after >= PAINT_DONE) {
      if (this.base[k * 4 + 3] === NO_PAPER) this.painted++;
      else if (this.base[k * 4 + 3]! < TINTED) this.papered--;
    }
    return after - before;
  }

  private recount(): void {
    this.playable = this.clean = this.painted = this.laid = this.papered = this.broken = 0;
    for (let k = 0; k < N; k++) {
      if (this.base[k * 4 + 1] === 255) this.laid++;
      if (this.excluded[k]) continue;
      this.playable++;
      if (this.data[k * 4]! <= DIRT_DONE) this.clean++;
      if (this.covered(k)) this.painted++;
      if (this.showsPaper(k)) this.papered++;
      if (this.data[k * 4 + 3]! > DAMAGE_DONE) this.broken++;
    }
    this.initiallyClean = Math.min(this.initiallyClean, this.clean);
    this.dataVersion++;
  }
}
