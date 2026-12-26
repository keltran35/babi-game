import * as THREE from 'three';
import { mulberry32 } from '../core/random';

export interface FloorPattern {
  name: string;
  /** Metres covered by one repeat. */
  size: number;
  draw(g: CanvasRenderingContext2D, s: number): void;
}

const S = 256;

const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const fill = (g: CanvasRenderingContext2D, color: string) => {
  g.fillStyle = color;
  g.fillRect(0, 0, S, S);
};
const corners = [[0, 0], [S, 0], [0, S], [S, S]] as const;
const grout = (g: CanvasRenderingContext2D, color: string, cells = 1) => {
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
const clouds = (g: CanvasRenderingContext2D, seed: number, n: number, colors: string[], alpha: number, min: number, max: number) => {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * S, rnd() * S, min + rnd() * (max - min)];
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const fade = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      fade.addColorStop(0, `rgba(${colors[i % colors.length]},${alpha})`);
      fade.addColorStop(1, `rgba(${colors[i % colors.length]},0)`);
      g.fillStyle = fade;
      g.fillRect(0, 0, S, S);
    }
  }
};
/** Speckles that wrap around the edges. */
const speckle = (g: CanvasRenderingContext2D, seed: number, n: number, colors: string[], min: number, max: number) => {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * S, rnd() * S, min + rnd() * (max - min)];
    const c = colors[i % colors.length]!;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) disc(g, x + ox, y + oy, r, c);
  }
};
const planks = (g: CanvasRenderingContext2D, seed: number, tones: string[], gap: string) => {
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

/** Order matters: saves refer to patterns by index. Only ever append. */
export const FLOORS: readonly FloorPattern[] = [
  {
    name: 'Gạch bông hoa', size: 0.4,
    draw(g) {
      fill(g, '#efe3cb');
      for (const [x, y] of corners) {
        disc(g, x, y, 92, '#4f7f86');
        disc(g, x, y, 72, '#efe3cb');
        disc(g, x, y, 50, '#c96a4a');
        disc(g, x, y, 22, '#f0cf8e');
      }
      g.save();
      g.translate(S / 2, S / 2);
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.fillStyle = i % 2 ? '#c96a4a' : '#4f7f86';
        g.beginPath();
        g.ellipse(0, -44, 13, 36, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      disc(g, S / 2, S / 2, 15, '#f0cf8e');
      grout(g, 'rgba(90,70,55,.5)');
    },
  },
  {
    name: 'Gạch bông sao', size: 0.4,
    draw(g) {
      fill(g, '#e9dfc9');
      g.fillStyle = '#5c6f8c';
      for (const [x, y] of corners) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.fillRect(-58, -58, 116, 116);
        g.restore();
      }
      g.save();
      g.translate(S / 2, S / 2);
      for (const [r, c] of [[62, '#8c3f35'], [44, '#e9dfc9'], [30, '#5c6f8c']] as const)
        for (let i = 0; i < 2; i++) {
          g.fillStyle = c;
          g.rotate(Math.PI / 4);
          g.fillRect(-r, -r, r * 2, r * 2);
        }
      g.restore();
      grout(g, 'rgba(70,60,55,.5)');
    },
  },
  {
    name: 'Ca rô đen trắng', size: 0.8,
    draw(g) {
      fill(g, '#efece4');
      g.fillStyle = '#2d2f33';
      g.fillRect(0, 0, S / 2, S / 2);
      g.fillRect(S / 2, S / 2, S / 2, S / 2);
      grout(g, 'rgba(120,115,105,.6)', 2);
    },
  },
  { name: 'Gỗ sồi', size: 1.2, draw: (g) => planks(g, 3, ['#d8b888', '#cfac7a', '#dfc296', '#c9a672'], '#a98656') },
  { name: 'Gỗ óc chó', size: 1.2, draw: (g) => planks(g, 11, ['#7a5236', '#6b4630', '#865c3e', '#74492e'], '#4a2f1f') },
  {
    name: 'Bê tông mài', size: 2,
    draw(g) {
      fill(g, '#b4b2ad');
      clouds(g, 5, 40, ['255,255,255', '70,70,70'], 0.13, 30, 90);
      speckle(g, 6, 160, ['rgba(80,80,80,.25)', 'rgba(255,255,255,.3)'], 0.6, 1.6);
    },
  },
  {
    name: 'Terrazzo', size: 1.2,
    draw(g) {
      fill(g, '#efe9de');
      speckle(g, 9, 230, ['#d98f78', '#6f8f8c', '#3f4448', '#e0b95c', '#c7bfb1'], 2, 7);
    },
  },
  {
    name: 'Hình học Bauhaus', size: 1.2,
    draw(g) {
      const q = S / 2;
      const quarter = (x: number, y: number, cx: number, cy: number, bg: string, fg: string) => {
        g.save();
        g.beginPath();
        g.rect(x, y, q, q);
        g.clip();
        g.fillStyle = bg;
        g.fillRect(x, y, q, q);
        disc(g, cx, cy, q, fg);
        g.restore();
      };
      quarter(0, 0, 0, 0, '#ece5d3', '#d8382c');
      quarter(q, 0, S, q, '#26282c', '#ece5d3');
      quarter(0, q, q, q, '#f2b81f', '#ece5d3');
      quarter(q, q, q, S, '#ece5d3', '#1f4fa3');
      grout(g, 'rgba(90,85,75,.45)', 2);
    },
  },
  {
    name: 'Gạch thẻ xám', size: 0.8,
    draw(g) {
      fill(g, '#8b9092');
      const tones = ['#c9cdcc', '#b9bfbf', '#d3d5d2', '#aeb5b6'];
      for (let r = 0; r < 4; r++)
        for (let c = -1; c < 3; c++) {
          g.fillStyle = tones[(((c + 2) % 2) + r * 3) % 4]!;
          g.fillRect(c * (S / 2) + (r % 2) * (S / 4) + 2, r * (S / 4) + 2, S / 2 - 4, S / 4 - 4);
        }
    },
  },
  {
    name: 'Nền thô', size: 2,
    draw(g) {
      fill(g, '#a59a8c');
      clouds(g, 21, 44, ['80,65,50', '230,220,200'], 0.2, 26, 80);
      speckle(g, 22, 260, ['rgba(70,60,50,.35)', 'rgba(225,215,200,.35)'], 0.8, 2.4);
      g.strokeStyle = 'rgba(70,58,48,.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(20, 60);
      g.lineTo(70, 88);
      g.lineTo(96, 140);
      g.moveTo(170, 180);
      g.lineTo(206, 172);
      g.lineTo(236, 210);
      g.stroke();
    },
  },
];

export function floorCanvas(index: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  FLOORS[index]!.draw(canvas.getContext('2d', { willReadFrequently: true })!, S);
  return canvas;
}

/** All patterns in one texture, so one draw call can show a half-laid floor. */
export function makeFloorArray(): THREE.DataArrayTexture {
  const data = new Uint8Array(S * S * 4 * FLOORS.length);
  FLOORS.forEach((_, i) => data.set(floorCanvas(i).getContext('2d')!.getImageData(0, 0, S, S).data, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, FLOORS.length);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
