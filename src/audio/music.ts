import { BEATS, bar, hz, type Note, type Scale } from '../core/melody';
import type { TimeOfDay } from '../core/save';

const BPM: Record<TimeOfDay, number> = { day: 74, dusk: 64, night: 56 };
const AHEAD = 1.6; // seconds of notes queued, so a busy frame never leaves a gap

/** Plays the generated tune and a little outdoors: birds by day, crickets by night. */
export class Music {
  private n = 0;
  private next = 0;
  private timer = 0;
  /** Everything queued since the last start; cut off as one, or it would play over the next start. */
  private run: GainNode | null = null;
  time: TimeOfDay = 'day';

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode, private readonly seed: number, private readonly scale: Scale) {}

  start(): void {
    if (this.timer) return;
    this.next = this.ctx.currentTime + 0.3;
    this.timer = window.setInterval(() => this.fill(this.ctx.currentTime + AHEAD), 400);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = 0;
    this.run?.disconnect();
    this.run = null;
  }

  /** Queues whole bars until `until`. */
  fill(until: number): void {
    // After a long pause, carry on from now rather than rush through what was missed.
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.1;
    while (this.next < until) {
      const beat = 60 / BPM[this.time];
      for (const note of bar(this.n, this.seed, this.scale)) this.play(note, this.next + note.at * beat, note.length * beat);
      this.outdoors(this.next, beat * BEATS);
      this.next += beat * BEATS;
      this.n++;
    }
  }

  private play(note: Note, at: number, length: number): void {
    const f = hz(note.pitch);
    // A hand never lands exactly on the beat.
    const t = at + Math.random() * 0.018;
    if (note.voice === 'bass') this.tone('sine', f, t, length, note.volume * 0.26, 0.03);
    else if (note.voice === 'chord') {
      this.tone('sine', f, t, length, note.volume * 0.2, this.scale === 'viet' ? 0.01 : 0.09);
      this.tone('triangle', f * 1.002, t, length * 0.7, note.volume * 0.05, 0.05);
    } else if (this.scale === 'viet') {
      // Zither-like: sharp pluck that settles onto the note.
      this.tone('triangle', f, t, Math.max(1.1, length), note.volume * 0.2, 0.004, 1.025);
      this.tone('sine', f * 2, t, 0.5, note.volume * 0.07, 0.003, 1.02);
    } else {
      this.tone('sine', f, t, Math.max(0.9, length), note.volume * 0.2, 0.012);
      this.tone('sine', f * 3, t, 0.22, note.volume * 0.03, 0.004);
    }
  }

  private outdoors(at: number, length: number): void {
    if (this.time === 'night') {
      for (let t = at; t < at + length; t += 0.9 + Math.random() * 0.5) for (let i = 0; i < 4; i++) this.tone('sine', 4300 + Math.random() * 80, t + i * 0.055, 0.045, 0.0035, 0.012);
    } else if (this.time === 'day' && Math.random() < 0.3) {
      const t = at + Math.random() * length;
      const f = 2300 + Math.random() * 900;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone('sine', f + i * 90, t + i * 0.15, 0.11, 0.007, 0.02, 1.22);
    }
  }

  /** One enveloped oscillator; `bend` is the starting pitch relative to `f`. */
  private tone(type: OscillatorType, f: number, at: number, length: number, volume: number, attack: number, bend = 1): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f * bend, at);
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, at + Math.min(0.09, length));
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.02, length));
    if (!this.run) (this.run = this.ctx.createGain()).connect(this.out);
    o.connect(g).connect(this.run);
    o.start(at);
    o.stop(at + Math.max(attack + 0.02, length) + 0.02);
  }
}
