import { expect, test, type Page } from '@playwright/test';
import { recordMessages, deliver, drag, fillRoom, placed, ready, still, type W } from './helpers';

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const state = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as W).__game;
  return { step: g.currentStepName, delivered: g.items.delivered, trash: g.items.trash.length, helped: [...g.helped] };
});

for (const [name, width, height] of [['tablet', 1180, 820], ['phone', 393, 720], ['phone on its side', 844, 390]] as const)
  test(`steps can be left to the game, one or all, and taken back, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?room=taphoa&debug');
    await ready(page);
    const first = await state(page);
    await button(page, 'Làm giúp').click();
    await page.screenshot({ path: info.outputPath('ask.png') });
    await button(page, 'Để tôi tự làm').click();
    expect(await state(page)).toEqual(first);

    await button(page, 'Làm giúp').click();
    await button(page, 'Làm giúp bước này: nhặt rác').click();
    const swept = await state(page);
    expect(swept).toMatchObject({ trash: 0, delivered: false, helped: ['trash'] });
    expect(swept.step).not.toBe('trash');

    // Paint of the player's own stays; the rest of that wall takes the same colour.
    await page.evaluate(() => {
      const wall = (window as unknown as W).__game.surfaces.find((s) => s.id === 'north')!;
      wall.repairDone = wall.cleanDone = true;
      wall.paint = [10, 200, 30];
      wall.mask.stamp(1, { x: 1, y: 1, rx: 0.5, ry: 0.5, angle: 0, strength: 1, softness: 0 });
    });
    await button(page, 'Làm giúp').click();
    await button(page, 'Vào thẳng trang trí').click();
    expect(await state(page)).toMatchObject({ step: 'furnish', delivered: true });
    expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.find((s) => s.id === 'north')!.mask.colours([10, 200, 30]))).toEqual([[[10, 200, 30], 1]]);
    await expect(button(page, 'Làm giúp')).toBeHidden();
    await expect(button(page, 'Kho đồ')).toBeVisible();
    await still(page);
    await page.screenshot({ path: info.outputPath('skipped.png') });

    await button(page, 'Hoàn tác').click();
    expect(await state(page)).toEqual(swept);
    await button(page, 'Hoàn tác').click();
    expect(await state(page)).toEqual(first);
    await button(page, 'Làm lại').click();
    await button(page, 'Làm lại').click();
    expect(await state(page)).toMatchObject({ step: 'furnish', delivered: true });
    await page.evaluate(() => (window as unknown as W).__save.flush());
    await page.reload();
    await ready(page);
    expect((await state(page)).helped).toContain('trash');
    expect(await state(page)).toMatchObject({ step: 'furnish', delivered: true });
  });

test('steps switched off in the menu are done when they are reached', async ({ page }, info) => {
  await page.goto('/');
  await button(page, /Cách chơi/).click();
  await button(page, 'Chỉ trang trí').click();
  await expect(button(page, /Cách chơi/)).toContainText('chỉ trang trí');
  await button(page, '○ Nhặt rác').click();
  await page.screenshot({ path: info.outputPath('menu.png') });
  await page.goto('/?room=attic&debug');
  await ready(page);
  expect((await state(page)).step).toBe('trash'); // this one is still the player's
  const { width: w, depth: d } = await page.evaluate(() => (window as unknown as W).__game.level.room);
  const path: [number, number, number][] = [];
  for (let y = 0.1, i = 0; y < d; y += 0.3, i++) path.push([i % 2 ? w - 0.1 : 0.1, y, 0], [i % 2 ? 0.1 : w - 0.1, y, 0]);
  await drag(page, path);
  await expect.poll(() => state(page)).toMatchObject({ step: 'furnish', delivered: true, trash: 0 });
  expect((await state(page)).helped).not.toContain('trash');
  await still(page);
  await fillRoom(page);
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const b = g.items.openBoxes()[0]!;
    const c = g.items.packed(b.id)[0]!;
    g.items.put({ ...g.items.placed[0]!, ...c });
    (g as unknown as { advance(): void }).advance();
  });
  await expect(page.locator('.finished')).toContainText(/Bạn đã nhặt \d+ mẩu rác và xếp/);
});

test('what the player takes back stays theirs, also after coming back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('babi.skip', 'trash,repair,clean,paint,floor'));
  await page.goto('/?room=attic&debug');
  await ready(page);
  expect((await state(page)).step).toBe('furnish');
  await button(page, 'Hoàn tác').click();
  const first = await state(page);
  expect(first.step).toBe('trash');
  await page.evaluate(() => (window as unknown as W).__save.flush());
  await page.reload();
  await ready(page);
  expect(await state(page)).toEqual(first);
  await button(page, 'Làm giúp').click(); // asking again still works
  await button(page, 'Vào thẳng trang trí').click();
  expect((await state(page)).step).toBe('furnish');
});

test('steps taken back one after another all stay the player\'s, and a floor goes on in its own pattern', async ({ page }) => {
  await page.goto('/?room=taphoa&debug');
  await ready(page);
  const own = () => page.evaluate(() => [...(window as unknown as W).__game.own].sort());
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.surfaces.find((s) => s.kind === 'floor')!.mask.lay(0, 0, 2, 2, 11);
    g.assist('trash');
    g.assist('clean');
    g.assist('floor');
  });
  expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.find((s) => s.kind === 'floor')!.mask.floorPatterns(0.0001))).toBe(1);
  for (let i = 0; i < 3; i++) await button(page, 'Hoàn tác').click();
  expect(await own()).toEqual(['clean', 'floor', 'paint', 'repair', 'trash']);
  await button(page, 'Làm lại').click();
  expect(await own()).toEqual(['clean', 'floor', 'paint', 'repair']);
});

test('without storage the chosen steps are still done', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('babi.skip', 'trash,repair,clean,paint,floor');
    IDBFactory.prototype.open = () => { throw new DOMException('blocked', 'SecurityError'); };
  });
  const said = await recordMessages(page);
  await page.goto('/?room=attic&debug');
  await ready(page);
  expect((await state(page)).step).toBe('furnish');
  await expect.poll(said).toContain('chặn lưu');
});

for (const [name, width, height] of [['tablet', 1180, 820], ['small phone', 320, 568], ['small phone on its side', 667, 331]] as const)
  test(`help carries on with the player's wallpaper, and is there again after undoing past the delivery, ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?room=attic&debug');
    await ready(page);
    await page.addStyleTag({ content: '.debug { display: none }' });
    await page.evaluate(() => {
      const g = (window as unknown as W).__game;
      const wall = g.surfaces.find((s) => s.id === 'north')!;
      wall.repairDone = wall.cleanDone = true;
      wall.mask.hang(0, wall.width * 0.7, 3);
    });
    await button(page, 'Làm giúp').click();
    await button(page, 'Vào thẳng trang trí').click();
    expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.find((s) => s.id === 'north')!.mask.paperShare())).toBe(1);

    await page.evaluate(() => {
      const g = (window as unknown as W).__game;
      g.surfaces[0]!.cleanDone = false;
      (g as unknown as { afterTimeTravel(): void }).afterTimeTravel();
    });
    await expect(button(page, 'Kho đồ')).toBeVisible();
    for (const b of await page.locator('.toolbar .btn:visible').all()) {
      await expect(b).toBeInViewport({ ratio: 1 });
      const r = (await b.boundingBox())!;
      expect(Math.min(r.width, r.height)).toBeGreaterThan(39);
    }
    await page.screenshot({ path: info.outputPath('crowded.png') });
    await button(page, 'Làm giúp').click();
    await button(page, 'Vào thẳng trang trí').click();
    await expect(button(page, 'Làm giúp')).toBeHidden();
  });

