import { expect, test, type Page } from '@playwright/test';
import { box, deliver, drag, fillRoom, layFloor, ready, still, type W } from './helpers';

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Buttons that are off the screen, under something else, or too small for a finger. */
const unreachable = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  for (const b of document.querySelectorAll<HTMLButtonElement>('#hud button')) {
    const r = b.getBoundingClientRect();
    if (!r.width || b.closest('.swatches, .floors, .depot-tabs, .depot-list, .debug')) continue; // these scroll
    const name = b.textContent;
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${name} is off the screen`);
    else if (r.width < 40 || r.height < 36) bad.push(`${name} is ${r.width}x${r.height}`);
    else if (!b.disabled && !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) bad.push(`${name} is covered`);
  }
  return bad;
});

/** The corners of the floor and walls on screen, in pixels. */
const roomBox = (page: Page) => page.evaluate(() => {
  const { stage, level } = (window as unknown as W).__game;
  const { width: w, depth: d, height: h } = level.room;
  const pts = [[-1, 0, -1], [1, 0, -1], [-1, 0, 1], [1, 0, 1], [-1, 1, -1], [1, 1, -1], [-1, 1, 1]].map(([x, y, z]) => stage.camera.position.clone().set((x! * w) / 2, y! * h, (z! * d) / 2).project(stage.camera));
  const xs = pts.map((p) => ((p.x + 1) / 2) * innerWidth);
  const ys = pts.map((p) => ((1 - p.y) / 2) * innerHeight);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
});

const finger = (page: Page, moves: [type: string, id: number, x: number, y: number][]) => page.evaluate((moves) => {
  const canvas = document.querySelector('#scene')!;
  for (const [type, id, x, y] of moves) canvas.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, width: 22, height: 22, button: type === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true }));
}, moves);

for (const [name, width, height] of [['upright', 393, 720], ['small upright', 320, 568], ['on its side', 844, 390], ['small on its side', 667, 331]] as const)
  test(`every button can be reached on a phone, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?room=taphoa&debug');
    await ready(page);
    await page.addStyleTag({ content: '.debug { display: none }' });
    // Played to the end, so every tool is on show.
    await deliver(page, false);
    await layFloor(page);
    await fillRoom(page);
    await still(page);
    const last = await page.evaluate(() => (window as unknown as W).__game.items.openBoxes()[0]!.id);
    await drag(page, [await box(page, last), [2.6, 1.2, 0]]);
    await expect(page.getByRole('button', { name: 'Kho đồ' })).toBeVisible();
    await page.evaluate(() => { const g = (window as unknown as W).__game; g.hand.select(g.items.placed[0]!.uid); (g as unknown as { emitActions(): void }).emitActions(); });
    await expect(page.getByRole('button', { name: 'Cất đi' })).toBeVisible();
    await still(page);
    expect(await unreachable(page)).toEqual([]);

    // The room keeps clear of the buttons, also when the paints are open.
    const top = await page.locator('.progress').evaluate((e) => e.getBoundingClientRect().bottom);
    const inside = async (left: number, right: number, bottom: number) => {
      await still(page);
      const r = await roomBox(page);
      expect(r.left).toBeGreaterThan(left - 12);
      expect(r.right).toBeLessThan(right + 12);
      expect(r.top).toBeGreaterThan(top - 24);
      expect(r.bottom).toBeLessThan(bottom + 24);
    };
    const edges = async (panel: string): Promise<[number, number, number]> => {
      const box = (await page.locator(panel).filter({ visible: true }).boundingBox())!;
      const side = (await page.locator('.sidebar').boundingBox())!;
      return width < height ? [0, width, box.y] : [box.x + box.width, side.x, height];
    };
    await inside(...(await edges('.toolbar')));
    await page.getByRole('button', { name: 'Sơn', exact: true }).click();
    await inside(...(await edges('.panel')));
    expect(await unreachable(page)).toEqual([]);
    await page.screenshot({ path: info.outputPath('paint.png') });

    await page.getByRole('button', { name: 'Tay', exact: true }).click();
    await page.getByRole('button', { name: 'Cài đặt' }).click();
    expect((await unreachable(page)).filter((b) => !b.includes('covered'))).toEqual([]);
    await page.getByRole('button', { name: 'Chơi lại' }).click(); // the question is not under the menu it came from
    await page.locator('.prompt .later').click();
    await expect(page.locator('.prompt')).toHaveCount(0);
    await page.getByRole('button', { name: 'Nhạc' }).click();
    await page.getByRole('button', { name: 'Cài đặt' }).click();
    await page.getByRole('button', { name: /Nguyện vọng/ }).click();
    await page.getByRole('button', { name: /Nguyện vọng/ }).click(); // the list never covers the button that closes it
    await expect(page.locator('.wishes')).toBeHidden();
  });

