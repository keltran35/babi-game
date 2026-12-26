import { expect, test } from '@playwright/test';
import { box, deliver, drag, layFloor, placed, ready, still, type P3, type W } from './helpers';

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?room=attic&debug');
  await ready(page);
});
test.afterEach(() => expect(errors).toEqual([]));

test('unpack, arrange, turn, undo, and find it all again after a reload', async ({ page }, info) => {
  await deliver(page);
  await page.screenshot({ path: info.outputPath('boxes.png') });

  // A tap on a box explains what to do.
  await drag(page, [await box(page, 'a')]);
  await expect(page.getByRole('status')).toContainText('Kéo từ thùng');

  await drag(page, [await box(page, 'a'), [2.5, 2, 0]]); // rug
  await still(page); // a piece still on its way would be picked instead of the box
  await drag(page, [await box(page, 'a'), [0.8, 2.9, 0]]); // bed
  await still(page);
  await drag(page, [await box(page, 'a'), [3.6, 3.6, 0]]); // desk
  await still(page);
  await drag(page, [await box(page, 'c'), [3.6, 3.65, 0.75]]); // fan, onto the desk
  await still(page);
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
  await page.evaluate(() => {
    const s = (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!;
    s.mask.settle(3, 255);
    s.repairDone = true;
  });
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

test('a finished room can be exported, reset and imported', async ({ page }, info) => {
  await deliver(page);
  await drag(page, [await box(page, 'a'), [2.6, 1.8, 0]]);
  await drag(page, [await box(page, 'b'), [2.1, 3.8, 0]]);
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
    g.items.put({ uid: 'b:0', item: 'shelf', on: 'floor', x: 2.5, y: 2.6, rot: 0, level: 0 });
    g.hand.select(null);
  });
  await still(page);
  const frame = () => page.evaluate(() => (window as unknown as W).__game.stage.renderer.info.render.frame);
  const idle = await frame();
  await drag(page, [[2.5, 2.44, 0.5]]); // tap
  await expect.poll(frame).toBeGreaterThan(idle);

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
    g.items.put({ uid: 'a:2', item: 'desk', on: 'floor', x: 2.5, y: 3.7, rot: 0, level: 0 });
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
  expect(high).toBeCloseTo(0, 6);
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
    g.items.put({ uid: 'a:3', item: 'chair', on: 'floor', x: 2.5, y: 2.5, rot: 0, level: 0 });
    g.items.delivered = false;
    slot.mark();
    await slot.flush();
    return failed;
  });
  expect(result).toBe(true);
  await page.reload();
  await ready(page);
  expect((await placed(page)).map((p) => p.item)).toEqual(['chair']);
  expect(await page.evaluate(() => (window as unknown as W).__game.items.openBoxes().length)).toBe(5);
});

test('a stool carried out of the shop stands on the pavement and is still there next time', async ({ page }, info) => {
  await page.goto('/?room=pho&debug');
  await ready(page);
  await deliver(page, false);
  await layFloor(page);
  await still(page);
  await drag(page, [await box(page, 'c'), [3, 1, 0], [3, -1, 0]]);
  await still(page);
  await page.screenshot({ path: info.outputPath('pavement.png') });
  const out = (await placed(page)).filter((p) => p.y < 0);
  expect(out).toHaveLength(1);
  expect(out[0]).toMatchObject({ item: 'p-stool', on: 'floor' });
  await page.evaluate(() => (window as unknown as W).__save.flush());
  await page.reload();
  await ready(page);
  expect((await placed(page)).filter((p) => p.y < 0)).toEqual(out);
});

test('things on the pavement cannot be grabbed through the front wall', async ({ page }) => {
  await page.goto('/?room=pho&debug');
  await ready(page);
  const grabs = await page.evaluate(async () => {
    const g = (window as unknown as W).__game;
    g.items.restore({ trash: [], stored: [], placed: [{ uid: 'x:1', item: 't-fridge', on: 'floor', x: 0.4, y: -0.7, rot: 0, level: 0 }, { uid: 'x:2', item: 't-fridge', on: 'floor', x: 3, y: -0.7, rot: 0, level: 0 }] });
    g.hand.select(null);
    const view = (g as unknown as { itemsView: { pick(ray: unknown): { uid: string } | null; positionOf(uid: string): { x: number; y: number; z: number } } }).itemsView;
    const cam = g.stage.camera.position;
    const ray = (from: number[], uid: string) => {
      const at = view.positionOf(uid);
      const origin = cam.clone().set(from[0]!, from[1]!, from[2]!);
      return view.pick({ origin, direction: cam.clone().set(at.x, 1, at.z).sub(origin).normalize() })?.uid ?? null;
    };
    const side = (g.level.room.width) / 2;
    return [ray([0.4 - side, 2.5, -2], 'x:1'), ray([3 - side, 2.5, -2], 'x:2'), ray([0.4 - side, 5, 8], 'x:1')];
  });
  expect(grabs).toEqual([null, 'x:2', 'x:1']); // behind the pillar, through the opening, from the street
});

test('zooming goes to the thing under the cursor, and to the next one after moving', async ({ page }) => {
  await page.goto('/?room=pho&debug');
  await ready(page);
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const table = (uid: string, x: number, y: number) => ({ uid, item: 'p-table', on: 'floor', x, y, rot: 0, level: 0 });
    g.items.restore({ trash: [], stored: [], placed: [table('x:1', 1.4, 3), table('x:2', 4.6, 1.6)] });
    g.hand.select(null);
  });
  await still(page);
  const look = (x: number, y: number) => page.evaluate(([x, y]) => {
    const { camera } = (window as unknown as W).__game.stage;
    const p = camera.position.clone().set(x! - 3.1, 0.72, 2.3 - y!);
    const d = p.distanceTo(camera.position);
    p.project(camera);
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, d };
  }, [x, y]);
  const wheel = async (step: number, times: number) => {
    for (let i = 0; i < times; i++) await page.mouse.wheel(0, step);
  };
  const first = await look(1.4, 3);
  await page.mouse.move(first.x, first.y);
  await wheel(-60, 3);
  await still(page);
  const second = await look(4.6, 1.6);
  await wheel(-1, 1); // still aimed at the first table, and then no pause before the second
  await page.mouse.move(second.x, second.y);
  await wheel(-60, 30);
  await still(page);
  const end = await look(4.6, 1.6);
  expect(end.d).toBeGreaterThan(1);
  expect(end.d).toBeLessThan(2.4);
  expect(Math.hypot(end.x - second.x, end.y - second.y)).toBeLessThan(150); // it stayed under the cursor
});
