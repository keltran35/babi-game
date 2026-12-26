export type Voice = 'melody' | 'left';
export interface Note {
  voice: Voice;
  /** Beats from the start of the bar. */
  at: number;
  /** In beats; the pedal holds the left hand until the harmony changes. */
  length: number;
  /** MIDI number; 69 = 440 Hz. */
  pitch: number;
  /** 0..1 */
  volume: number;
}
export interface Bar {
  beats: number;
  /** By day; evenings are played slower. */
  bpm: number;
  notes: Note[];
}
export interface Piece {
  name: string;
  beats: number;
  bpm: number;
  /** One chord and one line of tune ("note:beats", r = rest) per bar. */
  bars: readonly (readonly [chord: string, tune: string])[];
}

/** Written for this game. Four-bar questions and answers; long notes always belong to the chord under them. */
export const PIECES: readonly Piece[] = [
  {
    name: 'Hiên nhà buổi chiều', beats: 4, bpm: 70,
    bars: [
      ['F', 'A4:1.5 C5:.5 E5:2'], ['G', 'D5:1.5 B4:.5 G4:2'], ['Em', 'G4:1 B4:1 D5:1.5 E5:.5'], ['Am', 'C5:3 r:1'],
      ['Dm', 'A4:1 D5:1 F5:1.5 E5:.5'], ['G', 'D5:2 B4:1 A4:1'], ['C', 'G4:1 C5:1 E5:1 D5:1'], ['C', 'C5:3 r:1'],
      ['F', 'C5:1 F5:1 A5:1.5 G5:.5'], ['G', 'G5:1.5 D5:.5 D5:2'], ['Em', 'E5:1 G5:1 B5:1 G5:1'], ['Am', 'A5:2 E5:2'],
      ['Dm', 'F5:1.5 E5:.5 D5:1 A4:1'], ['G', 'B4:1 D5:1 F5:1 D5:1'], ['C', 'E5:3 D5:1'], ['C', 'C5:3 r:1'],
    ],
  },
  {
    name: 'Mưa trên mái tôn', beats: 3, bpm: 88,
    bars: [
      ['Am', 'E5:2 C5:1'], ['Em', 'B4:2 G4:1'], ['F', 'A4:1 C5:1 E5:1'], ['C', 'G5:2 E5:1'],
      ['Dm', 'F5:2 D5:1'], ['Am', 'E5:2 C5:1'], ['F', 'A4:1 C5:1 A4:1'], ['G', 'B4:3'],
      ['Am', 'E5:2 C5:1'], ['Em', 'B4:1 E5:1 G5:1'], ['F', 'A5:2 G5:1'], ['C', 'G5:2 E5:1'],
      ['Dm', 'F5:1 E5:1 D5:1'], ['G', 'B4:1 D5:1 G4:1'], ['Am', 'A4:3'], ['Am', 'r:3'],
    ],
  },
  {
    name: 'Nắng sân thượng', beats: 4, bpm: 66,
    bars: [
      ['G', 'B4:1 D5:1 G5:2'], ['D', 'F#5:1.5 E5:.5 D5:2'], ['Em', 'G4:1 B4:1 E5:2'], ['Bm', 'D5:1.5 B4:.5 F#4:2'],
      ['C', 'E4:1 G4:1 C5:1.5 B4:.5'], ['G', 'D5:2 B4:2'], ['Am', 'C5:1 E5:1 A5:1 G5:1'], ['D', 'F#5:2 A4:1 r:1'],
      ['C', 'G5:1.5 E5:.5 C5:2'], ['D', 'A5:1.5 F#5:.5 D5:2'], ['Bm', 'F#5:1 D5:1 B4:2'], ['Em', 'G5:2 E5:1 B4:1'],
      ['C', 'C5:1 E5:1 G5:1 E5:1'], ['D', 'D5:1 F#5:1 A4:2'], ['G', 'B4:3 A4:1'], ['G', 'G4:3 r:1'],
    ],
  },
  {
    // The tune keeps to five notes, like a lullaby from the delta.
    name: 'Bến sông', beats: 4, bpm: 64,
    bars: [
      ['F', 'C5:1.5 D5:.5 F5:2'], ['Dm', 'A5:1.5 G5:.5 F5:2'], ['Bb', 'D5:1 F5:1 G5:1 F5:1'], ['C', 'G5:3 r:1'],
      ['F', 'A5:1.5 G5:.5 F5:1 D5:1'], ['Dm', 'F5:1 D5:1 A4:2'], ['Gm', 'D5:1.5 C5:.5 G4:2'], ['F', 'A4:1.5 G4:.5 F4:2'],
      ['Bb', 'F5:1 D5:1 F5:1 G5:1'], ['C', 'G5:2 C5:2'], ['Am', 'A5:1.5 G5:.5 C5:2'], ['Dm', 'D5:1 F5:1 A4:2'],
      ['Bb', 'D5:1.5 F5:.5 D5:1 C5:1'], ['C', 'C5:1 D5:1 G4:2'], ['F', 'A4:1 C5:1 A4:1 G4:1'], ['F', 'F4:3 r:1'],
    ],
  },
];
/** The piece Vietnamese rooms open with. */
const RIVER = 3;

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const name = (s: string) => STEP[s[0]!]! + (s.includes('#') ? 1 : s.includes('b') ? -1 : 0);

