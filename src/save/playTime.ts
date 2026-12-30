import { dayOf, play, readStreak, viewStreak, type StreakView } from '../core/streak';
import { loadPref, savePref } from '../ui/dom';

const KEY = 'babi.streak';
const SHOW_KEY = 'babi.streak.show';
const TICK = 5;
/** Looking at the room and thinking is playing too; a tablet left on the table is not. */
const IDLE_MS = 120_000;

// Read afresh every time: another tab may have counted as well.
const load = () => readStreak(loadPref(KEY));

export const streakNow = (): StreakView => viewStreak(load(), dayOf(new Date()));
export const streakShown = () => loadPref(SHOW_KEY) !== 'off';
export const showStreak = (on: boolean) => savePref(SHOW_KEY, on ? 'on' : 'off');

/** Counts time spent in a room. `reached` is called once, when today counts and the player is there to see it. */
export function trackPlay(reached: (v: StreakView) => void): void {
  let at = performance.now();
  let touched = at;
  let news = false;
  const count = () => {
    const now = performance.now();
    // Timers stop while a tablet sleeps: that gap was not play.
    const seconds = Math.min((now - at) / 1000, TICK * 2);
    at = now;
    if (now - touched > IDLE_MS) return;
    const today = dayOf(new Date());
    const before = load();
    const after = play(before, today, seconds);
    savePref(KEY, JSON.stringify(after));
    news ||= after.total > before.total;
    tell();
  };
  const tell = () => {
    if (!news || document.hidden) return;
    news = false;
    reached(streakNow());
  };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(type, () => (touched = performance.now()), { passive: true, capture: true });
  setInterval(() => !document.hidden && count(), TICK * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return count();
    at = touched = performance.now();
    tell();
  });
}
