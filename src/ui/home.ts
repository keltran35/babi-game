import type { LevelDef } from '../core/room';
import { ALL_NAMES, SHOPS, STYLES, levelById } from '../content/levels';
import { isOrder, isShopOrder, orderId, orderNumber, shopOrderId } from '../content/levels/orders';
import { REST_ID, isOwn, nextNumber, ownNumber } from '../content/levels/own';
import { outsideOf } from '../core/openings';
import type { RoomSummary } from '../save/saveSlot';
import type { Hearts } from '../save/hearts';
import { showStreak, streakNow, streakShown } from '../save/playTime';
import { streakWords } from './praise';
import { CATALOG } from '../content/catalog';
import { collection, favourites } from '../save/collection';
import { showBuilder } from './builder';
import { countOwned, showBook } from './book';
import { choresCard } from './chores';
import { el } from './dom';

/** New orders on offer at any time, of each kind. */
const KINDS = [
  { make: orderId, fresh: 2, test: (id: string) => isOrder(id) && !isShopOrder(id) },
  { make: shopOrderId, fresh: 2, test: isShopOrder },
];

/** Room menu: hand-made rooms by style, and an endless supply of orders. */
export function showHome(root: HTMLElement, saves: ReadonlyMap<string, RoomSummary>, hearts: Hearts, open: (id: string, make?: boolean) => void): void {
  const page = el('main', 'home', '', root);
  el('h1', '', 'Hôm nay sửa phòng nào?', page);
  el('p', 'home-hearts', `❤️ ${hearts.total} · Làm vui lòng chủ nhà để mở đồ hiếm trong Kho đồ`, page);
  const streak = el('section', 'streak', '', page);
  streakCard(streak);
  // An app left open on the menu overnight wakes up on another day.
  document.addEventListener('visibilitychange', () => document.hidden || streakCard(streak));

  const owned = collection(saves);
  const stars = favourites();
  const row = el('div', 'home-tools', '', page);
  el('button', 'chip', `📖 Sổ sưu tầm: ${countOwned(CATALOG, owned)}/${CATALOG.length}`, row).onclick = () => {
    page.hidden = true;
    showBook(root, CATALOG, owned, stars, hearts.total, () => (page.hidden = false));
  };
  el('button', 'chip', '🌧️ Góc nghỉ', row).onclick = () => open(REST_ID);
  const how = el('button', 'chip', '', row);
  const chores = el('section', 'chores', '', page);
  chores.hidden = true;
  how.ariaExpanded = 'false';
  how.onclick = () => {
    chores.hidden = !chores.hidden;
    how.ariaExpanded = String(!chores.hidden);
  };
  choresCard(chores, (summary) => (how.textContent = `🧰 Cách chơi: ${summary}`));

  const working: string[] = [];
  const fresh: string[] = [];
  const finished: string[] = [];
  for (const kind of KINDS) {
    const started = [...saves.keys()].filter(kind.test).sort((a, b) => orderNumber(b) - orderNumber(a));
    working.push(...started.filter((id) => saves.get(id)!.progress < 1));
    finished.push(...started.filter((id) => saves.get(id)!.progress >= 1));
    for (let n = 1, left = kind.fresh; left > 0; n++) {
      if (saves.has(kind.make(n))) continue;
      fresh.push(kind.make(n));
      left--;
    }
  }
  const rooms = (ids: string[]) => ids.map((id) => levelById(id)!);
  const own = [...saves.keys()].filter(isOwn).sort((a, b) => ownNumber(b) - ownNumber(a));
  const mine = section(page, 'Phòng của tôi', 'Phòng trống để bày theo ý bạn, không có việc phải làm', rooms(own), saves, hearts, open);
  const add = el('button', 'new-room', '');
  mine.prepend(add);
  el('span', 'plus', '＋', add);
  el('strong', '', 'Tạo phòng trống', add);
  el('span', 'room-blurb', 'Chọn kích thước, cửa và cửa sổ', add);
  add.onclick = () => {
    page.hidden = true;
    showBuilder(root, nextNumber(own), (id) => open(id, true), () => (page.hidden = false));
  };
  section(page, 'Đơn đặt hàng', 'Làm xong một đơn là có đơn khác', rooms([...working, ...fresh]), saves, hearts, open);
  section(page, 'Quán xá Việt Nam', 'Mở lại hàng quán đầu ngõ, và sửa nhà đón Tết', SHOPS, saves, hearts, open);
  section(page, 'Mười phong cách', 'Phòng lớn, nhiều nguyện vọng nhất', STYLES, saves, hearts, open);
  if (finished.length) section(page, 'Đơn đã giao', '', rooms(finished), saves, hearts, open);
}

