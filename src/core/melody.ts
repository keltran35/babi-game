import { mulberry32 } from './random';

/** warm: soft seventh chords. viet: a pentatonic mode over open fifths. */
export type Scale = 'warm' | 'viet';
export type Voice = 'lead' | 'chord' | 'bass';
export interface Note {
  voice: Voice;
  /** Beats from the start of the bar. */
  at: number;
  /** In beats. */
  length: number;
  /** MIDI number; 69 = 440 Hz. */
  pitch: number;
  /** 0..1 */
  volume: number;
}

export const BEATS = 4;
/** Bars of tune, then of rest with only ambience: endless music tires the ear. */
export const PLAY_BARS = 24;
export const REST_BARS = 4;

const LEAD: Record<Scale, readonly number[]> = {
  warm: [67, 69, 72, 74, 76, 79, 81],
  viet: [67, 69, 72, 74, 77, 79, 81, 84], // sol la đô rê fa
};
/** Bass note and the notes above it, per bar of a four-bar round. */
const ROUNDS: Record<Scale, readonly (readonly [number, readonly number[]])[][]> = {
  warm: [
    [[48, [55, 59, 64]], [45, [55, 60, 64]], [41, [57, 60, 64]], [43, [57, 59, 64]]],
    [[41, [57, 60, 64]], [43, [55, 59, 62]], [40, [55, 59, 62]], [45, [55, 60, 64]]],
  ],
  viet: [
    [[48, [55, 60]], [41, [57, 60]], [43, [55, 62]], [48, [55, 60]]],
    [[45, [57, 64]], [43, [55, 62]], [41, [57, 65]], [43, [55, 62]]],
  ],
};

export const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Notes of bar `n`: the same for the same seed. The tune answers itself every two bars, so it sounds composed. */
export function bar(n: number, seed: number, scale: Scale): Note[] {
  const inCycle = n % (PLAY_BARS + REST_BARS);
  if (inCycle >= PLAY_BARS) return [];
  const section = Math.floor(n / 8);
  const round = ROUNDS[scale][section % 2]!;
  const [bass, chord] = round[n % 4]!;
  const notes: Note[] = [{ voice: 'bass', at: 0, length: 3.6, pitch: bass, volume: 0.5 }];
  chord.forEach((pitch, i) => notes.push({ voice: 'chord', at: scale === 'viet' ? i * 0.5 : i * 0.06, length: 3.4, pitch, volume: 0.32 }));

  // Bars 0 and 2 of a phrase share their rhythm and shape; bars 1 and 3 answer them.
  const half = n % 2;
  const rnd = mulberry32(seed * 31 + section * 977 + half * 57 + 1);
  const vary = mulberry32(seed * 17 + n * 131 + 5);
  const lead = LEAD[scale];
  let step = 2 + Math.floor(rnd() * 3);
  for (let at = half ? 0.5 : 0; at < BEATS - 0.25; ) {
    const length = [0.5, 1, 1, 1.5, 2][Math.floor(rnd() * 5)]!;
    const rest = rnd() < 0.26;
    step = Math.min(lead.length - 1, Math.max(0, step + Math.floor(rnd() * 5) - 2));
    const shift = n % 4 === 2 && vary() < 0.4 ? 1 : 0;
    if (!rest) notes.push({ voice: 'lead', at, length: Math.min(length + 0.4, BEATS - at + 0.5), pitch: lead[Math.min(lead.length - 1, step + shift)]!, volume: 0.45 + vary() * 0.25 });
    at += length;
  }
  return notes;
}
