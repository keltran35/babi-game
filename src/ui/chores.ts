import type { Chore } from '../game';
import { el, loadPref, savePref } from './dom';

const KEY = 'babi.skip';
export const CHORES: Record<Chore, string> = { trash: 'Nhặt rác', repair: 'Sửa tường', clean: 'Lau dọn', paint: 'Sơn tường', floor: 'Lát sàn' };
const ALL = Object.keys(CHORES) as Chore[];
export const isChore = (step: string): step is Chore => step in CHORES;

/** Steps the player leaves to the game, in every room. */
export function skipped(): ReadonlySet<Chore> {
  const stored = (loadPref(KEY) ?? '').split(',');
  return new Set(ALL.filter((c) => stored.includes(c)));
}

/** Menu card: which steps the player wants to do. `changed` gets the choice in a few words. */
export function choresCard(box: HTMLElement, changed: (summary: string) => void): void {
  el('strong', '', 'Bạn muốn tự làm việc nào?', box);
  el('p', '', 'Việc nào tắt thì khi đến bước đó, game làm giúp bạn. Trong phòng, bấm Hoàn tác là được tự làm lại. Xếp đồ luôn là của bạn.', box);
  const row = (cls: string) => el('div', cls, '', box);
  const presets = row('chores-row');
  const each = row('chores-row');
  const redraw: (() => void)[] = [];
  const add = (parent: HTMLElement, label: () => string, on: () => boolean, next: () => Iterable<Chore>) => {
    const b = el('button', 'chip', '', parent);
    b.onclick = () => {
      savePref(KEY, [...next()].join(','));
      redraw.forEach((f) => f());
    };
    redraw.push(() => {
      b.textContent = label();
      b.ariaPressed = String(on());
    });
  };
  add(presets, () => 'Làm từ đầu', () => !skipped().size, () => []);
  add(presets, () => 'Chỉ trang trí', () => skipped().size === ALL.length, () => ALL);
  for (const c of ALL)
    add(each, () => `${skipped().has(c) ? '○' : '✓'} ${CHORES[c]}`, () => !skipped().has(c), () => ALL.filter((x) => skipped().has(x) !== (x === c)));
  redraw.push(() => changed(!skipped().size ? 'làm từ đầu' : skipped().size === ALL.length ? 'chỉ trang trí' : 'tự chọn việc'));
  redraw.forEach((f) => f());
}
