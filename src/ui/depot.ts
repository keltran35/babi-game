import type { ItemDef } from '../core/items';
import { ALL_NAMES, STYLE_NAMES, THEME_NAMES } from '../content/levels';
import { drawThumbs } from '../render/thumbs';
import { el } from './dom';

/** Store room: every item of every style, for decorating freely once the room is finished. */
export class Depot {
  readonly root = el('div', 'depot');
  private readonly list: HTMLDivElement;
  private readonly tabs = new Map<string, HTMLButtonElement>();
  private readonly thumbs = new Map<string, string>();
  /** Pictures on show that are still to be drawn. */
  private waiting = new Map<string, { def: ItemDef; img: HTMLImageElement }>();
  private drawing = false;

  private style = 'cozy';

  constructor(private readonly defs: readonly ItemDef[], own: string, private readonly take: (id: string) => void, private readonly hearts: () => number) {
    this.root.hidden = true;
    const tabs = el('div', 'depot-tabs', '', this.root);
    // Themes first, then what suits this room.
    for (const id of new Set([...Object.keys(THEME_NAMES), own, ...Object.keys(STYLE_NAMES), ...Object.keys(ALL_NAMES)])) {
      const name = ALL_NAMES[id]!;
      const b = el('button', 'chip', name, tabs);
      b.onclick = () => this.show(id);
      this.tabs.set(id, b);
    }
    const close = el('button', 'chip close', 'Đóng', tabs);
    close.onclick = () => (this.root.hidden = true);
    this.list = el('div', 'depot-list', '', this.root);
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    if (!this.root.hidden) this.show(this.style);
  }

  private show(style: string): void {
    this.style = style;
    for (const [id, b] of this.tabs) b.ariaPressed = String(id === style);
    this.tabs.get(style)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const defs = this.defs.filter((d) => d.style === style);
    this.waiting = new Map();
    this.list.replaceChildren();
    this.list.scrollLeft = 0;
    for (const d of defs) {
      const b = el('button', 'depot-item', '', this.list);
      const img = el('img', '', '', b);
      const locked = (d.hearts ?? 0) > this.hearts();
      b.disabled = locked;
      b.classList.toggle('locked', locked);
      const picture = this.thumbs.get(d.id);
      if (picture) img.src = picture;
      else this.waiting.set(d.id, { def: d, img });
      img.alt = '';
      img.draggable = false;
      el('span', '', locked ? `Cần ${d.hearts} ❤️` : d.name, b);
      b.onclick = () => this.take(d.id);
    }
    void this.draw();
  }

  private async draw(): Promise<void> {
    if (this.drawing || !this.waiting.size) return;
    this.drawing = true;
    const next = () => (this.root.hidden ? undefined : this.waiting.values().next().value?.def);
    try {
      await drawThumbs(next, (id, url) => {
        this.thumbs.set(id, url);
        const w = this.waiting.get(id);
        if (w) w.img.src = url; // the player may have gone on to another tab
        this.waiting.delete(id);
      });
    } catch {
      this.waiting.clear(); // no pictures, but the names are there and everything can be taken
    }
    this.drawing = false;
    if (!this.root.hidden) void this.draw(); // opened again while the last one was being cleared away
  }
}
