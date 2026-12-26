import type { LevelDef } from '../core/room';
import { STYLE_NAMES } from '../content/levels';
import type { RoomSummary } from '../save/saveSlot';
import { el } from './dom';

/** Room menu. All rooms are open from the start: the player picks a style. */
export function showHome(root: HTMLElement, levels: readonly LevelDef[], saves: ReadonlyMap<string, RoomSummary>, open: (id: string) => void): void {
  const page = el('main', 'home', '', root);
  el('h1', '', 'Hôm nay sửa phòng nào?', page);
  const grid = el('div', 'rooms', '', page);
  for (const level of levels) {
    const save = saves.get(level.id);
    const card = el('button', 'room', '', grid);
    card.onclick = () => open(level.id);
    const art = el('div', 'room-art', '', card);
    art.style.background = level.look.background;
    if (save?.thumb) el('img', '', '', art).src = save.thumb;
    else art.append(sketch(level));
    el('span', 'room-style', STYLE_NAMES[level.style], card);
    el('strong', '', level.name, card);
    el('span', 'room-blurb', level.blurb, card);
    const pct = save ? Math.floor(save.progress * 100 + 1e-6) : 0;
    el('span', 'room-state', !save ? 'Chưa bắt đầu' : pct >= 100 ? 'Đã xong, vào trang trí thêm' : `Đang làm ${pct}%`, card);
  }
}

/** A little drawing of the room in its own colours, until there is a real picture. */
function sketch(level: LevelDef): SVGElement {
  const [a, b, c] = level.paints as [string, string, string];
  const box = document.createElement('div');
  box.innerHTML = `<svg viewBox="0 0 360 240" aria-hidden="true">
    <path d="M180 30 60 84v84l120-50z" fill="${a}"/><path d="M180 30l120 54v84l-120-50z" fill="${b}"/>
    <path d="M180 118 60 168l120 52 120-52z" fill="${c}"/><path d="M60 168v10l120 52 120-52v-10l-120 52z" fill="${level.slab}"/>
    <path d="M212 70l56 25v38l-56-24z" fill="#cfe6ee" stroke="${level.frame}" stroke-width="5"/></svg>`;
  return box.firstElementChild as SVGElement;
}