test('one damaged room does not empty the menu', async ({ page }) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await button(page, 'Làm giúp').click();
  await button(page, 'Vào thẳng trang trí').click();
  await page.evaluate(async () => {
    const slot = (window as unknown as { __save: { flush(): Promise<void>; db: IDBDatabase } }).__save;
    await slot.flush();
    const db = slot.db;
    const store = [...db.objectStoreNames].find((n) => n.includes('meta')) ?? db.objectStoreNames[0]!;
    await new Promise<void>((done, fail) => {
      const raw = indexedDB.open(db.name);
      raw.onerror = () => fail(raw.error);
      raw.onsuccess = () => {
        const tx = raw.result.transaction(store, 'readwrite');
        const all = tx.objectStore(store);
        const get = all.get('attic');
        get.onsuccess = () => {
          const meta = get.result as { items: { placed: unknown } };
          meta.items.placed = [null];
          if (all.keyPath) all.put(meta);
          else all.put(meta, 'attic');
        };
        tx.oncomplete = () => { raw.result.close(); done(); };
        tx.onerror = () => fail(tx.error);
      };
    });
  });
  await page.goto('/');
  await expect(page.locator('.room-state').filter({ hasText: 'Đang làm' })).toHaveCount(1);
});

test('every kind of sound has its own volume, and a steady sound can play', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await button(page, 'Cài đặt').click();
  await button(page, 'Âm lượng').click();
  await page.getByLabel('Tiếng báo').fill('0');
  await page.getByLabel('Tiếng cọ').fill('0.3');
  await button(page, 'Mưa').click();
  const sound = () => page.evaluate(() => {
    const sfx = (window as unknown as W).__game.sfx as unknown as { bus: Record<string, GainNode>; bed: { kind: string } | null; ambience: string; ctx: AudioContext };
    return { bed: sfx.bed?.kind, signals: +sfx.bus.signals!.gain.value.toFixed(2), brush: +sfx.bus.brush!.gain.value.toFixed(2), things: +sfx.bus.things!.gain.value.toFixed(2) };
  });
  await expect.poll(sound).toEqual({ bed: 'rain', signals: 0, brush: 0.3, things: 1 });
  // It is really heard: listen to what comes out of its own channel.
  await expect.poll(() => page.evaluate(async () => {
    const { bus, ctx } = (window as unknown as W).__game.sfx as unknown as { bus: Record<string, GainNode>; ctx: AudioContext };
    const ear = ctx.createAnalyser();
    bus.ambience!.connect(ear);
    await new Promise((r) => setTimeout(r, 200));
    const wave = new Float32Array(ear.fftSize);
    ear.getFloatTimeDomainData(wave);
    bus.ambience!.disconnect(ear);
    return Math.sqrt(wave.reduce((n, v) => n + v * v, 0) / wave.length);
  }), { timeout: 15_000 }).toBeGreaterThan(0.02);
  for (const [name, width, height] of [['tablet', 1180, 820], ['upright', 320, 568], ['side', 667, 331]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath(`mixer-${name}.png`) });
    for (const b of await page.locator('.mixer button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  }
  await button(page, 'Xong').click();
  await page.reload();
  await ready(page);
  await page.locator('#scene').click({ position: { x: 300, y: 60 } });
  await expect.poll(sound).toMatchObject({ bed: 'rain', signals: 0, brush: 0.3 });
  await button(page, 'Cài đặt').click();
  await button(page, 'Âm thanh').click();
  expect((await sound()).bed).toBeUndefined(); // one switch silences everything
});

test('pieces lie on one shelf each, can be starred, sorted and found by style, and fill the book', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  await button(page, 'Kho đồ').click();
  const names = () => page.locator('.depot-item span').allTextContents();
  const shelf = async (name: string) => { await button(page, name).click(); return names(); };
  const plants = await shelf('Cây cối & hoa');
  expect(plants).toContain('Bonsai');
  for (const tab of await page.locator('.depot-tabs .chip').allTextContents()) if (tab !== 'Cây cối & hoa') expect(await shelf(tab)).not.toContain('Bonsai');

  await shelf('Cây cối & hoa');
  await page.getByLabel('Sắp xếp').selectOption('Theo màu');
  const byColour = await names();
  expect(byColour).not.toEqual(plants);
  expect([...byColour].sort()).toEqual([...plants].sort());
  await still(page);
  await expect.poll(() => page.locator('.depot-item img[src]').count(), { timeout: 20_000 }).toBe(plants.length);
  await page.screenshot({ path: info.outputPath('colour.png') });
  await button(page, 'Yêu thích: Bonsai').click();
  await button(page, 'Bonsai').click();
  expect((await placed(page)).at(-1)!.item).toContain('bonsai');
  expect(await shelf('★ Yêu thích')).toEqual(['Bonsai']);

  await page.getByLabel('Phong cách').selectOption('Minimal');
  await button(page, 'Ghế & sofa').click();
  expect(await names()).toContain('Đệm ngồi');
  await expect(button(page, 'Thú cưng')).toBeHidden(); // nothing minimal there
  for (const [name, width, height] of [['upright', 393, 720], ['side', 844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await still(page);
    await page.screenshot({ path: info.outputPath(`depot-${name}.png`) });
    await expect(button(page, 'Đóng')).toBeInViewport({ ratio: 1 });
  }
  // The row must not shift under the finger as pieces come and go at its ends.
  await page.getByLabel('Phong cách').selectOption('');
  const list = page.locator('.depot-list');
  const wide = () => list.evaluate((e) => e.scrollWidth);
  const before = await wide();
  await list.evaluate((e) => (e.scrollLeft = e.scrollWidth));
  await still(page);
  expect(await wide()).toBe(before);

  await page.evaluate(() => (window as unknown as W).__save.flush());
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto('/');
  await button(page, /Sổ sưu tầm: 1\//).click();
  await button(page, 'Cây cối & hoa').click();
  await expect(page.locator('.book')).toContainText('Cây cối & hoa: đã dùng 1/');
  await expect(button(page, 'Yêu thích: Bonsai')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('.book img[src]').count(), { timeout: 20_000 }).toBe(plants.length);
  await page.screenshot({ path: info.outputPath('book.png') });
  await button(page, '← Về danh sách phòng').click();
  // Opened again: the same pictures, not drawn a second time.
  const src = () => page.locator('.book img').first().getAttribute('src');
  await button(page, /Sổ sưu tầm/).click();
  const first = await src().then((s) => s ?? expect.poll(src).not.toBeNull().then(src));
  await button(page, '← Về danh sách phòng').click();
  await button(page, /Sổ sưu tầm/).click();
  expect(await src()).toBe(first);
});
