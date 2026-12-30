import { expect, test, type Page } from '@playwright/test';
import { drag, placed, ready, recordMessages, still, type W } from './helpers';

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));

const sizes = [['ipad', 1180, 820], ['phone', 393, 720], ['phone on its side', 844, 390]] as const;

/** Buttons that a finger cannot hit once scrolled to. */
const small = (page: Page, inside: string) => page.evaluate((inside) => [...document.querySelectorAll<HTMLButtonElement>(`${inside} button`)].filter((b) => {
  b.scrollIntoView({ block: 'center' });
  const r = b.getBoundingClientRect();
  return r.width && (r.width < 40 || r.height < 36 || r.left < 0 || r.right > innerWidth + 0.5 || (!b.disabled && !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))));
}).map((b) => b.textContent), inside);

for (const [name, width, height] of sizes)
  test(`an empty room is made, decorated, kept and deleted, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?debug');
    await page.getByRole('button', { name: 'Tạo phòng trống' }).click();
    const group = (label: string) => page.getByRole('group', { name: label, exact: true });
    await page.screenshot({ path: info.outputPath('builder.png'), fullPage: true });
    expect(await small(page, '.builder')).toEqual([]);

    // A small room with its door in a wall has less space for windows there.
    await group('Kích thước').getByRole('button', { name: 'Nhỏ' }).click();
    await group('Kiểu tường và cửa').getByRole('button').nth(1).click();
    await group('Cửa ra vào ở tường').getByRole('button', { name: 'Phải' }).click();
    await group('Cửa sổ tường trên').getByRole('button', { name: '1' }).click();
    await group('Cửa sổ tường trái').getByRole('button', { name: '1' }).click();
    await expect(group('Cửa ra vào ở tường').getByRole('button', { name: 'Phải' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Vào trang trí' }).click();
    await expect(page).toHaveURL(/room=rieng-1-n1e1100/);
    await ready(page);
    await page.addStyleTag({ content: '.debug { display: none }' });

    // Nothing to do here, and nothing that says so.
    await expect(page.locator('.progress')).toHaveText('Phòng riêng 1');
    for (const gone of ['Lau', 'Gợi ý', 'Làm giúp', 'Nguyện vọng']) await expect(page.getByRole('button', { name: gone })).toBeHidden();
    await still(page);
    await page.screenshot({ path: info.outputPath('empty.png') });
    expect(await small(page, '#hud')).toEqual([]);

    await page.getByRole('button', { name: 'Kho đồ' }).click();
    await page.locator('.depot-list button:visible').first().click();
    await expect.poll(async () => (await placed(page)).length).toBeGreaterThan(0);
    if (await page.locator('.depot').isVisible()) await page.locator('.depot .close').click();
    const before = await placed(page);
    // Paint goes straight on.
    await page.getByRole('button', { name: 'Sơn', exact: true }).click();
    await drag(page, [[0.6, 3.5, 0.5], [3.2, 3.5, 0.5]]);
    expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.some((s) => s.kind === 'wall' && s.mask.paintProgress() > 0))).toBe(true);
    await expect(page.locator('.finished')).toHaveCount(0);

    await page.getByRole('button', { name: 'Phòng', exact: true }).click();
    const card = page.locator('.room', { hasText: 'Phòng riêng 1' });
    await expect(card).toContainText('Vào trang trí tiếp');
    await page.screenshot({ path: info.outputPath('menu.png') });
    await card.click();
    await ready(page);
    expect(await placed(page)).toEqual(before);

    await page.getByRole('button', { name: 'Cài đặt' }).click();
    await page.getByRole('button', { name: 'Xóa phòng' }).click();
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Tạo phòng trống' })).toBeVisible();
    await expect(card).toHaveCount(0);
  });

test('a room exists as soon as it is made', async ({ page }) => {
  await page.goto('/?room=rieng-3-v3w1000&make&debug');
  await ready(page);
  await page.getByRole('button', { name: 'Phòng', exact: true }).click();
  await expect(page.locator('.room', { hasText: 'Phòng riêng 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Tạo phòng trống' }).click();
  await page.getByRole('button', { name: 'Vào trang trí' }).click();
  await expect(page).toHaveURL(/room=rieng-4-/);
});

for (const [name, width, height] of sizes)
  test(`the rest corner shows only the room, and changes nothing, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?debug');
    await page.getByRole('button', { name: 'Góc nghỉ' }).click();
    await ready(page);
    const bar = page.locator('.rest-bar');
    await expect(bar).toBeVisible();
    await expect(page.locator('#hud button:visible')).toHaveCount(2);
    expect(await small(page, '.rest-bar')).toEqual([]);
    await still(page);
    await page.screenshot({ path: info.outputPath('rest.png') });
    expect(await page.evaluate(() => (window as unknown as W).__game.sfx.ambience)).toBe('rain');

    const state = () => page.evaluate(() => { const g = (window as unknown as W).__game; return JSON.stringify([g.items.placed, g.surfaces.map((s) => s.mask.paintProgress())]); });
    const before = await state();
    const eye = () => page.evaluate(() => (window as unknown as W).__game.stage.camera.position.toArray());
    const from = await eye();
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 120, height / 2, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.press('Control+z');
    await still(page);
    expect(await eye()).not.toEqual(from);
    expect(await state()).toBe(before);

    // The buttons step aside by themselves and any touch brings them back.
    await expect(bar).toHaveClass(/away/, { timeout: 15_000 });
    await page.mouse.click(width / 2, height / 2);
    await expect(bar).not.toHaveClass(/away/);
    await page.getByRole('button', { name: 'Về danh sách phòng' }).click();
    await expect(page.getByRole('button', { name: 'Góc nghỉ' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('babi.ambience'))).toBeNull();
    await expect(page.locator('.room', { hasText: 'Góc nghỉ' })).toHaveCount(0);
  });

