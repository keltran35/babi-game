import { Channel } from './core/surfaceMask';
import { buildSurfaces, type LevelDef, type Surface } from './core/room';
import { RoomItems, type ItemDef, type ItemsSnapshot } from './core/items';
import { makeWishes, type Wish } from './core/wishes';
import { STYLE_NAMES, wishCount } from './content/levels';
import { History } from './core/history';
import { SCHEMA_VERSION, captureSurface, restoreSurface, type MetaSave, type SaveData, type SurfaceSave } from './core/save';
import { PointerRouter } from './input/router';
import { PointerSource } from './input/pointerSource';
import { Stage } from './render/stage';
import { CameraRig } from './render/cameraRig';
import { RoomView } from './render/roomView';
import { ToolView } from './render/toolView';
import { ItemsView } from './render/itemsView';
import { Aimer } from './tools/aimer';
import { HandTool } from './tools/handTool';
import { LayTool, type LayMode, type LayRefusal } from './tools/layTool';
import { StrokeTool, type BrushId, type BrushPose, type Refusal } from './tools/strokeTool';
import { Sfx } from './audio/sfx';

const FINISH_AT = 0.95;
const DRY_EVERY = 1 / 20;
const HINT_SECONDS = 2.4;

export type ToolId = 'hand' | BrushId | 'tile' | 'paper';
export type Step = 'trash' | 'repair' | 'clean' | 'paint' | 'floor' | 'furnish' | 'done';
export type Notice = Refusal | LayRefusal | 'no-room' | 'pull-from-box';
const STEPS: readonly Step[] = ['trash', 'repair', 'clean', 'paint', 'floor', 'furnish', 'done'];
export const STEP_TOOL: Record<Step, ToolId> = { trash: 'hand', repair: 'repair', clean: 'clean', paint: 'paint', floor: 'tile', furnish: 'hand', done: 'hand' };

export type Progress = Record<Exclude<Step, 'done'>, number>;

export interface GameEvents {
  progress(p: Progress): void;
  surfaceDone(kind: BrushId, s: Surface): void;
  /** The room reached a new step for the first time. */
  step(step: Step): void;
  notice(what: Notice): void;
  unpacked(name: string): void;
  wish(wish: Wish): void;
  penDetected(): void;
  /** Undo availability or selection changed. */
  actions(a: { undo: boolean; redo: boolean; rotate: boolean; store: boolean; dye: boolean; depot: boolean }): void;
  /** Something worth saving changed; no id = items only. */
  dirty(surfaceId?: string): void;
}

interface Finishing {
  surface: Surface;
  channel: Channel;
}

/** Wires input, tools, core state and rendering together. */
export class Game {
  readonly stage: Stage;
  readonly surfaces: Surface[];
  readonly items: RoomItems;
  readonly router: PointerRouter;
  readonly source: PointerSource;
  readonly brush: StrokeTool;
  readonly hand: HandTool;
  readonly layer: LayTool;
  readonly sfx = new Sfx();
  readonly wishes: readonly Wish[];
  /** Ids of wishes that came true. */
  readonly granted = new Set<string>();
  tool: ToolId = 'hand';
  /** Milliseconds of input + mask work in the last frame that had any. */
  inputMs = 0;

  private readonly rig: CameraRig;
  private readonly room: RoomView;
  private readonly itemsView: ItemsView;
  private readonly toolView = new ToolView();
  private readonly history = new History();
  private readonly finishing: Finishing[] = [];
  private readonly shines = new Map<Surface, number>();
  /** Which tool owns the gesture in progress. */
  private gesture: 'hand' | 'brush' | 'tile' | null = null;
  /** Item whose latest colour change is still the newest undo step. */
  private dyeing: string | null = null;
  private thumb: string | null = null;
  private sound = false;
  private strokeBefore: SurfaceSave | null = null;
  private step: Step;
  private pendingMs = 0;
  private dryClock = 0;
  private hintLeft = 0;
  private shown: { pose: BrushPose; tool: BrushId; color: string } | null = null;

