import { mulberry32 } from '../core/random';
import { S, clouds, corners, disc, fill, grout, PatternArray, patternCanvas, planks, speckle, type Pattern } from './pattern';

type G = CanvasRenderingContext2D;
/** Patterns that come in several colours. */
type Look = Pick<Pattern, 'size' | 'draw'>;
const chess = (a: string, b: string, joint: string): Look => ({
  size: 0.8,
  draw(g) {
    fill(g, a);
    g.fillStyle = b;
    g.fillRect(0, 0, S / 2, S / 2);
    g.fillRect(S / 2, S / 2, S / 2, S / 2);
    grout(g, joint, 2);
  },
});
const terrazzo = (bg: string, chips: string[]): Look => ({ size: 1.2, draw: (g) => (fill(g, bg), speckle(g, 9, 230, chips, 2, 7)) });
const herringbone = (gap: string, tones: readonly string[]): Look => ({
  size: 0.9,
  draw(g) {
    fill(g, gap);
    const h = S / 8;
    for (let c = 0; c < 2; c++)
      for (let r = -5; r < 13; r++) {
        g.fillStyle = tones[(((r + 8) % 8) * 3 + c) % tones.length]!;
        const [x, d, y] = c ? [S / 2, S / 2, r * h] : [0, -S / 2, r * h + S / 2];
        g.beginPath();
        g.moveTo(x + 1, y + 2);
        g.lineTo(x + S / 2 - 1, y + d + 2);
        g.lineTo(x + S / 2 - 1, y + d + h - 1);
        g.lineTo(x + 1, y + h - 1);
        g.fill();
      }
  },
});
/** Small six-sided tiles; `pick` colours the one in column c, row r. */
const hexes = (joint: string, pick: (c: number, r: number) => string): Look => ({
  size: 0.7,
  draw(g) {
    fill(g, joint);
    const [w, h] = [S / 8, S / 10];
    for (let r = 0; r <= 10; r++)
      for (let c = 0; c <= 8; c++) {
        const [x, y] = [c * w + (r % 2 ? w / 2 : 0), r * h];
        g.fillStyle = pick(c % 8, r % 10);
        for (const ox of [0, -S]) {
          g.beginPath();
          for (let i = 0; i < 6; i++) g.lineTo(x + ox + Math.sin((i * Math.PI) / 3) * (w / 1.732 - 1.2), y - Math.cos((i * Math.PI) / 3) * (h / 1.5 - 1.2));
          g.fill();
        }
      }
  },
});
const marble = (bg: string, seed: number, haze: string[], vein: string): Look => ({
  size: 1.6,
  draw(g) {
    fill(g, bg);
    clouds(g, seed, 26, haze, 0.16, 30, 90);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 7; i++) {
      const [x0, y0, lean] = [rnd() * S, rnd() * S, 0.5 + rnd() * 0.7];
      g.strokeStyle = vein;
      g.lineWidth = 0.7 + rnd() * 1.6;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const wave = mulberry32(seed + i);
        g.beginPath();
        g.moveTo(x0 + ox, y0 + oy);
        for (let k = 1; k <= 7; k++) g.lineTo(x0 + ox + k * 17 * lean + wave() * 13, y0 + oy + k * 15 + wave() * 15);
        g.stroke();
      }
    }
    grout(g, 'rgba(120,115,110,.45)', 2);
  },
});
/** Patterned cement tile: rings in the corners, a flower in the middle. */
const cement = (bg: string, a: string, b: string, heart: string): Look => ({
  size: 0.4,
  draw(g) {
    fill(g, bg);
    for (const [x, y] of corners) for (const [r, c] of [[88, a], [70, bg], [54, b], [26, bg], [14, heart]] as const) disc(g, x, y, r, c);
    g.save();
    g.translate(S / 2, S / 2);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.fillStyle = i % 2 ? a : b;
      g.beginPath();
      g.moveTo(0, -8);
      g.quadraticCurveTo(20, -40, 0, i % 2 ? -72 : -90);
      g.quadraticCurveTo(-20, -40, 0, -8);
      g.fill();
    }
    g.restore();
    disc(g, S / 2, S / 2, 14, heart);
    grout(g, 'rgba(90,80,70,.5)');
  },
});
const carpet = (bg: string, seed: number, tufts: string[]): Look => ({ size: 0.7, draw: (g) => (fill(g, bg), speckle(g, seed, 1500, tufts, 1.2, 2.8)) });
const scales = (joint: string, tones: readonly string[]): Look => ({
  size: 0.6,
  draw(g) {
    fill(g, tones[0]!);
    for (let r = 8; r >= -1; r--)
      for (let c = -1; c <= 4; c++) {
        const [x, y] = [c * (S / 4) + (r & 1 ? S / 8 : 0), r * (S / 8)];
        disc(g, x, y, 34, joint);
        disc(g, x, y, 31.5, tones[(((c + 4) % 4) * 3 + ((r + 8) % 8) * 2) % tones.length]!);
      }
  },
});
const mosaic = (joint: string, seed: number, tones: readonly string[]): Look => ({
  size: 0.6,
  draw(g: G) {
    fill(g, joint);
    const rnd = mulberry32(seed);
    for (let r = 0; r < 16; r++)
      for (let c = 0; c < 16; c++) {
        g.fillStyle = tones[Math.floor(rnd() * tones.length)]!;
        g.fillRect(c * 16 + 1, r * 16 + 1, 14, 14);
      }
  },
});

