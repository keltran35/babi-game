import { mulberry32 } from '../core/random';
import { clouds, corners, disc, fill, PatternArray, patternCanvas, type Pattern } from './pattern';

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

/** Patterns that come in several colours. */
type Look = Pick<Pattern, 'size' | 'draw'>;
const awningStripes = (bg: string, band: string, line: string): Look => ({ size: 0.4, draw: (g, s) => (fill(g, bg), stripes(g, s, [[0, 64, band], [128, 64, band], [94, 4, line], [222, 4, line]])) });
const sprigs = (bg: string, petals: readonly [string, string, string], heart: string, green: string): Look => ({
  size: 0.5,
  draw(g, s) {
    fill(g, bg);
    for (const [x, y, c] of [[40, 50, 0], [150, 30, 1], [210, 130, 0], [90, 150, 2], [30, 220, 1], [160, 220, 0]] as const) tiled(s, x, y, (px, py) => {
      leaf(g, px + 8, py + 8, 2.3, 26, 9, green);
      flower(g, px, py, 10, petals[c], heart);
    });
  },
});
const palms = (bg: string, a: string, b: string): Look => ({
  size: 0.9,
  draw(g, s) {
    fill(g, bg);
    const rnd = mulberry32(8);
    for (let i = 0; i < 7; i++) {
      const [x, y, turn] = [rnd() * s, rnd() * s, rnd() * 6.3];
      for (let k = -4; k <= 4; k++) tiled(s, x, y, (px, py) => leaf(g, px, py, turn + k * 0.27, 92 - Math.abs(k) * 7, 9, i % 2 ? a : b));
    }
  },
});
const seigaiha = (bg: string, line: string): Look => ({
  size: 0.5,
  draw(g, s) {
    fill(g, bg);
    for (let r = -1; r <= 8; r++)
      for (let c = -1; c <= 4; c++) for (const [q, col] of [[36, line], [31, bg], [23, line], [18, bg], [10, line]] as const) disc(g, c * (s / 4) + (r & 1 ? s / 8 : 0), r * (s / 8) + s / 8, q, col);
  },
});
const decoFans = (bg: string, line: string): Look => ({
  size: 0.5,
  draw(g, s) {
    fill(g, bg);
    for (let r = -1; r <= 5; r++)
      for (let c = -1; c <= 2; c++) {
        const [x, y] = [c * (s / 2) + (r & 1 ? s / 4 : 0), r * (s / 4) + s / 4];
        disc(g, x, y, 64, line);
        disc(g, x, y, 61, bg);
        g.strokeStyle = line;
        g.lineWidth = 2.5;
        for (let i = -3; i <= 3; i++) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.sin(i * 0.4) * 62, y - Math.cos(i * 0.4) * 62);
          g.stroke();
        }
        disc(g, x, y, 14, line);
      }
  },
});
const gingham = (bg: string, band: string): Look => ({
  size: 0.3,
  draw(g, s) {
    fill(g, bg);
    g.globalAlpha = 0.45;
    g.fillStyle = band;
    for (let i = 0; i < 4; i += 2) {
      g.fillRect((i * s) / 4, 0, s / 4, s);
      g.fillRect(0, (i * s) / 4, s, s / 4);
    }
    g.globalAlpha = 1;
  },
});
const dots = (bg: string, dot: string, r = 20): Look => ({ size: 0.36, draw: (g, s) => (fill(g, bg), [...corners, [s / 2, s / 2] as const].forEach(([x, y]) => disc(g, x, y, r, dot))) });
/** Glazed bricks in a running bond. */
const subway = (joint: string, tones: readonly string[]): Look => ({
  size: 0.6,
  draw(g, s) {
    fill(g, joint);
    for (let r = 0; r < 8; r++)
      for (let c = -1; c < 4; c++) {
        const [x, y] = [c * (s / 4) + (r % 2) * (s / 8), r * (s / 8)];
        g.fillStyle = tones[(((c + 4) % 4) * 3 + r * 5) % tones.length]!;
        g.fillRect(x + 1, y + 1, s / 4 - 3, s / 8 - 3);
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(x + 4, y + 4, s / 4 - 12, 3);
      }
  },
});
const motif = (size: number, bg: string, spots: readonly (readonly [number, number])[], draw: (g: G, x: number, y: number, i: number) => void): Look => ({
  size,
  draw(g, s) {
    fill(g, bg);
    spots.forEach(([x, y], i) => tiled(s, x, y, (px, py) => px > -80 && px < s + 80 && py > -80 && py < s + 80 && draw(g, px, py, i)));
  },
});
const FOUR = [[64, 48], [192, 80], [64, 176], [192, 208]] as const;
const star = (g: G, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r));
  g.fill();
};
const heart = (g: G, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + r);
  g.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
  g.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.8, y - r * 0.2, x, y + r);
  g.fill();
};
const cloud = (g: G, x: number, y: number, k: number, color: string) => {
  for (const [dx, dy, r] of [[-20, 4, 12], [-6, -6, 16], [12, -2, 14], [24, 6, 10], [2, 6, 13]] as const) disc(g, x + dx * k, y + dy * k, r * k, color);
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
  { name: 'Kẻ sọc hồng phấn', ...awningStripes('#fbeeea', '#f0c9c4', '#d99a96') },
  { name: 'Kẻ sọc bạc hà', ...awningStripes('#eff6ee', '#bfdccb', '#7fae98') },
  { name: 'Kẻ sọc xanh navy', ...awningStripes('#f3efe4', '#34486b', '#c9a35a') },
  { name: 'Vườn hoa xanh', ...sprigs('#2f5963', ['#f0b7a4', '#f3dc9a', '#f6efe2'], '#d9803f', '#7fae98') },
  { name: 'Vườn hoa hồng', ...sprigs('#f7dcd8', ['#c95f6e', '#fdf6ee', '#e8a24a'], '#f6d36a', '#7d9a72') },
  { name: 'Lá đêm', ...palms('#20352f', '#3f7257', '#6d9b73') },
  { name: 'Lá thu', ...palms('#f5e7d0', '#c9702f', '#dba24a') },
  { name: 'Sóng san hô', ...seigaiha('#fbeadf', '#dd8570') },
  { name: 'Sóng ngọc', ...seigaiha('#dff0ea', '#3e9184') },
  { name: 'Rẻ quạt ngọc trai', ...decoFans('#f4ecdf', '#c7a566') },
  { name: 'Rẻ quạt rượu vang', ...decoFans('#5d2431', '#d8ac6a') },
  { name: 'Caro hồng', ...gingham('#fdf5f3', '#e08a94') },
  { name: 'Caro vàng bơ', ...gingham('#fdf8e8', '#e6b84c') },
  { name: 'Chấm tròn vàng', ...dots('#f0bd4e', '#fdf4dc') },
  { name: 'Chấm tròn đào', ...dots('#fbe3d6', '#e58f74', 14) },
  {
    name: 'Trời sao',
    ...motif(0.8, '#27325c', [[40, 44], [150, 30], [220, 110], [96, 120], [36, 196], [168, 190], [226, 230], [110, 236]], (g, x, y, i) => {
      if (i !== 3) return star(g, x, y, i % 2 ? 9 : 14, i % 3 ? '#f6d67a' : '#fbf3d8');
      disc(g, x, y, 24, '#f6d67a');
      disc(g, x + 11, y - 7, 21, '#27325c');
    }),
  },
  { name: 'Mây trời', ...motif(0.9, '#b9dcea', FOUR, (g, x, y, i) => cloud(g, x, y, i % 2 ? 1 : 1.35, '#fbfdfb')) },
  {
    name: 'Cầu vồng nhỏ',
    ...motif(0.6, '#fbf4e8', FOUR, (g, x, y) => {
      g.lineWidth = 7;
      [['#d9705f', 34], ['#eebb58', 26], ['#7fb0a4', 18]].forEach(([c, r]) => {
        g.strokeStyle = c as string;
        g.beginPath();
        g.arc(x, y + 14, r as number, Math.PI, 0);
        g.stroke();
      });
    }),
  },
  {
    name: 'Trúc xanh', size: 0.8,
    draw(g, s) {
      fill(g, '#eef2e0');
      for (const [x, w, c, shift] of [[34, 15, '#7fa468', 0], [104, 10, '#a9c48c', 40], [168, 17, '#6a9459', 24], [226, 9, '#b4cc9a', 60]] as const) {
        g.fillStyle = c;
        g.fillRect(x, 0, w, s);
        for (let y = shift; y < s; y += 64) {
          g.fillStyle = '#eef2e0';
          g.fillRect(x - 1, y, w + 2, 3);
          for (const side of [-1, 1]) tiled(s, x + (side > 0 ? w : 0), y + 6, (px, py) => leaf(g, px, py, side * 1.9, 34, 8, c));
        }
      }
    },
  },
  {
    name: 'Sen hồng',
    ...motif(0.8, '#e4ece2', FOUR, (g, x, y) => {
      for (const a of [-1.1, 1.1, -0.72, 0.72]) leaf(g, x, y + 22, a, 44, 17, '#eba9b4');
      for (const a of [-0.36, 0.36, 0]) leaf(g, x, y + 22, a, 48, 18, a ? '#e08a9b' : '#f6cdd3');
      g.fillStyle = '#7f9f80';
      g.fillRect(x - 26, y + 25, 52, 4);
    }),
  },
  { name: 'Trái tim', ...motif(0.5, '#fdf1ee', FOUR, (g, x, y, i) => heart(g, x, y, 15, i % 2 ? '#e5808a' : '#f3b6b4')) },
  {
    name: 'Dấu chân mèo',
    ...motif(0.6, '#f3e6d2', FOUR, (g, x, y) => {
      disc(g, x, y + 8, 15, '#a97d5c');
      for (const [dx, dy] of [[-18, -7], [-7, -18], [8, -18], [19, -7]] as const) disc(g, x + dx, y + dy, 6.5, '#a97d5c');
    }),
  },
  {
    name: 'Dâu tây',
    ...motif(0.5, '#fdf5e4', FOUR, (g, x, y) => {
      heart(g, x, y, 21, '#d94a45');
      for (const [dx, dy] of [[-10, -4], [4, -6], [12, 2], [-3, 5], [4, 13]] as const) disc(g, x + dx, y + dy, 1.8, '#fbe3a0');
      for (const a of [-1.1, -0.4, 0.4, 1.1]) leaf(g, x, y - 8, a, 17, 6, '#6f9a58');
    }),
  },
  {
    name: 'Chanh vàng',
    ...motif(0.6, '#e8f1ea', FOUR, (g, x, y, i) => {
      leaf(g, x + 10, y - 14, 0.9, 38, 11, '#5f9468');
      g.fillStyle = i % 2 ? '#f0c63e' : '#f7d65c';
      g.beginPath();
      g.ellipse(x, y, 27, 18, -0.6, 0, Math.PI * 2);
      g.fill();
      disc(g, x - 22, y + 15, 5, i % 2 ? '#f0c63e' : '#f7d65c');
    }),
  },
  {
    name: 'Núi xa', size: 1.4,
    draw(g, s) {
      fill(g, '#efe6d8');
      for (const [y, c, a] of [[92, '#cfd8d2', 26], [138, '#a9bfbc', 20], [186, '#7d9f9f', 24], [232, '#efe6d8', 10]] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, s);
        for (let x = 0; x <= s; x += 4) g.lineTo(x, y - Math.sin((x / s) * Math.PI * 4 + y) * a * 0.6 - Math.sin((x / s) * Math.PI * 6 + y * 2) * a * 0.5);
        g.lineTo(s, s);
        g.fill();
      }
      disc(g, 180, 38, 17, '#e39a70');
    },
  },
  { name: 'Ốp gạch trắng', ...subway('#cfcac0', ['#f6f4ee', '#efece4', '#fbf9f4']) },
  { name: 'Ốp gạch ngọc', ...subway('#d9e2da', ['#3f8f84', '#357f76', '#4c9d90', '#2f756c']) },
  {
    name: 'Nan gỗ dọc', size: 0.6,
    draw(g, s) {
      const tones = ['#c99a66', '#bd8c58', '#d3a673', '#c3935f'];
      for (let i = 0; i < 8; i++) {
        g.fillStyle = tones[(i * 3) % 4]!;
        g.fillRect(i * 32, 0, 32, s);
        g.fillStyle = 'rgba(80,45,20,.12)';
        for (let k = 0; k < 3; k++) g.fillRect(i * 32 + 7 + k * 8, 0, 1.5, s);
        g.fillStyle = '#6d4526';
        g.fillRect(i * 32, 0, 4, s);
      }
    },
  },
  {
    name: 'Hoa văn cổ điển',
    ...motif(0.7, '#3d5a4c', [[64, 64], [192, 192]], (g, x, y) => {
      const c = '#7f9c7d';
      for (let i = 0; i < 8; i++) leaf(g, x, y, (i * Math.PI) / 4, i % 2 ? 46 : 74, i % 2 ? 14 : 20, c);
      disc(g, x, y, 17, '#3d5a4c');
      disc(g, x, y, 10, c);
      for (let i = 0; i < 4; i++) disc(g, x + Math.cos((i * Math.PI) / 2) * 86, y + Math.sin((i * Math.PI) / 2) * 86, 7, c);
    }),
  },
  {
    name: 'Lưới thoi mảnh', size: 0.4,
    draw(g, s) {
      fill(g, '#f4efe6');
      g.strokeStyle = '#9a8f80';
      g.lineWidth = 3;
      for (const k of [-2, -1, 0, 1, 2, 3, 4]) {
        g.beginPath();
        g.moveTo((k * s) / 2 - s, 0);
        g.lineTo((k * s) / 2, s);
        g.moveTo((k * s) / 2 + s, 0);
        g.lineTo((k * s) / 2, s);
        g.stroke();
      }
    },
  },
];

export const paperCanvas = (index: number) => patternCanvas(PAPERS[index]!);
export const makePaperArray = () => new PatternArray(PAPERS);
