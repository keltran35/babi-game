import type { BrushId } from '../core/brush';

/** Small synthesised sounds: no files to download. Safari only allows audio after a tap, hence unlock(). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private rub: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  muted = false;

  unlock(): void {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = (this.ctx = new AudioContext());
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      this.rub = { gain, filter };
    }
    // iPadOS reports "interrupted" after a call or app switch, not only "suspended".
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  /** Browsers stop our frame loop in the background, so the looping noise must be paused explicitly. */
  setHidden(hidden: boolean): void {
    if (!this.ctx || !this.rub) return;
    if (hidden) {
      this.rub.gain.gain.cancelScheduledValues(0);
      this.rub.gain.gain.value = 0;
      void this.ctx.suspend().catch(() => {});
    } else this.unlock();
  }

  /** Continuous rubbing/rolling noise; `speed` in m/s, 0 = silent. */
  stroke(tool: BrushId, speed: number, press: number): void {
    if (!this.ctx || !this.rub) return;
    const v = Math.min(1, speed / 2.5);
    const t = this.ctx.currentTime;
    this.rub.filter.Q.value = tool === 'paint' ? 0.7 : tool === 'clean' ? 1.4 : 2.4;
    this.rub.filter.frequency.setTargetAtTime(tool === 'clean' ? 1100 + v * 1500 : tool === 'repair' ? 2300 + v * 1700 : 380 + v * 420, t, 0.04);
    this.rub.gain.gain.setTargetAtTime(this.muted ? 0 : v * (0.05 + 0.12 * press), t, 0.04);
  }

  /** Rising three-note chime for a finished surface. */
  chime(): void {
    if (!this.ctx || this.muted) return;
    [523.25, 659.25, 783.99].forEach((f, i) => this.note(f, i * 0.09, 0.5, 0.12));
  }

  /** A wish came true. */
  heart(): void {
    if (!this.ctx || this.muted) return;
    [659.25, 880, 1108.73, 1318.5].forEach((f, i) => this.note(f, i * 0.07, 0.45, 0.1));
  }

  tap(): void {
    if (!this.ctx || this.muted) return;
    this.note(320, 0, 0.08, 0.1);
  }

  /** Something lands in the bag. */
  pop(): void {
    if (!this.ctx || this.muted) return;
    this.note(190 + Math.random() * 60, 0.32, 0.12, 0.16);
  }

  /** Furniture touches down. */
  thud(): void {
    if (!this.ctx || this.muted) return;
    this.note(110, 0, 0.16, 0.25);
    this.note(165, 0.03, 0.1, 0.1);
  }

  /** A floor square clicks into place. */
  click(): void {
    if (!this.ctx || this.muted) return;
    this.note(520 + Math.random() * 90, 0, 0.05, 0.1);
    this.note(180, 0.01, 0.08, 0.14);
  }

  refuse(): void {
    if (!this.ctx || this.muted) return;
    this.note(220, 0, 0.12, 0.08);
    this.note(175, 0.1, 0.16, 0.08);
  }

  private note(freq: number, delay: number, length: number, volume: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + length);
  }
}
