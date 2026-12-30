/** Seconds of play that make a day count. */
export const GOAL = 15 * 60;

export interface Streak {
  /** The day `seconds` belongs to, as YYYY-MM-DD in the player's own time. */
  day: string;
  seconds: number;
  /** The last day that counted. */
  last: string | null;
  /** Days in a row up to `last`. */
  run: number;
  /** All days that ever counted. Never goes down. */
  total: number;
}

export interface StreakView {
  minutes: number;
  /** Today already counts. */
  done: boolean;
  /** Days in a row that still stand: today or yesterday was the last. */
  run: number;
  /** There was a run and a day was missed since. */
  broken: boolean;
  total: number;
}

export const NO_STREAK: Streak = { day: '', seconds: 0, last: null, run: 0, total: 0 };
const DAY = /^\d{4}-\d\d-\d\d$/;

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Whole days from a to b. Counted in UTC, where every day has 24 hours. */
const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function play(s: Streak, today: string, seconds: number): Streak {
  const next = { ...s, day: today, seconds: (s.day === today ? s.seconds : 0) + seconds };
  if (next.seconds < GOAL || s.last === today) return next;
  const gap = s.last ? between(s.last, today) : Infinity;
  // A day behind the last one: the player travelled west, and tomorrow has counted already.
  if (gap === -1) return next;
  // Further back: the clock was wrong and has been put right. Go on from today; nothing is lost or counted twice.
  if (gap < 0) return { ...next, last: today };
  return { ...next, last: today, run: gap === 1 ? s.run + 1 : 1, total: s.total + 1 };
}

export function viewStreak(s: Streak, today: string): StreakView {
  const gap = s.last ? between(s.last, today) : Infinity;
  const stands = gap <= 1;
  return {
    minutes: s.day === today ? Math.min(GOAL / 60, Math.floor(s.seconds / 60)) : 0,
    done: gap === 0 || gap === -1,
    run: stands ? s.run : 0,
    broken: s.last !== null && !stands,
    total: s.total,
  };
}

/** Anything unreadable starts afresh. */
export function readStreak(raw: string | null): Streak {
  try {
    const v = JSON.parse(raw ?? '') as Streak;
    const count = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    const day = (d: unknown) => typeof d === 'string' && DAY.test(d) && !Number.isNaN(Date.parse(d));
    if (day(v.day) && count(v.seconds) && count(v.run) && count(v.total) && (v.last === null || day(v.last))) return { day: v.day, seconds: v.seconds, last: v.last, run: v.run, total: v.total };
  } catch {
    // below
  }
  return NO_STREAK;
}
