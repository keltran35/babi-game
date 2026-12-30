import { expect, test } from '@playwright/test';
import { box, deliver, drag, fillRoom, layFloor, placed, ready, still, type P3, type W } from './helpers';

let errors: string[];
/** The browser's graphics process died: shader errors around that moment say nothing about the shaders. */
let lost: boolean;
test.beforeEach(({ page }) => {
  errors = [];
  lost = false;
  page.on('console', (m) => (lost ||= m.text().includes('Context Lost')));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors, lost ? 'the browser lost its graphics during this test' : undefined).toEqual([]));

for (const id of ['attic', 'bauhaus', 'industrial', 'minimal', 'indochine', 'nhat', 'bacau', 'retro', 'diatrunghai', 'artdeco', 'taphoa', 'pho', 'cafecoc', 'banhmi', 'hottoc', 'tet', 'don-1', 'don-2', 'quan-1'])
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
    await expect(page.getByRole('status')).toContainText(await page.evaluate(() => (window as unknown as W).__game.level.done ?? 'đã xong'));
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

test('the menu offers every style and remembers progress', async ({ page }) => {
  await page.goto('/?debug');
  await expect(page.locator('.room')).toHaveCount(20); // ten styles, six shops, two orders of each kind
  await page.locator('.room', { hasText: 'Xưởng Bauhaus' }).click();
  await ready(page);
  expect(await page.evaluate(() => (window as unknown as W).__game.level.id)).toBe('bauhaus');
  await drag(page, [[1, 1, 0], [5, 1.5, 0], [1, 2.2, 0], [5, 3, 0]]);
  await page.getByRole('button', { name: 'Phòng', exact: true }).click();
  await expect(page.locator('.room', { hasText: 'Xưởng Bauhaus' })).toContainText('Đang làm');
  await expect(page.locator('.room', { hasText: 'Căn gác' })).toContainText('Chưa bắt đầu');
  await expect(page.locator('.room img')).toHaveCount(1);
});

test('a mixed colour can be painted, saved and found again', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await page.evaluate(() => {
    const s = (window as unknown as W).__game.surfaces.find((x) => x.id === 'north')!;
    s.mask.settle(3, 255);
    s.repairDone = true;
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
  await page.getByRole('button', { name: 'Ghế & sofa' }).click();
  await page.getByRole('button', { name: 'Đệm ngồi', exact: true }).click();
  await still(page);
  await page.screenshot({ path: info.outputPath('depot.png') });
  expect(await placed(page)).toHaveLength(n + 1);
  await page.getByRole('button', { name: 'Cất đi' }).click();
  expect(await placed(page)).toHaveLength(n);
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  expect(await placed(page)).toHaveLength(n + 1);
});

test('an old save is upgraded for good, not only until the next autosave', async ({ page }) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await page.evaluate(async () => {
    const slot = (window as unknown as { __save: { db: IDBDatabase; mark(id?: string): void; flush(): Promise<void>; source: unknown } }).__save;
    slot.mark('floor');
    await slot.flush();
    slot.source = null; // no more autosaves in this visit
    const tx = slot.db.transaction(['meta', 'surfaces'], 'readwrite') as unknown as { objectStore(n: string): { get(k: string): Promise<never>; put(v: unknown, k: string): Promise<void> }; done: Promise<void> };
    const meta = (await tx.objectStore('meta').get('attic')) as { items: { trash: number[]; placed: unknown[] } };
    // The layout of version 1: plain bytes, two per texel for the mask and three for the colour.
    await tx.objectStore('surfaces').put({ mask: new Uint8Array(65536 * 2), base: new Uint8Array(65536 * 3).fill(255), paint: null, cleanDone: true, paintDone: false }, 'attic/floor');
    await tx.objectStore('meta').put({ ...meta, schemaVersion: 1, items: { trash: meta.items.trash, placed: [] } }, 'attic');
    await tx.done;
  });
  const floor = () => page.evaluate(() => Array.from((window as unknown as W).__game.surfaces.find((s) => s.id === 'floor')!.mask.base.slice(0, 3)));
  for (let visit = 0; visit < 2; visit++) {
    await page.reload();
    await ready(page);
    expect(await floor()).toEqual([0, 0, 0]);
    // This room was begun before walls could crack, so none of them may, saved or not.
    expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.every((x) => x.repairDone))).toBe(true);
    await page.evaluate(async () => {
      const slot = (window as unknown as { __save: { mark(): void; flush(): Promise<void> } }).__save;
      slot.mark();
      await slot.flush();
    });
  }
});

