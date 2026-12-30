import type { ItemDef } from '../core/items';
import colours from '../content/colours.json';
import { ALL_NAMES, THEME_NAMES } from '../content/levels';
import { SHELVES, SORTS, shelfOf, sorted, type Shelf, type Sort } from '../content/shelves';
import type { Kept } from '../save/collection';
import { el, loadPref, savePref } from './dom';
import { Pictures, pieceCell } from './pictures';

const SORT_KEY = 'babi.sort';
type Tab = Shelf | 'favourites';

/** Store room: every item there is, for decorating freely. Each lies on one shelf only; favourites are a shortcut. */
export class Depot {
  readonly root = el('div', 'depot');
  private readonly list: HTMLDivElement;
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly pictures = new Pictures(() => !this.root.hidden);
  /** By set: this room's own style first, then the others. */
  private readonly defs: readonly ItemDef[];
  private readonly sort: HTMLSelectElement;
  private readonly style: HTMLSelectElement;
  private tab: Tab = 'seats';

  constructor(defs: readonly ItemDef[], own: string, private readonly take: (id: string) => void, private readonly hearts: () => number, private readonly favourites: Kept) {
    const order = [...new Set([own, ...Object.keys(ALL_NAMES), ...Object.keys(THEME_NAMES)])];
    this.defs = order.flatMap((s) => defs.filter((d) => d.style === s));
    this.root.hidden = true;
    const head = el('div', 'depot-head', '', this.root);
    const tabs = el('div', 'depot-tabs', '', head);
    for (const [id, name] of [['favourites', '★ Yêu thích'], ...Object.entries(SHELVES)] as [Tab, string][]) {
      const b = el('button', 'chip', name, tabs);
      b.onclick = () => this.show(id);
      this.tabs.set(id, b);
    }
    const pick = (label: string, options: readonly (readonly [string, string])[], change: () => void) => {
      const s = el('select', 'chip', '', head);
      s.ariaLabel = label;
      for (const [value, text] of options) el('option', '', text, s).value = value;
      s.onchange = () => {
        change();
        this.show(this.tab);
        s.blur(); // or R, meant to turn a piece, picks another option
      };
      return s;
    };
    this.style = pick('Phong cách', [['', 'Mọi phong cách'], ...order.map((s) => [s, ALL_NAMES[s]!] as const)], () => {});
    this.sort = pick('Sắp xếp', Object.entries(SORTS), () => savePref(SORT_KEY, this.sort.value));
    const chosen = loadPref(SORT_KEY);
    this.sort.value = chosen && chosen in SORTS ? chosen : 'set';
    el('button', 'chip close', 'Đóng', head).onclick = () => (this.root.hidden = true);
    this.list = el('div', 'depot-list', '', this.root);
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    if (!this.root.hidden) this.show(this.tab);
  }

  private show(tab: Tab): void {
    const inStyle = this.defs.filter((d) => !this.style.value || d.style === this.style.value);
    const used = new Set<Tab | undefined>(inStyle.map(shelfOf));
    if (tab !== 'favourites' && !used.has(tab)) tab = [...this.tabs.keys()].find((t) => used.has(t))!;
    this.tab = tab;
    for (const [id, b] of this.tabs) {
      b.ariaPressed = String(id === tab);
      b.hidden = id !== 'favourites' && !used.has(id);
    }
    this.tabs.get(tab)!.scrollIntoView({ block: 'nearest', inline: 'center' });
    const defs = sorted(inStyle.filter((d) => (tab === 'favourites' ? this.favourites.has(d.id) : shelfOf(d) === tab)), this.sort.value as Sort, colours);
    this.list.replaceChildren();
    this.list.scrollLeft = 0;
    if (!defs.length) el('p', 'depot-empty', this.style.value ? 'Chưa có món yêu thích nào thuộc phong cách này.' : 'Chạm ☆ ở góc một món đồ để cất vào đây.', this.list);
    this.pictures.fill(defs.map((d) => [d, pieceCell(d, this.list, (d.hearts ?? 0) > this.hearts(), this.favourites, () => this.take(d.id)).img] as const));
  }
}
