import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stuffOf } from '../../src/audio/sfx';
import { Music } from '../../src/audio/music';
import catalog from '../../src/content/catalog.json';
import type { ItemDef } from '../../src/core/items';
import { PIECES, bar, chordTones, played, type Note } from '../../src/core/melody';
import { AMBIENCES, makeAmbience, type Ambience } from '../../src/core/ambience';
import { Particles } from '../../src/render/particles';
import * as THREE from 'three';

const defs = catalog as ItemDef[];
const pitchOf = (key: string) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[key[0]!]! + (key.includes('#') ? 1 : 0) + 12 * (Number(key.at(-1)) + 1);

const gap = (a: Note, b: Note) => Math.abs(a.pitch - b.pitch);
const overlap = (a: Note, b: Note) => Math.min(a.at + a.length, b.at + b.length) - Math.max(a.at, b.at);

describe('steady sounds', () => {
  const RATE = 24000;
  const kinds = Object.keys(AMBIENCES).filter((k) => k !== 'off') as Exclude<Ambience, 'off'>[];
  it.each(kinds)('%s is even, loops without a click and is made in short pieces', (kind) => {
    const making = makeAmbience(kind, RATE);
    let longest = 0;
    let step;
    let pieces = 0;
    do {
      const t = performance.now();
      step = making.next();
      longest = Math.max(longest, performance.now() - t);
      pieces++;
    } while (!step.done);
    const s = step.value;
    expect(pieces).toBeGreaterThan(40);
    expect(longest).toBeLessThan(60); // a few ms; room for a busy machine
    const rms = (from: number, to: number) => Math.sqrt(s.subarray(from, to).reduce((n, v) => n + v * v, 0) / (to - from));
    expect(rms(0, s.length)).toBeCloseTo(0.07, 2);
    expect(s.every((v) => Math.abs(v) <= 0.85)).toBe(true);
    let steps = 0;
    for (let i = 1; i < s.length; i++) steps = Math.max(steps, Math.abs(s[i]! - s[i - 1]!));
    expect(Math.abs(s[0]! - s.at(-1)!)).toBeLessThanOrEqual(steps); // the seam is like any other place
    // Nothing sudden: no second is much louder than the next, apart from the waves, which swell.
    const seconds = Array.from({ length: 16 }, (_, i) => rms(i * RATE, (i + 1) * RATE));
    for (let i = 0; i < 16; i++) expect(seconds[i]! / seconds[(i + 1) % 16]!).toBeLessThan(kind === 'waves' ? 2.6 : 1.35);
  });
});

