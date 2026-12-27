import type { Surface } from '../core/room';
import type { PointerSample } from '../input/router';
import type { Aimer } from './aimer';

export const TILE = 0.5; // metres
const STRIP = 0.5;
/** Above the brushes' 0.95: over a door or beside a wide window one missing strip is only 3 or 4% of the wall. */
const FINISH_AT: Record<LayMode, number> = { tile: 0.96, paper: 0.98 };

export type LayRefusal = 'not-floor' | 'floor-dirty' | 'not-wall' | 'dirty' | 'broken';
export type LayMode = 'tile' | 'paper';

/** Lays floor squares or hangs strips of wallpaper: one or a block of them per pen touch, a run per stroke. */
export class LayTool {
  mode: LayMode = 'tile';
  readonly pattern: Record<LayMode, number> = { tile: 0, paper: 1 };
  /** Squares each way, or strips side by side, that go down at one touch. */
  readonly size: Record<LayMode, number> = { tile: 1, paper: 1 };
  changed = 0;
  onBegin: (floor: Surface) => void = () => {};
  onRefused: (why: LayRefusal) => void = () => {};
  /** Fixed for the length of a stroke. */
  private held: LayMode = 'tile';
  /** A square clicked into place. */
  onLaid: (s: Surface, x: number, y: number) => void = () => {};
  private floor: Surface | null = null;
  private at: [number, number] | null = null;

  constructor(private readonly aimer: Aimer) {}

  get active(): Surface | null {
    return this.floor;
  }

  start(p: PointerSample): void {
    const hit = this.aimer.pick(p.x, p.y);
    if (!hit) return;
    const s = hit.surface;
    if (this.mode === 'tile') {
      if (s.kind !== 'floor') return this.onRefused('not-floor');
      if (!s.cleanDone) return this.onRefused('floor-dirty');
    } else {
      if (s.kind !== 'wall') return this.onRefused('not-wall');
      if (!s.repairDone) return this.onRefused('broken');
      if (!s.cleanDone) return this.onRefused('dirty');
    }
    this.held = this.mode;
    this.onBegin(hit.surface);
    this.floor = hit.surface;
    this.changed = 0;
    this.at = [hit.x, hit.y];
    this.lay(hit.x, hit.y);
  }

  move(p: PointerSample): void {
    const hit = this.floor && this.aimer.project(this.floor, p.x, p.y);
    if (!hit || !this.at) return;
    const [x0, y0] = this.at;
    // Near the horizon the pen can jump far outside; the room is all that matters.
    const x = Math.min(this.floor!.width + 1, Math.max(-1, hit.x));
    const y = Math.min(this.floor!.height + 1, Math.max(-1, hit.y));
    const steps = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / (TILE / 3)));
    for (let i = 1; i <= steps; i++) this.lay(x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps);
    this.at = [x, y];
  }

  end(): void {
    this.floor = this.at = null;
  }

  private lay(x: number, y: number): void {
    const f = this.floor!;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return;
    const pattern = this.pattern[this.held];
    const size = this.size[this.held];
    /** The piece under the pen, and its neighbours evenly around it. */
    const first = (at: number, piece: number) => Math.round(at / piece - size / 2) * piece;
    let n = 0;
    if (this.held === 'paper') for (let i = 0; i < size; i++) n += f.mask.hang(first(x, STRIP) + i * STRIP, STRIP, pattern);
    else for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) n += f.mask.lay(first(x, TILE) + i * TILE, first(y, TILE) + j * TILE, TILE, TILE, pattern);
    if (!n) return;
    this.changed += n;
    if (!f.paintDone && (this.held === 'tile' ? f.mask.layProgress() : f.mask.paintProgress()) >= FINISH_AT[this.held]) {
      if (this.held === 'tile') f.mask.layRest(pattern);
      else f.mask.hangRest(pattern);
      f.paintDone = true;
    }
    this.onLaid(f, x, y);
  }
}
