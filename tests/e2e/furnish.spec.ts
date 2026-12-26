import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../../src/game';

type W = Window & { __game: Game; __save: { flush(): Promise<void> } };
type P3 = [number, number, number]; // floor x, floor y, height

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?debug');
  await ready(page);
});
test.afterEach(() => expect(errors).toEqual([]));

const ready = (page: Page) => page.waitForFunction(() => (window as unknown as W).__game?.stage.renderer.info.render.calls > 0);

/** Drags the pen through points in room space. */
const drag = (page: Page, points: P3[]) =>
  page.evaluate((points) => {
    const g = (window as unknown as W).__game;
    const canvas = document.querySelector('canvas')!;
    const cam = g.stage.camera;
    const { width: RW, depth: RD } = g.level.room;
    const px = points.map(([x, y, h]) => {
      const p = cam.position.clone().set(x - RW / 2, h, RD / 2 - y).project(cam);
      return [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight] as const;
    });
    const fire = (type: string, [x, y]: readonly [number, number]) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerType: 'pen', pointerId: 7, clientX: x, clientY: y, pressure: 0.4, button: type === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true }));
    fire('pointerdown', px[0]!);
    for (let i = 1; i < px.length; i++) {
      const [a, b] = [px[i - 1]!, px[i]!];
      for (let s = 1; s <= 8; s++) fire('pointermove', [a[0] + ((b[0] - a[0]) * s) / 8, a[1] + ((b[1] - a[1]) * s) / 8]);
    }
    fire('pointerup', px.at(-1)!);
  }, points);

/** Waits until animations finish: the game stops drawing when nothing moves. */
const still = (page: Page) =>
  page.waitForFunction(async () => {
    const info = (window as unknown as W).__game.stage.renderer.info.render;
    const a = info.frame;
    await new Promise((r) => setTimeout(r, 200));
    return info.frame === a;
  }, null, { timeout: 8000 });

const placed = (page: Page) => page.evaluate(() => (window as unknown as W).__game.items.placed.map((p) => ({ ...p })));
const box = (page: Page, id: string) =>
  page.evaluate((id) => {
    const b = (window as unknown as W).__game.level.boxes.find((x) => x.id === id)!;
    return [b.x, b.y, 0.3] as [number, number, number];
  }, id);

/** Finishes walls, floor and glass behind the scenes, then sweeps for real so the boxes arrive. */
async function deliver(page: Page) {
  await page.evaluate(() => {
    for (const s of (window as unknown as W).__game.surfaces) {
      s.mask.settle(0, 255);
      s.cleanDone = true;
      (window as unknown as { __save: { mark(id: string): void } }).__save.mark(s.id);
      if (s.kind !== 'wall') continue;
      s.paint = [134, 181, 191];
      s.mask.settle(1, 255);
      s.paintDone = true;
    }
  });
  const path: P3[] = [];
  for (let y = 0.1, i = 0; y < 4; y += 0.3, i++) path.push([i % 2 ? 4.9 : 0.1, y, 0], [i % 2 ? 0.1 : 4.9, y, 0]);
  await drag(page, path);
  await page.waitForFunction(() => (window as unknown as W).__game.items.delivered, null, { timeout: 5000 });
  await still(page); // boxes land
}