/** Order matters: saves refer to patterns by index. Only ever append. */
export const FLOORS: readonly Pattern[] = [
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
  {
    name: 'Chiếu tatami', size: 1.8,
    draw(g) {
      const mat = (x: number, y: number, w: number, h: number) => {
        g.fillStyle = w > h ? '#cdc48f' : '#c6bd86';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(110,100,50,.16)';
        if (w > h) for (let i = y + 2; i < y + h; i += 4) g.fillRect(x, i, w, 1);
        else for (let i = x + 2; i < x + w; i += 4) g.fillRect(i, y, 1, h);
        g.fillStyle = '#4d5a3c';
        if (w > h) [y, y + h - 5].forEach((v) => g.fillRect(x, v, w, 5));
        else [x, x + w - 5].forEach((v) => g.fillRect(v, y, 5, h));
      };
      mat(0, 0, S / 2, S);
      mat(S / 2, 0, S / 2, S);
    },
  },
  {
    name: 'Gỗ xương cá', size: 0.9,
    draw(g) {
      fill(g, '#8a5f3b');
      const tones = ['#b98a5c', '#a97a4e', '#c4986a', '#b08153'];
      const n = 8;
      const h = S / n;
      for (let c = 0; c < 2; c++)
        for (let r = -5; r < n + 5; r++) {
          g.fillStyle = tones[(((r + 8) % n) * 3 + c) % 4]!;
          const [x, d] = c ? [S / 2, S / 2] : [0, -S / 2];
          const y = r * h + (c ? 0 : S / 2);
          g.beginPath();
          g.moveTo(x + 1, y + 2);
          g.lineTo(x + S / 2 - 1, y + d + 2);
          g.lineTo(x + S / 2 - 1, y + d + h - 1);
          g.lineTo(x + 1, y + h - 1);
          g.fill();
        }
    },
  },
  {
    name: 'Gạch men xanh', size: 0.5,
    draw(g) {
      fill(g, '#f3f1e8');
      for (const [x, y] of corners) {
        disc(g, x, y, 104, '#2f6ea8');
        disc(g, x, y, 84, '#f3f1e8');
        disc(g, x, y, 40, '#e2b13c');
      }
      g.save();
      g.translate(S / 2, S / 2);
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = '#2f6ea8';
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(34, -40, 0, -92);
        g.quadraticCurveTo(-34, -40, 0, 0);
        g.fill();
      }
      g.restore();
      disc(g, S / 2, S / 2, 14, '#e2b13c');
      grout(g, 'rgba(120,130,140,.6)');
    },
  },
  {
    name: 'Vòng tròn retro', size: 0.8,
    draw(g) {
      fill(g, '#e9c9a0');
      for (const [x, y] of [...corners, [S / 2, S / 2]] as const)
        for (const [r, c] of [[88, '#8c4a2b'], [68, '#e07b39'], [46, '#f0b84a'], [22, '#8c4a2b']] as const) disc(g, x, y, r, c);
    },
  },
  {
    name: 'Rẻ quạt Deco', size: 0.6,
    draw(g) {
      fill(g, '#1f2b33');
      for (let r = 3; r >= -1; r--)
        for (let c = -1; c <= 2; c++) {
          const x = c * (S / 2) + (((r + 4) % 2) * S) / 4;
          for (const [q, col] of [[62, '#c9a35a'], [57, '#1f2b33'], [44, '#c9a35a'], [40, '#1f2b33'], [24, '#c9a35a']] as const) disc(g, x + S / 4, r * (S / 4) + S / 4, q, col);
        }
    },
  },
  { name: 'Gỗ sơn trắng', size: 1.2, draw: (g) => planks(g, 17, ['#ece7dc', '#e4ddd0', '#f1ede4', '#e8e1d5'], '#bdb3a2') },
  {
    name: 'Gạch vỉa hè', size: 0.6,
    draw(g) {
      fill(g, '#8d8578');
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) {
          const [x, y] = [c * (S / 2), r * (S / 2)];
          g.fillStyle = (r + c) % 2 ? '#b98a76' : '#c3baa8';
          g.fillRect(x + 2, y + 2, S / 2 - 4, S / 2 - 4);
          for (let i = 0; i < 9; i++) disc(g, x + 24 + (i % 3) * 40, y + 24 + Math.floor(i / 3) * 40, 14, (r + c) % 2 ? '#a87866' : '#b0a694');
        }
      clouds(g, 31, 16, ['60,55,48', '240,232,215'], 0.12, 24, 60);
    },
  },
  {
    name: 'Gạch tàu đỏ', size: 0.6,
    draw(g) {
      fill(g, '#8a6a58');
      const tones = ['#b9603f', '#ad5638', '#c36b48', '#b45b3c'];
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) {
          g.fillStyle = tones[r * 2 + c]!;
          g.fillRect(c * (S / 2) + 3, r * (S / 2) + 3, S / 2 - 6, S / 2 - 6);
        }
      clouds(g, 33, 18, ['90,40,25', '235,170,130'], 0.14, 20, 60);
    },
  },
  {
    name: 'Gạch bông lá', size: 0.4,
    draw(g) {
      fill(g, '#ece6d2');
      for (const [x, y] of corners) {
        disc(g, x, y, 60, '#3f7a5c');
        disc(g, x, y, 44, '#ece6d2');
        disc(g, x, y, 24, '#d9a441');
      }
      g.save();
      g.translate(S / 2, S / 2);
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.fillStyle = i % 2 ? '#3f7a5c' : '#7fa56a';
        g.beginPath();
        g.moveTo(0, -12);
        g.quadraticCurveTo(26, -52, 0, i % 2 ? -108 : -84);
        g.quadraticCurveTo(-26, -52, 0, -12);
        g.fill();
      }
      g.restore();
      disc(g, S / 2, S / 2, 14, '#b8503a');
      grout(g, 'rgba(80,90,70,.5)');
    },
  },
  { name: 'Ván tro xám', size: 1.2, draw: (g) => planks(g, 23, ['#b6b0a6', '#a9a399', '#c1bbb1', '#aea89e'], '#7f7a72') },
  { name: 'Ván anh đào', size: 1.2, draw: (g) => planks(g, 29, ['#a95f3f', '#9c5436', '#b56b49', '#a35a3b'], '#6b3722') },
  { name: 'Ván thông sáng', size: 1.2, draw: (g) => planks(g, 37, ['#ecd5a8', '#e5cb9a', '#f1ddb5', '#e8d0a1'], '#c4a26c') },
  { name: 'Xương cá đậm', ...herringbone('#3a2416', ['#6b4630', '#7a5238', '#5f3d29', '#825a3f']) },
  { name: 'Xương cá xám', ...herringbone('#76726b', ['#b3aea4', '#a5a096', '#c0bbb1', '#aca79d']) },
  { name: 'Caro xanh lá', ...chess('#f1eddf', '#5d8a68', 'rgba(110,120,100,.6)') },
  { name: 'Caro hồng kem', ...chess('#faf0e6', '#e3a5a0', 'rgba(150,120,110,.5)') },
  { name: 'Caro đỏ đô', ...chess('#f0e4cf', '#7c2f35', 'rgba(110,80,70,.6)') },
  { name: 'Caro xanh dương', ...chess('#f2f0e6', '#4a75a5', 'rgba(100,115,135,.6)') },
  { name: 'Đá mài hồng', ...terrazzo('#f3d9d0', ['#c96a5a', '#fbf3ea', '#a8544c', '#e8b05a', '#8c9f94']) },
  { name: 'Đá mài đen', ...terrazzo('#33363a', ['#e9e4d8', '#c7a566', '#8f9698', '#b96b52', '#5d6468']) },
  { name: 'Đá mài xanh', ...terrazzo('#cfe0d8', ['#3f7f72', '#f6f3ea', '#dd9a5a', '#7fa99b', '#2f4f4a']) },
  { name: 'Lục giác trắng', ...hexes('#b9b4aa', (c, r) => ((c * 3 + r * 5) % 4 ? '#f5f3ec' : '#ebe8df')) },
  { name: 'Lục giác đen trắng', ...hexes('#c4bfb5', (c, r) => ((r % 5 === 0 && c % 2 === 0) ? '#2d2f33' : '#f3f0e8')) },
  { name: 'Lục giác sắc màu', ...hexes('#e9e2d4', (c, r) => ['#d98f78', '#e9c06a', '#7fa99b', '#f2ead9', '#5f8296'][(c * 2 + r * 3) % 5]!) },
  { name: 'Cẩm thạch trắng', ...marble('#f3f1ec', 41, ['190,190,195', '255,255,255'], 'rgba(130,130,140,.5)') },
  { name: 'Cẩm thạch xanh', ...marble('#2f5a4e', 43, ['20,50,42', '110,160,140'], 'rgba(225,235,220,.55)') },
  { name: 'Vảy cá ngọc', ...scales('#e6efe8', ['#4b9c92', '#62afa3', '#3c877f', '#79bfb2']) },
  { name: 'Vảy cá san hô', ...scales('#fbeee4', ['#e2917a', '#eba88f', '#d67f68', '#f0bda5']) },
  { name: 'Bông gió hồng', ...cement('#f8e9e0', '#c9727a', '#e6a9a2', '#8d9f7c') },
  { name: 'Bông gió vàng', ...cement('#f8f0da', '#d79a2f', '#6f8f86', '#b8503a') },
  { name: 'Mosaic biển', ...mosaic('#dfe9e6', 47, ['#2f7fa0', '#4a9db8', '#7cc0cc', '#a9d8da', '#236682', '#e9f1ec']) },
  { name: 'Mosaic hoàng hôn', ...mosaic('#f3e4d4', 53, ['#d96b4a', '#e8935a', '#f0bd6a', '#b84f48', '#f6dcae']) },
  {
    name: 'Sỏi trắng', size: 1,
    draw(g) {
      fill(g, '#8f877a');
      speckle(g, 59, 900, ['#d9d3c6', '#c4bdae', '#e8e3d8', '#aea697'], 5, 11);
    },
  },
  { name: 'Thảm len kem', ...carpet('#e9dfcd', 61, ['#f3ebdc', '#dccfb9', '#e4d8c3']) },
  { name: 'Thảm len rêu', ...carpet('#6d7d58', 67, ['#7c8d66', '#5f6f4c', '#8a9a74']) },
  { name: 'Thảm len hồng đất', ...carpet('#c98f80', 71, ['#d6a092', '#bb8071', '#cf9788']) },
  { name: 'Cỏ sân vườn', ...carpet('#5f8f45', 73, ['#74a556', '#4f7d39', '#86b565', '#67984b']) },
  {
    name: 'Đan rổ', size: 0.8,
    draw(g) {
      fill(g, '#6d5140');
      const tones = ['#c69372', '#b98465', '#d0a081'];
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          for (let i = 0; i < 2; i++) {
            g.fillStyle = tones[(r * 3 + c * 5 + i) % 3]!;
            const [x, y] = [c * 64, r * 64];
            if ((r + c) % 2) g.fillRect(x + 1, y + i * 32 + 1, 62, 30);
            else g.fillRect(x + i * 32 + 1, y + 1, 30, 62);
          }
    },
  },
];

export const floorCanvas = (index: number) => patternCanvas(FLOORS[index]!);
export const makeFloorArray = () => new PatternArray(FLOORS);
