import type { Surface } from '../core/room';
import type { PointerSample } from '../input/router';
import type { Aimer } from './aimer';

export const TILE = 0.5; // metres
const FINISH_AT = 0.96;

export type LayRefusal = 'not-floor' | 'floor-dirty';

/** Lays new floor, one square per pen touch or a run of them per stroke. */
export class LayTool {
  pattern = 0;
  changed = 0;
  onBegin: (floor: Surface) => void = () => {};
  onRefused: (why: LayRefusal) => void = () => {};
  /** A square clicked into place. */
  onLaid: () => void = () => {};
  private floor: Surface | null = null;
  private at: [number, number] | null = null;

  constructor(private readonly aimer: Aimer) {}

  get active(): Surface | null {
    return this.floor;
  }

  start(p: PointerSample): void {
    const hit = this.aimer.pick(p.x, p.y);
    if (!hit) return;
    if (hit.surface.kind !== 'floor') return this.onRefused('not-floor');
    if (!hit.surface.cleanDone) return this.onRefused('floor-dirty');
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
    const n = f.mask.lay(Math.floor(x / TILE) * TILE, Math.floor(y / TILE) * TILE, TILE, TILE, this.pattern);
    if (!n) return;
    this.changed += n;
    if (!f.paintDone && f.mask.layProgress() >= FINISH_AT) {
      f.mask.layRest(this.pattern);
      f.paintDone = true;
    }
    this.onLaid();
  }
}
