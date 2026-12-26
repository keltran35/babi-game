import { el, loadPref, savePref } from './dom';
import { hexToHsv, hsvToHex, type Hsv } from './color';

const KEY = 'babi.colors';
const MAX_SAVED = 8;
const HEX = /^#[0-9a-f]{6}$/;
/** Shared by the wall and furniture panels. */
let mine: string[] | null = null;

/** Suggested colours, the player's own colours, and a mixer (saturation/brightness square plus hue bar). */
export class PaintPanel {
  readonly root = el('div', 'panel');
  private hsv: Hsv;
  private readonly mine: string[];
  private readonly grid: HTMLDivElement;
  private readonly square: HTMLDivElement;
  private readonly hue: HTMLDivElement;
  private readonly preview: HTMLDivElement;

  constructor(private readonly suggested: readonly string[], private readonly pick: (hex: string, live: boolean) => void) {
    this.hsv = hexToHsv(suggested[0]!);
    this.mine = mine ??= (loadPref(KEY) ?? '').split(',').filter((c) => HEX.test(c)).slice(0, MAX_SAVED);
    this.grid = el('div', 'swatches', '', this.root);
    this.square = el('div', 'mix-square', '', this.root);
    this.square.setAttribute('aria-label', 'Độ đậm và sáng');
    this.hue = el('div', 'mix-hue', '', this.root);
    this.hue.setAttribute('aria-label', 'Sắc màu');
    for (const box of [this.square, this.hue]) el('i', '', '', box);
    const row = el('div', 'mix-row', '', this.root);
    this.preview = el('div', 'mix-preview', '', row);
    el('button', 'mix-save', 'Lưu màu này', row).onclick = () => this.keep();
    this.track(this.square, (x, y) => (this.hsv = [this.hsv[0], x, 1 - y]));
    this.track(this.hue, (x) => (this.hsv = [Math.min(359.9, x * 360), this.hsv[1], this.hsv[2]]));
    this.show();
  }

  /** Picks up colours saved in the other panel. */
  refresh(): void {
    this.show();
  }

  private get hex(): string {
    return hsvToHex(this.hsv);
  }

  private keep(): void {
    const hex = this.hex;
    if (!this.mine.includes(hex) && !this.suggested.includes(hex)) {
      this.mine.unshift(hex);
      this.mine.length = Math.min(this.mine.length, MAX_SAVED);
      savePref(KEY, this.mine.join(','));
    }
    this.show();
  }

  private track(box: HTMLElement, set: (x: number, y: number) => void): void {
    const at = (e: PointerEvent, live: boolean) => {
      const r = box.getBoundingClientRect();
      const unit = (v: number) => Math.min(1, Math.max(0, v));
      set(unit((e.clientX - r.left) / r.width), unit((e.clientY - r.top) / r.height));
      this.show(false);
      this.pick(this.hex, live);
    };
    box.onpointerdown = (e) => {
      box.setPointerCapture(e.pointerId);
      at(e, false);
    };
    box.onpointermove = (e) => box.hasPointerCapture(e.pointerId) && at(e, true);
  }

  private show(rebuild = true): void {
    const [h, s, v] = this.hsv;
    const hex = this.hex;
    this.square.style.backgroundColor = hsvToHex([h, 1, 1]);
    (this.square.firstElementChild as HTMLElement).style.cssText = `left:${s * 100}%;top:${(1 - v) * 100}%;background:${hex}`;
    (this.hue.firstElementChild as HTMLElement).style.cssText = `left:${(h / 360) * 100}%;background:${hsvToHex([h, 1, 1])}`;
    this.preview.style.background = hex;
    if (rebuild) {
      this.grid.replaceChildren();
      for (const c of [...this.suggested, ...this.mine]) {
        const b = el('button', 'swatch', '', this.grid);
        b.style.background = c;
        b.dataset.hex = c;
        b.ariaLabel = `Màu ${c}`;
        b.onclick = () => {
          this.hsv = hexToHsv(c);
          this.show(false);
          this.pick(c, false);
        };
      }
    }
    for (const b of this.grid.children as HTMLCollectionOf<HTMLElement>) b.ariaPressed = String(b.dataset.hex === hex);
  }
}
