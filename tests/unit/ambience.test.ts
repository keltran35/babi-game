import { describe, expect, it } from 'vitest';
import { stuffOf } from '../../src/audio/sfx';
import { Music } from '../../src/audio/music';
import catalog from '../../src/content/catalog.json';
import type { ItemDef } from '../../src/core/items';
import { BEATS, PLAY_BARS, REST_BARS, bar, hz } from '../../src/core/melody';
import { Particles } from '../../src/render/particles';
import * as THREE from 'three';

const defs = catalog as ItemDef[];

describe('music', () => {
  it('silences what was queued when it stops, so tunes never overlap', () => {
    const cut: string[] = [];
    const node = (name = ''): object => ({ connect: (to: object) => to, disconnect: () => cut.push(name), start() {}, stop() {}, frequency: param, gain: param });
    const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    const ctx = { currentTime: 0, createOscillator: () => node(), createGain: () => node('gain') } as unknown as BaseAudioContext;
    const music = new Music(ctx, node() as AudioNode, 1, 'warm');
    music.fill(5);
    music.stop();
    expect(cut).toEqual(['gain']);
  });

  it('is the same for the same room and differs between rooms', () => {
    expect(bar(5, 7, 'warm')).toEqual(bar(5, 7, 'warm'));
    const tune = (seed: number) => Array.from({ length: 8 }, (_, n) => bar(n, seed, 'warm'));
    expect(tune(1)).not.toEqual(tune(2));
  });

  it('keeps every note inside its bar, audible and in range', () => {
    for (const scale of ['warm', 'viet'] as const)
      for (let seed = 0; seed < 40; seed++)
        for (let n = 0; n < PLAY_BARS; n++)
          for (const note of bar(n, seed, scale)) {
            expect(note.at).toBeGreaterThanOrEqual(0);
            expect(note.at).toBeLessThan(BEATS);
            expect(note.length).toBeGreaterThan(0);
            expect(note.volume).toBeGreaterThan(0);
            expect(note.volume).toBeLessThanOrEqual(1);
            expect(hz(note.pitch)).toBeGreaterThan(75);
            expect(hz(note.pitch)).toBeLessThan(1200);
          }
  });

  it('plays only the five notes of the Vietnamese scale in the tune', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => bar(i % PLAY_BARS, i, 'viet')).flat().filter((x) => x.voice === 'lead').map((x) => x.pitch % 12));
    expect([...used].sort((a, b) => a - b)).toEqual([0, 2, 5, 7, 9]);
  });

  it('rests now and then', () => {
    for (let i = 0; i < REST_BARS; i++) expect(bar(PLAY_BARS + i, 3, 'warm')).toEqual([]);
    expect(bar(PLAY_BARS + REST_BARS, 3, 'warm').length).toBeGreaterThan(0);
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
