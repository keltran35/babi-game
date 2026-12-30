import type { Sized } from './core/brush';
import { Channel } from './core/surfaceMask';
import { extentOf } from './core/openings';
import { hexToRgb, FINISH_AT, buildSurfaces, hitPlane, pickSurface, type LevelDef, type Surface, type Vec3 } from './core/room';
import { RoomItems, type ItemDef, type ItemsSnapshot } from './core/items';
import { makeWishes, type Wish } from './core/wishes';
import { lenders, wishCount } from './content/levels';
import { History } from './core/history';
import { SCHEMA_VERSION, TIMES, captureSurface, catchUp, restoreSurface, type TimeOfDay, type MetaSave, type SaveData, type SurfaceSave } from './core/save';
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
import { Sfx, stuffOf } from './audio/sfx';
import { blend, lightAt, type Light } from './render/daylight';
import { Particles, onSurface, type Burst } from './render/particles';
import type { Shots } from './ui/photoBox';
import * as THREE from 'three';

const DRY_EVERY = 1 / 20;
const HINT_SECONDS = 2.4;
const DUSK_SECONDS = 0.9;
const UP = new THREE.Vector3(0, 1, 0);
const CONFETTI = ['#e8574a', '#f3c13a', '#5fa777', '#4f8fc4', '#e88aa0', '#fff3d6'];
const FOLK = new Set(['hanoi', 'indochine', 'taphoa', 'pho', 'cafecoc', 'banhmi', 'hottoc', 'tet']);

export type ToolId = 'hand' | BrushId | 'tile' | 'paper';
export type Step = 'trash' | 'repair' | 'clean' | 'paint' | 'floor' | 'furnish' | 'done';
export type Notice = Refusal | LayRefusal | 'no-room' | 'pull-from-box' | 'tool-in-hand' | 'floor-again';
const STEPS: readonly Step[] = ['trash', 'repair', 'clean', 'paint', 'floor', 'furnish', 'done'];
export const STEP_TOOL: Record<Step, ToolId> = { trash: 'hand', repair: 'repair', clean: 'clean', paint: 'paint', floor: 'tile', furnish: 'hand', done: 'hand' };

/** What the game can do for a player who does not feel like it. */
export type Chore = Exclude<Step, 'furnish' | 'done'>;

export type Progress = Record<Exclude<Step, 'done'>, number>;

export interface GameEvents {
  progress(p: Progress): void;
  surfaceDone(kind: BrushId, s: Surface): void;
  /** The game picked another tool for the player. */
  tool(id: ToolId): void;
  /** The room reached a new step for the first time. */
  step(step: Step): void;
  notice(what: Notice): void;
  unpacked(name: string): void;
  wish(wish: Wish): void;
  penDetected(): void;
  /** Undo availability or selection changed. */
  actions(a: { undo: boolean; redo: boolean; rotate: boolean; store: boolean; dye: boolean; depot: boolean; help: boolean }): void;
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
  readonly sfx: Sfx;
  /** Light in the room, chosen by the player. */
  time: TimeOfDay = 'day';
  readonly wishes: readonly Wish[];
  /** Ids of wishes that came true. */
  readonly granted = new Set<string>();
  tool: ToolId = 'hand';
  /** Steps left to the game, all or in part. */
  helped: ReadonlySet<Step> = new Set();
  /** Steps the player took back by undoing the game's help: not to be done for them again unless they ask. */
  own: ReadonlySet<Step> = new Set();
  /** Only looking: every touch turns the room, nothing can be changed. */
  private quiet = false;
  private restAt = { x: 0, y: 0 };
  /** Milliseconds of input + mask work in the last frame that had any. */
  inputMs = 0;

  private readonly rig: CameraRig;
  private readonly aimer: Aimer;
  private readonly room: RoomView;
  readonly itemsView: ItemsView;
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
  /** The player has been told that this tool does not move furniture. */
  private toldTool = false;
  private strokeBefore: SurfaceSave | null = null;
  private step: Step;
  private readonly specks = new Particles();
  /** Metres of brush stroke that have not shed anything yet. */
  private shed = 0;
  private light: Light;
  private fade: { from: Light; to: Light; t: number } | null = null;
  private pendingMs = 0;
  private dryClock = 0;
  private hintLeft = 0;
  private readonly zoomed: { at: number; x: number; y: number; to: Vec3 } = { at: -Infinity, x: 0, y: 0, to: [0, 0, 0] };
  private shown: { pose: BrushPose; tool: BrushId; color: string } | null = null;

