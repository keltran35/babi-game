import { PAINTS } from '../content/palette';
import type { ToolId } from '../tools/strokeTool';
import type { FingerMode } from '../input/router';

export interface HudActions {
  tool(id: ToolId): void;
  color(hex: string): void;
  hint(): void;
  mute(muted: boolean): void;
  fingers(mode: FingerMode): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '', parent?: HTMLElement) => {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  parent?.append(n);
  return n;
};

const HAND_KEY = 'babi.hand';

/** Toolbar, colours, progress and toasts. Plain DOM: large targets, no text inputs (avoids iPad Scribble). */
export class Hud {
  private readonly tools = new Map<ToolId, HTMLButtonElement>();
  private readonly swatches = new Map<string, HTMLButtonElement>();
  private readonly palette: HTMLDivElement;
  private readonly cleanBar: HTMLElement;
  private readonly paintBar: HTMLElement;
  private readonly toastBox: HTMLDivElement;
  private toastTimer = 0;

  constructor(root: HTMLElement, private readonly act: HudActions) {
    root.dataset.hand = localStorage.getItem(HAND_KEY) === 'left' ? 'left' : 'right';

    const top = el('div', 'progress', '', root);
    this.cleanBar = this.bar(top, 'Lau dọn', 'clean');
    this.paintBar = this.bar(top, 'Sơn tường', 'paint');

    const bar = el('div', 'toolbar', '', root);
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
    const mute = this.button(side, '🔊', 'Âm thanh', () => {
      const off = mute.ariaPressed !== 'true';
      mute.ariaPressed = String(off);
      mute.firstElementChild!.textContent = off ? '🔇' : '🔊';
      act.mute(off);
    });
    this.button(side, '↔️', 'Đổi bên', () => {
      root.dataset.hand = root.dataset.hand === 'left' ? 'right' : 'left';
      localStorage.setItem(HAND_KEY, root.dataset.hand);
    });
    const modes: [FingerMode, string, string][] = [
      ['auto', '✋', 'Ngón tay: tự động'],
      ['camera', '🔄', 'Ngón tay: chỉ xoay'],
      ['draw', '👆', 'Ngón tay: cũng vẽ'],
    ];
    let m = 0;
    const fingers = this.button(side, '✋', 'Ngón tay', () => {
      m = (m + 1) % modes.length;
      const [mode, icon, label] = modes[m]!;
      fingers.firstElementChild!.textContent = icon;
      this.toast(label);
      act.fingers(mode);
    });

    this.toastBox = el('div', 'toast', '', root);
    this.toastBox.setAttribute('role', 'status');
    this.selectTool('clean');
    this.selectColor(PAINTS[0].hex);
  }

  progress(clean: number, paint: number): void {
    this.setBar(this.cleanBar, clean);
    this.setBar(this.paintBar, paint);
  }

  toast(text: string, action?: { label: string; run(): void }): void {
    clearTimeout(this.toastTimer);
    this.toastBox.textContent = text;
    if (action) el('button', 'toast-action', action.label, this.toastBox).onclick = action.run;
    this.toastBox.classList.add('on');
    if (!action) this.toastTimer = window.setTimeout(() => this.toastBox.classList.remove('on'), 2800);
  }

  private selectTool(id: ToolId): void {
    for (const [k, b] of this.tools) b.ariaPressed = String(k === id);
    this.palette.hidden = id !== 'paint';
  }

  private selectColor(hex: string): void {
    for (const [k, b] of this.swatches) b.ariaPressed = String(k === hex);
  }

  private toolButton(parent: HTMLElement, id: ToolId, icon: string, label: string): void {
    const b = this.button(parent, icon, label, () => {
      this.selectTool(id);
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
