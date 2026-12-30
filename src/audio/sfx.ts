import type { BrushId } from '../core/brush';
import type { ItemDef } from '../core/items';
import { makeAmbience, type Ambience } from '../core/ambience';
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

/** Kinds of sound the player can set apart: what soothes one person hurts another. */
export const VOICES = { music: 'Nhạc', brush: 'Tiếng cọ', things: 'Tiếng đồ vật', signals: 'Tiếng báo', ambience: 'Tiếng nền' } as const;
export type Voice = keyof typeof VOICES;

/** `sfx` carries every voice but the music, so one switch silences them all. */
type Bus = Record<Voice | 'sfx', GainNode>;

const AMBIENCE_RATE = 24000; // nothing in it reaches higher than this can hold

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
  private readonly volume: Record<Voice, number> = { music: 1, brush: 1, things: 1, signals: 1, ambience: 1 };
  private steady: Ambience = 'off';
  private bed: { kind: Ambience; stop(): void } | null = null;

  constructor(private readonly seed: number, private readonly folk: boolean) {}

  get muted(): boolean {
    return this.quiet;
  }

  set muted(v: boolean) {
    this.quiet = v;
    this.level(this.bus?.sfx, v ? 0 : 1);
    this.layBed();
  }

  get ambience(): Ambience {
    return this.steady;
  }

  set ambience(v: Ambience) {
    this.steady = v;
    this.layBed();
  }

  volumeOf(voice: Voice): number {
    return this.volume[voice];
  }

  setVolume(voice: Voice, v: number): void {
    this.volume[voice] = v;
    this.level(this.bus?.[voice], voice === 'music' && !this.tune ? 0 : v);
    if (voice === 'ambience') this.layBed();
  }

  get musicOn(): boolean {
    return this.tune;
  }

  set musicOn(v: boolean) {
    this.tune = v;
    this.level(this.bus?.music, v ? this.volume.music : 0);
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
    this.layBed();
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

  /** Something to judge a volume by. Music and the steady sound are heard anyway. */
  sample(voice: Voice): void {
    if (voice === 'brush') this.hiss(900, 0, 0.45, 0.14, 'brush');
    if (voice === 'things') this.click();
    if (voice === 'signals') this.chime();
  }

  tap(): void {
    this.note(320, 0, 0.08, 0.1);
  }

  /** Something lands in the bag. */
  pop(): void {
    this.note(190 + Math.random() * 60, 0, 0.12, 0.16, 'things');
    this.hiss(2600, 0, 0.07, 0.05);
  }

  /** A thing touches down. `size` 0..1: bigger is deeper and louder. */
  land(stuff: Stuff, size: number): void {
    const loud = 0.5 + size * 0.5;
    const low = 1 - size * 0.45;
    if (stuff === 'wood') {
      this.note(190 * low, 0, 0.16, 0.26 * loud, 'things');
      this.note(290 * low, 0.025, 0.09, 0.11 * loud, 'things');
      this.hiss(700, 0, 0.05, 0.1 * loud);
    } else if (stuff === 'soft') {
      this.note(95, 0, 0.14, 0.16 * loud, 'things');
      this.hiss(420, 0, 0.16, 0.16 * loud);
    } else if (stuff === 'metal') {
      this.note(740, 0, 0.35, 0.05, 'things');
      this.note(1870, 0, 0.22, 0.025, 'things');
      this.note(170, 0, 0.1, 0.12, 'things');
    } else if (stuff === 'ceramic') {
      const f = 1500 + Math.random() * 400;
      this.note(f, 0, 0.18, 0.07, 'things');
      this.note(f * 1.52, 0.03, 0.12, 0.035, 'things');
    } else if (stuff === 'paper') {
      this.hiss(1500, 0, 0.06, 0.12);
      this.note(240, 0.01, 0.06, 0.09, 'things');
    } else {
      this.note(140, 0, 0.12, 0.16 * loud, 'things');
      for (let i = 0; i < 3; i++) this.hiss(3200 + i * 500, 0.03 + i * 0.05, 0.07, 0.035);
    }
  }

  /** A floor square clicks into place. */
  click(): void {
    this.note(520 + Math.random() * 90, 0, 0.05, 0.1, 'things');
    this.note(180, 0.01, 0.08, 0.14, 'things');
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

    const gain = (value: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to);
      return g;
    };
    const { volume } = this;
    const sfx = gain(this.quiet ? 0 : 1, master);
    this.bus = {
      sfx, music: gain(this.tune ? volume.music : 0, master),
      brush: gain(volume.brush, sfx), things: gain(volume.things, sfx), signals: gain(volume.signals, sfx), ambience: gain(volume.ambience, sfx),
    };

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const rub = gain(0, this.bus.brush);
    src.connect(filter).connect(rub);
    src.start();
    this.rub = { gain: rub, filter };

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

  /** Starts, changes or ends the steady sound. It is made here, a little at a time, and fades both ways. */
  private layBed(): void {
    if (!this.ctx || !this.bus) return;
    const kind = this.quiet || !this.volume.ambience ? 'off' : this.steady;
    if (kind === (this.bed?.kind ?? 'off')) return;
    this.bed?.stop();
    this.bed = null;
    if (kind === 'off') return;
    const { ctx, bus } = this;
    const making = makeAmbience(kind, AMBIENCE_RATE);
    let timer = 0;
    let playing: { src: AudioBufferSourceNode; fade: GainNode } | null = null;
    const work = () => {
      const until = performance.now() + 4;
      let step = making.next();
      while (!step.done && performance.now() < until) step = making.next();
      if (!step.done) {
        timer = window.setTimeout(work, 8);
        return;
      }
      const buffer = ctx.createBuffer(1, step.value.length, AMBIENCE_RATE);
      buffer.copyToChannel(step.value, 0);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const fade = ctx.createGain();
      fade.gain.value = 0;
      fade.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      src.connect(fade).connect(bus.ambience);
      src.start();
      playing = { src, fade };
    };
    timer = window.setTimeout(work, 0);
    this.bed = {
      kind,
      stop: () => {
        clearTimeout(timer);
        playing?.fade.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        playing?.src.stop(ctx.currentTime + 1);
      },
    };
  }

  private level(node: GainNode | undefined, v: number): void {
    if (this.ctx && node) node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /** A short burst of filtered noise. */
  private hiss(freq: number, delay: number, length: number, volume: number, voice: Voice = 'things'): void {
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
    src.connect(f).connect(g).connect(this.bus[voice]);
    src.start(t, Math.random() * 0.8);
    src.stop(t + length);
  }

  private note(freq: number, delay: number, length: number, volume: number, voice: Voice = 'signals'): void {
    if (this.ctx?.state !== 'running' || !this.bus || this.quiet) return; // else it would wait and sound later
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.bus[voice]);
    o.start(t);
    o.stop(t + length);
  }
}