/** Days played in a row. Some people enjoy it and some feel pushed by it, so it can be put away. */
function streakCard(box: HTMLElement): void {
  const shown = streakShown();
  box.replaceChildren();
  box.classList.toggle('folded', !shown);
  if (shown) {
    const v = streakNow();
    const { title, text } = streakWords(v);
    el('strong', '', `🌱 ${title}`, box);
    el('p', '', text, box);
    const row = el('div', 'streak-row', '', box);
    const minutes = v.done ? 15 : v.minutes;
    el('i', '', '', el('span', 'track', '', row)).style.transform = `scaleX(${minutes / 15})`;
    el('span', '', `${minutes}/15 phút`, row);
    if (v.total && !v.broken) el('p', 'streak-total', `Tổng cộng đã chơi ${v.total} ngày`, box);
  }
  el('button', '', shown ? 'Ẩn chuỗi ngày' : 'Hiện chuỗi ngày', box).onclick = () => {
    showStreak(!shown);
    streakCard(box);
  };
}

function section(page: HTMLElement, title: string, note: string, levels: readonly LevelDef[], saves: ReadonlyMap<string, RoomSummary>, hearts: Hearts, open: (id: string) => void): HTMLElement {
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
    el('span', 'room-style', ALL_NAMES[level.style], card);
    el('strong', '', level.name, card);
    el('span', 'room-blurb', level.blurb, card);
    const pct = save ? Math.floor(save.progress * 100 + 1e-6) : 0;
    const state = level.free ? 'Vào trang trí tiếp' : !save ? 'Chưa bắt đầu' : pct >= 100 ? 'Đã xong, vào trang trí thêm' : `Đang làm ${pct}%`;
    el('span', 'room-state', hearts.of(level.id).size ? `${state} · ${hearts.of(level.id).size} ❤️` : state, card);
  }
  return grid;
}

/** A little drawing of the room in its own colours, until there is a real picture. */
function sketch(level: LevelDef): SVGElement {
  const [a, b, c] = level.paints as [string, string, string];
  const outside = outsideOf(level);
  const way = outside
    ? `<path d="M60 168l120 52-44 18.5-120-52z" fill="${outside === 'yard' ? '#c08468' : '#cbb9a2'}"/>${outside === 'street' ? '<path d="M16 186.5l120 52-14 5.5-120-52z" fill="#5d5c5e"/>' : ''}`
    : `<path d="M92 162v-54l30-13v54z" fill="${level.skirting}" stroke="${level.frame}" stroke-width="4"/>`;
  const box = document.createElement('div');
  box.innerHTML = `<svg viewBox="0 0 360 240" aria-hidden="true">
    <path d="M180 30 60 84v84l120-50z" fill="${a}"/><path d="M180 30l120 54v84l-120-50z" fill="${b}"/>
    <path d="M180 118 60 168l120 52 120-52z" fill="${c}"/><path d="M60 168v10l120 52 120-52v-10l-120 52z" fill="${level.slab}"/>${way}
    <path d="M212 70l56 25v38l-56-24z" fill="#cfe6ee" stroke="${level.frame}" stroke-width="5"/>${level.awning ? `<path d="M204 58l72 32-14 22-72-32z" fill="${level.awning[0]}"/><path d="M222 66l18 8-14 22-18-8zM258 82l18 8-14 22-18-8z" fill="${level.awning[1]}"/>` : ''}</svg>`;
  return box.firstElementChild as SVGElement;
}
