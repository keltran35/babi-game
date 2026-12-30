import { expect, test, type Page } from '@playwright/test';
import { box, deliver, drag, fillRoom, ready, still, type W } from './helpers';

const day = (ago: number) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const seed = async (page: Page, s: object) => {
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('babi.streak', s), JSON.stringify(s));
};

test('fifteen minutes make a day, a lost run is met with kindness, and it can all be put away', async ({ page }, info) => {
  await seed(page, { day: day(4), seconds: 900, last: day(4), run: 6, total: 9 });
  await page.reload();
  const card = page.locator('.streak');
  await expect(card).toContainText('không sao cả');
  await expect(card).toContainText('9 ngày bạn đã chơi vẫn còn nguyên');
  await page.screenshot({ path: info.outputPath('lost.png') });

  await seed(page, { day: day(0), seconds: 893, last: day(1), run: 2, total: 5 });
  await page.goto('/?room=attic&debug');
  await ready(page);
  await expect(page.locator('.cheer')).toContainText('3 ngày liền', { timeout: 20_000 });
  await page.screenshot({ path: info.outputPath('day.png') });
  await page.goto('/');
  await expect(card).toContainText('Chuỗi 3 ngày');
  await expect(card).toContainText('15/15 phút');
  await page.screenshot({ path: info.outputPath('done.png') });

  await card.getByRole('button', { name: 'Ẩn chuỗi ngày' }).click();
  await expect(card).not.toContainText('15 phút');
  await page.reload();
  await expect(card.getByRole('button', { name: 'Hiện chuỗi ngày' })).toBeVisible();
});

test('a tablet left lying on the table does not count as playing', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?room=attic&debug');
  await page.clock.runFor(1000);
  await ready(page);
  const seconds = () => page.evaluate(() => (JSON.parse(localStorage.getItem('babi.streak') ?? '{"seconds":0}') as { seconds: number }).seconds);
  await page.clock.runFor(400_000);
  const left = await seconds();
  expect(left).toBeGreaterThan(90);
  expect(left).toBeLessThan(130);
  await page.mouse.move(500, 400);
  await page.clock.runFor(30_000);
  expect(await seconds()).toBeGreaterThan(left + 20);
});

for (const [name, width, height] of [['tablet', 1180, 820], ['phone', 393, 720], ['phone on its side', 844, 390]] as const)
  test(`a finished room is praised for what was done, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?room=attic&debug');
    await ready(page);
    await deliver(page);
    await fillRoom(page);
    await still(page);
    const last = await page.evaluate(() => (window as unknown as W).__game.items.openBoxes()[0]!.id);
    await drag(page, [await box(page, last), [2.6, 1.2, 0]]);
    const card = page.locator('.finished');
    await expect(card).toContainText('Bạn đã làm xong');
    await expect(card).toContainText('mẩu rác');
    const hearts = await page.evaluate(() => (window as unknown as W).__game.granted.size);
    expect(hearts).toBeGreaterThan(0);
    await expect(card).toContainText(`đã có ${hearts} ❤️`);
    await still(page);
    await page.screenshot({ path: info.outputPath('praise.png') });
    const r = (await card.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(width);
    expect(r.y + r.height).toBeLessThanOrEqual(height);
    await card.getByRole('button', { name: 'Trang trí tiếp' }).click();
    await expect(card).toHaveCount(0);
    await expect(page.locator('.cheer.on')).toContainText('❤️'); // the wishes waited for the card
    // Taking the last piece back and placing it again is not finishing again.
    await page.getByRole('button', { name: 'Hoàn tác' }).click();
    await still(page); // the box drops in again
    await drag(page, [await box(page, last), [2.6, 1.2, 0]]);
    await still(page);
    expect(await page.evaluate(() => (window as unknown as W).__game.items.unpacked === (window as unknown as W).__game.items.total)).toBe(true);
    await expect(card).toHaveCount(0);
  });

test('without storage, time still counts once and the streak can still be hidden', async ({ page }) => {
  await seed(page, { day: day(0), seconds: 893, last: null, run: 0, total: 0 });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await page.goto('/?room=attic&debug');
  await ready(page);
  await expect(page.locator('.cheer.on')).toContainText('Đủ 15 phút', { timeout: 20_000 });
  await expect(page.locator('.cheer.on')).toHaveCount(0, { timeout: 6000 });
  await page.waitForTimeout(6000); // the next tick must not say it again
  await expect(page.locator('.cheer.on')).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Ẩn chuỗi ngày' }).click();
  await expect(page.getByRole('button', { name: 'Hiện chuỗi ngày' })).toBeVisible();
});