  constructor(canvas: HTMLCanvasElement, readonly level: LevelDef, catalog: readonly ItemDef[], saved: SaveData | null, earned: ReadonlySet<string>, private readonly on: GameEvents) {
    this.surfaces = buildSurfaces(level);
    this.items = new RoomItems(level, this.surfaces, catalog);
    this.wishes = makeWishes(level, catalog, wishCount(level), STYLE_NAMES);
    for (const w of this.wishes) if (earned.has(w.id)) this.granted.add(w.id);
    if (saved) this.load(saved);
    this.step = this.currentStep();
    this.tool = STEP_TOOL[this.step];

    this.stage = new Stage(canvas, level);
    this.rig = new CameraRig(this.stage.camera, level.room);
    this.room = new RoomView(level, this.surfaces);
    this.itemsView = new ItemsView(this.items, this.surfaces);
    this.stage.scene.add(this.room.group, this.itemsView.group, this.toolView.group);

    const aimer = new Aimer(this.surfaces, this.stage.camera, canvas);
    this.brush = new StrokeTool(aimer);
    this.brush.color = level.paints[0]!;
    if (this.tool === 'clean' || this.tool === 'paint' || this.tool === 'repair') this.brush.tool = this.tool;
    this.brush.floorBlocked = () => this.items.trash.length > 0;
    this.brush.onBegin = (s) => (this.strokeBefore = captureSurface(s));
    const refuse = (why: Notice) => {
      this.sfx.refuse();
      on.notice(why);
    };
    this.brush.onRefused = refuse;
    this.layer = new LayTool(aimer);
    this.layer.pattern.tile = level.floors[0]!;
    this.layer.pattern.paper = level.papers[0]!;
    this.layer.onBegin = (s) => (this.strokeBefore = captureSurface(s));
    this.layer.onRefused = refuse;
    this.layer.onLaid = () => this.sfx.click();
    this.hand = new HandTool(this.items, this.itemsView, aimer, {
      commit: (before) => this.commitItems(before),
      collected: () => {
        this.sfx.pop();
        this.emitProgress();
      },
      unpacked: on.unpacked,
      dropped: () => this.sfx.thud(),
      noRoom: () => refuse('no-room'),
      boxTapped: () => on.notice('pull-from-box'),
    });

    const timed = (work: () => void) => {
      const t = performance.now();
      work();
      this.pendingMs += performance.now() - t;
    };
    this.router = new PointerRouter({
      strokeStart: (p) =>
        timed(() => {
          this.gesture = this.tool === 'hand' ? 'hand' : this.tool === 'tile' || this.tool === 'paper' ? 'tile' : 'brush';
          if (this.gesture === 'hand') this.hand.start(p);
          else if (this.gesture === 'tile') this.layer.start(p);
          else this.brush.start(p);
        }),
      strokeMove: (p) => timed(() => (this.gesture === 'hand' ? this.hand : this.gesture === 'tile' ? this.layer : this.brush).move(p)),
      strokeEnd: () => this.endGesture(),
      hover: (p) => this.brush.hover(this.tool === 'hand' || this.tool === 'tile' || this.tool === 'paper' ? null : p),
      camera: (dx, dy, zoom) => this.rig.drag(dx, dy, zoom),
      penDetected: on.penDetected,
      tap: (n) => (n === 2 ? this.undo() : n === 3 && this.redo()),
    });
    this.source = new PointerSource(
      canvas, this.router, () => this.sfx.unlock(), (zoom) => this.rig.drag(0, 0, zoom),
    );
    this.brush.pressureSupported = () => this.source.reading.pressureSupported;
    document.addEventListener('visibilitychange', () => this.sfx.setHidden(document.hidden));
    this.updateVisibility();
    this.stage.onFrame = (dt) => this.frame(dt);
    this.emitProgress();
    this.emitActions();
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
    if (tool === 'tile' || tool === 'paper') this.layer.mode = tool;
    if (tool === 'clean' || tool === 'paint' || tool === 'repair') this.brush.tool = tool;
    else if (!this.gesture) this.brush.hover(null);
    if (tool !== 'hand' && !this.hand.busy) this.hand.select(null);
    this.stage.invalidate();
    this.sfx.tap();
    this.emitActions();
  }

  /** `live`: one of many small changes while the player drags in the mixer. */
  setColor(hex: string, live = false): void {
    this.brush.color = hex;
    if (live) this.stage.invalidate();
    else this.setTool('paint');
  }

  fetch(item: string): void {
    this.hand.fetch(item, (wall) => this.room.isWallVisible(wall));
  }

  setPattern(mode: LayMode, pattern: number): void {
    this.layer.pattern[mode] = pattern;
    this.setTool(mode);
  }

  /** Recolours the selected piece; trying several colours in a row is one undo step. Null = as delivered. */
  dye(color: string | null): void {
    const uid = this.hand.selected;
    if (!uid || this.gesture) return;
    const before = this.dyeing === uid ? null : this.items.snapshot();
    this.items.dye(uid, color);
    this.hand.select(uid);
    if (before) {
      this.commitItems(before);
      this.dyeing = uid;
    } else {
      this.on.dirty();
      this.checkWishes();
    }
    this.stage.invalidate(true);
  }

