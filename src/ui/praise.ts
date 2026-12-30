import type { LevelDef } from '../core/room';
import type { StreakView } from '../core/streak';
import type { Step } from '../game';

const KIND = ['Bạn làm rất cẩn thận.', 'Căn phòng đẹp lên nhờ bạn.', 'Bạn đã kiên trì đến cuối.', 'Cách bạn bày phòng rất riêng.'];

/** Says what the player actually did, not what was left to the game: clear facts, no comparing. The same room always gets the same words. */
export function roomPraise(level: LevelDef, walls: number, wishes: number, helped: ReadonlySet<Step>): { title: string; text: string } {
  const pieces = level.boxes.reduce((n, b) => n + b.items.length, 0);
  const did = [
    !helped.has('trash') && `nhặt ${level.trash} mẩu rác`,
    !(['repair', 'clean', 'paint'] as const).some((s) => helped.has(s)) && `làm mới ${walls} bức tường`,
    level.mustLayFloor && !helped.has('floor') && 'lát lại sàn',
    `xếp ${pieces} món đồ`,
  ].filter((s) => s !== false && s !== undefined);
  const hearts = wishes ? ` Phòng này đã có ${wishes} ❤️.` : '';
  const kind = KIND[[...level.id].reduce((n, c) => n + c.charCodeAt(0), 0) % KIND.length]!;
  return { title: `Bạn đã làm xong ${level.name}!`, text: `Bạn đã ${[did.slice(0, -1).join(', '), did.at(-1)].filter(Boolean).join(' và ')}.${hearts} ${kind}` };
}

export const dayPraise = (v: StreakView) => (v.run > 1 ? `🌱 Đủ 15 phút hôm nay. Bạn đã chơi ${v.run} ngày liền!` : '🌱 Đủ 15 phút hôm nay. Cảm ơn bạn đã ghé chơi!');

/** For the menu. A missed day is never the player's fault, and nothing earned is ever taken away. */
export function streakWords(v: StreakView): { title: string; text: string } {
  if (v.done) return { title: `Chuỗi ${v.run} ngày`, text: 'Hôm nay đủ 15 phút rồi. Chơi tiếp hay nghỉ đều được.' };
  if (v.broken) return { title: 'Chào bạn quay lại', text: `Chuỗi ngày đã dừng, không sao cả. Mình cùng chơi lại nhé! ${v.total} ngày bạn đã chơi vẫn còn nguyên.` };
  if (v.run) return { title: `Chuỗi ${v.run} ngày`, text: 'Chơi đủ 15 phút hôm nay để chuỗi dài thêm 1 ngày.' };
  return { title: 'Chuỗi ngày chơi', text: 'Ngày nào chơi đủ 15 phút thì được cộng 1 ngày vào chuỗi.' };
}
