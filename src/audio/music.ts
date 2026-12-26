import { bar, hz, type Note } from '../core/melody';
import type { TimeOfDay } from '../core/save';

const PACE: Record<TimeOfDay, number> = { day: 1, dusk: 0.93, night: 0.86 };
const AHEAD = 1.6; // seconds of notes queued, so a busy frame never leaves a gap
const FILES = import.meta.glob<string>('./piano/*.mp3', { eager: true, query: '?url', import: 'default' });

export type Piano = Map<number, AudioBuffer>;

/** Recorded notes four semitones apart; the ones between are the nearest played a little faster or slower. */
export async function loadPiano(ctx: BaseAudioContext): Promise<Piano> {
  const notes = Object.entries(FILES).map(async ([path, url]) => {
    const file = await fetch(url);
    if (!file.ok) throw new Error(`${url}: ${file.status}`);
    return [parseInt(path.split('/').pop()!), await ctx.decodeAudioData(await file.arrayBuffer())] as const;
  });
  return new Map(await Promise.all(notes));
}

/** Plays the written piano pieces, one after another. */
export class Music {
  private n = 0;
  private next = 0;
  private timer = 0;
  /** Everything queued since the last start; cut off as one, or it would play over the next start. */
  private run: GainNode | null = null;
  time: TimeOfDay = 'day';

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode, private readonly piano: Piano, private readonly seed: number, private readonly folk: boolean) {}

  start(): void {
    if (this.timer) return;
    this.next = this.ctx.currentTime + 0.3;
    this.fill(this.ctx.currentTime + AHEAD);
    this.timer = window.setInterval(() => this.fill(this.ctx.currentTime + AHEAD), 500);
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
      const { beats, bpm, notes } = bar(this.n++, this.seed, this.folk);
      const beat = 60 / (bpm * PACE[this.time]);
      for (const note of notes) this.play(note, this.next + note.at * beat, note.length * beat);
      this.next += beats * beat;
    }
  }

  private play(note: Note, at: number, length: number): void {
    let near = -1;
    for (const p of this.piano.keys()) if (near < 0 || Math.abs(p - note.pitch) < Math.abs(near - note.pitch)) near = p;
    const buffer = this.piano.get(near);
    if (!buffer) return;
    if (!this.run) (this.run = this.ctx.createGain()).connect(this.out);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = hz(note.pitch) / hz(near);
    // The left hand touches down a hair after the tune, as a pianist's does.
    const t = at + (note.voice === 'left' ? 0.012 : 0);
    g.gain.setValueAtTime(note.volume, t);
    g.gain.setTargetAtTime(0, t + length, 0.22); // the dampers fall
    src.connect(g).connect(this.run);
    src.start(t);
    src.stop(t + length + 1.2);
  }
}