test('going home asks first when the room could not be saved', async ({ page }) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await page.evaluate(() => {
    const slot = (window as unknown as { __save: { put: unknown } }).__save;
    slot.put = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));
  });
  await page.getByRole('button', { name: 'Phòng', exact: true }).click();
  await expect(page.getByText('Chưa lưu được. Về bây giờ')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('room')).toBe('attic');
  await page.getByRole('button', { name: 'Vẫn về' }).click();
  await expect(page.locator('.room')).toHaveCount(20);
});

test('dragging in the mixer taps once, and skipped squares are laid at the end', async ({ page }) => {
  await page.goto('/?room=minimal&debug');
  await ready(page);
  await page.getByRole('button', { name: 'Sơn', exact: true }).click();
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const w = window as unknown as { taps: number };
    w.taps = 0;
    const tap = g.sfx.tap.bind(g.sfx);
    g.sfx.tap = () => (w.taps++, tap());
  });
  const box = (await page.locator('.mix-square').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 60, { steps: 15 });
  await page.mouse.up();
  expect(await page.evaluate(() => (window as unknown as { taps: number }).taps)).toBe(1);

  await page.getByRole('button', { name: 'Tay', exact: true }).click();
  await deliver(page, false);
  await expect(page.getByRole('button', { name: 'Lát sàn' })).toHaveAttribute('aria-pressed', 'true');
  // All but the last square of the last row.
  const { width: w, depth: d } = await page.evaluate(() => (window as unknown as W).__game.level.room);
  const path: P3[] = [];
  for (let y = 0.25, i = 0; y < d; y += 0.5, i++) {
    const end = y + 0.5 >= d ? w - 0.7 : w - 0.1;
    path.push([i % 2 ? end : 0.1, y, 0], [i % 2 ? 0.1 : end, y, 0]);
  }
  await drag(page, path);
  expect(await page.evaluate(() => (window as unknown as W).__game.surfaces.find((s) => s.id === 'floor')!.mask.layProgress())).toBe(1);
});

test('wallpaper, a new colour for furniture, and wishes that come true', async ({ page }, info) => {
  await page.goto('/?room=don-3&debug');
  await ready(page);
  await deliver(page, false);
  await page.evaluate(() => {
    // Skip ahead to a finished floor; laying it is tested elsewhere.
    const g = (window as unknown as W).__game;
    const f = g.surfaces.find((s) => s.kind === 'floor')!;
    f.mask.layRest(g.level.floors[0]!);
    f.paintDone = true;
  });
  const wall = await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const cam = g.stage.camera.position;
    return g.surfaces.filter((s) => s.kind === 'wall').find((s) => s.normal.reduce((n, c, i) => n + c * (cam.toArray()[i]! - s.origin[i]!), 0) > 0 && !g.level.windows.some((w) => w.wall === s.id))?.id ?? 'north';
  });
  await page.getByRole('button', { name: 'Giấy dán' }).click();
  await page.locator('.panel:not([hidden]) .floor').nth(1).click();
  const path = await page.evaluate((id) => {
    const g = (window as unknown as W).__game;
    const s = g.surfaces.find((x) => x.id === id)!;
    const { width: RW, depth: RD } = g.level.room;
    return [0.05, s.width - 0.05].map((x) => {
      const at = [0, 1, 2].map((k) => s.origin[k]! + s.u[k]! * x + s.v[k]! * 0.3);
      return [at[0]! + RW / 2, RD / 2 - at[2]!, at[1]!] as [number, number, number];
    });
  }, wall);
  await drag(page, path);
  expect(await page.evaluate((id) => (window as unknown as W).__game.surfaces.find((s) => s.id === id)!.mask.paperShare(), wall)).toBeGreaterThan(0.95);
  await still(page);
  await page.screenshot({ path: info.outputPath('papered.png') });

  await page.getByRole('button', { name: 'Tay', exact: true }).click();
  await fillRoom(page);
  const before = await page.evaluate(() => (window as unknown as W).__game.granted.size);
  const uid = await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const p = g.items.placed.find((q) => g.items.def(q).kind === 'floor')!;
    g.hand.select(p.uid);
    g.setTool('hand');
    return p.uid;
  });
  await page.getByRole('button', { name: 'Đổi màu' }).click();
  await page.locator('.dye .swatch').nth(1).click();
  await page.locator('.dye .swatch').nth(2).click();
  const color = () => page.evaluate((uid) => (window as unknown as W).__game.items.find(uid)!.color ?? null, uid);
  expect(await color()).toMatch(/^#/);
  await still(page);
  await page.getByRole('button', { name: /^Nguyện vọng/ }).click();
  await page.screenshot({ path: info.outputPath('wishes.png') });
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  expect(await color()).toBeNull(); // both tries were one step

  // Granted wishes are hearts, and hearts survive leaving.
  const granted = await page.evaluate(() => (window as unknown as W).__game.granted.size);
  expect(granted).toBeGreaterThanOrEqual(before);
  await page.getByRole('button', { name: 'Phòng', exact: true }).click();
  await expect(page.locator('.home-hearts')).toContainText(`❤️ ${granted}`);
  await expect(page.locator('.room')).toHaveCount(21); // the started order stays, a new one takes its place

  // Starting the room over keeps them too.
  await page.goto('/?room=don-3&debug');
  await ready(page);
  await page.getByRole('button', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Chơi lại' }).click();
  await Promise.all([page.waitForEvent('load'), page.locator('.prompt button').first().click()]);
  await ready(page);
  expect(await page.evaluate(() => [(window as unknown as W).__game.granted.size, (window as unknown as W).__game.items.unpacked])).toEqual([granted, 0]);
});

