import type { LevelDef } from '../core/room';
import { LEVELS, STYLE_NAMES, levelById } from '../content/levels';
import { isOrder, orderId, orderNumber } from '../content/levels/orders';
import type { RoomSummary } from '../save/saveSlot';
import type { Hearts } from '../save/hearts';
import { el } from './dom';

const NEW_ORDERS = 3;

/** Room menu: hand-made rooms by style, and an endless supply of orders. */
export function showHome(root: HTMLElement, saves: ReadonlyMap<string, RoomSummary>, hearts: Hearts, open: (id: string) => void): void {
  const page = el('main', 'home', '', root);
  el('h1', '', 'Hôm nay sửa phòng nào?', page);
  el('p', 'home-hearts', `❤️ ${hearts.total} · Làm vui lòng chủ nhà để mở đồ hiếm trong Kho đồ`, page);

  const started = [...saves.keys()].filter(isOrder).map(orderNumber).sort((a, b) => b - a);
  const taken = new Set(started);
  const fresh: number[] = [];
  for (let n = 1; fresh.length < NEW_ORDERS; n++) if (!taken.has(n)) fresh.push(n);
  const working = started.filter((n) => saves.get(orderId(n))!.progress < 1);
  const finished = started.filter((n) => saves.get(orderId(n))!.progress >= 1);
  const orders = [...working, ...fresh].map((n) => levelById(orderId(n))!);
  section(page, 'Đơn đặt hàng', 'Làm xong một đơn là có đơn khác', orders, saves, hearts, open);
  section(page, 'Mười phong cách', 'Phòng lớn, nhiều nguyện vọng nhất', LEVELS, saves, hearts, open);
  if (finished.length) section(page, 'Đơn đã giao', '', finished.map((n) => levelById(orderId(n))!), saves, hearts, open);
}

function section(page: HTMLElement, title: string, note: string, levels: readonly LevelDef[], saves: ReadonlyMap<string, RoomSummary>, hearts: Hearts, open: (id: string) => void): void {
  el('h2', '', title, page);
  if (note) el('p', 'home-note', note, page);
  const grid = el('div', 'rooms', '', page);
  for (const level of levels) {
    const save = saves.get(level.id);
    const card = el('button', 'room', '', grid);
    card.onclick = () => open(level.id);
    const art = el('div', 'room-art', '', card);
    art.style.background = level.look.background;
    if (save?.thumb) {
      const img = el('img', '', '', art);
      img.loading = 'lazy';
      img.src = save.thumb;
    } else art.append(sketch(level));
    el('span', 'room-style', STYLE_NAMES[level.style], card);
    el('strong', '', level.name, card);
    el('span', 'room-blurb', level.blurb, card);
    const pct = save ? Math.floor(save.progress * 100 + 1e-6) : 0;
    const state = !save ? 'Chưa bắt đầu' : pct >= 100 ? 'Đã xong, vào trang trí thêm' : `Đang làm ${pct}%`;
    el('span', 'room-state', hearts.of(level.id).size ? `${state} · ${hearts.of(level.id).size} ❤️` : state, card);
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