  /** Takes a picture for the room menu; it is stored with the next save. */
  takeThumb(): void {
    this.hand.select(null);
    this.brush.hover(null);
    this.drawTool();
    this.itemsView.update(0);
    this.thumb = this.stage.thumbnail();
    this.on.dirty();
  }

  undo(): void {
    if (this.gesture || !this.history.undo()) return;
    this.afterTimeTravel();
  }

  redo(): void {
    if (this.gesture || !this.history.redo()) return;
    this.afterTimeTravel();
  }

  rotate(): void {
    this.hand.rotate();
  }

  /** Points out what is left to do with the current tool. */
  hint(): void {
    if (this.tool === 'hand') this.itemsView.nudge();
    else this.hintLeft = HINT_SECONDS;
  }

  get currentStepName(): Step {
    return this.step;
  }

  captureMeta(): MetaSave {
    return {
      schemaVersion: SCHEMA_VERSION, levelId: this.level.id, savedAt: Date.now(),
      items: this.hand.settled, delivered: this.items.delivered, progress: this.overall(), thumb: this.thumb, wishes: [...this.granted], ...(this.sound && { sound: true }),
    };
  }

  captureSurface(id: string): SurfaceSave {
    return captureSurface(this.surfaces.find((s) => s.id === id)!);
  }

  captureAll(): SaveData {
    return { meta: this.captureMeta(), surfaces: Object.fromEntries(this.surfaces.map((s) => [s.id, captureSurface(s)])) };
  }

  private load(saved: SaveData): void {
    if (saved.meta.sound) {
      this.sound = true;
      for (const s of this.surfaces) {
        s.repairDone = true;
        s.mask.settle(Channel.Damage, 255);
      }
    }
    for (const s of this.surfaces) {
      const from = saved.surfaces[s.id];
      if (from) restoreSurface(s, from);
    }
    this.thumb = saved.meta.thumb;
    this.items.delivered = saved.meta.delivered;
    this.items.restore(saved.meta.items);
    // Saved between finishing the last wall and the delivery.
    if (this.currentStep() === 'furnish') this.items.delivered = true;
    this.items.clearBoxes();
  }

  private endGesture(): void {
    const by = this.gesture;
    this.gesture = null;
    if (by === 'hand') this.hand.end();
    else if (by === 'tile') {
      const s = this.layer.active;
      this.layer.end();
      if (s && this.strokeBefore && this.layer.changed > 0) {
        this.commitSurface(s, this.strokeBefore);
        if (s.paintDone && !this.strokeBefore.paintDone) {
          this.shines.set(s, -0.2);
          this.sfx.chime();
        }
      }
      this.strokeBefore = null;
    } else {
      const s = this.brush.active;
      this.brush.end();
      if (s) {
        this.checkDone(s);
        if (this.brush.changed > 0 && this.strokeBefore) this.commitSurface(s, this.strokeBefore);
      }
      this.strokeBefore = null;
    }
    this.advance();
    this.checkWishes();
    this.emitProgress();
    this.emitActions();
  }

  /** Granted wishes stay granted, whatever the player changes later. */
  private checkWishes(): void {
    for (const w of this.wishes) {
      if (this.granted.has(w.id) || !w.met(this)) continue;
      this.granted.add(w.id);
      this.sfx.heart();
      this.on.wish(w);
      this.on.dirty();
    }
  }

  private commitSurface(s: Surface, before: SurfaceSave): void {
    this.dyeing = null;
    let other = before;
    this.history.push(() => {
      this.finishNow(s);
      const now = captureSurface(s);
      restoreSurface(s, other);
      other = now;
      this.on.dirty(s.id);
    });
    this.on.dirty(s.id);
  }

  private commitItems(before: ItemsSnapshot): void {
    this.dyeing = null;
    let other = before;
    this.history.push(() => {
      const now = this.items.snapshot();
      this.items.restore(other);
      other = now;
      this.hand.select(null);
      this.on.dirty();
    });
    this.on.dirty();
    this.advance();
    this.checkWishes();
    this.emitProgress();
    this.emitActions();
  }

  private afterTimeTravel(): void {
    this.dyeing = null;
    // Going back is not news; only announce steps the player reaches by playing.
    this.step = this.currentStep();
    this.updateVisibility();
    this.sfx.tap();
    this.stage.invalidate(true);
    this.emitProgress();
    this.emitActions();
  }

