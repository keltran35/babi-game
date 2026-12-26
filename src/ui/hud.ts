import type { LevelDef } from '../core/room';
import type { Progress, ToolId } from '../game';
import type { FingerMode } from '../input/router';
import { FLOORS, floorCanvas } from '../render/floors';
import { el, loadPref, savePref } from './dom';
import { PaintPanel } from './paintPanel';

export interface HudActions {
  tool(id: ToolId): void;
  color(hex: string, live: boolean): void;
  floor(pattern: number): void;
  hint(): void;
  mute(muted: boolean): void;
  fingers(mode: FingerMode): void;
  undo(): void;
  redo(): void;
  rotate(): void;
  store(): void;
  depot(): void;
  home(): void;
  exportSave(): void;
  importSave(): void;
  restart(): void;
}

export interface ActionState {
  undo: boolean;
  redo: boolean;
  rotate: boolean;
  store: boolean;
  depot: boolean;
}

const HAND_KEY = 'babi.hand';
const BAR_NAMES: Record<keyof Progress, string> = { trash: 'Dọn rác', clean: 'Lau dọn', paint: 'Sơn', floor: 'Lát sàn', furnish: 'Xếp đồ' };

/** Toolbar, panels, progress and toasts. Plain DOM: large targets, no text inputs (avoids iPad Scribble). */
export class Hud {
  private readonly tools = new Map<ToolId, HTMLButtonElement>();
  private readonly panels: Partial<Record<ToolId, HTMLElement>>;
  private readonly bars = new Map<string, HTMLElement>();
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly storeBtn: HTMLButtonElement;
  private readonly depotBtn: HTMLButtonElement;
  private readonly prompts: HTMLDivElement;
  private readonly toastBox: HTMLDivElement;
  private toastTimer = 0;
  private current: ToolId = 'hand';

  constructor(root: HTMLElement, level: LevelDef, private readonly act: HudActions) {
    root.dataset.hand = loadPref(HAND_KEY) === 'left' ? 'left' : 'right';

    const top = el('div', 'progress', '', root);
    for (const [id, name] of Object.entries(BAR_NAMES)) if (id !== 'floor' || level.mustLayFloor) this.bars.set(id, this.bar(top, name, id));

    const bar = el('div', 'toolbar', '', root);
    this.toolButton(bar, 'hand', '🖐️', 'Tay');
    this.toolButton(bar, 'clean', '🧽', 'Lau');
    this.toolButton(bar, 'paint', '🖌️', 'Sơn');
    this.toolButton(bar, 'tile', '🧱', 'Lát sàn');
    this.button(bar, '💡', 'Gợi ý', () => act.hint());
    this.depotBtn = this.button(bar, '🪑', 'Kho đồ', () => act.depot());

    const paint = new PaintPanel(level.paints, (hex, live) => act.color(hex, live)).root;
    const floor = this.floorPanel(level);
    root.append(paint, floor);
    this.panels = { paint, tile: floor };

    const held = el('div', 'held', '', root);
    this.rotateBtn = this.button(held, '🔃', 'Xoay đồ', () => act.rotate());
    this.storeBtn = this.button(held, '📦', 'Cất đi', () => act.store());

    const side = el('div', 'sidebar', '', root);
    this.button(side, '🏠', 'Phòng', () => act.home());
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
      act.mute(off);
    });
    this.button(menu, '↔️', 'Đổi bên', () => {
      root.dataset.hand = root.dataset.hand === 'left' ? 'right' : 'left';
      savePref(HAND_KEY, root.dataset.hand);
    });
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
    this.button(menu, '🧹', 'Chơi lại', () => act.restart());

    this.prompts = el('div', 'prompts', '', root);
    this.toastBox = el('div', 'toast', '', root);
    this.toastBox.setAttribute('role', 'status');
    this.setTool('hand');
    this.actions({ undo: false, redo: false, rotate: false, store: false, depot: false });
  }

  progress(p: Progress): void {
    for (const [k, row] of this.bars) this.setBar(row, p[k as keyof Progress]);
  }

  actions(a: ActionState): void {
    this.undoBtn.disabled = !a.undo;
    this.redoBtn.disabled = !a.redo;
    this.rotateBtn.hidden = !a.rotate;
    this.storeBtn.hidden = !a.store;
    this.depotBtn.hidden = !a.depot;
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
    clearTimeout(this.toastTimer);
    this.toastBox.textContent = text;
    this.toastBox.classList.add('on');
    this.toastTimer = window.setTimeout(() => this.toastBox.classList.remove('on'), 2800);
  }

  /** Reflects the active tool without triggering it. */
  setTool(id: ToolId): void {
    this.current = id;
    for (const [k, b] of this.tools) b.ariaPressed = String(k === id);
    for (const [k, p] of Object.entries(this.panels)) p.hidden = k !== id;
  }

  private floorPanel(level: LevelDef): HTMLElement {
    const box = el('div', 'panel floors');
    level.floors.forEach((index, i) => {
      const b = el('button', 'floor', '', box);
      const art = el('span', 'floor-art', '', b);
      art.style.backgroundImage = `url(${floorCanvas(index).toDataURL()})`;
      el('span', '', FLOORS[index]!.name, b);
      b.ariaPressed = String(i === 0);
      b.onclick = () => {
        for (const other of box.children) other.ariaPressed = String(other === b);
        this.act.floor(index);
      };
    });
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
