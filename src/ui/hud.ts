import type { LevelDef } from '../core/room';
import type { TimeOfDay } from '../core/save';
import type { Progress, ToolId } from '../game';
import type { FingerMode } from '../input/router';
import type { LayMode } from '../tools/layTool';
import type { Wish } from '../core/wishes';
import { FLOORS, floorCanvas } from '../render/floors';
import { PAPERS, paperCanvas } from '../render/papers';
import { el, loadPref, savePref } from './dom';
import { PaintPanel } from './paintPanel';
import { showMixer, type MixerActions } from './mixer';
import { sizer } from './sizer';
import type { Sized } from '../core/brush';

export interface HudActions extends MixerActions {
  tool(id: ToolId): void;
  color(hex: string, live: boolean): void;
  pattern(mode: LayMode, index: number): void;
  size(tool: Sized, value: number): void;
  /** Null = the colour it came in. */
  dye(hex: string | null): void;
  hint(): void;
  mute(muted: boolean): void;
  music(on: boolean): void;
  /** Next time of day. */
  light(): void;
  photo(): void;
  fingers(mode: FingerMode): void;
  undo(): void;
  redo(): void;
  rotate(): void;
  store(): void;
  depot(): void;
  /** The player would rather not do this step. */
  help(): void;
  /** The colour panel opened; the store room lies in the same place. */
  dyeing(): void;
  home(): void;
  exportSave(): void;
  importSave(): void;
  restart(): void;
  /** Nothing but the room. */
  rest(): void;
}

export interface ActionState {
  undo: boolean;
  redo: boolean;
  rotate: boolean;
  store: boolean;
  dye: boolean;
  depot: boolean;
  /** The current step is one the game can do. */
  help: boolean;
}

/** The same phone layouts as in style.css. */
const TALL = '(max-width: 500px) and (min-height: 501px)';
const WIDE = '(max-height: 500px)';
const HAND_KEY = 'babi.hand';
const SOUND_KEY = 'babi.sound';
const MUSIC_KEY = 'babi.music';
const TIME_LOOK: Record<TimeOfDay, [icon: string, label: string]> = { day: ['☀️', 'Ban ngày'], dusk: ['🌇', 'Hoàng hôn'], night: ['🌙', 'Buổi tối'] };
export const soundPrefs = () => ({ muted: loadPref(SOUND_KEY) === 'off', music: loadPref(MUSIC_KEY) !== 'off' });
const BAR_NAMES: Record<keyof Progress, string> = { trash: 'Dọn rác', repair: 'Sửa tường', clean: 'Lau dọn', paint: 'Sơn', floor: 'Lát sàn', furnish: 'Xếp đồ' };

/** Toolbar, panels, progress and toasts. Plain DOM: large targets, no text inputs (avoids iPad Scribble). */
export class Hud {
  /** On phones: where the middle of the free space is, in pixels from the middle of the screen, and the scale at which the room fits it. */
  onRoom: (x: number, y: number, scale: number) => void = () => {};
  private readonly resized = new ResizeObserver(() => this.arrange());
  private readonly tools = new Map<ToolId, HTMLButtonElement>();
  private readonly panels: Partial<Record<ToolId, HTMLElement>>;
  private readonly bars = new Map<string, HTMLElement>();
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly storeBtn: HTMLButtonElement;
  private readonly depotBtn: HTMLButtonElement;
  private resting = false;
  private readonly helpBtn: HTMLButtonElement;
  private readonly dyeBtn: HTMLButtonElement;
  private dyePanel: { root: HTMLElement; paint: PaintPanel } | null = null;
  private readonly wishBox: HTMLDivElement;
  private readonly wishBtn: HTMLButtonElement;
  private readonly timeBtn: HTMLButtonElement;
  private readonly cheer: HTMLDivElement;
  private cheerTimer = 0;
  private readonly cheers: string[] = [];
  private mixer: HTMLElement | null = null;
  private card: HTMLElement | null = null;
  private readonly prompts: HTMLDivElement;
  private readonly toastBox: HTMLDivElement;
  private toastTimer = 0;
  private readonly waiting: string[] = [];
  private current: ToolId = 'hand';