test('any room can be sat in, and everything is as before afterwards', async ({ page }) => {
  const said = await recordMessages(page);
  await page.goto('/?room=rieng-1-v3w1000&make&debug');
  await ready(page);
  const sound = () => page.evaluate(() => { const { sfx } = (window as unknown as W).__game; return [sfx.muted, sfx.musicOn, sfx.ambience]; });
  const before = await sound();
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Ngồi ngắm' }).click();
  await expect(page.getByRole('button', { name: 'Kho đồ' })).toBeHidden();
  await page.getByRole('button', { name: 'Tắt tiếng' }).click();
  expect(await sound()).toEqual([true, false, 'rain']);
  // What the game has to say waits until the player is back.
  await page.evaluate(() => { const hud = (window as unknown as { __hud: { celebrate(t: string): void; toast(t: string): void } }).__hud; hud.celebrate('Giỏi quá'); hud.toast('Tin quan trọng'); });
  await expect(page.locator('.rest-bar')).toHaveClass(/away/, { timeout: 15_000 });
  // The first touch only brings the buttons back, even right where one of them is.
  const out = (await page.locator('.rest-bar button').first().boundingBox())!;
  await page.mouse.click(out.x + 20, out.y + 20);
  await expect(page.locator('.rest-bar')).not.toHaveClass(/away/);
  expect(await said()).not.toMatch(/Giỏi quá|Tin quan trọng/);
  await page.getByRole('button', { name: 'Trở lại phòng' }).click();
  expect(await sound()).toEqual(before);
  await expect.poll(said).toContain('Giỏi quá');
  await expect.poll(said).toContain('Tin quan trọng');
  await expect(page.getByRole('button', { name: 'Kho đồ' })).toBeVisible();
});

test('a deleted room stays deleted, and comes back only from its file', async ({ page }) => {
  await page.goto('/?room=rieng-1-v3w1000&make&debug');
  await ready(page);
  await expect(page).not.toHaveURL(/make/);
  await page.evaluate(() => { (window as unknown as W).__game.fetch('g-snake'); });
  await still(page);
  const before = await placed(page);
  expect(before).toHaveLength(1);
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Xuất save' }).click();
  const file = await (await saving).path();
  await page.getByRole('button', { name: 'Xóa phòng' }).click();
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tạo phòng trống' })).toBeVisible();
  await page.goto('/?room=rieng-1-v3w1000&debug');
  await expect(page.getByRole('button', { name: 'Tạo phòng trống' })).toBeVisible();
  await expect(page.locator('.room', { hasText: 'Phòng riêng' })).toHaveCount(0);

  // Another room took its number meanwhile.
  await page.goto('/?room=rieng-1-l1n0000&make&debug');
  await ready(page);
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Nhập save' }).click();
  await (await choosing).setFiles(file);
  await page.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(page).toHaveURL(/room=rieng-2-v3w1000/);
  await ready(page);
  expect(await placed(page)).toEqual(before);
});
