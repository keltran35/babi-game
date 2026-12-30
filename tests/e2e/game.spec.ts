import { expect, test, type Page } from '@playwright/test';
import { ready } from './helpers';
import type { Game } from '../../src/game';

type W = Window & { __game: Game };

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?room=attic&debug');
  await page.waitForFunction(() => (window as unknown as W).__game?.stage.renderer.info.render.calls > 0);
});
test.afterEach(() => expect(errors).toEqual([]));

/** Rubs a pen along `points` (metres on a surface), optionally with a palm resting on the screen. */
const penStroke = (page: Page, id: string, points: [number, number][], palm = false) =>
  page.evaluate(({ id, points, palm }) => {
    const g = (window as unknown as W).__game;
    const s = g.surfaces.find((x) => x.id === id)!;
    const canvas = document.querySelector('canvas')!;
    const cam = g.stage.camera;
    const toScreen = ([x, y]: [number, number]) => {
      const p = cam.position.clone().set(
        ...([0, 1, 2].map((k) => s.origin[k]! + s.u[k]! * x + s.v[k]! * y) as [number, number, number]),
      ).project(cam);
      return [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight] as const;
    };
    const fire = (type: string, pointerType: string, pointerId: number, x: number, y: number, pressure: number) =>
      canvas.dispatchEvent(new PointerEvent(type, {
        pointerType, pointerId, clientX: x, clientY: y, pressure, tiltX: 20, tiltY: 20, button: type === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true,
      }));
    const first = toScreen(points[0]!);
    fire('pointerdown', 'pen', 50, ...first, 0.4);
    if (palm) fire('pointerdown', 'touch', 60, 900, 700, 0);
    points.slice(1).forEach((p, i) => {
      fire('pointermove', 'pen', 50, ...toScreen(p), 0.4 + 0.3 * Math.sin(i));
      if (palm) fire('pointermove', 'touch', 60, 900 - i * 5, 700, 0);
    });
    fire('pointerup', 'pen', 50, ...toScreen(points.at(-1)!), 0);
    if (palm) fire('pointerup', 'touch', 60, 500, 700, 0);
  }, { id, points, palm });

const zigzag = (w: number, h: number, step: number): [number, number][] => {
  const pts: [number, number][] = [];
  for (let y = 0.1, i = 0; y < h + step; y += step, i++) pts.push(...((i % 2 ? [[w - 0.1, y], [0.1, y]] : [[0.1, y], [w - 0.1, y]]) as [number, number][]));
  return pts;
};

const state = (page: Page, id: string) =>
  page.evaluate((id) => {
    const s = (window as unknown as W).__game.surfaces.find((x) => x.id === id)!;
    return { clean: s.mask.cleanProgress(), paint: s.mask.paintProgress(), cleanDone: s.cleanDone, paintDone: s.paintDone };
  }, id);

test('pen cleans then paints a wall; palm does not move the camera', async ({ page }, info) => {
  await page.screenshot({ path: info.outputPath('1-start.png') });
  const before = await page.evaluate(() => (window as unknown as W).__game.stage.camera.position.toArray());

  // Let the first-visit toast through so it cannot replace the one checked below.
  await expect(page.getByRole('status')).toContainText('offline', { timeout: 20_000 });

  // A cracked wall is repaired first, with real strokes.
  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  await penStroke(page, 'north', [[0.5, 1], [1, 1]]);
  await expect(page.getByRole('status')).toContainText('Sửa tường này');
  await page.getByRole('button', { name: 'Sửa tường' }).click();
  for (let i = 0; i < 2; i++) await penStroke(page, 'north', zigzag(5, 2.8, 0.1));
  expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!.repairDone)).toBe(true);

  // Painting a dirty wall is refused.
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  await penStroke(page, 'north', [[0.5, 1], [1, 1]]);
  await expect(page.getByRole('status')).toContainText('Lau sạch');
  expect((await state(page, 'north')).paint).toBe(0);

  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  await penStroke(page, 'north', [[0.4, 2.3], [2.5, 2.4], [4.2, 1.9]], true);
  const part = await state(page, 'north');
  expect(part.clean).toBeGreaterThan(0.03);
  expect(part.cleanDone).toBe(false);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('2-cleaning.png') });
  expect(await page.evaluate(() => (window as unknown as W).__game.stage.camera.position.toArray())).toEqual(before);

  for (let i = 0; i < 3; i++) await penStroke(page, 'north', zigzag(5, 2.8, 0.15));
  expect((await state(page, 'north')).cleanDone).toBe(true);
  expect((await state(page, 'west')).clean).toBe(0); // no spill onto the neighbour

  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  await page.getByRole('button', { name: 'Màu #86b5bf' }).click();
  await penStroke(page, 'north', zigzag(5, 1.4, 0.25));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath('3-painting.png') });
  for (let i = 0; i < 3; i++) await penStroke(page, 'north', zigzag(5, 2.8, 0.12));
  expect((await state(page, 'north')).paintDone).toBe(true);
});

