import type { BrushId } from '../core/brush';
import type { ItemDef } from '../core/items';
import type { TimeOfDay } from '../core/save';
import { Music, loadPiano } from './music';

/** What a thing sounds like when it is put down. */
export type Stuff = 'wood' | 'soft' | 'metal' | 'ceramic' | 'paper' | 'leaf';

export function stuffOf(def: Pick<ItemDef, 'kind' | 'tags'>): Stuff {
  const has = (t: string) => def.tags?.includes(t) ?? false;
  if (def.kind === 'flat' || has('sofa') || has('bed')) return 'soft';
  if (has('book')) return 'paper';
  if (has('plant')) return 'leaf';
  if (has('tableware')) return 'ceramic';
  if (has('lamp')) return 'metal';
  return 'wood';
}

interface Bus {
  sfx: GainNode;
  music: GainNode;
}

/** Small synthesised sounds and the music: no files to download. Safari only allows audio after a tap, hence unlock(). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private bus: Bus | null = null;
  private noise: AudioBuffer | null = null;
  private rub: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private music: Music | null = null;
  private loading = false;
  private hidden = false;
  private quiet = false;
  private tune = true;
  private at: TimeOfDay = 'day';

  constructor(private readonly seed: number, private readonly folk: boolean) {}

  get muted(): boolean {
    return this.quiet;
  }

  set muted(v: boolean) {
    this.quiet = v;
    this.level(this.bus?.sfx, v ? 0 : 1);
  }

  get musicOn(): boolean {
    return this.tune;
  }

  set musicOn(v: boolean) {
    this.tune = v;
    this.level(this.bus?.music, v ? 1 : 0);
    if (v) this.playMusic();
    else this.music?.stop();
  }

  set time(t: TimeOfDay) {
    this.at = t;
    if (this.music) this.music.time = t;
  }

  /** Opening the audio device takes a while, so it is done before the first touch needs it. Silent until unlock(). */
  prepare(): void {
    if (!this.ctx && typeof AudioContext !== 'undefined') this.build((this.ctx = new AudioContext()));
  }

  unlock(): void {
    this.prepare();
    if (!this.ctx) return;
    // iPadOS reports "interrupted" after a call or app switch, not only "suspended".
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    this.playMusic(); // tries again if the piano could not be fetched
  }

  /** Browsers stop our frame loop in the background, so sound must be paused explicitly. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.ctx || !this.rub) return;
    if (hidden) {
      this.rub.gain.gain.cancelScheduledValues(0);
      this.rub.gain.gain.value = 0;
      this.music?.stop();
      void this.ctx.suspend().catch(() => {});
    } else {
      this.unlock();
    }
  }

  /** Continuous rubbing/rolling noise; `speed` in m/s, 0 = silent. */
  stroke(tool: BrushId, speed: number, press: number): void {
    if (!this.ctx || !this.rub) return;
    const v = Math.min(1, speed / 2.5);
    const t = this.ctx.currentTime;
    this.rub.filter.Q.value = tool === 'paint' ? 0.7 : tool === 'clean' ? 1.4 : 2.4;
    this.rub.filter.frequency.setTargetAtTime(tool === 'clean' ? 1100 + v * 1500 : tool === 'repair' ? 2300 + v * 1700 : 380 + v * 420, t, 0.04);
    this.rub.gain.gain.setTargetAtTime(v * (0.05 + 0.12 * press), t, 0.04);
  }

  /** Rising three-note chime for a finished surface. */
  chime(): void {
    [523.25, 659.25, 783.99].forEach((f, i) => this.note(f, i * 0.09, 0.6, 0.12));
  }

  /** The whole room is done. */
  fanfare(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.note(f, i * 0.11, 0.9, 0.11));
    [261.63, 392, 523.25].forEach((f) => this.note(f, 0.55, 1.6, 0.07));
  }

  /** A wish came true. */
  heart(): void {
    [659.25, 880, 1046.5, 1318.5].forEach((f, i) => this.note(f, i * 0.07, 0.45, 0.1));
  }

  tap(): void {
    this.note(320, 0, 0.08, 0.1);
  }

  /** Something lands in the bag. */
  pop(): void {
    this.note(190 + Math.random() * 60, 0, 0.12, 0.16);
    this.hiss(2600, 0, 0.07, 0.05);
  }

  /** A thing touches down. `size` 0..1: bigger is deeper and louder. */
  land(stuff: Stuff, size: number): void {
    const loud = 0.5 + size * 0.5;
    const low = 1 - size * 0.45;
    if (stuff === 'wood') {
      this.note(190 * low, 0, 0.16, 0.26 * loud);
      this.note(290 * low, 0.025, 0.09, 0.11 * loud);
      this.hiss(700, 0, 0.05, 0.1 * loud);
    } else if (stuff === 'soft') {
      this.note(95, 0, 0.14, 0.16 * loud);
      this.hiss(420, 0, 0.16, 0.16 * loud);
    } else if (stuff === 'metal') {
      this.note(740, 0, 0.35, 0.05);
      this.note(1870, 0, 0.22, 0.025);
      this.note(170, 0, 0.1, 0.12);
    } else if (stuff === 'ceramic') {
      const f = 1500 + Math.random() * 400;
      this.note(f, 0, 0.18, 0.07);
      this.note(f * 1.52, 0.03, 0.12, 0.035);
    } else if (stuff === 'paper') {
      this.hiss(1500, 0, 0.06, 0.12);
      this.note(240, 0.01, 0.06, 0.09);
    } else {
      this.note(140, 0, 0.12, 0.16 * loud);
      for (let i = 0; i < 3; i++) this.hiss(3200 + i * 500, 0.03 + i * 0.05, 0.07, 0.035);
    }
  }

  /** A floor square clicks into place. */
  click(): void {
    this.note(520 + Math.random() * 90, 0, 0.05, 0.1);
    this.note(180, 0.01, 0.08, 0.14);
  }

  /** Camera. */
  shutter(): void {
    this.hiss(3000, 0, 0.03, 0.2);
    this.hiss(1800, 0.09, 0.05, 0.16);
  }

  /** Lamps come on, or the curtain of evening falls. */
  dusk(): void {
    this.note(392, 0, 0.7, 0.06);
    this.note(587.33, 0.12, 0.9, 0.05);
  }

  refuse(): void {
    this.note(220, 0, 0.12, 0.08);
    this.note(175, 0.1, 0.16, 0.08);
  }

  private build(ctx: AudioContext): void {
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -14;
    master.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const sfx = ctx.createGain();
    const music = ctx.createGain();
    sfx.gain.value = this.quiet ? 0 : 1;
    music.gain.value = this.tune ? 1 : 0;
    sfx.connect(master);
    music.connect(master);
    this.bus = { sfx, music };

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(sfx);
    src.start();
    this.rub = { gain, filter };

    this.playMusic();
  }

  /** Fetches the piano the first time music is wanted. Without it the game is quiet, not broken. */
  private playMusic(): void {
    if (!this.ctx || !this.bus || !this.tune || this.hidden) return;
    if (this.music) return this.music.start();
    if (this.loading) return;
    this.loading = true;
    const { ctx, bus } = this;
    loadPiano(ctx).then((piano) => {
      this.music = new Music(ctx, bus.music, piano, this.seed, this.folk);
      this.music.time = this.at;
      this.playMusic();
    }).catch(() => {}).finally(() => (this.loading = false));
  }

  private level(node: GainNode | undefined, v: number): void {
    if (this.ctx && node) node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /** A short burst of filtered noise. */
  private hiss(freq: number, delay: number, length: number, volume: number): void {
    if (this.ctx?.state !== 'running' || !this.bus || this.quiet) return; // else it would wait and sound later
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(f).connect(g).connect(this.bus.sfx);
    src.start(t, Math.random() * 0.8);
    src.stop(t + length);
  }

  private note(freq: number, delay: number, length: number, volume: number): void {
    if (this.ctx?.state !== 'running' || !this.bus || this.quiet) return; // else it would wait and sound later
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.bus.sfx);
    o.start(t);
    o.stop(t + length);
  }
}