test('the store room is open while boxes are left, and hundreds of pieces stay inside the draw budget', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  await page.getByRole('button', { name: 'Tay', exact: true }).click();
  await page.getByRole('button', { name: 'Kho đồ' }).click();
  await page.getByRole('button', { name: 'Thú cưng' }).click();
  for (const cat of ['Mèo cam', 'Mèo xám', 'Mèo cam']) await page.getByRole('button', { name: cat, exact: true }).click();
  expect((await placed(page)).map((p) => p.item)).toEqual(['p-cat-orange', 'p-cat-grey', 'p-cat-orange']);
  await still(page);
  const calls = await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const ids = ['mug', 'candle', 'succulent', 'p-yarn', 's-penpot', 'k-jars', 'c-bear', 'f-ghost', 'book1', 'w-mushroom'];
    for (let i = 0; i < 200; i++) g.items.addExtra(ids[i % ids.length]!);
    g.hand.select(null);
    g.itemsView.update(0);
    g.stage.renderer.shadowMap.needsUpdate = true;
    g.stage.renderer.render(g.stage.scene, g.stage.camera);
    return g.stage.renderer.info.render.calls;
  });
  expect(await placed(page)).toHaveLength(203);
  expect(calls).toBeLessThan(60);
  // Any of them can still be picked up, and comes back as it was.
  const one = (await placed(page)).findIndex((p) => p.item === 'p-cat-grey');
  await page.evaluate((i) => { const g = (window as unknown as W).__game; g.hand.select(g.items.placed[i]!.uid); g.dye('#3366cc'); g.hand.select(null); }, one);
  await still(page);
  expect((await placed(page))[one]!.color).toBe('#3366cc');
  await page.screenshot({ path: info.outputPath('full.png') });
});

test('tools keep the size they were given, and every pattern is on offer', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  const size = async (tool: string, label: string, value: string) => {
    await page.getByRole('button', { name: tool, exact: true }).click();
    await page.getByRole('slider', { name: label }).fill(value);
    await page.getByRole('slider', { name: label }).dispatchEvent('change');
  };
  await size('Lau', 'Cỡ giẻ lau', '0.4');
  await size('Sơn', 'Cỡ con lăn', '2.5');
  await size('Giấy dán', 'Mỗi lần dán', '3');
  await size('Lát sàn', 'Mỗi lần lát', '2');
  await page.getByRole('button', { name: 'Vảy cá ngọc' }).click();
  await drag(page, [[2, 1, 0], [2, 1.01, 0]]);
  const laid = () => page.evaluate(() => {
    const { base } = (window as unknown as W).__game.surfaces.find((s) => s.kind === 'floor')!.mask;
    let n = 0;
    for (let i = 0; i < base.length; i += 4) if (base[i] === 36 && base[i + 1] === 255) n++;
    return n / (base.length / 4);
  });
  expect(await laid()).toBeCloseTo(1 / 20, 2); // one square metre of twenty
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('tiles.png') });
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => { const g = (window as unknown as W).__game; return [g.brush.size, g.layer.size]; })).toEqual([{ clean: 0.4, paint: 2.5, repair: 1 }, { tile: 2, paper: 3 }]);
});

