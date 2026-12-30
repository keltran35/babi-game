import { ALL_NAMES, STYLES } from '../content/levels';
import { OWN_SIZES, OWN_WALLS, makeOwn, ownId, windowsFit, type OwnSize, type OwnSpec, type OwnWall } from '../content/levels/own';
import { openingOf } from '../core/openings';
import type { LevelDef } from '../core/room';
import { el } from './dom';

const WALLS = Object.entries(OWN_WALLS) as [OwnWall, string][];

/** Choosing an empty room: size, look, door and windows, with a plan that shows every choice at once. */
export function showBuilder(root: HTMLElement, n: number, open: (id: string) => void, back: () => void): void {
  const spec: OwnSpec = { n, size: 'v', style: 3, door: 'west', windows: { north: 1, west: 0, east: 0, south: 0 } };
  const page = el('main', 'home builder', '', root);
  el('button', 'chip back', '← Về danh sách phòng', page).onclick = () => {
    page.remove();
    back();
  };
  el('h1', '', 'Tạo phòng trống', page);
  el('p', 'home-hearts', 'Phòng sạch sẵn, không có việc phải làm. Chọn xong thì vào trang trí.', page);
  const plan = el('div', 'plan', '', page);
  const redraw: (() => void)[] = [];
  const row = (label: string, parent: HTMLElement = page) => {
    const box = el('div', 'choice', '', parent);
    box.setAttribute('role', 'group');
    box.ariaLabel = label;
    el('strong', '', label, box);
    return el('div', 'chores-row', '', box);
  };
  const chip = (parent: HTMLElement, label: string, on: () => boolean, pick: () => void, fits = () => true) => {
    const b = el('button', 'chip', label, parent);
    b.onclick = () => {
      pick();
      // A smaller room or a door may leave less space for windows.
      for (const [wall] of WALLS) while (!windowsFit(spec, wall, spec.windows[wall], STYLES)) spec.windows[wall]--;
      draw();
    };
    redraw.push(() => {
      b.ariaPressed = String(on());
      b.disabled = !fits();
    });
  };
  const sizes = row('Kích thước');
  for (const [id, s] of Object.entries(OWN_SIZES) as [OwnSize, (typeof OWN_SIZES)[OwnSize]][])
    chip(sizes, `${s.name} · ${String(s.width).replace('.', ',')} × ${String(s.depth).replace('.', ',')} m`, () => spec.size === id, () => (spec.size = id));
  const styles = row('Kiểu tường và cửa');
  STYLES.forEach((s, i) => chip(styles, ALL_NAMES[s.style]!, () => spec.style === i, () => (spec.style = i)));
  const doors = row('Cửa ra vào ở tường');
  for (const [wall, name] of WALLS) chip(doors, name, () => spec.door === wall, () => (spec.door = wall));
  const windows = el('div', 'window-rows', '', page);
  for (const [wall, name] of WALLS) {
    const r = row(`Cửa sổ tường ${name.toLowerCase()}`, windows);
    for (const count of [0, 1, 2]) chip(r, String(count), () => spec.windows[wall] === count, () => (spec.windows[wall] = count), () => windowsFit(spec, wall, count, STYLES));
  }
  el('button', 'go', 'Vào trang trí', page).onclick = () => open(ownId(spec));
  const draw = () => {
    plan.innerHTML = planOf(makeOwn(spec, STYLES));
    redraw.forEach((f) => f());
  };
  draw();
}

/** Seen from above, all rooms at the same scale. */
function planOf(level: LevelDef): string {
  const { width: W, depth: D } = level.room;
  const [x0, y0] = [(8 - W) / 2, (6.5 - D) / 2];
  /** A stretch of wall: along it in its own metres, as buildSurfaces() lays them out. */
  const stretch = (wall: string, at: number, w: number, colour: string) => {
    const [a, b] = [at, at + w];
    const [x1, y1, x2, y2] = wall === 'north' ? [a, 0, b, 0] : wall === 'south' ? [W - a, D, W - b, D] : wall === 'west' ? [0, D - a, 0, D - b] : [W, a, W, b];
    return `<path d="M${x0 + x1!} ${y0 + y1!}L${x0 + x2!} ${y0 + y2!}" stroke="${colour}" stroke-width=".2"/>`;
  };
  const door = openingOf(level)!;
  const label = (x: number, y: number, text: string, turn = 0) => `<text x="${x}" y="${y}" transform="rotate(${turn} ${x} ${y})">${text}</text>`;
  return `<svg viewBox="-.2 -.2 8.4 6.9" role="img" aria-label="Sơ đồ phòng nhìn từ trên xuống">
    <rect x="${x0}" y="${y0}" width="${W}" height="${D}" fill="${level.wallColor}" stroke="#7a5a44" stroke-width=".2"/>
    ${level.windows.map((w) => stretch(w.wall, w.x, w.w, '#7fc4e0')).join('')}${stretch(door.wall, door.x, door.w, '#c95c3e')}
    ${label(4, y0 - 0.22, 'Trên')}${label(4, y0 + D + 0.47, 'Dưới')}${label(x0 - 0.22, 3.25, 'Trái', -90)}${label(x0 + W + 0.22, 3.25, 'Phải', 90)}
  </svg><p><i style="background:#c95c3e"></i> Cửa ra vào <i style="background:#7fc4e0"></i> Cửa sổ</p>`;
}
