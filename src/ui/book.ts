import type { ItemDef } from '../core/items';
import { SHELVES, shelfOf, type Shelf } from '../content/shelves';
import type { Kept } from '../save/collection';
import { el } from './dom';
import { Pictures, pieceCell } from './pictures';

export const countOwned = (defs: readonly ItemDef[], owned: Kept) => defs.filter((d) => owned.has(d.id)).length;

/** Collection book: what the player has used so far. Nothing in it runs out or asks to be completed. */
export function showBook(root: HTMLElement, defs: readonly ItemDef[], owned: Kept, favourites: Kept, hearts: number, back: () => void): void {
  const page = el('main', 'home book', '', root);
  const close = el('button', 'chip', '← Về danh sách phòng', page);
  el('h1', '', 'Sổ sưu tầm', page);
  el('p', 'home-hearts', `Bạn đã dùng ${countOwned(defs, owned)} trong ${defs.length} món. Không cần đủ đâu, cứ chọn món bạn thích.`, page);
  const tabs = el('div', 'book-tabs', '', page);
  const note = el('p', 'home-hearts', '', page);
  const list = el('div', 'book-list', '', page);
  const pictures = new Pictures(() => page.isConnected);
  const chips = new Map<Shelf, HTMLButtonElement>();
  const show = (shelf: Shelf) => {
    for (const [id, b] of chips) b.ariaPressed = String(id === shelf);
    const here = defs.filter((d) => shelfOf(d) === shelf);
    note.textContent = `${SHELVES[shelf]}: đã dùng ${countOwned(here, owned)}/${here.length}`;
    list.replaceChildren();
    pictures.fill(here.map((d) => {
      const { cell, img } = pieceCell(d, list, (d.hearts ?? 0) > hearts && !owned.has(d.id), favourites);
      cell.classList.toggle('new', !owned.has(d.id));
      if (!owned.has(d.id)) el('small', '', 'Chưa dùng', cell);
      return [d, img] as const;
    }));
  };
  for (const [id, name] of Object.entries(SHELVES) as [Shelf, string][]) {
    const b = el('button', 'chip', name, tabs);
    chips.set(id, b);
    b.onclick = () => show(id);
  }
  close.onclick = () => {
    page.remove();
    back();
  };
  show('seats');
}
