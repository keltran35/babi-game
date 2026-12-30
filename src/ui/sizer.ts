import { SIZES, type Sized } from '../core/brush';
import { el, loadPref, savePref } from './dom';

const KEY = 'babi.size';

/** Sizes the player chose, kept on this device for every room. */
export function loadSizes(): Partial<Record<Sized, number>> {
  try {
    const raw = JSON.parse(loadPref(KEY) ?? '{}') as Record<string, unknown> | null;
    return Object.fromEntries((Object.keys(SIZES) as Sized[]).flatMap((t) => {
      const v = raw?.[t];
      return typeof v === 'number' && v >= SIZES[t].min && v <= SIZES[t].max ? [[t, v]] : [];
    }));
  } catch {
    return {};
  }
}

export const sizer = (tool: Sized, label: string, say: (v: number) => string, change: (v: number) => void) =>
  slider(label, SIZES[tool], loadSizes()[tool] ?? SIZES[tool].start, say, change, (v) => savePref(KEY, JSON.stringify({ ...loadSizes(), [tool]: v })));

/** A slider with a small and a large dot at its ends; `say` puts the value in words, `keep` gets it when the slider is let go. */
export function slider(label: string, { min, max, step }: { min: number; max: number; step: number }, now: number, say: (v: number) => string, change: (v: number) => void, keep: (v: number) => void): HTMLElement {
  const box = el('label', 'sizer');
  const head = el('span', 'sizer-head', '', box);
  el('span', '', label, head);
  const value = el('b', '', '', head);
  const row = el('span', 'sizer-row', '', box);
  el('i', 'dot', '', row);
  const input = el('input', '', '', row);
  Object.assign(input, { type: 'range', min: String(min), max: String(max), step: String(step) });
  input.ariaLabel = label;
  el('i', 'dot big', '', row);
  const show = (v: number) => (value.textContent = say(v));
  input.value = String(now);
  show(now);
  input.oninput = () => {
    show(Number(input.value));
    change(Number(input.value));
  };
  input.onchange = () => {
    keep(Number(input.value));
    input.blur(); // or the arrow keys keep moving it
  };
  return box;
}
