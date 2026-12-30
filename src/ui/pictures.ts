import type { ItemDef } from '../core/items';
import type { Kept } from '../save/collection';
import { drawThumbs } from '../render/thumbs';
import { el } from './dom';

/** Every picture made so far, shared by all lists: each piece is drawn once until the page is left. */
const done = new Map<string, string>();
/** Drawn, and being turned into a file. */
const encoding = new Set<string>();
/** Where each picture goes. Only one list is open at a time, and it may be another one by the time a picture is ready. */
let shownIn = new Map<string, HTMLImageElement>();

/** Pictures of pieces, drawn when they are first on show and kept until the page is left. */
export class Pictures {
  /** On show, still to be drawn. */
  private waiting = new Map<string, ItemDef>();
  private drawing = false;

  constructor(private readonly shown: () => boolean) {}

  /** Fills these pictures; whatever was asked for before is no longer on show. */
  fill(list: readonly (readonly [ItemDef, HTMLImageElement])[]): void {
    this.waiting = new Map();
    shownIn = new Map(list.map(([def, img]) => [def.id, img]));
    for (const [def, img] of list) {
      const url = done.get(def.id);
      if (url) img.src = url;
      else if (!encoding.has(def.id)) this.waiting.set(def.id, def);
    }
    void this.draw();
  }

  private async draw(): Promise<void> {
    if (this.drawing || !this.waiting.size) return;
    this.drawing = true;
    const next = () => (this.shown() ? this.waiting.values().next().value : undefined);
    try {
      await drawThumbs(next, (id) => {
        this.waiting.delete(id);
        encoding.add(id);
      }, (id, url) => {
        encoding.delete(id);
        if (!url) return;
        done.set(id, url);
        const img = shownIn.get(id);
        if (img) img.src = url;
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
