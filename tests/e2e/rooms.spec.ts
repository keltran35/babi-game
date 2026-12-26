import { expect, test } from '@playwright/test';
import { box, deliver, drag, fillRoom, placed, ready, still, type P3, type W } from './helpers';

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));

for (const id of ['attic', 'bauhaus', 'industrial', 'minimal'])
  test(`${id}: from bare floor to finished, inside the frame budget`, async ({ page }, info) => {
    await page.goto(`/?room=${id}&debug`);
    await ready(page);
    await still(page);
    await page.screenshot({ path: info.outputPath('start.png') });
    const mustLay = await page.evaluate(() => (window as unknown as W).__game.level.mustLayFloor);
    await deliver(page, !mustLay);
    if (mustLay) {
      await expect(page.getByRole('button', { name: 'Lát sàn' })).toHaveAttribute('aria-pressed', 'true');
      const { width: w, depth: d } = await page.evaluate(() => (window as unknown as W).__game.level.room);
      const path: P3[] = [];
      for (let y = 0.25, i = 0; y < d; y += 0.5, i++) path.push([i % 2 ? w - 0.1 : 0.1, y, 0], [i % 2 ? 0.1 : w - 0.1, y, 0]);
      await drag(page, path.slice(0, 7));
      await still(page);
      await page.screenshot({ path: info.outputPath('laying.png') });
      await drag(page, path.slice(6));
      expect(await page.evaluate(() => (window as unknown as W).__game.items.delivered)).toBe(true);
    }
    await fillRoom(page);
    await still(page);
    const last = await page.evaluate(() => (window as unknown as W).__game.items.openBoxes()[0]!.id);
    await drag(page, [await box(page, last), [2.6, 1.2, 0]]);
    await expect(page.getByRole('status')).toContainText('đã xong');
    await expect(page.getByRole('button', { name: 'Kho đồ' })).toBeVisible();
    await still(page);
    await page.addStyleTag({ content: '.toast { display: none }' });
    await page.screenshot({ path: info.outputPath('done.png') });
    const [calls, triangles] = await page.evaluate(() => {
      const g = (window as unknown as W).__game;
      g.stage.invalidate(true); // include the shadow pass
      g.stage.renderer.shadowMap.needsUpdate = true;
      g.stage.renderer.render(g.stage.scene, g.stage.camera);
      const r = g.stage.renderer.info.render;
      return [r.calls, r.triangles] as const;
    });
    console.log(id, 'draw', calls, 'tri', triangles);
    expect(calls).toBeLessThanOrEqual(150);
    expect(triangles).toBeLessThanOrEqual(200_000);
  });

test('the menu offers every style and remembers progress', async ({ page }, info) => {
  await page.goto('/?debug');
  await expect(page.locator('.room')).toHaveCount(4);
  await page.screenshot({ path: info.outputPath('menu.png') });
  await page.getByRole('button', { name: /Bauhaus/ }).first().click();
  await ready(page);
  expect(await page.evaluate(() => (window as unknown as W).__game.level.id)).toBe('bauhaus');
  await drag(page, [[1, 1, 0], [5, 1.5, 0], [1, 2.2, 0], [5, 3, 0]]);
  await page.getByRole('button', { name: 'Phòng', exact: true }).click();
  await expect(page.locator('.room', { hasText: 'Xưởng Bauhaus' })).toContainText('Đang làm');
  await expect(page.locator('.room', { hasText: 'Căn gác' })).toContainText('Chưa bắt đầu');
  await expect(page.locator('.room img')).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('menu-progress.png') });
});

test('a mixed colour can be painted, saved and found again', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await page.evaluate(() => {
    const s = (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!;
    s.mask.settle(0, 255);
    s.cleanDone = true;
  });
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  await page.locator('.mix-hue').click({ position: { x: 150, y: 15 } });
  await page.locator('.mix-square').click({ position: { x: 150, y: 40 } });
  const color = await page.evaluate(() => (window as unknown as W).__game.brush.color);
  expect(color).toMatch(/^#[0-9a-f]{6}$/);
  await drag(page, [[0.5, 4, 1], [4.5, 4, 0.6], [0.5, 4, 0.4]]);
  const paint = await page.evaluate(() => (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!.paint);
  expect('#' + paint!.map((c) => c.toString(16).padStart(2, '0')).join('')).toBe(color);
  await page.getByRole('button', { name: 'Lưu màu này' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('mixer.png') });
  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  await expect(page.getByRole('button', { name: `Màu ${color}` })).toBeVisible();
});

test('books line up on a shelf; the store room adds and removes pieces', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  await drag(page, [await box(page, 'b'), [2.5, 3.8, 0]]);
  await still(page);
  for (const h of [0.6, 0.6, 0.6, 1.05]) {
    await drag(page, [await box(page, 'd'), [2.5, 3.63, h]]);
    await still(page);
  }
  const books = (await placed(page)).filter((p) => p.item.startsWith('book'));
  expect(books.map((b) => [b.on, b.level])).toEqual([['b:0', 1], ['b:0', 1], ['b:0', 1], ['b:0', 2]]);

  await page.evaluate(() => (window as unknown as W).__game.items.placed.length);
  await fillRoom(page);
  const last = await page.evaluate(() => (window as unknown as W).__game.items.openBoxes()[0]!.id);
  await drag(page, [await box(page, last), [2.6, 1.6, 0]]);
  const n = (await placed(page)).length;
  await page.getByRole('button', { name: 'Kho đồ' }).click();
  await page.getByRole('button', { name: 'Minimal' }).click();
  await page.getByRole('button', { name: 'Đệm ngồi' }).click();
  await still(page);
  await page.screenshot({ path: info.outputPath('depot.png') });
  expect(await placed(page)).toHaveLength(n + 1);
  await page.getByRole('button', { name: 'Cất đi' }).click();
  expect(await placed(page)).toHaveLength(n);
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  expect(await placed(page)).toHaveLength(n + 1);
});