test('unpack, arrange, turn, undo, and find it all again after a reload', async ({ page }, info) => {
  await deliver(page);
  await page.screenshot({ path: info.outputPath('boxes.png') });

  // A tap on a box explains what to do.
  await drag(page, [await box(page, 'a')]);
  await expect(page.getByRole('status')).toContainText('Kéo từ thùng');

  await drag(page, [await box(page, 'a'), [2.5, 2, 0]]); // rug
  await drag(page, [await box(page, 'a'), [0.8, 2.9, 0]]); // bed
  await drag(page, [await box(page, 'a'), [3.6, 3.6, 0]]); // desk
  await drag(page, [await box(page, 'c'), [3.6, 3.65, 0.75]]); // fan, onto the desk
  await drag(page, [await box(page, 'b'), [2, 3.8, 0]]); // shelf
  let now = await placed(page);
  expect(now.map((p) => p.item)).toEqual(['rug', 'bed', 'desk', 'fan', 'shelf']);
  expect(now.find((p) => p.item === 'fan')!.on).toBe('a:2');

  // Dropping one piece on another slides it aside or puts it back; never overlaps.
  await drag(page, [await box(page, 'b'), [0.8, 2.9, 0]]);
  expect(await page.evaluate(() => { const g = (window as unknown as W).__game; return g.items.placed.every((p) => g.items.fits(p)); })).toBe(true);

  await still(page);
  // Moving the desk carries the fan along; undo brings both back.
  const desk = now.find((p) => p.item === 'desk')!;
  await drag(page, [[desk.x, desk.y - 0.2, 0.75], [3.9, 2.2, 0.75]]);
  now = await placed(page);
  expect(now.find((p) => p.item === 'desk')!.y).toBeLessThan(desk.y - 0.5);
  await page.keyboard.press('Control+z');
  expect((await placed(page)).find((p) => p.item === 'desk')).toEqual(desk);
  await page.getByRole('button', { name: 'Làm lại' }).click();
  expect((await placed(page)).find((p) => p.item === 'desk')!.y).toBeLessThan(desk.y - 0.5);

  // Turn it with the button and by dragging the ring.
  const d = (await placed(page)).find((p) => p.item === 'desk')!;
  await still(page);
  await drag(page, [[d.x + 0.3, d.y, 0.75]]);
  await page.getByRole('button', { name: 'Xoay đồ' }).click();
  expect((await placed(page)).find((p) => p.item === 'desk')!.rot).toBeCloseTo(Math.PI / 4);
  const t = (await placed(page)).find((p) => p.item === 'desk')!;
  const r = Math.hypot(1.2, 0.6) / 2 + 0.18;
  await drag(page, [[t.x, t.y - r, 0], [t.x + r * 0.7, t.y - r * 0.7, 0], [t.x + r, t.y, 0]]);
  expect((await placed(page)).find((p) => p.item === 'desk')!.rot).toBeCloseTo((3 * Math.PI) / 4, 1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('arranged.png') });

  const saved = await placed(page);
  await page.evaluate(() => (window as unknown as W).__save.flush());
  await page.reload();
  await ready(page);
  expect(await placed(page)).toEqual(expect.arrayContaining(saved));
  expect(await placed(page)).toHaveLength(saved.length);
  expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.filter((s) => s.kind === 'wall').every((s) => s.paintDone))).toBe(true);
});

test('undo restores dirt and litter; two-finger tap works', async ({ page }) => {
  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  const clean = () => page.evaluate(() => (window as unknown as W).__game.surfaces.find((s) => s.id === 'north')!.mask.cleanProgress());
  await drag(page, [[0.5, 4, 1], [1.5, 4, 1], [0.5, 4, 1.3]]);
  const done = await clean();
  expect(done).toBeGreaterThan(0.01);
  await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const f = (type: string, id: number, x: number) => c.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: 400, width: 20, height: 20, bubbles: true, cancelable: true }));
    return new Promise<void>((done) => setTimeout(() => {
      f('pointerdown', 20, 500);
      f('pointerdown', 21, 600);
      f('pointerup', 20, 500);
      f('pointerup', 21, 600);
      done();
    }, 400)); // past the palm grace period
  });
  expect(await clean()).toBe(0);
  await page.getByRole('button', { name: 'Làm lại' }).click();
  expect(await clean()).toBeCloseTo(done, 5);
});

test('a finished room fits the frame budget and can be exported, reset and imported', async ({ page }, info) => {
  await deliver(page);
  const spots: Record<string, P3> = {
    rug: [2.6, 1.8, 0], bed: [0.7, 2.9, 0], desk: [3.4, 3.7, 0], chair: [3.4, 3, 0], shelf: [2.1, 3.8, 0], cabinet: [4.4, 2, 0], plant: [4.7, 3.7, 0],
    fan: [3.6, 3.7, 0.75], thermos: [4.2, 2.05, 0.8], lamp: [3, 3.7, 0.75], radio: [4.6, 2.05, 0.8], picture: [0.8, 4, 1.7], clock: [4.2, 4, 2], calendar: [4.7, 4, 1.7],
  };
  for (const id of ['a', 'b', 'c']) {
    const items = await page.evaluate((id) => (window as unknown as W).__game.level.boxes.find((b) => b.id === id)!.items, id);
    for (const item of items) await drag(page, [await box(page, id), spots[item]!]);
  }
  expect(await placed(page)).toHaveLength(14);
  await expect(page.getByRole('status')).toContainText('đã xong');
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('finished.png') });
  const info2 = await page.evaluate(() => { const r = (window as unknown as W).__game.stage.renderer.info.render; return [r.calls, r.triangles] as const; });
  expect(info2[0]).toBeLessThanOrEqual(150);
  expect(info2[1]).toBeLessThanOrEqual(200_000);

  const before = await placed(page);
  await page.evaluate(() => { delete (Navigator.prototype as { canShare?: unknown }).canShare; });
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất save' }).click()]);
  const file = info.outputPath('room.babi');
  await download.saveAs(file);

  await page.getByRole('button', { name: 'Chơi lại' }).click();
  await Promise.all([page.waitForEvent('load'), page.locator('.prompt').getByRole('button', { name: 'Chơi lại' }).click()]);
  await ready(page);
  expect(await placed(page)).toEqual([]);

  await page.getByRole('button', { name: 'Cài đặt' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Nhập save' }).click()]);
  await chooser.setFiles(file);
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Thay', exact: true }).click()]);
  await ready(page);
  expect(await placed(page)).toEqual(expect.arrayContaining(before));
});