describe('music', () => {
  it('has pieces whose bars are full and whose tunes fit a singing voice', () => {
    for (const p of PIECES) {
      expect(p.bars.length, p.name).toBe(16);
      for (const [chord, line] of p.bars) {
        expect(line.split(' ').reduce((sum, w) => sum + Number(w.split(':')[1]), 0), `${p.name} ${line}`).toBe(p.beats);
        expect(chord).toMatch(/^[A-G]b?m?$/);
      }
      const tune = p.bars.flatMap(([, line]) => line.split(' ')).filter((w) => !w.startsWith('r')).map((w) => pitchOf(w.split(':')[0]!));
      for (const [k, pitch] of tune.entries()) {
        expect(pitch).toBeGreaterThanOrEqual(64);
        expect(pitch).toBeLessThanOrEqual(83);
        if (k) expect(Math.abs(pitch - tune[k - 1]!), `${p.name} note ${k}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it('never lets long notes clash', () => {
    for (let first = 0; first < PIECES.length; first++)
      for (let n = 0; n < played(PIECES[first]!); n++) {
        const { notes } = bar(n, first, false);
        for (const a of notes)
          for (const b of notes) {
            if (a.pitch <= b.pitch || overlap(a, b) < 1) continue;
            // A semitone, or its octave, is what sounds "wrong".
            expect([1, 13, 25, 37], `${PIECES[first]!.name} bar ${n}: ${a.pitch} over ${b.pitch}`).not.toContain(gap(a, b));
          }
      }
  });

  it('rests every long tune note on the chord beneath it', () => {
    for (const p of PIECES)
      for (const [chord, line] of p.bars) {
        const { root } = chordTones(chord);
        const third = chord.endsWith('m') ? 3 : 4;
        for (const w of line.split(' ')) {
          const [key, beats] = w.split(':');
          if (key === 'r' || Number(beats) < 2) continue;
          expect([0, third, 7, third === 4 ? 11 : 10], `${p.name}: ${w} over ${chord}`).toContain((pitchOf(key!) - root + 120) % 12);
        }
      }
  });

  it('starts Vietnamese rooms with the five-note song, and goes round for ever', () => {
    const river = PIECES[3]!;
    const notes = river.bars.flatMap(([, line]) => line.split(' ')).filter((w) => !w.startsWith('r')).map((w) => pitchOf(w.split(':')[0]!) % 12);
    expect([...new Set(notes)].sort((a, b) => a - b)).toEqual([0, 2, 5, 7, 9]);
    expect(bar(0, 5, true)).toEqual(bar(0, 3, false));
    const round = PIECES.reduce((sum, p) => sum + played(p), 0);
    expect(bar(round * 3 + 7, 2, false)).toEqual(bar(7, 2, false));
  });

  it('silences what was queued when it stops, so tunes never overlap', () => {
    const cut: string[] = [];
    const param = { value: 1, setValueAtTime() {}, setTargetAtTime() {} };
    const node = (name = ''): object => ({ connect: (to: object) => to, disconnect: () => cut.push(name), start() {}, stop() {}, playbackRate: param, gain: param });
    const ctx = { currentTime: 0, createBufferSource: () => node(), createGain: () => node('gain') } as unknown as BaseAudioContext;
    const music = new Music(ctx, node() as AudioNode, new Map([[60, {} as AudioBuffer]]), 1, false);
    music.fill(5);
    music.stop();
    expect(cut).toEqual(['gain']);
  });

  it('has a recording near every note', () => {
    const recorded = readdirSync('src/audio/piano').map((f) => parseInt(f));
    for (let first = 0; first < PIECES.length; first++)
      for (let n = 0; n < played(PIECES[first]!); n++) for (const x of bar(n, first, false).notes) expect(Math.min(...recorded.map((r) => Math.abs(r - x.pitch)))).toBeLessThanOrEqual(2);
  });
});

describe('landing sounds', () => {
  it('suit the thing that lands', () => {
    const of = (id: string) => stuffOf(defs.find((d) => d.id === id)!);
    expect(of('rug')).toBe('soft');
    expect(of('desk')).toBe('wood');
    expect(of('lamp')).toBe('metal');
    // Tags are free text: every one that chooses a sound must exist.
    for (const tag of ['sofa', 'bed', 'book', 'plant', 'tableware', 'lamp']) expect(defs.some((d) => d.tags?.includes(tag)), tag).toBe(true);
  });
});

describe('particles', () => {
  it('die out, so the room can stop drawing, and never overflow', () => {
    const p = new Particles();
    for (let i = 0; i < 20; i++) p.emit(new THREE.Vector3(0, 1, 0), { count: 60, colors: ['#ffffff'], shape: 'chip', size: 0.1, life: 1, speed: 1, gravity: 3 });
    expect(p.points.visible).toBe(true);
    let t = 0;
    while (p.update(0.05, 400)) {
      const { count } = p.points.geometry.drawRange;
      const pos = p.points.geometry.getAttribute('position').array as Float32Array;
      expect(pos.subarray(0, count * 3).every(Number.isFinite)).toBe(true);
      t += 0.05;
      expect(t).toBeLessThan(3);
    }
    expect(p.points.visible).toBe(false);
  });
});
