// Draws the app icon (a little house on a warm background) and encodes it as PNG, no image library needed.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
  return out;
};

const colorAt = (x, y) => {
  if (Math.abs(x - 0.5) < 0.05 && y > 0.56 && y < 0.72) return [122, 74, 52]; // door
  if (Math.abs(x - 0.5) < 0.17 && y > 0.46 && y < 0.72) return [250, 240, 222]; // wall
  if (y > 0.27 && y <= 0.47 && Math.abs(x - 0.5) < (y - 0.27) * 1.25) return [201, 92, 62]; // roof
  return [242, 189, 110];
};

const png = (size) => {
  const SS = 3;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let s = 0; s < SS * SS; s++)
          sum += colorAt((x + ((s % SS) + 0.5) / SS) / size, (y + (Math.floor(s / SS) + 0.5) / SS) / size)[c];
        raw[y * (size * 3 + 1) + 1 + x * 3 + c] = Math.round(sum / (SS * SS));
      }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]])
  writeFileSync(`public/${name}.png`, png(size));
