import { PAINTS } from '../content/palette';
import type { Progress, ToolId } from '../game';
import type { FingerMode } from '../input/router';

export interface HudActions {
  tool(id: ToolId): void;
  color(hex: string): void;
  hint(): void;
  mute(muted: boolean): void;
  fingers(mode: FingerMode): void;
  undo(): void;
  redo(): void;
  rotate(): void;
  exportSave(): void;
  importSave(): void;
  restart(): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '', parent?: HTMLElement) => {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  parent?.append(n);
  return n;
};

const HAND_KEY = 'babi.hand';

// Storage throws when the browser blocks site data; the game must still run.
function loadHand(): string {
  try {
    return localStorage.getItem(HAND_KEY) === 'left' ? 'left' : 'right';
  } catch {
    return 'right';
  }
}
function saveHand(hand: string): void {
  try {
    localStorage.setItem(HAND_KEY, hand);
  } catch {
    // Not remembered, nothing else to do.
  }
}

/** Toolbar, colours, progress and toasts. Plain DOM: large targets, no text inputs (avoids iPad Scribble). */
export class Hud {
  private readonly tools = new Map<ToolId, HTMLButtonElement>();
  private readonly swatches = new Map<string, HTMLButtonElement>();
  private readonly palette: HTMLDivElement;
  private readonly bars: Record<keyof Progress, HTMLElement>;
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly prompts: HTMLDivElement;
  private readonly toastBox: HTMLDivElement;
  private toastTimer = 0;

  constructor(root: HTMLElement, private readonly act: HudActions) {
    root.dataset.hand = loadHand();

    const top = el('div', 'progress', '', root);
    this.bars = {
      trash: this.bar(top, 'Dọn rác', 'trash'),
      clean: this.bar(top, 'Lau dọn', 'clean'),
      paint: this.bar(top, 'Sơn', 'paint'),
      furnish: this.bar(top, 'Xếp đồ', 'furnish'),
    };

    const bar = el('div', 'toolbar', '', root);
    this.toolButton(bar, 'hand', '🖐️', 'Tay');
    this.rotateBtn = this.button(bar, '🔃', 'Xoay đồ', () => act.rotate());
    this.toolButton(bar, 'clean', '🧽', 'Lau');
    this.toolButton(bar, 'paint', '🖌️', 'Sơn');
    this.palette = el('div', 'palette', '', bar);
    for (const p of PAINTS) {
      const b = el('button', 'swatch', '', this.palette);
      b.style.background = p.hex;
      b.ariaLabel = p.name;
      b.title = p.name;
      b.onclick = () => {
        this.selectColor(p.hex);
        act.color(p.hex);
      };
      this.swatches.set(p.hex, b);
    }
    this.button(bar, '💡', 'Gợi ý', () => act.hint());

    const side = el('div', 'sidebar', '', root);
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
      saveHand(root.dataset.hand);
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
    this.actions({ undo: false, redo: false, rotate: false });
    this.selectColor(PAINTS[0].hex);
  }

  progress(p: Progress): void {
    for (const k of Object.keys(p) as (keyof Progress)[]) this.setBar(this.bars[k], p[k]);
  }

  actions(a: { undo: boolean; redo: boolean; rotate: boolean }): void {
    this.undoBtn.disabled = !a.undo;
    this.redoBtn.disabled = !a.redo;
    this.rotateBtn.hidden = !a.rotate;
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
    for (const [k, b] of this.tools) b.ariaPressed = String(k === id);
    this.palette.hidden = id !== 'paint';
  }

  private selectColor(hex: string): void {
    for (const [k, b] of this.swatches) b.ariaPressed = String(k === hex);
  }

  private toolButton(parent: HTMLElement, id: ToolId, icon: string, label: string): void {
    const b = this.button(parent, icon, label, () => {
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
