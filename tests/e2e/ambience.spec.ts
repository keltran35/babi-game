import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { deliver, drag, fillRoom, ready, still, type W } from './helpers';

let errors: string[];
// Chrome remarks that audio is opened before a touch; that is on purpose, and the music test proves a touch starts it.
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|willReadFrequently|AudioContext was not allowed/i.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?room=attic&debug');
  await ready(page);
});
test.afterEach(() => expect(errors).toEqual([]));

test('evening falls, the lamps light up, and the room is found that way again', async ({ page }, info) => {
  await deliver(page);
  await fillRoom(page);
  await page.getByRole('button', { name: 'Ban ngày' }).click();
  await page.getByRole('button', { name: 'Hoàng hôn' }).click();
  await expect(page.getByRole('button', { name: 'Buổi tối' })).toBeVisible();
  const lamps = () => page.evaluate(() => {
    const { itemsView, light } = (window as unknown as W).__game as unknown as { itemsView: { lamps: { group: { visible: boolean; children: { intensity?: number }[] } } }; light: { lamps: number } };
    return { level: light.lamps, on: itemsView.lamps.group.visible, lit: itemsView.lamps.group.children.filter((l) => l.intensity! > 0).length };
  });
  await expect.poll(async () => (await lamps()).level).toBe(1);
  await still(page); // evening does not keep the game drawing
  expect(await lamps()).toMatchObject({ on: true });
  expect((await lamps()).lit).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as W).__game.stage.renderer.info.render.calls)).toBeLessThanOrEqual(150);
  await page.screenshot({ path: info.outputPath('night.png') });

  await page.evaluate(() => (window as unknown as W).__save.flush());
  await page.reload();
  await ready(page);
  await expect(page.getByRole('button', { name: 'Buổi tối' })).toBeVisible();
  expect((await lamps()).level).toBe(1);
  await page.getByRole('button', { name: 'Buổi tối' }).click();
  await expect.poll(async () => (await lamps()).on).toBe(false);
});

test('a photo shows before and after, saves, and leaves the room as it was', async ({ page }, info) => {
  await deliver(page);
  await fillRoom(page);
  await still(page);
  const state = () => page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const { memory } = g.stage.renderer.info;
    const c = g.stage.renderer.domElement;
    return { geometries: memory.geometries, children: g.stage.scene.children.length, size: [c.width, c.height], placed: g.items.placed.length, zoom: g.stage.camera.zoom, aspect: g.stage.camera.aspect };
  });
  await page.evaluate(() => { const g = (window as unknown as W).__game; g.hand.select(g.items.placed[0]!.uid); (g as unknown as { emitActions(): void }).emitActions(); });
  await expect(page.getByRole('button', { name: 'Đổi màu' })).toBeVisible();
  await still(page);
  const before = await state();
  await page.getByRole('button', { name: 'Chụp ảnh' }).click();
  await expect(page.getByRole('img', { name: 'Ảnh trước và sau' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('photo.png') });
  // The two halves are different pictures, and neither is blank.
  const sides = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.photo canvas')!;
    const g = c.getContext('2d')!;
    return [0, c.width / 2].map((x) => new Set(g.getImageData(x + 100, 200, c.width / 2 - 200, 500).data).size);
  });
  for (const colors of sides) expect(colors).toBeGreaterThan(40);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Lưu ảnh' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('babi-attic.jpg');
  const bytes = await readFile(await file.path());
  expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

  await page.getByRole('button', { name: 'Chỉ căn phòng' }).click();
  await expect(page.getByRole('img', { name: 'Ảnh căn phòng' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng' }).click();
  await expect(page.getByRole('button', { name: 'Đổi màu' })).toBeHidden(); // the selection went with the photo
  await still(page);
  expect(await state()).toEqual(before);

  // A picture that cannot be made leaves the room alone and says so.
  await page.evaluate(() => {
    const { stage } = (window as unknown as W).__game;
    const real = stage.picture.bind(stage);
    let n = 0;
    stage.picture = (...a) => { if (++n > 1) throw new Error('no memory'); return real(...a); };
  });
  await page.getByRole('button', { name: 'Chụp ảnh' }).click();
  await expect(page.getByRole('status')).toContainText('Không lưu được ảnh');
  await still(page);
  expect(await state()).toEqual(before);
});

test('music and sound switch off separately and stay off', async ({ page }) => {
  await drag(page, [[1, 1, 0], [2, 1, 0]]); // sound starts with the first touch
  const audio = () => page.evaluate(() => {
    const { sfx } = (window as unknown as W).__game;
    return { muted: sfx.muted, music: sfx.musicOn };
  });
  expect(await audio()).toEqual({ muted: false, music: true });
  await expect.poll(() => page.evaluate(() => !!(window as unknown as { __game: { sfx: { music: object | null } } }).__game.sfx.music), { timeout: 20_000 }).toBe(true); // the piano arrived
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  const clock = () => page.evaluate(() => {
    const { ctx } = (window as unknown as { __game: { sfx: { ctx: AudioContext } } }).__game.sfx;
    return ctx.state === 'running' ? ctx.currentTime : 0;
  });
  await expect.poll(clock).toBeGreaterThan(0.2); // a real tap set it going
  await page.getByRole('button', { name: 'Nhạc' }).click();
  expect(await audio()).toEqual({ muted: false, music: false });
  await page.getByRole('button', { name: 'Âm thanh' }).click();
  expect(await audio()).toEqual({ muted: true, music: false });
  await page.reload();
  await ready(page);
  expect(await audio()).toEqual({ muted: true, music: false });
});

test('cleaning throws up suds that settle', async ({ page }) => {
  await page.evaluate(() => (window as unknown as W).__game.surfaces.forEach((s) => (s.repairDone = true))); // cracked walls refuse the sponge
  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  const seen = await page.evaluate(async () => {
    const g = (window as unknown as W).__game as unknown as { specks: { points: { visible: boolean } } };
    const w = window as unknown as { __seen: boolean };
    const watch = () => { if (g.specks.points.visible) w.__seen = true; else requestAnimationFrame(watch); };
    watch();
    return !!w.__seen;
  });
  expect(seen).toBe(false);
  // Hold the pen down across several frames: specks fly while the brush moves.
  await page.mouse.move(760, 200);
  await page.mouse.down();
  await page.mouse.move(900, 260, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __seen: boolean }).__seen)).toBe(true);
  await still(page);
});

test('music comes back after the piano could not be fetched', async ({ page }) => {
  const piano = () => page.evaluate(() => !!(window as unknown as { __game: { sfx: { music: object | null } } }).__game.sfx.music);
  let blocked = 0;
  await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
  await page.route('**/*.mp3', (route) => (blocked++, route.fulfill({ status: 503 })));
  await page.reload();
  await ready(page);
  await expect.poll(() => blocked).toBeGreaterThan(0);
  expect(await piano()).toBe(false);
  await page.unroute('**/*.mp3');
  await expect.poll(async () => {
    await page.getByRole('button', { name: 'Lau', exact: true }).click(); // any button will do
    return piano();
  }).toBe(true);
  errors = errors.filter((e) => !e.includes('503'));
});
