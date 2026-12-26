import type { LevelDef } from '../core/room';
import { offerFile } from '../save/saveFile';
import { ALL_NAMES } from '../content/levels';
import { el } from './dom';

export interface Shots {
  after: HTMLCanvasElement;
  /** Square, for side by side. */
  pair: { before: HTMLCanvasElement; after: HTMLCanvasElement };
}

const FONT = "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif";

/** Shows the picture that was just taken, alone or beside the room as it was found, and saves it. */
export function showPhoto(root: HTMLElement, level: LevelDef, shots: Shots, failed: () => void): void {
  root.querySelector('.photo')?.remove();
  const box = el('div', 'photo', '', root);
  const frame = el('div', 'photo-frame', '', box);
  const row = el('div', 'photo-row', '', box);
  const button = (label: string, run: () => void) => {
    const b = el('button', '', label, row);
    b.onclick = run;
    return b;
  };
  let blob: Blob | null = null;
  let turn = 0;
  const pick = (both: boolean) => {
    pair.ariaPressed = String(both);
    single.ariaPressed = String(!both);
    const card = both ? pairCard(level, shots) : singleCard(level, shots);
    card.setAttribute('role', 'img');
    card.ariaLabel = both ? 'Ảnh trước và sau' : 'Ảnh căn phòng';
    frame.replaceChildren(card);
    // Ready before the tap on save: Safari only opens the share sheet straight from a tap.
    blob = null;
    save.disabled = true;
    const mine = ++turn;
    card.toBlob((b) => {
      if (mine !== turn) return;
      blob = b;
      save.disabled = !b;
      if (!b) failed();
    }, 'image/jpeg', 0.92);
  };
  const pair = button('Trước và sau', () => pick(true));
  const single = button('Chỉ căn phòng', () => pick(false));
  const save = button('Lưu ảnh', () => void (blob && offerFile(blob, `babi-${level.id}.jpg`).catch(failed)));
  save.className = 'main';
  button('Đóng', () => box.remove());
  pick(true);
}

function card(w: number, h: number, level: LevelDef): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const g = out.getContext('2d')!;
  g.fillStyle = '#fff8ec';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#4b3426';
  g.textBaseline = 'middle';
  g.font = `700 46px ${FONT}`;
  g.fillText(level.name, 44, h - 62, w - 400);
  g.font = `600 30px ${FONT}`;
  g.fillStyle = '#c95c3e';
  g.textAlign = 'right';
  g.fillText(ALL_NAMES[level.style]!, w - 44, h - 60);
  return [out, g];
}

function picture(g: CanvasRenderingContext2D, src: HTMLCanvasElement, x: number, y: number, label?: string): void {
  g.save();
  g.beginPath();
  g.roundRect(x, y, src.width, src.height, 28);
  g.clip();
  g.drawImage(src, x, y);
  g.restore();
  if (!label) return;
  g.font = `700 34px ${FONT}`;
  g.textAlign = 'left';
  const w = g.measureText(label).width + 48;
  g.fillStyle = '#fff8ec';
  g.beginPath();
  g.roundRect(x + 24, y + 24, w, 64, 32);
  g.fill();
  g.fillStyle = '#4b3426';
  g.fillText(label, x + 48, y + 58);
}

function singleCard(level: LevelDef, { after }: Shots): HTMLCanvasElement {
  const [out, g] = card(after.width + 80, after.height + 160, level);
  picture(g, after, 40, 40);
  return out;
}

function pairCard(level: LevelDef, { pair }: Shots): HTMLCanvasElement {
  const n = pair.after.width;
  // One above the other on an upright phone, where side by side would be tiny.
  const stacked = innerWidth < innerHeight && innerWidth <= 500;
  const [out, g] = stacked ? card(n + 80, n * 2 + 184, level) : card(n * 2 + 104, n + 160, level);
  picture(g, pair.before, 40, 40, 'Trước');
  if (stacked) picture(g, pair.after, 40, 64 + n, 'Sau');
  else picture(g, pair.after, 64 + n, 40, 'Sau');
  return out;
}
