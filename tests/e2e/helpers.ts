import type { Page } from '@playwright/test';
import type { Game } from '../../src/game';

export type W = Window & { __game: Game; __save: { flush(): Promise<void> } };
export type P3 = [number, number, number]; // floor x, floor y, height

/** Waits for the first picture. Seen once, on an overloaded machine: a room that never drew. If it happens again, say what it was waiting for. */
export async function ready(page: Page): Promise<void> {
  const drawn = await page.waitForFunction(() => (window as unknown as W).__game?.stage.renderer.info.render.calls > 0, null, { timeout: process.env.CI ? 90_000 : 30_000 }).catch(() => null);
  if (drawn) return;
  const state = await page.evaluate(() => {
    const g = (window as unknown as Partial<W>).__game;
    return JSON.stringify({ page: document.readyState, visible: document.visibilityState, game: !!g, shaders: g?.stage.prepared, lost: g?.stage.renderer.getContext().isContextLost() });
  });
  throw new Error(`the room was never drawn: ${state}`);
}

/** Keeps every short message the game shows: on a slow machine one can be gone before a test looks. Call before goto(). */
export async function recordMessages(page: Page): Promise<() => Promise<string>> {
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(window, { __said: said });
    new MutationObserver((changes) => {
      for (const { target } of changes) if (target instanceof HTMLElement && target.matches('.toast, .cheer')) said.push(target.textContent);
    }).observe(document, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __said: string[] }).__said.join(' | '));
}

/** Drags the pen through points in room space. */
export const drag = (page: Page, points: P3[]) =>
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
export const still = (page: Page) =>
  page.evaluate(async () => {
    // The loop lives here: waitForFunction takes the promise of an async check for a yes, and never waits.
    const info = (window as unknown as W).__game.stage.renderer.info.render;
    // Count display frames, not time: CI needs a second for one. Everything the game animates is over well within 600.
    for (let quiet = 0, n = 0, at = info.frame; quiet < 12; n++) {
      if (n > 600) throw new Error('the room never came to rest');
      await new Promise((r) => requestAnimationFrame(r));
      quiet = info.frame === at ? quiet + 1 : 0;
      at = info.frame;
    }
  });

export const placed = (page: Page) => page.evaluate(() => (window as unknown as W).__game.items.placed.map((p) => ({ ...p })));
export const box = (page: Page, id: string) =>
  page.evaluate((id) => {
    const b = (window as unknown as W).__game.level.boxes.find((x) => x.id === id)!;
    return [b.x, b.y, 0.3] as [number, number, number];
  }, id);

/** Finishes walls, floor and glass behind the scenes, then sweeps for real so the boxes arrive. */
export async function deliver(page: Page, toBoxes = true) {
  await page.evaluate(() => {
    for (const s of (window as unknown as W).__game.surfaces) {
      s.mask.settle(3, 255);
      s.repairDone = true;
      s.mask.settle(0, 255);
      s.cleanDone = true;
      (window as unknown as { __save: { mark(id: string): void } }).__save.mark(s.id);
      if (s.kind !== 'wall') continue;
      s.paint = [134, 181, 191];
      s.mask.settle(1, 255);
      s.paintDone = true;
    }
  });
  const { width: w, depth: d } = await page.evaluate(() => (window as unknown as W).__game.level.room);
  const path: P3[] = [];
  for (let y = 0.1, i = 0; y < d; y += 0.3, i++) path.push([i % 2 ? w - 0.1 : 0.1, y, 0], [i % 2 ? 0.1 : w - 0.1, y, 0]);
  await drag(page, path);
  if (!toBoxes) return;
  await page.waitForFunction(() => (window as unknown as W).__game.items.delivered, null, { timeout: 5000 });
  await still(page); // boxes land
}

/** Puts everything that is still boxed somewhere sensible, except the very last item. */
export const fillRoom = (page: Page) =>
  page.evaluate(() => {
    const { items, surfaces, level, hand } = (window as unknown as W).__game;
    const { width: RW, depth: RD } = level.room;
    const queue = level.boxes.flatMap((b) => items.packed(b.id));
    queue.pop();
    for (const c of queue) {
      const base = { ...c, rot: 0, level: 0 };
      const kind = items.def(c).kind;
      const tries = [];
      if (kind === 'wall') for (const id of ['north', 'west']) for (let x = 0.4; x < surfaces.find((s) => s.id === id)!.width; x += 0.2) tries.push({ ...base, on: id, x, y: 1.75 });
      if (kind === 'small') for (const q of items.placed) (items.def(q).tops ?? []).forEach((_, level) => tries.push({ ...base, on: q.uid, x: 0, y: 0, level }));
      for (let y = RD; y >= 0; y -= 0.1) for (let x = 0; x <= RW; x += 0.1) tries.push({ ...base, on: 'floor', x, y });
      const ok = tries.some((t) => {
        const spot = items.settle(t);
        if (items.fits(spot)) items.put(spot);
        return items.find(c.uid) !== undefined;
      });
      if (!ok) throw new Error(`no room for ${c.item}`);
    }
    hand.select(null);
  });

/** Lays the whole floor for rooms that need it before the boxes come. */
export async function layFloor(page: Page) {
  const { width: w, depth: d } = await page.evaluate(() => (window as unknown as W).__game.level.room);
  const path: P3[] = [];
  for (let y = 0.25, i = 0; y < d; y += 0.5, i++) path.push([i % 2 ? w - 0.1 : 0.1, y, 0], [i % 2 ? 0.1 : w - 0.1, y, 0]);
  await drag(page, path);
  await page.waitForFunction(() => (window as unknown as W).__game.items.delivered, null, { timeout: 5000 });
}