  private currentStep(): Step {
    if (this.items.trash.length > 0) return 'trash';
    if (this.surfaces.some((s) => !s.repairDone)) return 'repair';
    if (this.surfaces.some((s) => !s.cleanDone)) return 'clean';
    if (!this.items.delivered && this.surfaces.some((s) => s.kind === 'wall' && !s.paintDone)) return 'paint';
    if (!this.items.delivered && this.level.mustLayFloor && !this.floor.paintDone) return 'floor';
    return this.items.unpacked < this.items.total ? 'furnish' : 'done';
  }

  private advance(): void {
    const next = this.currentStep();
    if (next === this.step) return;
    const forward = STEPS.indexOf(next) > STEPS.indexOf(this.step);
    this.step = next;
    if (!forward) return;
    if (next === 'furnish' && !this.items.delivered) {
      this.items.delivered = true;
      this.hand.select(null);
      this.on.dirty();
    }
    if (next === 'done') {
      this.sfx.chime();
      this.takeThumb();
    }
    this.on.step(next);
  }

  private frame(dt: number): void {
    if (this.pendingMs > 0) {
      this.inputMs = this.pendingMs;
      this.pendingMs = 0;
    }
    if (this.rig.update(dt)) {
      this.updateVisibility();
      this.stage.invalidate();
    }
    this.animateSurfaces(dt);
    if (this.itemsView.update(dt)) {
      this.itemsView.updateVisibility((id) => this.room.isWallVisible(id));
      this.stage.invalidate(true);
    }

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

  private updateVisibility(): void {
    this.room.updateVisibility(this.stage.camera.position);
    this.itemsView.updateVisibility((id) => this.room.isWallVisible(id));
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
      const glow = this.hintLeft > 0 ? 0.5 - 0.5 * Math.cos((HINT_SECONDS - this.hintLeft) * 5.236) : 0;
      const { tool } = this;
      for (const v of this.room.views) {
        const s = v.surface;
        const covering = tool === 'paint' || tool === 'paper' || tool === 'tile';
        const relevant = covering ? s.kind === (tool === 'tile' ? 'floor' : 'wall') && !s.paintDone : tool === 'repair' ? !s.repairDone : !s.cleanDone;
        v.setHint(relevant ? glow : 0, covering ? 'cover' : tool === 'repair' ? 'damage' : 'dirt');
      }
      this.stage.invalidate();
    }
  }

  private checkDone(s: Surface): void {
    if (!s.repairDone) {
      if (s.mask.repairProgress() < FINISH_AT) return;
      s.repairDone = true;
      this.celebrate(s, Channel.Damage);
      this.on.surfaceDone('repair', s);
    } else if (!s.cleanDone && s.mask.cleanProgress() >= FINISH_AT) {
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

  /** Completes a running auto-finish at once, so undo sees a stable state. */
  private finishNow(s: Surface): void {
    for (let i = this.finishing.length - 1; i >= 0; i--) if (this.finishing[i]!.surface === s) this.finishing.splice(i, 1);
    if (s.repairDone) s.mask.settle(Channel.Damage, 255);
    if (s.cleanDone) s.mask.settle(Channel.Dirt, 255);
    if (s.paintDone) s.mask.settle(Channel.Paint, 255);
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

  private get floor(): Surface {
    return this.surfaces.find((s) => s.kind === 'floor')!;
  }

  private overall(): number {
    const p = this.measure();
    return p.trash * 0.1 + p.repair * 0.1 + p.clean * 0.2 + p.paint * 0.2 + p.floor * 0.1 + p.furnish * 0.3;
  }

  private emitProgress(): void {
    this.on.progress(this.measure());
  }

  private measure(): Progress {
    const damaged = this.surfaces.filter((s) => s.damage);
    const repair = damaged.reduce((n, s) => n + (s.repairDone ? 1 : s.mask.repairProgress()), 0);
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
    return {
      trash: this.items.trashProgress, repair: damaged.length ? repair / damaged.length : 1, clean: clean / cleanArea, paint: paint / paintArea,
      floor: !this.level.mustLayFloor || this.floor.paintDone ? 1 : this.floor.mask.layProgress(),
      furnish: this.items.unpacked / this.items.total,
    };
  }

  private emitActions(): void {
    const holding = this.tool === 'hand' && this.hand.selected !== null;
    const done = this.step === 'done';
    this.on.actions({
      undo: this.history.canUndo, redo: this.history.canRedo,
      rotate: holding && this.hand.canRotate(), store: holding && done, dye: holding, depot: done,
    });
  }

  private view(s: Surface) {
    return this.room.views.find((v) => v.surface === s)!;
  }
}
