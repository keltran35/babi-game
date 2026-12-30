import type { ItemDef } from '../core/items';
import type { Kept } from '../save/collection';
import { drawThumbs } from '../render/thumbs';
import { el } from './dom';

/** Pictures of pieces, drawn when they are first on show and kept until the page is left. */
export class Pictures {
  private readonly done = new Map<string, string>();
  /** On show, still to be drawn. */
  private waiting = new Map<string, { def: ItemDef; img: HTMLImageElement }>();
  private drawing = false;

  constructor(private readonly shown: () => boolean) {}

  /** Fills these pictures; whatever was asked for before is no longer on show. */
  fill(list: readonly (readonly [ItemDef, HTMLImageElement])[]): void {
    this.waiting = new Map();
    for (const [def, img] of list) {
      const url = this.done.get(def.id);
      if (url) img.src = url;
      else this.waiting.set(def.id, { def, img });
    }
    void this.draw();
  }

  private async draw(): Promise<void> {
    if (this.drawing || !this.waiting.size) return;
    this.drawing = true;
    const next = () => (this.shown() ? this.waiting.values().next().value?.def : undefined);
    try {
      await drawThumbs(next, (id, url) => {
        this.done.set(id, url);
        const w = this.waiting.get(id);
        if (w) w.img.src = url; // the player may have gone on to another tab
        this.waiting.delete(id);
      });
    } catch {
      this.waiting.clear(); // no pictures, but the names are there and everything can be taken
    }
    this.drawing = false;
    if (this.shown()) void this.draw(); // opened again while the last one was being cleared away
  }
}

/** One piece: a button (or just a picture) with a star in its corner. */
export function pieceCell(def: ItemDef, parent: HTMLElement, locked: boolean, favourites: Kept, take?: () => void): { cell: HTMLElement; img: HTMLImageElement } {
  const cell = el('div', 'depot-cell', '', parent);
  const main = el(take ? 'button' : 'div', 'depot-item', '', cell);
  main.classList.toggle('locked', locked);
  const img = el('img', '', '', main);
  img.alt = '';
  img.draggable = false;
  el('span', '', locked ? `Cần ${def.hearts} ❤️` : def.name, main);
  if (take) {
    (main as HTMLButtonElement).disabled = locked;
    main.onclick = take;
  }
  if (locked) return { cell, img };
  const star = el('button', 'star', '', cell);
  star.ariaLabel = `Yêu thích: ${def.name}`;
  const show = (on: boolean) => {
    star.ariaPressed = String(on);
    star.textContent = on ? '★' : '☆';
  };
  show(favourites.has(def.id));
  star.onclick = () => show(favourites.toggle(def.id));
  return { cell, img };
}