export const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Root in the bass, then fifth, octave and tenth: open, so it never muddies or rubs against the tune. */
export function chordTones(chord: string): { root: number; fifth: number; octave: number; tenth: number } {
  let root = 36 + name(chord);
  if (root > 45) root -= 12; // above a low A, step down
  if (root < 38) root += 12;
  return { root, fifth: root + 7, octave: root + 12, tenth: root + (chord.endsWith('m') ? 15 : 16) };
}

function left(chord: string, beats: number, full: boolean): Note[] {
  const { root, fifth, octave, tenth } = chordTones(chord);
  const hold = (at: number, pitch: number, volume: number): Note => ({ voice: 'left', at, length: beats - at, pitch, volume });
  if (beats === 3) return [hold(0, root, 0.42), hold(1, fifth, 0.24), hold(1, tenth, 0.26), ...(full ? [hold(2, octave, 0.22)] : [])];
  const walk = [hold(0, root, 0.42), hold(0.5, fifth, 0.26), hold(1, octave, 0.26), hold(1.5, tenth, 0.3)];
  return full ? [...walk, hold(2.5, fifth, 0.2), hold(3, octave, 0.22)] : walk;
}

function tune(line: string, chord: string, beats: number, place: number, full: boolean): Note[] {
  const out: Note[] = [];
  const { root } = chordTones(chord);
  const tones = [0, 7, chord.endsWith('m') ? 3 : 4].map((t) => (root + t) % 12);
  // Every four-bar phrase swells towards its third bar and settles.
  const swell = [0, 0.06, 0.1, -0.02][place % 4]!;
  let at = 0;
  for (const word of line.split(' ')) {
    const [key, beatsText] = word.split(':') as [string, string];
    const length = Number(beatsText);
    if (key !== 'r') {
      const pitch = name(key) + 12 * (Number(key.at(-1)) + 1);
      out.push({ voice: 'melody', at, length, pitch, volume: 0.56 + swell + (at === 0 ? 0.05 : 0) });
      if (full && length >= 2) {
        // Second time round, long notes gain the nearest chord note at least a third below.
        const under = [3, 4, 5, 6, 7, 8, 9].map((d) => pitch - d).find((p) => tones.includes(p % 12));
        if (under !== undefined && under > 57) out.push({ voice: 'melody', at, length: Math.min(length, beats - at), pitch: under, volume: 0.32 });
      }
    }
    at += length;
  }
  return out;
}

const INTRO = 2;
const REST = 3;
/** Bars of one piece as played: a short opening, twice through, and a pause. */
export const played = (p: Piece) => INTRO + p.bars.length * 2 + REST;

/** Bar `n` of the evening's programme; each room starts with a different piece, Vietnamese ones with the river song. */
export function bar(n: number, seed: number, folk: boolean): Bar {
  let i = folk ? RIVER : seed % PIECES.length;
  while (n >= played(PIECES[i]!)) {
    n -= played(PIECES[i]!);
    i = (i + 1) % PIECES.length;
  }
  const piece = PIECES[i]!;
  const { beats, bpm } = piece;
  if (n < INTRO) return { beats, bpm, notes: left(piece.bars[n * 2]![0], beats, false) };
  const k = n - INTRO;
  if (k >= piece.bars.length * 2) return { beats, bpm, notes: [] };
  const second = k >= piece.bars.length;
  const place = k % piece.bars.length;
  const [chord, line] = piece.bars[place]!;
  // Slows down into the last cadence.
  const ease = second && place >= piece.bars.length - 2 ? 0.86 : 1;
  const last = place === piece.bars.length - 1;
  return { beats, bpm: bpm * ease, notes: [...left(chord, beats, second && !last), ...tune(line, chord, beats, place, second)] };
}