  constructor(canvas: HTMLCanvasElement, readonly level: LevelDef, private readonly catalog: readonly ItemDef[], saved: SaveData | null, earned: ReadonlySet<string>, private readonly on: GameEvents) {
    this.surfaces = buildSurfaces(level);
    this.items = new RoomItems(level, this.surfaces, catalog);
    if (level.free) this.items.delivered = true;
    this.wishes = makeWishes(level, catalog, wishCount(level), lenders(level));
    for (const w of this.wishes) if (earned.has(w.id)) this.granted.add(w.id);
    if (saved) this.load(saved);
    this.step = this.currentStep();
    this.tool = STEP_TOOL[this.step];

    this.sfx = new Sfx(level.seed, FOLK.has(level.style));
    this.sfx.time = this.time;
    this.stage = new Stage(canvas, extentOf(level));
    this.rig = new CameraRig(this.stage.camera, extentOf(level));
    this.room = new RoomView(level, this.surfaces);
    this.itemsView = new ItemsView(this.items, this.surfaces);
    this.stage.scene.add(this.room.group, this.itemsView.group, this.toolView.group, this.specks.points);
    this.light = lightAt(this.time, level.look);
    this.applyLight();
    this.itemsView.onBag = () => {
      this.sfx.pop();
      this.puff(this.itemsView.bagAt.clone().setY(0.45), 5);
    };

    const aimer = (this.aimer = new Aimer(this.surfaces, this.stage.camera, canvas));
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
    this.layer.onLaid = (s, x, y) => {
      this.sfx.click();
      this.puff(onSurface(s, x, y), 5);
    };
    this.hand = new HandTool(this.items, this.itemsView, aimer, {
      commit: (before) => this.commitItems(before),
      collected: () => this.emitProgress(),
      unpacked: on.unpacked,
      dropped: (uid) => {
        const p = this.items.find(uid);
        const at = this.itemsView.positionOf(uid);
        if (!p || !at) return;
        const def = this.items.def(p);
        this.sfx.land(stuffOf(def), Math.min(1, (def.w * def.d * def.h) / 0.8));
        if (def.kind !== 'floor') return;
        const reach = new THREE.Vector3(def.w / 2, 0, def.d / 2).applyAxisAngle(UP, p.rot);
        this.puff(at, 8 + Math.round(def.w * def.d * 14), new THREE.Vector3(Math.abs(reach.x), 0.01, Math.abs(reach.z)));
      },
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
          if (this.quiet) {
            this.restAt = { x: p.x, y: p.y };
            return;
          }
          this.gesture = this.tool === 'hand' ? 'hand' : this.tool === 'tile' || this.tool === 'paper' ? 'tile' : 'brush';
          if (this.gesture === 'hand') this.hand.start(p);
          else if (this.gesture === 'tile') this.layer.start(p);
          else this.brush.start(p);
          if (this.gesture !== 'hand') this.remindOfHand(p.x, p.y);
        }),
      strokeMove: (p) => {
        if (this.quiet) {
          this.rig.drag(p.x - this.restAt.x, p.y - this.restAt.y, 1);
          this.restAt = { x: p.x, y: p.y };
          return;
        }
        timed(() => (this.gesture === 'hand' ? this.hand : this.gesture === 'tile' ? this.layer : this.brush).move(p));
      },
      strokeEnd: () => this.quiet || this.endGesture(),
      hover: (p) => this.brush.hover(this.quiet || this.tool === 'hand' || this.tool === 'tile' || this.tool === 'paper' ? null : p),
      camera: (dx, dy, zoom, at) => this.rig.drag(dx, dy, zoom, at && zoom !== 1 ? this.zoomPoint(at.x, at.y) : undefined),
      penDetected: on.penDetected,
      tap: (n) => !this.quiet && (n === 2 ? this.undo() : n === 3 && this.redo()),
    });
    this.source = new PointerSource(
      canvas, this.router, () => this.sfx.unlock(), (zoom, x, y) => this.rig.drag(0, 0, zoom, this.zoomPoint(x, y)),
    );
    this.brush.pressureSupported = () => this.source.reading.pressureSupported;
    document.addEventListener('visibilitychange', () => this.sfx.setHidden(document.hidden));
    this.updateVisibility();
    this.stage.prepare();
    this.stage.onShown = () => {
      // Apart, so that the first touch never waits for all of them.
      this.warmLamps();
      setTimeout(() => this.sfx.prepare(), 100);
      setTimeout(() => this.itemsView.expectBoxes(), 300);
    };
    this.stage.onFrame = (dt) => this.frame(dt);
    this.emitProgress();
    this.emitActions();
  }

  get resting(): boolean {
    return this.quiet;
  }

  set resting(v: boolean) {
    if (this.gesture) this.endGesture();
    this.quiet = v;
    this.hand.select(null);
    this.brush.hover(null);
    this.emitActions();
    this.stage.invalidate();
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
    this.toldTool = false;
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
    this.hand.fetch(item, (wall) => this.isWallAhead(wall));
  }

  setPattern(mode: LayMode, pattern: number): void {
    this.layer.pattern[mode] = pattern;
    this.setTool(mode);
  }

  setSize(tool: Sized, value: number): void {
    if (tool === 'tile' || tool === 'paper') this.layer.size[tool] = value;
    else this.brush.size[tool] = value;
    this.stage.invalidate();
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
    this.rig.fromHome(() => {
      this.updateVisibility();
      this.thumb = this.stage.thumbnail();
    });
    this.updateVisibility();
    this.stage.invalidate();
    this.on.dirty();
  }

  /** Changes the light; it fades over, and the room is remembered that way. */
  setTime(time: TimeOfDay): void {
    if (time === this.time) return;
    this.time = this.sfx.time = time;
    const from = blend(lightAt('day', this.level.look), this.light, this.light, 0);
    this.fade = { from, to: lightAt(time, this.level.look), t: 0 };
    this.warmLamps();
    this.sfx.dusk();
    this.on.dirty();
  }

  /** A stroke or drag is under way. */
  get busy(): boolean {
    return this.gesture !== null;
  }

  get hasLamp(): boolean {
    return this.items.placed.some((p) => this.items.has(p, 'lamp'));
  }

  /** The room now, and as it was found: rebuilt from the level, so nothing had to be kept. */
  takePhoto(): Shots {
    this.hand.select(null);
    this.emitActions();
    this.brush.hover(null);
    this.drawTool();
    this.itemsView.update(0);
    this.specks.points.visible = false;
    this.sfx.shutter();
    const found: { room?: RoomView; items?: ItemsView } = {};
    try {
      const after = this.stage.picture(1500, 1000);
      const square = this.stage.picture(900, 900, 1.2);
      const surfaces = buildSurfaces(this.level);
      if (this.sound) for (const s of surfaces) s.mask.settle(Channel.Damage, 255);
      const room = (found.room = new RoomView(this.level, surfaces, this.room));
      const items = (found.items = new ItemsView(new RoomItems(this.level, surfaces, this.catalog), surfaces));
      const day = lightAt('day', this.level.look);
      room.views.forEach((v) => v.sync());
      room.updateVisibility(this.stage.camera.position);
      room.setSky(day.sky);
      items.setSun(day.sunAt);
      items.update(0);
      this.room.group.visible = this.itemsView.group.visible = false;
      this.stage.scene.add(room.group, items.group);
      this.stage.setLight(day);
      return { after, pair: { before: this.stage.picture(900, 900, 1.2), after: square } };
    } finally {
      found.room?.dispose();
      found.items?.dispose();
      this.room.group.visible = this.itemsView.group.visible = true;
      this.applyLight();
      this.stage.restore();
    }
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
    if (this.arranging && this.tool !== 'hand') this.backToHand(); // nothing is left for a tool to do
    if (this.tool === 'hand') this.itemsView.nudge();
    else this.hintLeft = HINT_SECONDS;
  }

  /** Only furniture is left; the tools still work, for a change of mind. */
  private get arranging(): boolean {
    return this.step === 'furnish' || this.step === 'done';
  }

  private backToHand(): void {
    this.setTool('hand');
    this.on.tool('hand');
  }

  /** Boxes and furniture do not answer to a tool. Without a word that looks as if the game had stopped. */
  private remindOfHand(x: number, y: number): void {
    const what = this.arranging && this.itemsView.hit(this.aimer.cast(x, y))?.what.type;
    if (!what || (what === 'item' && this.toldTool)) return;
    this.toldTool = true;
    this.on.notice('tool-in-hand');
  }

  get currentStepName(): Step {
    return this.step;
  }

  captureMeta(): MetaSave {
    return {
      schemaVersion: SCHEMA_VERSION, levelId: this.level.id, savedAt: Date.now(),
      items: this.hand.settled, delivered: this.items.delivered, progress: this.overall(), thumb: this.thumb, wishes: [...this.granted], ...(this.helped.size && { helped: [...this.helped] }), ...(this.own.size && { own: [...this.own] }), ...(this.sound && { sound: true }), ...(this.time !== 'day' && { time: this.time }),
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
      if (!from) continue;
      restoreSurface(s, from);
      catchUp(s);
    }
    this.thumb = saved.meta.thumb;
    if (saved.meta.time && TIMES.includes(saved.meta.time)) this.time = saved.meta.time;
    this.items.delivered = saved.meta.delivered;
    const steps = (list: unknown) => new Set(STEPS.filter((s) => Array.isArray(list) && list.includes(s)));
    this.helped = steps(saved.meta.helped);
    this.own = steps(saved.meta.own);
    this.items.restore(saved.meta.items);
    this.items.clearDoorway();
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
          this.sparkle(s);
          this.sfx.chime();
        }
        // Laid all over again: on with the furniture, as after the first time.
        if (s.kind === 'floor' && this.arranging && s.mask.floorPatterns(1) === 1) {
          this.backToHand();
          this.on.notice('floor-again');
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
      this.specks.emit(new THREE.Vector3(0, this.level.room.height * 0.4, 0), { count: 16, colors: ['#e8485a', '#f27a86', '#ffb0b8'], shape: 'heart', size: 0.2, life: 1.7, speed: 0.5, gravity: -0.7, spread: new THREE.Vector3(1.4, 0.3, 1.2) });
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

  /** Steps up to and including `last` that are not finished. */
  choresUntil(last: Chore): Chore[] {
    const todo: Record<Chore, boolean> = {
      trash: this.items.trash.length > 0,
      repair: this.surfaces.some((s) => !s.repairDone),
      clean: this.surfaces.some((s) => !s.cleanDone),
      paint: this.surfaces.some((s) => s.kind === 'wall' && !s.paintDone),
      floor: this.level.mustLayFloor === true && !this.floor.paintDone,
    };
    return (Object.keys(todo) as Chore[]).slice(0, STEPS.indexOf(last) + 1).filter((c) => todo[c]);
  }

  /** Does the unfinished steps up to and including `last`, keeping whatever the player has done. One undo step. */
  assist(last: Chore): void {
    const chores = this.choresUntil(last);
    if (!chores.length || this.gesture) return;
    const state = () => ({ surfaces: this.surfaces.map(captureSurface), items: this.items.snapshot(), delivered: this.items.delivered, helped: this.helped });
    this.surfaces.forEach((s) => this.finishNow(s));
    let other = state();
    let undone = false;
    const without = (steps: ReadonlySet<Step>) => [...steps].filter((s) => !chores.some((c) => c === s));
    if (chores.includes('trash')) this.items.sweep([0, 0], [0, 0], Infinity);
    for (const s of this.surfaces) {
      if (chores.includes('repair') && !s.repairDone) s.repairDone = s.mask.settle(Channel.Damage, 255);
      if (chores.includes('clean') && !s.cleanDone) s.cleanDone = s.mask.settle(Channel.Dirt, 255);
      if (chores.includes('paint') && s.kind === 'wall' && !s.paintDone) {
        if (s.mask.paintProgress() > 0) s.mask.closeGaps(); // carries on with the player's own paint or paper
        else {
          s.paint ??= hexToRgb(this.brush.color);
          s.mask.settle(Channel.Paint, 255);
        }
        s.paintDone = true;
      }
    }
    if (chores.includes('floor')) {
      this.floor.mask.layRest(this.floor.mask.mainPattern() ?? this.layer.pattern.tile);
      this.floor.paintDone = true;
    }
    this.helped = new Set([...this.helped, ...chores]);
    this.own = new Set(without(this.own));
    const changed = () => this.surfaces.forEach((s) => this.on.dirty(s.id));
    this.history.push(() => {
      this.surfaces.forEach((s) => this.finishNow(s));
      const now = state();
      this.surfaces.forEach((s, i) => restoreSurface(s, other.surfaces[i]!));
      this.items.delivered = other.delivered;
      this.items.restore(other.items);
      this.helped = other.helped;
      // Only this help's own steps change hands: others may have been taken back in between.
      undone = !undone;
      this.own = new Set(undone ? [...this.own, ...chores] : without(this.own));
      other = now;
      this.hand.select(null);
      changed();
    });
    this.dyeing = null;
    this.hand.select(null);
    changed();
    this.sfx.chime();
    this.stage.invalidate(true);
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
      this.sfx.fanfare();
      this.takeThumb();
      const { width, depth, height } = this.level.room;
      this.specks.emit(new THREE.Vector3(0, height, 0), { count: 170, colors: CONFETTI, shape: 'chip', size: 0.11, life: 3, speed: 0.6, gravity: 2.2, spread: new THREE.Vector3(width / 2, 0.5, depth / 2) });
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
    if (!this.gesture) this.stage.glide(dt);
    this.animateSurfaces(dt);
    if (this.fade && (this.fade.t > 0 || this.stage.prepared)) {
      const f = this.fade;
      f.t = Math.min(1, f.t + dt / DUSK_SECONDS);
      blend(this.light, f.from, f.to, f.t * f.t * (3 - 2 * f.t));
      if (f.t >= 1) this.fade = null;
      this.applyLight();
    }
    if (this.itemsView.update(dt)) {
      this.itemsView.updateVisibility((id) => this.room.isWallVisible(id));
      this.stage.invalidate(true);
    }

    const active = this.brush.active;
    this.sfx.stroke(this.brush.currentTool, active && dt > 0 ? this.brush.travelled / dt : 0, this.brush.pose?.press ?? 0);
    if (active) this.shedFrom(this.brush.travelled);
    this.brush.travelled = 0;
    if (this.specks.update(dt, this.stage.halfHeight)) this.stage.invalidate();
    if (active) this.checkDone(active);

    let changed = false;
    for (const v of this.room.views) if (v.sync()) changed = true;
    if (changed) {
      this.stage.invalidate();
      this.emitProgress();
    }
    this.drawTool();
  }

  /** In view and not behind the player, who may be close enough to stand inside the room. */
  private isWallAhead(id: string): boolean {
    const [nx, , nz] = this.surfaces.find((s) => s.id === id)!.normal;
    const look = this.stage.camera.getWorldDirection(new THREE.Vector3());
    return this.room.isWallVisible(id) && look.x * nx + look.z * nz < 0;
  }

  /**
   * What lies under the fingers. Held while they stay about where they are: the view trails behind a pinch,
   * and looking again at every step would drift.
   */
  private zoomPoint(x: number, y: number): Vec3 {
    const z = this.zoomed;
    const now = performance.now();
    if (now - z.at > 200 || Math.hypot(x - z.x, y - z.y) > 24) {
      const [from, dir] = this.aimer.line(x, y);
      const along = (d: number): Vec3 => [from[0] + dir[0] * d, from[1] + dir[1] * d, from[2] + dir[2] * d];
      const d = Math.min(pickSurface(this.surfaces, from, dir)?.distance ?? Infinity, this.itemsView.hit(this.aimer.cast(x, y))?.d ?? Infinity);
      const ground = d < Infinity ? null : hitPlane(this.floor, from, dir);
      z.to = d < Infinity ? along(d) : ground && this.items.inYard(ground.x, ground.y) ? along(ground.distance) : this.rig.beside(from, dir);
      z.x = x;
      z.y = y;
    }
    z.at = now;
    return z.to;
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
      if (f.surface.mask.settle(f.channel, Math.max(1, Math.round(dt * 420)))) this.finishing.splice(i, 1);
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
    } else if (s.paint && !s.paintDone && s.mask.paintProgress() >= FINISH_AT && !s.mask.missingStrips().length) {
      s.paintDone = true;
      s.mask.closeGaps();
      this.celebrate(s, Channel.Paint);
      this.on.surfaceDone('paint', s);
    }
  }

  private celebrate(surface: Surface, channel: Channel): void {
    if (channel !== Channel.Paint) this.finishing.push({ surface, channel }); // closeGaps() has finished the paint
    this.shines.set(surface, -0.2);
    this.sparkle(surface);
    this.sfx.chime();
  }

  /** Lamplight and daylight need shaders of their own: built ahead, or the first change would freeze for a second or two. */
  private warmLamps(): void {
    this.itemsView.lamps.eachWay(() => this.stage.prepare());
  }

  private applyLight(): void {
    this.stage.setLight(this.light);
    this.room.setSky(this.light.sky);
    this.itemsView.setSun(this.light.sunAt);
    this.itemsView.setLamps(this.light.lamps);
  }

  /** Suds, plaster dust or drops of paint along the stroke. */
  private shedFrom(metres: number): void {
    const p = this.brush.pose;
    this.shed += metres;
    if (!p || this.shed < 0.05) return;
    const count = Math.min(4, Math.floor(this.shed / 0.05));
    this.shed = 0;
    if (p.x < 0 || p.y < 0 || p.x > p.surface.width || p.y > p.surface.height) return;
    const tool = this.brush.currentTool;
    const push = new THREE.Vector3(...p.surface.normal).multiplyScalar(0.35);
    const look: Pick<Burst, 'colors' | 'shape' | 'size' | 'gravity' | 'life'> =
      tool === 'clean' ? { colors: ['#ffffff', '#d8f0f6', '#bfe4ee'], shape: 'dot', size: 0.045, gravity: -0.3, life: 0.6 }
      : tool === 'paint' ? { colors: [this.brush.currentColor], shape: 'dot', size: 0.026, gravity: 4, life: 0.6 }
      : { colors: ['#d9cdb4', '#b7a888', '#efe6d2'], shape: 'chip', size: 0.05, gravity: 5, life: 0.8 };
    this.specks.emit(onSurface(p.surface, p.x, p.y), { ...look, count, speed: 0.3, push, spread: new THREE.Vector3(p.shape.rx, p.shape.rx, p.shape.rx).multiplyScalar(0.5) });
  }

  private puff(at: THREE.Vector3, count: number, spread?: THREE.Vector3): void {
    this.specks.emit(at, { count, colors: ['#f3e9d6', '#d9cbb0'], shape: 'dot', size: 0.07, life: 0.55, speed: 0.4, gravity: -0.15, ...(spread && { spread }) });
  }

  private sparkle(s: Surface): void {
    const spread = new THREE.Vector3(...s.u).multiplyScalar(s.width / 2).add(new THREE.Vector3(...s.v).multiplyScalar(s.height / 2));
    spread.set(Math.abs(spread.x), Math.abs(spread.y), Math.abs(spread.z));
    this.specks.emit(onSurface(s, s.width / 2, s.height / 2, 0.08), { count: Math.min(40, 8 + Math.round(s.width * s.height * 2)), colors: ['#fff6cf', '#ffe08a', '#ffffff'], shape: 'star', size: 0.17, life: 1, speed: 0.12, gravity: -0.1, spread });
  }

  /** Completes a running auto-finish at once, so undo sees a stable state. */
  private finishNow(s: Surface): void {
    for (let i = this.finishing.length - 1; i >= 0; i--) if (this.finishing[i]!.surface === s) this.finishing.splice(i, 1);
    if (s.repairDone) s.mask.settle(Channel.Damage, 255);
    if (s.cleanDone) s.mask.settle(Channel.Dirt, 255);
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
      furnish: this.items.total ? this.items.unpacked / this.items.total : 1,
    };
  }

  private emitActions(): void {
    const holding = this.tool === 'hand' && this.hand.selected !== null;
    const { delivered } = this.items;
    this.on.actions({
      undo: this.history.canUndo, redo: this.history.canRedo,
      help: this.step !== 'furnish' && this.step !== 'done',
      rotate: holding && this.hand.canRotate(), store: holding && delivered, dye: holding, depot: delivered,
    });
  }

  private view(s: Surface) {
    return this.room.views.find((v) => v.surface === s)!;
  }
}
