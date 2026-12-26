import type { ItemDef } from '../core/items';
import { ALL_NAMES } from '../content/levels';
import { renderThumbs } from '../render/thumbs';
import { el } from './dom';

/** Store room: every item of every style, for decorating freely once the room is finished. */
export class Depot {
  readonly root = el('div', 'depot');
  private readonly list: HTMLDivElement;
  private readonly tabs = new Map<string, HTMLButtonElement>();
  private readonly thumbs = new Map<string, string>();

  constructor(private readonly defs: readonly ItemDef[], private style: string, private readonly take: (id: string) => void, private readonly hearts: () => number) {
    this.root.hidden = true;
    const tabs = el('div', 'depot-tabs', '', this.root);
    for (const [id, name] of Object.entries(ALL_NAMES)) {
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
    const missing = defs.filter((d) => !this.thumbs.has(d.id));
    if (missing.length) for (const [id, url] of renderThumbs(missing)) this.thumbs.set(id, url);
    this.list.replaceChildren();
    this.list.scrollLeft = 0;
    for (const d of defs) {
      const b = el('button', 'depot-item', '', this.list);
      const img = el('img', '', '', b);
      const locked = (d.hearts ?? 0) > this.hearts();
      b.disabled = locked;
      b.classList.toggle('locked', locked);
      img.src = this.thumbs.get(d.id)!;
      img.alt = '';
      img.draggable = false;
      el('span', '', locked ? `Cần ${d.hearts} ❤️` : d.name, b);
      b.onclick = () => this.take(d.id);
    }
  }
}