/** Sweeps the whole floor bare-handed. */
const sweep = (page: Page) => penStroke(page, 'floor', zigzag(5, 4, 0.3));

test('litter must go before the floor is mopped; floor and window clean to a finish', async ({ page }, info) => {
  await expect(page.getByRole('status')).toContainText('offline', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  await penStroke(page, 'floor', [[2, 2], [3, 2]]);
  await expect(page.getByRole('status')).toContainText('rác');
  await page.getByRole('button', { name: 'Tay', exact: true }).click();
  await sweep(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: info.outputPath('sweep.png') });
  await expect(page.getByRole('button', { name: 'Sửa tường' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Lau', exact: true }).click();
  for (let i = 0; i < 3; i++) {
    await penStroke(page, 'floor', zigzag(5, 4, 0.15));
    await penStroke(page, 'glass0', zigzag(1.6, 1.3, 0.12));
  }
  expect((await state(page, 'floor')).cleanDone).toBe(true);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.outputPath('4-result.png') });
});

test('a new colour started mid auto-finish does not fill itself in', async ({ page }) => {
  await page.evaluate(() => {
    const s = (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!;
    s.mask.settle(3, 255);
    s.repairDone = true;
    s.mask.settle(0, 255);
    s.cleanDone = true;
  });
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  for (let i = 0; i < 3; i++) await penStroke(page, 'north', zigzag(5, 2.8, 0.12));
  expect((await state(page, 'north')).paintDone).toBe(true);
  await page.evaluate(() => (window as unknown as W).__game.setColor('#d98f78'));
  await penStroke(page, 'north', [[1, 0.5], [2, 0.5]]);
  await page.waitForTimeout(800);
  const s = await state(page, 'north');
  expect(s.paintDone).toBe(true); // two colours on one wall are as good as one
  const shares = await page.evaluate(() => {
    const w = (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!;
    return w.mask.colours(w.paint).map(([, share]) => share).filter((x) => x > 0.01).sort();
  });
  expect(shares).toHaveLength(2);
  expect(shares[0]).toBeLessThan(0.2); // the new colour stayed where it was put
});

test('stays inside the frame budget with litter', async ({ page }) => {
  await penStroke(page, 'floor', [[2, 2], [2.4, 2]]);
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => {
    const r = (window as unknown as W).__game.stage.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles };
  });
  expect(info.calls).toBeLessThanOrEqual(150);
  expect(info.triangles).toBeLessThanOrEqual(200_000);
});

test('stops drawing when nothing changes, even under a resting cursor', async ({ page }) => {
  await page.mouse.move(590, 480);
  await page.waitForTimeout(500);
  const frame = () => page.evaluate(() => (window as unknown as W).__game.stage.renderer.info.render.frame);
  const a = await frame();
  await page.waitForTimeout(500);
  expect(await frame()).toBe(a);
});

test('gaps in the toolbar do not reach the room', async ({ page }) => {
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  const hit = await page.evaluate(() => {
    const [a, b] = [...document.querySelectorAll('.toolbar .btn:not([hidden])')].map((x) => x.getBoundingClientRect());
    return document.elementFromPoint(a!.left + a!.width / 2, (a!.bottom + b!.top) / 2)?.id;
  });
  expect(hit).not.toBe('scene');
});

test('switching tool mid-stroke does not change the stroke', async ({ page }) => {
  await page.getByRole('button', { name: 'Sửa tường' }).click();
  await page.mouse.move(840, 260); // a wall
  await page.mouse.down();
  const tools = await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.setTool('paint');
    return [g.brush.currentTool, g.brush.tool];
  });
  expect(tools).toEqual(['repair', 'paint']);
  await page.mouse.up();
});

test('the room fits on an upright iPad', async ({ page }, info) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('portrait.png') });
  const xs = await page.evaluate(() => {
    const cam = (window as unknown as W).__game.stage.camera;
    return [[-2.5, 0, 2], [2.5, 0, -2], [2.5, 0, 2], [-2.5, 0, -2]].map(([x, y, z]) => cam.position.clone().set(x!, y!, z!).project(cam).x);
  });
  for (const x of xs) expect(Math.abs(x)).toBeLessThan(1);
});

test('opens offline after the first visit', async ({ page, context }) => {
  await expect(page.getByRole('status')).toContainText('offline', { timeout: 20_000 });
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => (window as unknown as W).__game?.stage.renderer.info.render.calls > 0);
  await context.setOffline(false);
});

test('news about the app waits for what the game is saying', async ({ page }) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  const shown = await page.evaluate(() => {
    const hud = (window as unknown as { __hud: { toast(t: string): void; aside(t: string): void } }).__hud;
    hud.toast('Lời của game');
    hud.aside('Tin của app');
    return document.querySelector('.toast')!.textContent;
  });
  expect(shown).toBe('Lời của game');
  await expect(page.getByRole('status')).toContainText('Tin của app', { timeout: 10_000 }); // other news may come first
});
