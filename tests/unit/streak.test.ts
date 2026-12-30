import { describe, expect, it } from 'vitest';
import { GOAL, NO_STREAK, dayOf, play, readStreak, viewStreak, type Streak } from '../../src/core/streak';
import { LEVELS } from '../../src/content/levels';
import { roomPraise, streakWords } from '../../src/ui/praise';

const days = (list: string[], from: Streak = NO_STREAK) => list.reduce((s, d) => play(s, d, GOAL), from);

describe('days in a row', () => {
  it('count once fifteen minutes are played, in any number of sittings', () => {
    let s = play(NO_STREAK, '2026-12-30', GOAL - 1);
    expect(viewStreak(s, '2026-12-30')).toMatchObject({ minutes: 14, done: false, run: 0, broken: false });
    s = play(s, '2026-12-30', 1);
    expect(viewStreak(s, '2026-12-30')).toMatchObject({ minutes: 15, done: true, run: 1, total: 1 });
    expect(play(s, '2026-12-30', GOAL * 3)).toMatchObject({ run: 1, total: 1 });
  });

  it('go on over months, years and leap days, and minutes start afresh each day', () => {
    expect(days(['2026-12-30', '2026-12-31', '2027-01-01']).run).toBe(3);
    expect(days(['2028-02-28', '2028-02-29', '2028-03-01']).run).toBe(3);
    const s = days(['2026-12-30']);
    expect(viewStreak(s, '2026-12-31')).toMatchObject({ minutes: 0, done: false, run: 1, broken: false });
  });

  it('a missed day ends the run, kindly, and takes no days away', () => {
    const s = days(['2026-12-01', '2026-12-02', '2026-12-03']);
    const v = viewStreak(s, '2026-12-05');
    expect(v).toMatchObject({ run: 0, broken: true, total: 3 });
    expect(streakWords(v).text).toContain('không sao cả');
    expect(streakWords(v).text).toContain('3 ngày');
    // Still kind on the way back, until the day counts.
    expect(viewStreak(play(s, '2026-12-05', 60), '2026-12-05').broken).toBe(true);
    expect(viewStreak(play(s, '2026-12-05', GOAL), '2026-12-05')).toMatchObject({ run: 1, broken: false, total: 4 });
  });

  it('survive a clock that was wrong', () => {
    const s = play(days(['2027-05-01', '2027-05-02']), '2026-12-30', GOAL);
    expect(s).toMatchObject({ last: '2026-12-30', run: 2, total: 2 });
    expect(play(s, '2026-12-31', GOAL)).toMatchObject({ run: 3, total: 3 });
  });

  it('count no day twice for someone who flies west', () => {
    const s = play(days(['2027-01-01', '2027-01-02']), '2027-01-01', GOAL);
    expect(s).toMatchObject({ run: 2, total: 2 });
    expect(viewStreak(s, '2027-01-01').done).toBe(true);
    const home = play(s, '2027-01-02', GOAL);
    expect(home).toMatchObject({ run: 2, total: 2 });
    expect(play(home, '2027-01-03', GOAL)).toMatchObject({ run: 3, total: 3 });
  });

  it('use the day on the wall calendar, and start afresh when unreadable', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    const s = days(['2026-12-30']);
    expect(readStreak(JSON.stringify(s))).toEqual(s);
    for (const bad of [null, '', '{', 'null', '{"day":"x"}', JSON.stringify({ ...s, run: -1 }), JSON.stringify({ ...s, last: '2026-99-99' })]) expect(readStreak(bad)).toEqual(NO_STREAK);
  });
});

it('praise names what was done in every room', () => {
  for (const l of LEVELS) {
    const { title, text } = roomPraise(l, 4, 2, new Set());
    expect(title).toContain(l.name);
    expect(text).toMatch(/nhặt \d+ mẩu rác, làm mới 4 bức tường.* và xếp \d+ món đồ\. Phòng này đã có 2 ❤️/);
  }
});

it('praise leaves out what the game did', () => {
  const l = LEVELS.find((x) => x.mustLayFloor)!;
  expect(roomPraise(l, 4, 0, new Set(['paint', 'floor'])).text).toMatch(/^Bạn đã nhặt \d+ mẩu rác và xếp \d+ món đồ\. /);
  expect(roomPraise(l, 4, 0, new Set(['trash', 'repair', 'clean', 'paint', 'floor'])).text).toMatch(/^Bạn đã xếp \d+ món đồ\. /);
});
