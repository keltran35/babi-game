// Turns the soft upright-piano recordings of VSCO 2 Community Edition (CC0) into the small notes the game plays:
//   node scripts/make-piano.mjs <folder with Player_dyn1_rr1_*.wav>      (needs ffmpeg)
// Each note is trimmed, softened like felt, given its room echo here rather than on the player's device, and levelled.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 44100;
const SECONDS = 5;
const from = process.argv[2];
const to = join(import.meta.dirname, '../src/audio/piano');
mkdirSync(to, { recursive: true });

let seed = 7;
// The same generator as src/core/random.ts: a short cycle here would be heard as a flutter in the echo.
const rnd = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
};
const echo = [0, 1].map(() => {
  let low = 0;
  return Float32Array.from({ length: RATE * 2 }, (_, i) => (low += (rnd() - low) * 0.22) * Math.exp((-3.2 * i) / RATE) * Math.min(1, i / 900));
});

/** Radix-2 FFT in place. */
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inverse ? 2 : -2) * Math.PI) / len;
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const j = i + len / 2;
        const x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}
function convolve(a, b) {
  const n = 2 ** Math.ceil(Math.log2(a.length + b.length));
  const [ar, ai, br, bi] = [0, 0, 0, 0].map(() => new Float64Array(n));
  ar.set(a); br.set(b);
  fft(ar, ai); fft(br, bi);
  for (let i = 0; i < n; i++) [ar[i], ai[i]] = [ar[i] * br[i] - ai[i] * bi[i], ar[i] * bi[i] + ai[i] * br[i]];
  fft(ar, ai, true);
  return ar.map((v) => v / n);
}
const rms = (d, a, b) => Math.sqrt(d.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a));

for (let k = 8; k <= 30; k += 2) {
  const pitch = 21 + k * 2;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(from, `Player_dyn1_rr1_${String(k).padStart(3, '0')}.wav`), '-af', 'lowpass=f=3800:p=1,highpass=f=30', '-f', 'f32le', '-ac', '2', '-ar', RATE, '-'], { maxBuffer: 1e9 });
  const both = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  let ch = [0, 1].map((c) => Float32Array.from({ length: both.length / 2 }, (_, i) => both[i * 2 + c]));
  const peak = Math.max(...[0, 1].map((c) => ch[c].reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const start = Math.max(0, ch[0].findIndex((v, i) => Math.max(Math.abs(v), Math.abs(ch[1][i])) > peak * 0.06) - 200);
  const n = RATE * SECONDS;
  ch = ch.map((d) => { const o = new Float32Array(n); o.set(d.subarray(start, start + n)); return o; });
  const wet = ch.map((d, c) => convolve(d, echo[c]).subarray(0, n));
  const level = 0.3 * (rms(ch[0], 0, n) / rms(wet[0], 0, n));
  const out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) for (const c of [0, 1]) out[i * 2 + c] = (ch[c][i] + wet[c][i] * level) * Math.min(1, i / 80, ((n - i) / (RATE * 1.2)));
  // Low notes carry more energy for the same loudness.
  const gain = (0.1 * 2 ** ((57 - pitch) / 60)) / rms(out, 0, RATE);
  const top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * gain;
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(gain, (gain * 0.9) / top);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', RATE, '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', join(to, `${pitch}.mp3`)], { input: Buffer.from(out.buffer) });
  console.log(pitch, 'peak', Math.min(0.9, top).toFixed(2));
}
