import { Channel } from './core/surfaceMask';
import { buildSurfaces, type LevelDef, type Surface } from './core/room';
import { PointerRouter } from './input/router';
import { PointerSource } from './input/pointerSource';
import { Stage } from './render/stage';
import { CameraRig } from './render/cameraRig';
import { RoomView } from './render/roomView';
import { ToolView } from './render/toolView';
import { StrokeTool, type BrushPose, type Refusal, type ToolId } from './tools/strokeTool';
import { Sfx } from './audio/sfx';

const FINISH_AT = 0.95;
const DRY_EVERY = 1 / 20;

export interface GameEvents {
  progress(clean: number, paint: number): void;
  surfaceDone(kind: 'clean' | 'paint', s: Surface): void;
  refused(why: Refusal): void;
  penDetected(): void;
}

interface Finishing {
  surface: Surface;
  channel: Channel;
}

/** Wires input, tools, core state and rendering together. */
export class Game {
  readonly stage: Stage;
  readonly surfaces: Surface[];
  readonly router: PointerRouter;
  readonly source: PointerSource;
  readonly brush: StrokeTool;
  readonly sfx = new Sfx();
  /** Milliseconds of input + mask work in the last frame that had any. */
  inputMs = 0;

  private readonly rig: CameraRig;
  private readonly room: RoomView;
  private readonly toolView = new ToolView();
  private readonly finishing: Finishing[] = [];
  private readonly shines = new Map<Surface, number>();
  private pendingMs = 0;
  private dryClock = 0;
  private hintLeft = 0;
  private shown: { pose: BrushPose; tool: ToolId; color: string } | null = null;

  constructor(canvas: HTMLCanvasElement, level: LevelDef, private readonly on: GameEvents) {
    this.surfaces = buildSurfaces(level);
    this.stage = new Stage(canvas);
    this.rig = new CameraRig(this.stage.camera);
    this.room = new RoomView(level, this.surfaces);
    this.stage.scene.add(this.room.group, this.toolView.group);
    this.brush = new StrokeTool(this.surfaces, this.stage.camera, canvas);
    this.brush.onRefused = on.refused;

    const timed = (work: () => void) => {
      const t = performance.now();
      work();
      this.pendingMs += performance.now() - t;
    };
    this.router = new PointerRouter({
      strokeStart: (p) => timed(() => this.brush.start(p)),
      strokeMove: (p) => timed(() => this.brush.move(p)),
      strokeEnd: () => {
        const s = this.brush.active;
        this.brush.end();
        if (s) this.checkDone(s);
      },
      hover: (p) => this.brush.hover(p),
      camera: (dx, dy, zoom) => this.rig.drag(dx, dy, zoom),
      penDetected: on.penDetected,
    });
    this.source = new PointerSource(
      canvas, this.router, () => this.sfx.unlock(), (zoom) => this.rig.drag(0, 0, zoom),
    );
    this.brush.pressureSupported = () => this.source.reading.pressureSupported;
    document.addEventListener('visibilitychange', () => this.sfx.setHidden(document.hidden));
    this.room.updateVisibility(this.stage.camera.position);
    this.stage.onFrame = (dt) => this.frame(dt);
    this.emitProgress();
  }

  setTool(tool: ToolId): void {
    this.brush.tool = tool;
    this.sfx.tap();
  }

  setColor(hex: string): void {
    this.brush.color = hex;
    this.setTool('paint');
  }

  /** Makes unfinished spots glow for a moment. */
  hint(): void {
    this.hintLeft = 2.4;
  }

  private frame(dt: number): void {
    if (this.pendingMs > 0) {
      this.inputMs = this.pendingMs;
      this.pendingMs = 0;
    }
    if (this.rig.update(dt)) {
      this.room.updateVisibility(this.stage.camera.position);
      this.stage.invalidate();
    }
    this.animateSurfaces(dt);

    const active = this.brush.active;
    this.sfx.stroke(this.brush.currentTool, active && dt > 0 ? this.brush.travelled / dt : 0, this.brush.pose?.press ?? 0);
    this.brush.travelled = 0;
    if (active) this.checkDone(active);

    let changed = false;
    for (const v of this.room.views) if (v.sync()) changed = true;
    if (changed) {
      this.stage.invalidate();
      this.emitProgress();
    }
    this.drawTool();
  }

  private animateSurfaces(dt: number): void {
    this.dryClock += dt;
    if (this.dryClock >= DRY_EVERY) {
      this.dryClock = 0;
      for (const s of this.surfaces) s.mask.dry(5);
    }
    for (let i = this.finishing.length - 1; i >= 0; i--) {
      const f = this.finishing[i]!;
      const repainting = f.channel === Channel.Paint && !f.surface.paintDone;
      if (repainting || f.surface.mask.settle(f.channel, Math.max(1, Math.round(dt * 420)))) this.finishing.splice(i, 1);
    }
    for (const [s, t] of this.shines) {
      const next = t + dt * 1.1;
      this.view(s).setShine(next);
      if (next > 1.2) this.shines.delete(s);
      else this.shines.set(s, next);
      this.stage.invalidate();
    }
    if (this.hintLeft > 0) {
      this.hintLeft = Math.max(0, this.hintLeft - dt);
      const glow = this.hintLeft > 0 ? 0.5 - 0.5 * Math.cos((2.4 - this.hintLeft) * 5.236) : 0;
      const painting = this.brush.tool === 'paint';
      for (const v of this.room.views) {
        const relevant = painting ? v.surface.kind === 'wall' && !v.surface.paintDone : !v.surface.cleanDone;
        v.setHint(relevant ? glow : 0, painting);
      }
      this.stage.invalidate();
    }
  }

  private checkDone(s: Surface): void {
    if (!s.cleanDone && s.mask.cleanProgress() >= FINISH_AT) {
      s.cleanDone = true;
      this.celebrate(s, Channel.Dirt);
      this.on.surfaceDone('clean', s);
    } else if (s.paint && !s.paintDone && s.mask.paintProgress() >= FINISH_AT) {
      s.paintDone = true;
      this.celebrate(s, Channel.Paint);
      this.on.surfaceDone('paint', s);
    }
  }

  private celebrate(surface: Surface, channel: Channel): void {
    this.finishing.push({ surface, channel });
    this.shines.set(surface, -0.2);
    this.sfx.chime();
  }

  private drawTool(): void {
    const p = this.brush.pose;
    if (!p) {
      this.shown = null;
      if (this.toolView.hide()) this.stage.invalidate();
      return;
    }
    const { currentTool: tool, currentColor: color } = this.brush;
    const last = this.shown;
    if (last && last.pose === p && last.tool === tool && last.color === color) return;
    this.shown = { pose: p, tool, color };
    this.toolView.show(tool, p.surface, p.x, p.y, p.shape, p.angle, p.drawing, p.press, color);
    this.stage.invalidate();
  }

  private emitProgress(): void {
    let clean = 0;
    let cleanArea = 0;
    let paint = 0;
    let paintArea = 0;
    for (const s of this.surfaces) {
      const area = s.width * s.height;
      clean += area * (s.cleanDone ? 1 : s.mask.cleanProgress());
      cleanArea += area;
      if (s.kind !== 'wall') continue;
      paint += area * (s.paintDone ? 1 : s.mask.paintProgress());
      paintArea += area;
    }
    this.on.progress(clean / cleanArea, paint / paintArea);
  }

  private view(s: Surface) {
    return this.room.views.find((v) => v.surface === s)!;
  }
}