test('one finger works, two fingers zoom to where they are and come back', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 720 });
  await page.goto('/?room=taphoa&debug');
  await ready(page);
  await still(page);
  const start = await roomBox(page);

  // Sweep litter with one finger.
  const [cx, cy] = [(start.left + start.right) / 2, start.top + (start.bottom - start.top) * 0.62];
  const sweep: [string, number, number, number][] = [['pointerdown', 1, cx - 90, cy]];
  for (let i = 1; i <= 40; i++) sweep.push(['pointermove', 1, cx - 90 + i * 4.5, cy + Math.sin(i) * 30]);
  await finger(page, [...sweep, ['pointerup', 1, cx + 90, cy]]);
  await expect(page.getByRole('button', { name: 'Hoàn tác' })).toBeEnabled();
  await still(page);

  // The floor point under a pinch away from the middle stays put.
  const at = (x: number, y: number) => page.evaluate(([x, y]) => {
    const { stage } = (window as unknown as W).__game;
    const p = stage.camera.position.clone().set((x! / innerWidth) * 2 - 1, 1 - (y! / innerHeight) * 2, 0.5).unproject(stage.camera);
    const o = stage.camera.position;
    const t = -o.y / (p.y - o.y);
    return [o.x + (p.x - o.x) * t, o.z + (p.z - o.z) * t];
  }, [x, y]);
  const pinch = async (from: number, to: number, x: number, y: number) => {
    const m: [string, number, number, number][] = [['pointerdown', 1, x - from, y], ['pointerdown', 2, x + from, y]];
    for (let i = 1; i <= 20; i++) for (const [id, s] of [[1, -1], [2, 1]] as const) m.push(['pointermove', id, x + s * (from + ((to - from) * i) / 20), y]);
    await finger(page, [...m, ['pointerup', 1, x - to, y], ['pointerup', 2, x + to, y]]);
    await still(page);
  };
  const [px, py] = [cx + 60, cy + 10];
  const before = await at(px, py);
  await pinch(30, 70, px, py);
  const after = await at(px, py);
  expect(Math.hypot(after[0]! - before[0]!, after[1]! - before[1]!)).toBeLessThan(0.3);
  const near = await roomBox(page);
  expect(near.right - near.left).toBeGreaterThan((start.right - start.left) * 1.5);

  // A few more pinches bring the small things close.
  for (let i = 0; i < 3; i++) await pinch(30, 90, cx, cy);
  const gap = await page.evaluate(() => {
    const { camera } = (window as unknown as W).__game.stage;
    const dir = camera.position.clone().set(0, 0, -1).transformDirection(camera.matrixWorld);
    return camera.position.y / -dir.y;
  });
  expect(gap).toBeLessThan(2.2);

  for (let i = 0; i < 4; i++) await pinch(120, 30, cx, cy);
  await pinch(60, 58, cx, cy);
  const back = await roomBox(page);
  expect(Math.abs((back.left + back.right) / 2 - (start.left + start.right) / 2)).toBeLessThan(25);
});

test('an iPad sharing its screen keeps the pen layout', async ({ page }) => {
  await page.setViewportSize({ width: 561, height: 744 }); // half of an iPad mini
  await page.goto('/?room=taphoa&debug');
  await ready(page);
  const bar = (await page.locator('.toolbar').boundingBox())!;
  expect(bar.height).toBeGreaterThan(bar.width * 3);
});
