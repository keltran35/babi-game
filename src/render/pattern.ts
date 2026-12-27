import * as THREE from 'three';
import { mulberry32 } from '../core/random';

export interface Pattern {
  name: string;
  /** Metres covered by one repeat. */
  size: number;
  draw(g: CanvasRenderingContext2D, s: number): void;
}

export const S = 256;

export const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
export const fill = (g: CanvasRenderingContext2D, color: string) => {
  g.fillStyle = color;
  g.fillRect(0, 0, S, S);
};
export const corners = [[0, 0], [S, 0], [0, S], [S, S]] as const;
export const grout = (g: CanvasRenderingContext2D, color: string, cells = 1) => {
  g.strokeStyle = color;
  g.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    const p = (S * i) / cells;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, S);
    g.moveTo(0, p);
    g.lineTo(S, p);
    g.stroke();
  }
};
/** Soft wrapping stains; colours are "r,g,b". */
export const clouds = (g: CanvasRenderingContext2D, seed: number, n: number, colors: string[], alpha: number, min: number, max: number) => {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * S, rnd() * S, min + rnd() * (max - min)];
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const [cx, cy] = [x + ox, y + oy];
      if (cx < -r || cx > S + r || cy < -r || cy > S + r) continue; // nothing of it shows
      const fade = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      fade.addColorStop(0, `rgba(${colors[i % colors.length]},${alpha})`);
      fade.addColorStop(1, `rgba(${colors[i % colors.length]},0)`);
      g.fillStyle = fade;
      const [left, top] = [Math.max(0, Math.floor(cx - r)), Math.max(0, Math.floor(cy - r))];
      g.fillRect(left, top, Math.min(S, Math.ceil(cx + r)) - left, Math.min(S, Math.ceil(cy + r)) - top);
    }
  }
};
/** Speckles that wrap around the edges. */
export const speckle = (g: CanvasRenderingContext2D, seed: number, n: number, colors: string[], min: number, max: number) => {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * S, rnd() * S, min + rnd() * (max - min)];
    const c = colors[i % colors.length]!;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) disc(g, x + ox, y + oy, r, c);
  }
};
export const planks = (g: CanvasRenderingContext2D, seed: number, tones: string[], gap: string) => {
  const rnd = mulberry32(seed);
  const rows = 8;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const cut = Math.floor(rnd() * S);
    for (const [x, c] of [[cut, r * 2], [cut - S, r * 2], [cut + S / 2, r * 2 + 1], [cut - S / 2, r * 2 + 1]] as const) {
      g.fillStyle = tones[(c * 5 + seed) % tones.length]!;
      g.fillRect(x, r * h, S / 2, h);
      g.fillStyle = gap;
      g.fillRect(x, r * h, 2, h);
    }
    g.fillStyle = 'rgba(60,35,15,.10)';
    for (let i = 0; i < 4; i++) g.fillRect(0, r * h + 4 + rnd() * (h - 8), S, 1);
    g.fillStyle = gap;
    g.fillRect(0, r * h, S, 2);
  }
};

export function patternCanvas(p: Pattern): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  p.draw(canvas.getContext('2d', { willReadFrequently: true })!, S);
  return canvas;
}

/** All patterns in one texture, so one draw call can show several side by side. Each is drawn when it is first needed. */
export class PatternArray extends THREE.DataArrayTexture {
  private readonly drawn = new Set<number>();

  constructor(private readonly patterns: readonly Pattern[]) {
    super(new Uint8Array(S * S * 4 * patterns.length), S, S, patterns.length);
    this.colorSpace = THREE.SRGBColorSpace;
    this.wrapS = this.wrapT = THREE.RepeatWrapping;
    this.minFilter = THREE.LinearMipmapLinearFilter;
    this.magFilter = THREE.LinearFilter;
    this.generateMipmaps = true;
    this.anisotropy = 8;
  }

  need(index: number): void {
    const p = this.patterns[index];
    if (!p || this.drawn.has(index)) return;
    this.drawn.add(index);
    this.image.data!.set(patternCanvas(p).getContext('2d')!.getImageData(0, 0, S, S).data, index * S * S * 4);
    this.addLayerUpdate(index);
    this.needsUpdate = true;
  }
}
