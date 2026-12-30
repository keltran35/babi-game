import { VOICES, type Voice } from '../audio/sfx';
import { AMBIENCES, type Ambience } from '../core/ambience';
import { el, loadPref, savePref } from './dom';
import { slider } from './sizer';

const VOLUME_KEY = 'babi.volume';
const AMBIENCE_KEY = 'babi.ambience';
const ALL = Object.keys(VOICES) as Voice[];

export function loadVolumes(): Record<Voice, number> {
  let raw: Record<string, unknown> | null = null;
  try {
    raw = JSON.parse(loadPref(VOLUME_KEY) ?? 'null') as typeof raw;
  } catch { /* as new */ }
  return Object.fromEntries(ALL.map((v) => {
    const n = raw?.[v];
    return [v, typeof n === 'number' && n >= 0 && n <= 1 ? n : 1];
  })) as Record<Voice, number>;
}

export function loadAmbience(): Ambience {
  const v = loadPref(AMBIENCE_KEY);
  return v && Object.hasOwn(AMBIENCES, v) ? (v as Ambience) : 'off';
}

export interface MixerActions {
  volume(voice: Voice, v: number): void;
  /** Lets the player hear what they set. */
  sample(voice: Voice): void;
  ambience(kind: Ambience): void;
}

/** A volume for every kind of sound, and a steady sound to play underneath. `off` says which main switches are off. */
export function showMixer(root: HTMLElement, off: { muted: boolean; music: boolean }, act: MixerActions): HTMLElement {
  const box = el('div', 'mixer', '', root);
  box.setAttribute('role', 'dialog');
  box.ariaLabel = 'Âm lượng';
  const head = el('div', 'mixer-head', '', box);
  el('strong', '', 'Âm lượng', head);
  el('button', 'chip', 'Xong', head).onclick = () => box.remove();
  const notes = [off.muted && 'Nút Âm thanh đang tắt: chỉ nghe được nhạc.', off.music && 'Nút Nhạc đang tắt.'].filter(Boolean);
  if (notes.length) el('p', '', notes.join(' '), box);
  const rows = el('div', 'mixer-rows', '', box);
  for (const voice of ALL)
    rows.append(slider(VOICES[voice], { min: 0, max: 1, step: 0.1 }, loadVolumes()[voice], (v) => (v ? `${Math.round(v * 100)}%` : 'Tắt'), (v) => act.volume(voice, v), (v) => {
      savePref(VOLUME_KEY, JSON.stringify({ ...loadVolumes(), [voice]: v }));
      act.sample(voice);
    }));
  const beds = el('div', 'mixer-beds', '', box);
  beds.setAttribute('role', 'group');
  beds.ariaLabel = 'Tiếng nền';
  const now = loadAmbience();
  for (const [kind, name] of Object.entries(AMBIENCES) as [Ambience, string][]) {
    const b = el('button', 'chip', name, beds);
    b.ariaPressed = String(kind === now);
    b.onclick = () => {
      for (const other of beds.children) other.ariaPressed = String(other === b);
      savePref(AMBIENCE_KEY, kind);
      act.ambience(kind);
    };
  }
  return box;
}