  constructor(private readonly root: HTMLElement, private readonly level: LevelDef, private readonly act: HudActions) {
    root.dataset.hand = loadPref(HAND_KEY) === 'left' ? 'left' : 'right';

    const top = el('div', 'progress', '', root);
    root.classList.toggle('free', !!level.free);
    if (level.free) el('strong', '', level.name, top);
    else for (const [id, name] of Object.entries(BAR_NAMES)) if ((id !== 'floor' || level.mustLayFloor) && (id !== 'repair' || level.damage)) this.bars.set(id, this.bar(top, name, id));

    const bar = el('div', 'toolbar', '', root);
    this.toolButton(bar, 'hand', '🖐️', 'Tay');
    if (level.damage) this.toolButton(bar, 'repair', '🪛', 'Sửa tường');
    if (!level.free) this.toolButton(bar, 'clean', '🧽', 'Lau');
    this.toolButton(bar, 'paint', '🖌️', 'Sơn');
    this.toolButton(bar, 'paper', '📜', 'Giấy dán');
    this.toolButton(bar, 'tile', '🧱', 'Lát sàn');
    if (!level.free) this.button(bar, '💡', 'Gợi ý', () => act.hint());
    this.helpBtn = this.button(bar, '⏭️', 'Làm giúp', () => act.help());
    this.depotBtn = this.button(bar, '🪑', 'Kho đồ', () => act.depot());

    const paint = new PaintPanel(level.paints, (hex, live) => act.color(hex, live)).root;
    const floor = this.patternPanel('tile', level.floors, FLOORS.map((_, i) => i), (i) => FLOORS[i]!.name, floorCanvas);
    const paper = this.patternPanel('paper', level.papers, PAPERS.map((_, i) => i).slice(1), (i) => PAPERS[i]!.name, paperCanvas); // 0 is the torn old one
    const clean = el('div', 'panel slim');
    const repair = el('div', 'panel slim');
    this.panels = { clean, repair, paint, tile: floor, paper };
    const percent = (v: number) => `${Math.round(v * 100)}%`;
    clean.append(sizer('clean', 'Cỡ giẻ lau', percent, (v) => act.size('clean', v)));
    repair.append(sizer('repair', 'Cỡ dao cạo', percent, (v) => act.size('repair', v)));
    paint.prepend(sizer('paint', 'Cỡ con lăn', percent, (v) => act.size('paint', v)));
    floor.prepend(sizer('tile', 'Mỗi lần lát', (v) => `${v} × ${v} ô`, (v) => act.size('tile', v)));
    paper.prepend(sizer('paper', 'Mỗi lần dán', (v) => `${v} dải`, (v) => act.size('paper', v)));
    root.append(...Object.values(this.panels));

    const held = el('div', 'held', '', root);
    this.rotateBtn = this.button(held, '🔃', 'Xoay đồ', () => act.rotate());
    this.dyeBtn = this.button(held, '🎨', 'Đổi màu', () => this.toggleDye());
    this.storeBtn = this.button(held, '📦', 'Cất đi', () => act.store());

    const side = el('div', 'sidebar', '', root);
    this.button(side, '🏠', 'Phòng', () => act.home());
    this.wishBtn = this.button(side, '💌', 'Nguyện vọng', () => (this.wishBox.hidden = !this.wishBox.hidden));
    this.wishBtn.classList.add('count');
    this.wishBtn.hidden = !!level.free;
    this.timeBtn = this.button(side, ...TIME_LOOK.day, () => act.light());
    this.button(side, '📷', 'Chụp ảnh', () => act.photo());
    this.undoBtn = this.button(side, '↩️', 'Hoàn tác', () => act.undo());
    this.redoBtn = this.button(side, '↪️', 'Làm lại', () => act.redo());
    const gear = this.button(side, '⚙️', 'Cài đặt', () => {
      menu.hidden = !menu.hidden;
      gear.ariaExpanded = String(!menu.hidden);
    });
    gear.ariaExpanded = 'false';
    const menu = el('div', 'menu', '', side);
    menu.hidden = true;
    const mute = this.button(menu, '🔊', 'Âm thanh', () => {
      const off = mute.ariaPressed !== 'true';
      mute.ariaPressed = String(off);
      mute.firstElementChild!.textContent = off ? '🔇' : '🔊';
      savePref(SOUND_KEY, off ? 'off' : 'on');
      act.mute(off);
    });
    const music = this.button(menu, '🎵', 'Nhạc', () => {
      const on = music.ariaPressed !== 'true';
      show(on);
      savePref(MUSIC_KEY, on ? 'on' : 'off');
      act.music(on);
    });
    const show = (on: boolean) => {
      music.ariaPressed = String(on);
      music.classList.toggle('off', !on);
    };
    const prefs = soundPrefs();
    show(prefs.music);
    if (prefs.muted) {
      mute.ariaPressed = 'true';
      mute.firstElementChild!.textContent = '🔇';
    }
    this.button(menu, '🎚️', 'Âm lượng', () => {
      gear.click();
      this.mixer?.remove();
      this.mixer = showMixer(root, { muted: soundPrefs().muted, music: !soundPrefs().music }, act);
    });
    this.button(menu, '↔️', 'Đổi bên', () => {
      root.dataset.hand = root.dataset.hand === 'left' ? 'right' : 'left';
      savePref(HAND_KEY, root.dataset.hand);
      this.arrange();
    }).classList.add('swap');
    const modes: [FingerMode, string, string][] = [
      ['auto', '✋', 'Ngón tay: tự động'],
      ['camera', '🔄', 'Ngón tay: chỉ xoay'],
      ['draw', '👆', 'Ngón tay: cũng vẽ'],
    ];
    let m = 0;
    const fingers = this.button(menu, '✋', 'Ngón tay', () => {
      m = (m + 1) % modes.length;
      const [mode, icon, label] = modes[m]!;
      fingers.firstElementChild!.textContent = icon;
      this.toast(label);
      act.fingers(mode);
    });
    this.button(menu, '📤', 'Xuất save', () => act.exportSave());
    this.button(menu, '📥', 'Nhập save', () => act.importSave());
    this.button(menu, '🌧️', 'Ngồi ngắm', () => {
      gear.click();
      act.rest();
    });
    this.button(menu, level.free ? '🗑️' : '🧹', level.free ? 'Xóa phòng' : 'Chơi lại', () => act.restart());

    this.wishBox = el('div', 'wishes', '', root);
    this.wishBox.hidden = true;
    this.cheer = el('div', 'cheer', '', root);
    this.prompts = el('div', 'prompts', '', root);
    this.toastBox = el('div', 'toast', '', root);
    this.toastBox.setAttribute('role', 'status');
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest('button');
      if (button && !this.card?.contains(button)) this.closeCard();
    }, true);
    for (const box of [root, top, bar, side, ...Object.values(this.panels)]) this.watch(box);
    this.setTool('hand');
    this.actions({ undo: false, redo: false, rotate: false, store: false, dye: false, depot: false, help: true });
  }

  /** Phones have no room to spare: everything that opens at an edge moves the room, and the messages, out of its way. */
  arrange(): void {
    const { root } = this;
    const [w, h] = [root.clientWidth, root.clientHeight];
    const tall = matchMedia(TALL).matches;
    if (!tall && !matchMedia(WIDE).matches) {
      root.style.removeProperty('--sheet');
      this.onRoom(0, 0, 1);
      return;
    }
    let [left, right, bottom] = [0, w, h];
    const top = root.querySelector('.progress')!.getBoundingClientRect().bottom;
    for (const box of root.querySelectorAll('.toolbar, .sidebar, .panel, .depot')) {
      const r = box.getBoundingClientRect();
      if (!r.height || !r.width) continue;
      if (box.matches('.depot') || (tall && !box.matches('.sidebar'))) bottom = Math.min(bottom, r.top);
      else if (tall) continue;
      else if (r.left + r.right < w) left = Math.max(left, r.right);
      else right = Math.min(right, r.left);
    }
    root.style.setProperty('--sheet', `${h - bottom}px`);
    // The buttons of a selected piece only count beside an open panel: the room must not jump at every tap on a chair.
    const held = root.querySelector('.held')!.getBoundingClientRect();
    if (held.width && root.querySelector('.panel:not([hidden])')) {
      if (tall) bottom -= held.height + 10;
      else if (held.left + held.right < w) left = Math.max(left, held.right);
      else right = Math.min(right, held.left);
    }
    // A room as first seen, unscaled: nearly the full width upright, three quarters of the height on its side.
    const [rw, rh] = tall ? [w * 0.92, w * 0.8] : [h * 0.94, h * 0.8];
    const scale = Math.max(0.6, Math.min(1, (right - left) / rw, (bottom - top) / rh));
    this.onRoom(Math.round((left + right - w) / 2), Math.round((top + bottom - h) / 2), scale);
  }

  /** Lets the layout follow a box that opens, closes or changes size. */
  watch(box: HTMLElement): void {
    this.resized.observe(box);
  }

  progress(p: Progress): void {
    for (const [k, row] of this.bars) this.setBar(row, p[k as keyof Progress]);
  }

  time(t: TimeOfDay): void {
    const [icon, label] = TIME_LOOK[t];
    this.timeBtn.firstElementChild!.textContent = icon;
    this.timeBtn.lastElementChild!.textContent = label;
  }

  /** The owner's list, and how much of it came true. */
  wishes(list: readonly Wish[], granted: ReadonlySet<string>): void {
    this.wishBox.replaceChildren();
    el('strong', '', `Nguyện vọng của chủ nhà · ${granted.size}/${list.length}`, this.wishBox);
    for (const w of list) {
      const row = el('div', granted.has(w.id) ? 'wish done' : 'wish', '', this.wishBox);
      el('span', '', granted.has(w.id) ? '❤️' : '🤍', row);
      el('span', '', w.text, row);
    }
    this.wishBtn.lastElementChild!.textContent = `${granted.size}/${list.length}`;
    this.wishBtn.ariaLabel = `Nguyện vọng ${granted.size}/${list.length}`;
  }

  /** A granted wish gets its own bubble, so step messages cannot hide it. */
  /** While someone only looks at the room, messages wait. */
  rest(on: boolean): void {
    this.resting = on;
    if (on && this.cheerTimer) {
      this.cheers.unshift(this.cheer.textContent);
      clearTimeout(this.cheerTimer);
    }
    if (!this.cheerTimer || on) this.nextCheer();
    if (!on) for (const text of this.waiting.splice(0)) this.aside(text);
  }

  celebrate(text: string): void {
    this.cheers.push(text);
    if (!this.cheerTimer) this.nextCheer();
  }

  /** One after the other, so each can be read. */
  private nextCheer(): void {
    const text = this.card || this.resting ? undefined : this.cheers.shift(); // the card lies over the bubble
    this.cheer.classList.toggle('on', text !== undefined);
    if (text !== undefined) this.cheer.textContent = text;
    this.cheerTimer = text === undefined ? 0 : window.setTimeout(() => this.nextCheer(), 3600);
  }

  /** Praise for a finished room. */
  finished(title: string, text: string): void {
    this.ask(`🎉 ${title}`, text, [['Trang trí tiếp', () => {}], ['Chụp ảnh', () => this.act.photo()], ['Chọn phòng khác', () => this.act.home()]]);
  }

  /** A card that stays until the player picks something, here or on any other button. */
  ask(title: string, text: string, choices: readonly (readonly [string, () => void])[]): void {
    this.closeCard();
    if (this.cheerTimer) {
      // Whatever was being said is said again afterwards.
      this.cheers.unshift(this.cheer.textContent);
      clearTimeout(this.cheerTimer);
    }
    const box = (this.card = el('div', 'finished'));
    this.nextCheer();
    this.prompts.prepend(box);
    el('strong', '', title, box);
    el('p', '', text, box);
    const row = el('div', 'finished-row', '', box);
    for (const [label, run] of choices)
      el('button', '', label, row).onclick = () => {
        this.closeCard();
        run();
      };
  }

  private closeCard(): void {
    if (!this.card) return;
    this.card.remove();
    this.card = null;
    if (!this.cheerTimer) this.nextCheer();
  }

  private toggleDye(): void {
    if (!this.dyePanel) {
      const paint = new PaintPanel(this.level.paints, (hex) => this.act.dye(hex));
      el('button', 'original', 'Trả màu gốc', paint.root).onclick = () => this.act.dye(null);
      paint.root.classList.add('dye');
      paint.root.hidden = true;
      this.root.append(paint.root);
      this.watch(paint.root);
      this.dyePanel = { root: paint.root, paint };
    }
    this.dyePanel.root.hidden = !this.dyePanel.root.hidden;
    this.dyePanel.paint.refresh();
    if (!this.dyePanel.root.hidden) this.act.dyeing();
  }

  closeDye(): void {
    if (this.dyePanel) this.dyePanel.root.hidden = true;
  }

  actions(a: ActionState): void {
    this.undoBtn.disabled = !a.undo;
    this.redoBtn.disabled = !a.redo;
    this.rotateBtn.hidden = !a.rotate;
    this.storeBtn.hidden = !a.store;
    this.dyeBtn.hidden = !a.dye;
    if (!a.dye && this.dyePanel) this.dyePanel.root.hidden = true;
    this.depotBtn.hidden = !a.depot;
    this.helpBtn.hidden = !a.help;
    this.root.classList.toggle('crowded', a.depot && a.help); // only after undoing past the delivery
  }

  /** Stays until answered; separate from toasts so they cannot replace it. */
  prompt(text: string, label: string, run: () => void): void {
    for (const old of this.prompts.children) if (old.firstChild?.textContent === text) old.remove();
    const box = el('div', 'prompt', text, this.prompts);
    el('button', '', label, box).onclick = () => {
      box.remove();
      run();
    };
    el('button', 'later', 'Để sau', box).onclick = () => box.remove();
  }

  toast(text: string): void {
    if (this.resting) {
      this.waiting.push(text);
      return;
    }
    clearTimeout(this.toastTimer);
    this.toastBox.textContent = text;
    this.toastBox.classList.add('on');
    this.toastTimer = window.setTimeout(() => {
      this.toastBox.classList.remove('on');
      const next = this.resting ? undefined : this.waiting.shift();
      if (next) this.toast(next);
    }, 2800);
  }

  /** For news that has nothing to do with the room: never covers what the game is telling the player. */
  aside(text: string): void {
    if (this.toastBox.classList.contains('on')) this.waiting.push(text);
    else this.toast(text);
  }

  /** Reflects the active tool without triggering it. */
  setTool(id: ToolId): void {
    this.current = id;
    this.closeCard(); // it was about the step before
    for (const [k, b] of this.tools) b.ariaPressed = String(k === id);
    for (const [k, p] of Object.entries(this.panels)) p.hidden = k !== id;
  }

  /** This room's own patterns first, then all the others. Pictures are drawn when the panel is first opened, a few at a time. */
  private patternPanel(mode: LayMode, own: readonly number[], all: readonly number[], name: (i: number) => string, picture: (i: number) => HTMLCanvasElement): HTMLElement {
    const box = el('div', 'panel patterns');
    const list = el('div', 'floors', '', box);
    const waiting: (() => void)[] = [];
    const add = (index: number) => {
      const b = el('button', 'floor', '', list);
      // Two repeats each way, at the sharpness of a Retina screen.
      const art = el('canvas', 'floor-art', '', b);
      art.width = art.height = 104;
      waiting.push(() => {
        const [g, p] = [art.getContext('2d')!, picture(index)];
        for (const x of [0, 52]) for (const y of [0, 52]) g.drawImage(p, x, y, 52, 52);
      });
      el('span', '', name(index), b);
      b.ariaPressed = String(index === own[0]);
      b.onclick = () => {
        for (const other of list.querySelectorAll('.floor')) other.ariaPressed = String(other === b);
        this.act.pattern(mode, index);
      };
    };
    el('strong', '', 'Hợp với phòng', list);
    own.forEach(add);
    el('strong', '', 'Mẫu khác', list);
    all.filter((i) => !own.includes(i)).forEach(add);
    const draw = () => {
      waiting.splice(0, 4).forEach((job) => job());
      if (waiting.length) setTimeout(draw, 16);
    };
    const seen = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return;
      seen.disconnect();
      draw();
    });
    seen.observe(box);
    return box;
  }

  private toolButton(parent: HTMLElement, id: ToolId, icon: string, label: string): void {
    const b = this.button(parent, icon, label, () => {
      const panel = this.panels[id];
      // Tapping the active tool folds its panel away, to see more of the room.
      if (this.current === id && panel) {
        panel.hidden = !panel.hidden;
        return;
      }
      this.setTool(id);
      this.act.tool(id);
    });
    this.tools.set(id, b);
  }

  private button(parent: HTMLElement, icon: string, label: string, run: () => void): HTMLButtonElement {
    const b = el('button', 'btn', '', parent);
    el('span', 'icon', icon, b).ariaHidden = 'true';
    el('span', 'label', label, b);
    b.onclick = run;
    return b;
  }

  private bar(parent: HTMLElement, label: string, id: string): HTMLElement {
    const row = el('div', 'bar', '', parent);
    row.dataset.id = id;
    el('span', 'bar-label', label, row);
    el('i', '', '', el('span', 'track', '', row));
    el('b', '', '0%', row);
    return row;
  }

  private setBar(row: HTMLElement, value: number): void {
    // Floor, so 100% only ever means finished.
    const pct = value >= 1 ? 100 : Math.floor(value * 100 + 1e-6);
    const text = `${pct}%`;
    const b = row.querySelector('b')!;
    if (b.textContent === text) return;
    b.textContent = text;
    row.querySelector('i')!.style.transform = `scaleX(${pct / 100})`;
  }
}
