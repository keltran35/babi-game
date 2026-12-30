import { el } from './dom';

export interface RestActions {
  leave(): void;
  /** Sound on or off, for this rest only. */
  sound(on: boolean): void;
}

const SHOWN_MS = 6000;

/**
 * Quiet view: nothing but the room. The way out and the sound button step aside, and any touch brings them back.
 * `touchFirst`: the browser plays nothing yet, so everything stays until the first touch.
 */
export function showRest(root: HTMLElement, leave: string, soundOn: boolean, touchFirst: boolean, act: RestActions): void {
  root.classList.add('quiet');
  const bar = el('div', 'rest-bar', '', root);
  const out = el('button', '', leave, bar);
  const sound = el('button', '', '', bar);
  el('p', '', `${touchFirst && soundOn ? 'Chạm màn hình để nghe tiếng. ' : ''}Nút sẽ tự ẩn, chạm màn hình là hiện lại.`, bar);
  let on = soundOn;
  const label = () => (sound.textContent = on ? '🔊 Tắt tiếng' : '🔇 Bật tiếng');
  label();
  let timer = 0;
  const wake = () => {
    bar.classList.remove('away');
    clearTimeout(timer);
    timer = window.setTimeout(() => bar.classList.add('away'), SHOWN_MS);
  };
  const wakers = ['pointerdown', 'keydown'] as const;
  for (const type of wakers) window.addEventListener(type, wake, true);
  if (!touchFirst) wake();
  sound.onclick = () => {
    on = !on;
    label();
    act.sound(on);
  };
  out.onclick = () => {
    clearTimeout(timer);
    for (const type of wakers) window.removeEventListener(type, wake, true);
    root.classList.remove('quiet');
    bar.remove();
    act.leave();
  };
}