test('selecting redraws at once, and a selected item still moves when its body is dragged', async ({ page }) => {
  await deliver(page);
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.items.put({ uid: 'b:0', item: 'shelf', on: 'floor', x: 2.5, y: 2.6, rot: 0 });
    g.hand.select(null);
  });
  await still(page);
  const frame = () => page.evaluate(() => (window as unknown as W).__game.stage.renderer.info.render.frame);
  const idle = await frame();
  await drag(page, [[2.5, 2.44, 0.5]]); // tap
  await page.waitForTimeout(200);
  expect(await frame()).toBeGreaterThan(idle);

  // Every height on its front, including where the ring passes behind it.
  for (const h of [0.2, 0.6, 1, 1.4]) {
    await drag(page, [[2.5, 2.44, h], [2.8, 2.44, h], [2.5, 2.44, h]]);
    expect((await placed(page)).find((p) => p.item === 'shelf')!.rot).toBe(0);
  }
});

test('turning against a wall follows the pen steadily', async ({ page }) => {
  await deliver(page);
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.items.put({ uid: 'a:2', item: 'desk', on: 'floor', x: 2.5, y: 3.7, rot: 0 });
    g.hand.select('a:2');
  });
  const r = Math.hypot(1.2, 0.6) / 2 + 0.18;
  const at = (deg: number): P3 => [2.5 + r * Math.sin((deg * Math.PI) / 180), 3.7 - r * Math.cos((deg * Math.PI) / 180), 0];
  await drag(page, [at(0), at(20), at(45)]);
  expect((await placed(page)).find((p) => p.item === 'desk')!.rot).toBeCloseTo(Math.PI / 4, 5);
});

test('hinting twice leaves litter on the floor', async ({ page }) => {
  await page.getByRole('button', { name: 'Gợi ý' }).click();
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'Gợi ý' }).click();
  await page.waitForTimeout(1500);
  const high = await page.evaluate(() => {
    const view = (window as unknown as { __game: { itemsView: { trash: Map<number, { position: { y: number } }> } } }).__game.itemsView;
    return Math.max(...[...view.trash.values()].map((m) => m.position.y));
  });
  expect(high).toBe(0);
});

test('saving survives a dropped connection, a failed import, and a save made just before delivery', async ({ page }) => {
  await deliver(page);
  const result = await page.evaluate(async () => {
    const g = (window as unknown as W).__game;
    const slot = (window as unknown as { __save: { db: IDBDatabase; put: unknown; mark(): void; flush(): Promise<void>; replace(d: unknown): Promise<void> } }).__save;
    // A failed import must not switch autosave off.
    const put = slot.put;
    slot.put = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));
    const failed = await slot.replace(g.captureAll()).then(() => false, () => true);
    slot.put = put;
    slot.db.close(); // what Safari does in the background
    g.items.put({ uid: 'a:3', item: 'chair', on: 'floor', x: 2.5, y: 2.5, rot: 0 });
    g.items.delivered = false;
    slot.mark();
    await slot.flush();
    return failed;
  });
  expect(result).toBe(true);
  await page.reload();
  await ready(page);
  expect((await placed(page)).map((p) => p.item)).toEqual(['chair']);
  expect(await page.evaluate(() => (window as unknown as W).__game.items.openBoxes().length)).toBe(3);
});