test('a full room comes back as it was after the graphics are lost', async ({ page }, info) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    for (const id of ['stool', 'lamp', 'p-cat-grey', 'w-mushroom', 'c-bear', 'candle']) if (!g.items.addExtra(id)) throw new Error(id);
    g.hand.select(null);
  });
  await page.addStyleTag({ content: '.toast { display: none }' });
  await still(page);
  const before = await page.screenshot({ path: info.outputPath('before.png') });
  await page.evaluate(async () => {
    const g = (window as unknown as W).__game;
    const canvas = g.stage.renderer.domElement;
    const lose = g.stage.renderer.getContext().getExtension('WEBGL_lose_context')!;
    const heard = (name: string) => new Promise((done) => canvas.addEventListener(name, done, { once: true }));
    const lost = heard('webglcontextlost');
    lose.loseContext();
    await lost;
    await new Promise((done) => setTimeout(done, 100));
    const back = heard('webglcontextrestored');
    lose.restoreContext();
    await back;
  });
  await still(page);
  const after = await page.screenshot({ path: info.outputPath('after.png') });
  expect(after.equals(before)).toBe(true);
});

test('undoing a move to another wall brings the picture back with it', async ({ page }) => {
  await page.goto('/?room=attic&debug');
  await ready(page);
  await deliver(page);
  const drawn = () => page.evaluate(() => {
    const g = (window as unknown as W).__game;
    const { items } = g.itemsView as unknown as { items: Map<string, { pos: { x: number; z: number }; crowd: { members: Map<string, { id: number }>; mesh: { getMatrixAt(id: number, m: unknown): { elements: number[] }; matrix: { clone(): unknown } } } }> };
    const v = items.get('x:1')!;
    const at = v.crowd.mesh.getMatrixAt(v.crowd.members.get('x:1')!.id, v.crowd.mesh.matrix.clone()).elements;
    return { off: Math.hypot(at[12]! - v.pos.x, at[14]! - v.pos.z), x: at[12]! };
  });
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.items.addExtra('clock', (w) => w === 'west');
    g.itemsView.sync(null, true, null);
  });
  await still(page);
  const west = await drawn();
  await page.evaluate(() => {
    const g = (window as unknown as W).__game;
    g.items.put({ ...g.items.placed[0]!, on: 'north', x: 0.6 });
    g.itemsView.sync(null, true, null);
  });
  await still(page);
  const north = await drawn();
  expect(west.off).toBeLessThan(0.01);
  expect(north.off).toBeLessThan(0.01);
  expect(Math.abs(north.x - west.x)).toBeGreaterThan(0.3);
});

test('after laying the floor again while unpacking, unpacking goes on', async ({ page }) => {
  await page.goto('/?room=taphoa&debug');
  await ready(page);
  await deliver(page, false);
  await layFloor(page);
  await still(page);
  await drag(page, [await box(page, 'a'), [2.5, 2, 0]]);
  const first = (await placed(page)).length;
  expect(first).toBe(1);

  const tool = (name: string) => page.locator('.toolbar').getByRole('button', { name, exact: true });
  await tool('Lát sàn').click();
  await page.locator('.panel:visible .floor').nth(3).click();
  await drag(page, [await box(page, 'a'), [2.5, 2, 0]]); // a tool cannot unpack, and says so
  await expect(page.locator('.toast')).toContainText('Chọn Tay');
  await expect(tool('Lát sàn')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Gợi ý' }).click();
  await expect(tool('Tay')).toHaveAttribute('aria-pressed', 'true');

  await tool('Lát sàn').click();
  await layFloor(page);
  await expect(tool('Tay')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.toast')).toContainText('xếp đồ tiếp');
  await still(page);
  await drag(page, [await box(page, 'a'), [1.4, 1.4, 0]]);
  expect((await placed(page)).length).toBe(first + 1);
});
