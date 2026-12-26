import { mulberry32 } from '../core/random';
import { clouds, corners, disc, fill, patternArray, patternCanvas, type Pattern } from './pattern';

type G = CanvasRenderingContext2D;

const leaf = (g: G, x: number, y: number, a: number, len: number, wide: number, color: string) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(wide, -len / 2, 0, -len);
  g.quadraticCurveTo(-wide, -len / 2, 0, 0);
  g.fill();
  g.restore();
};
/** Draws a motif so that it wraps around the edges. */
const tiled = (s: number, x: number, y: number, draw: (x: number, y: number) => void) => {
  for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) draw(x + ox, y + oy);
};
const flower = (g: G, x: number, y: number, r: number, petal: string, heart: string) => {
  for (let i = 0; i < 5; i++) disc(g, x + Math.cos(i * 1.257) * r, y + Math.sin(i * 1.257) * r, r * 0.72, petal);
  disc(g, x, y, r * 0.55, heart);
};
const stripes = (g: G, s: number, bands: [number, number, string][]) => {
  for (const [x, w, c] of bands) {
    g.fillStyle = c;
    g.fillRect(x, 0, w, s);
  }
};

/** Order matters: saves refer to patterns by index. Only ever append. 0 is the old paper to scrape off. */
export const PAPERS: readonly Pattern[] = [
  {
    name: 'Giấy cũ', size: 0.7,
    draw(g, s) {
      fill(g, '#b9a67c');
      stripes(g, s, [[0, 26, '#ad986c'], [128, 26, '#ad986c']]);
      for (const [x, y] of [[70, 60], [198, 188]] as const) {
        flower(g, x, y, 20, '#a0705c', '#c9ae6f');
        leaf(g, x - 16, y + 50, -0.6, 42, 15, '#7f8258');
        leaf(g, x + 16, y + 50, 0.6, 42, 15, '#7f8258');
      }
      clouds(g, 31, 14, ['90,65,30'], 0.22, 30, 80);
    },
  },
  {
    name: 'Lá cọ', size: 0.9,
    draw(g, s) {
      fill(g, '#eef0e0');
      const rnd = mulberry32(8);
      for (let i = 0; i < 7; i++) {
        const [x, y, a] = [rnd() * s, rnd() * s, rnd() * 6.3];
        for (let k = -4; k <= 4; k++) tiled(s, x, y, (px, py) => leaf(g, px, py, a + k * 0.27, 92 - Math.abs(k) * 7, 9, i % 2 ? '#4f7f62' : '#7fa283'));
      }
    },
  },
  { name: 'Kẻ sọc kem', size: 0.4, draw: (g, s) => (fill(g, '#f3ead6'), stripes(g, s, [[0, 64, '#dfcba4'], [128, 64, '#dfcba4'], [94, 4, '#c5a977'], [222, 4, '#c5a977']])) },
  {
    name: 'Hoa nhí', size: 0.5,
    draw(g, s) {
      fill(g, '#f7efe2');
      const spots = [[40, 50, '#d98f78'], [150, 30, '#7f9fb5'], [210, 130, '#d98f78'], [90, 150, '#e0b95c'], [30, 220, '#7f9fb5'], [160, 220, '#d98f78']] as const;
      for (const [x, y, c] of spots) tiled(s, x, y, (px, py) => {
        leaf(g, px + 8, py + 8, 2.3, 26, 9, '#8fa57c');
        flower(g, px, py, 10, c, '#fff6d8');
      });
    },
  },
  {
    name: 'Bong bóng retro', size: 0.7,
    draw(g, s) {
      fill(g, '#f0dcb8');
      for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]] as const)
        for (const [r, c] of [[84, '#d9692f'], [64, '#f2ae43'], [42, '#f0dcb8'], [22, '#8c4a2b']] as const) disc(g, x, y, r, c);
    },
  },
  {
    name: 'Quạt vàng Deco', size: 0.6,
    draw(g, s) {
      fill(g, '#1f3f3c');
      g.strokeStyle = '#cfa95e';
      g.lineWidth = 3;
      for (let r = -1; r < 3; r++)
        for (let c = -1; c < 3; c++) {
          const [x, y] = [c * (s / 2) + (r & 1 ? s / 4 : 0), (r + 1) * (s / 2)];
          for (let i = -4; i <= 4; i++) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + Math.sin(i * 0.3) * 104, y - Math.cos(i * 0.3) * 104);
            g.stroke();
          }
          g.beginPath();
          g.arc(x, y, 104, -Math.PI / 2 - 1.2, -Math.PI / 2 + 1.2);
          g.stroke();
        }
    },
  },
  {
    name: 'Sóng Nhật', size: 0.5,
    draw(g, s) {
      fill(g, '#e8e6da');
      for (let r = -1; r <= 8; r++)
        for (let c = -1; c <= 4; c++) {
          const [x, y] = [c * (s / 4) + (r & 1 ? s / 8 : 0), r * (s / 8) + s / 8];
          for (const [q, col] of [[36, '#5f7f95'], [31, '#e8e6da'], [23, '#5f7f95'], [18, '#e8e6da'], [10, '#5f7f95']] as const) disc(g, x, y, q, col);
        }
    },
  },
  {
    name: 'Mây đan', size: 0.24,
    draw(g, s) {
      fill(g, '#e3c794');
      g.strokeStyle = '#b8935a';
      g.lineWidth = 12;
      for (const [a, b, c, d] of [[0, 0, s, s], [s, 0, 0, s], [s / 2, 0, s / 2, s], [0, s / 2, s, s / 2]] as const) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, d);
        g.stroke();
      }
    },
  },
  { name: 'Chấm bi', size: 0.4, draw: (g, s) => (fill(g, '#dfe8e4'), [...corners, [s / 2, s / 2] as const].forEach(([x, y]) => disc(g, x, y, 24, '#fbf8ef'))) },
  {
    name: 'Tam giác Bắc Âu', size: 0.6,
    draw(g) {
      fill(g, '#f1eee6');
      const c = ['#a9bcc0', '#dcc7a6', '#6d8288', '#e5e0d4'];
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 4; i++) {
          g.fillStyle = c[(r * 3 + i * 5) % 4]!;
          g.beginPath();
          g.moveTo(i * 64 + 4, r * 64 + 60);
          g.lineTo(i * 64 + 60, r * 64 + 60);
          g.lineTo(i * 64 + 32, r * 64 + 8);
          g.fill();
        }
    },
  },
  {
    name: 'Khối Bauhaus', size: 0.8,
    draw(g, s) {
      fill(g, '#efe8d8');
      g.fillStyle = '#1f4fa3';
      g.fillRect(0, 0, s / 2, s / 4);
      g.fillStyle = '#f2b81f';
      g.fillRect(s / 2, s / 2, s / 4, s / 2);
      disc(g, s * 0.25, s * 0.68, 44, '#d8382c');
      g.fillStyle = '#26282c';
      g.fillRect(s * 0.8, 30, 14, 90);
    },
  },
  {
    name: 'Gạch men Địa Trung Hải', size: 0.3,
    draw(g, s) {
      fill(g, '#f5f2e9');
      for (const [x, y] of corners) disc(g, x, y, 70, '#3a7ab5');
      for (let i = 0; i < 8; i++) leaf(g, s / 2, s / 2, (i * Math.PI) / 4, 76, 22, i % 2 ? '#e2b13c' : '#3a7ab5');
    },
  },
  {
    name: 'Báo cũ', size: 0.8,
    draw(g, s) {
      fill(g, '#d9cca8');
      const rnd = mulberry32(75);
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) {
          const [x, y] = [c * (s / 2), r * (s / 2)];
          g.fillStyle = (r + c) % 2 ? '#e6dabb' : '#dfd2b0';
          g.fillRect(x + 1, y + 1, s / 2 - 2, s / 2 - 2);
          g.fillStyle = 'rgba(60,52,44,.75)';
          g.fillRect(x + 8, y + 9, 70 + rnd() * 38, 9);
          g.fillStyle = 'rgba(80,70,58,.45)';
          for (let col = 0; col < 3; col++) for (let l = 0; l < 14; l++) if (col !== 1 || l > 6) g.fillRect(x + 8 + col * 39, y + 26 + l * 7, 24 + rnd() * 10, 2.5);
          g.fillStyle = 'rgba(95,85,72,.6)';
          g.fillRect(x + 47, y + 26, 34, 44);
        }
    },
  },
  {
    name: 'Mai đào ngày Tết', size: 0.7,
    draw(g, s) {
      fill(g, '#f6e3cf');
      const spots = [[40, 56, '#e2788c'], [168, 34, '#e9b93a'], [104, 132, '#e9b93a'], [222, 150, '#e2788c'], [38, 208, '#e2788c'], [160, 222, '#e9b93a']] as const;
      for (const [x, y, c] of spots) tiled(s, x, y, (px, py) => {
        leaf(g, px + 13, py + 13, 2.3, 30, 9, '#8aa56b');
        flower(g, px, py, 15, c, '#c8452f');
      });
    },
  },
  {
    name: 'Ca rô bếp', size: 0.3,
    draw(g, s) {
      fill(g, '#f7f4ea');
      g.fillStyle = 'rgba(70,140,135,.45)';
      for (let i = 0; i < 4; i += 2) {
        g.fillRect((i * s) / 4, 0, s / 4, s);
        g.fillRect(0, (i * s) / 4, s, s / 4);
      }
    },
  },
];

export const paperCanvas = (index: number) => patternCanvas(PAPERS[index]!);
export const makePaperArray = () => patternArray(PAPERS);
