import { mulberry32 } from './random';

/** Steady background sounds: something even to rest the ears on. */
export const AMBIENCES = { off: 'Không', rain: 'Mưa', waves: 'Sóng biển', white: 'Ồn trắng', brown: 'Ồn nâu' } as const;
export type Ambience = keyof typeof AMBIENCES;

const SECONDS = 16;
const SEAM = 0.5;
const LOUDNESS = 0.07;
/** Samples between pauses: well under a frame of work even on a slow phone. */
const PIECE = 16384;

/**
 * One loop of sound. End and beginning are blended, so nobody hears it come round.
 * It pauses every so often, because making all of it at once would freeze the game.
 */
export function* makeAmbience(kind: Exclude<Ambience, 'off'>, rate: number): Generator<void, Float32Array<ArrayBuffer>> {
  const rnd = mulberry32(Object.keys(AMBIENCES).indexOf(kind) + 10);
  const n = Math.floor(rate * SECONDS);
  const seam = Math.floor(rate * SEAM);
  const raw = new Float32Array(n + seam);
  /** How much of each new sample a simple filter at `hz` lets in. */
  const at = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  const [soft, low, rumble] = [at(kind === 'white' ? 6000 : 4500), at(500), at(30)];
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const w = rnd() * 2 - 1;
    a += (w - a) * soft;
    b += (a - b) * low;
    c += (b - c) * rumble;
    // Without the rumble: small speakers only rattle with it.
    raw[i] = kind === 'white' ? a : kind === 'rain' ? a - b * 0.6 : kind === 'waves' ? b * 1.6 + a * 0.12 : b - c;
    if (i % PIECE === 0) yield;
  }
  if (kind === 'rain')
    for (let k = 0; k < SECONDS * 26; k++) {
      // Drops on a roof: very short, each its own pitch.
      const from = seam + Math.floor(rnd() * (n - rate * 0.06));
      const step = (2 * Math.PI * (900 + rnd() * 2200)) / rate;
      const loud = 0.12 + rnd() * 0.22;
      const fade = rate * (0.003 + rnd() * 0.006);
      for (let i = 0; i < fade * 6; i++) raw[from + i]! += Math.sin(i * step) * loud * Math.min(1, i / 20) * Math.exp(-i / fade);
      if (k % 64 === 0) yield;
    }
  const out = raw.slice(0, n);
  for (let i = 0; i < seam; i++) {
    const t = (i / seam) * (Math.PI / 2);
    out[i] = raw[i]! * Math.sin(t) + raw[n + i]! * Math.cos(t);
  }
  let power = 0;
  for (let i = 0; i < n; i++) {
    if (kind === 'waves') out[i]! *= 0.3 + 0.7 * Math.sin((Math.PI * 2 * i) / n) ** 2; // two long waves
    power += out[i]! ** 2;
    if (i % PIECE === 0) yield;
  }
  const gain = LOUDNESS / Math.sqrt(power / n);
  for (let i = 0; i < n; i++) out[i] = Math.max(-0.85, Math.min(0.85, out[i]! * gain));
  return out;
}
