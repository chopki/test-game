import { test } from '@playwright/test';
import { buildButton, buildShowcase, buildingAt, cameraTarget, countBuildings, expect, gold, openBuild, openGame, settingButton, tileToScreen, touchInput } from './helpers.js';

// Runs with the Pixel 7 profile (touch, portrait 412×915).

const pendingTile = (page) => page.evaluate(() => window.game.build.pending);

test('defaults to the High graphics preset and the HUD fits the screen', { tag: '@smoke' }, async ({ page }) => {
  const errors = await openGame(page);
  await openBuild(page);
  const r = await page.evaluate(() => ({
    pixelRatio: window.game.renderer.renderer.getPixelRatio(),
    preset: window.game.graphics.preset,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    topbarBottom: document.querySelector('.realm-bar').getBoundingClientRect().bottom,
    buttons: [...document.querySelectorAll('.dock-slot')].map((b) => b.getBoundingClientRect().toJSON()),
  }));
  expect(r.preset).toBe('high');
  // Phones get the standard sprite set (they can't show more detail than it has).
  expect(await page.evaluate(() => window.game.renderer.atlas.set)).toBe('standard');
  // High renders at the screen's own pixel density (about 2.6× on a Pixel 7).
  expect(r.pixelRatio).toBeCloseTo(await page.evaluate(() => window.devicePixelRatio), 3);
  expect(r.overflowX).toBe(false);
  expect(r.topbarBottom).toBeLessThan(915 * 0.3);
  const vp = page.viewportSize();
  for (const b of r.buttons) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(vp.width);
    expect(b.top).toBeGreaterThan(r.topbarBottom);
    expect(b.bottom).toBeLessThanOrEqual(vp.height);
  }
  await expect(page.locator('.touch-only').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('dragging a tower moves it without moving the map, then ✓ builds it', { tag: '@smoke' }, async ({ page }) => {
  const errors = await openGame(page);
  const touch = await touchInput(page);
  await (await buildButton(page, /Archer Tower/)).tap();
  const target0 = await cameraTarget(page);

  await touch.drag(await tileToScreen(page, 14, 25), await tileToScreen(page, 15, 23));
  // Still dragging: the preview follows the finger, the map stays put, and ✓ waits.
  expect(await pendingTile(page)).toEqual({ x: 15, z: 23 });
  expect(await cameraTarget(page)).toEqual(target0);
  await expect(page.locator('#confirm-yes')).toBeDisabled();
  expect(await countBuildings(page, 'archerTower')).toBe(0);

  await touch.end();
  await expect(page.locator('#confirm-yes')).toBeEnabled();
  await page.locator('#confirm-yes').tap();
  await expect.poll(() => buildingAt(page, 15, 23)).toBe('archerTower');
  expect(await gold(page)).toBe(225);
  await expect(page.locator('#confirm')).toBeHidden();
  expect(await page.evaluate(() => window.game.build.mode)).toBeNull(); // placing ends placement mode
  expect(errors).toEqual([]);
});

test('a pending tower can be dragged again relative to the finger, and ✕ cancels it', async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  await (await buildButton(page, /Cannon Tower/)).tap();
  await touch.tap(await tileToScreen(page, 14, 25));
  await expect(page.locator('#confirm')).toBeVisible();
  expect(await pendingTile(page)).toEqual({ x: 14, z: 25 });

  // Grab one tile away from it and drag two tiles east: it keeps its offset from the finger.
  await touch.drag(await tileToScreen(page, 15, 25), await tileToScreen(page, 17, 25));
  await touch.end();
  expect(await pendingTile(page)).toEqual({ x: 16, z: 25 });

  await page.locator('#confirm-no').tap();
  await expect(page.locator('#confirm-yes')).toBeDisabled();
  expect(await pendingTile(page)).toBe(null);
  expect(await countBuildings(page, 'cannonTower')).toBe(0);
  expect(await page.evaluate(() => window.game.build.mode)).toBe('cannonTower'); // still in build mode…
  await page.locator('#confirm-no').tap();
  expect(await page.evaluate(() => window.game.build.mode)).toBeNull(); // …until a second ✕
});

test('✓ is disabled-looking on an invalid spot and explains why', async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  await (await buildButton(page, /Archer Tower/)).tap();
  await touch.tap(await tileToScreen(page, 19, 19)); // on the Town Hall
  await expect(page.locator('#confirm-yes')).toHaveClass(/invalid/);
  await page.locator('#confirm-yes').tap();
  await expect(page.locator('#chronicle-list')).toContainText('Space is occupied');
  expect(await countBuildings(page, 'archerTower')).toBe(0);
});

test('holding a tower at the screen edge scrolls the map', async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  await (await buildButton(page, /Archer Tower/)).tap();
  const target0 = await cameraTarget(page);
  const top = await page.evaluate(() => window.game.hud.playArea().top);
  const from = await tileToScreen(page, 19, 26);
  await touch.drag(from, { x: from.x, y: top + 8 }, 12);
  // Map scrolls north (target z decreases) while the finger is held there.
  await expect.poll(async () => (await cameraTarget(page))[2]).toBeLessThan(target0[2] - 2);
  await touch.end();
  const z = (await pendingTile(page)).z;
  expect(z).toBeLessThan(15); // the tower travelled with the scrolling map
});

test('dragging in wall mode plans a wall line that ✓ builds', { tag: '@smoke' }, async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  await (await buildButton(page, /Castle Wall/)).tap();
  await touch.drag(await tileToScreen(page, 14, 25), await tileToScreen(page, 24, 25), 15);
  await expect(page.locator('#confirm-yes')).toBeDisabled(); // waits while the finger is down
  await touch.end();
  expect(await countBuildings(page, 'wall')).toBe(0); // nothing built until ✓
  await expect(page.locator('#confirm')).toBeVisible();
  await expect(page.locator('#confirm-label')).toHaveText('11 walls · 110g');
  await page.locator('#confirm-yes').tap();
  await expect.poll(() => countBuildings(page, 'wall')).toBe(11);
  await expect(page.locator('#confirm')).toBeHidden();
});

test('a planned wall end can be dragged onto a tower to snap to it, and ✕ discards the plan', async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  await page.evaluate(() => window.game.world.place('archerTower', 22, 24)); // covers 22–23, 24–25
  await (await buildButton(page, /Castle Wall/)).tap();
  await touch.drag(await tileToScreen(page, 14, 24), await tileToScreen(page, 17, 24));
  await touch.end();
  expect(await page.evaluate(() => window.game.build.currentWallPlan().to)).toEqual({ x: 17, z: 24 });

  // Grab the end of the line and drag it over the tower: it snaps to the tower's west side.
  await touch.drag(await tileToScreen(page, 17, 24), await tileToScreen(page, 23, 25));
  await touch.end();
  const plan = await page.evaluate(() => window.game.build.currentWallPlan());
  expect(plan.to).toEqual({ x: 21, z: 24 });
  expect(plan.from).toEqual({ x: 14, z: 24 });
  expect(plan.snapped).toBe(true);
  await expect(page.locator('#confirm')).toBeVisible();
  await expect(page.locator('#confirm-label')).toHaveText('8 walls · 80g');

  await page.locator('#confirm-no').tap();
  await expect.poll(() => page.evaluate(() => window.game.build.wallPlan)).toBe(null);
  await expect(page.locator('#confirm-yes')).toBeDisabled();
  expect(await countBuildings(page, 'wall')).toBe(0);
});

test('one finger pans the map when not building, and a tap selects', async ({ page }) => {
  await openGame(page);
  const touch = await touchInput(page);
  const target0 = await cameraTarget(page);
  const from = await tileToScreen(page, 19, 26);
  await touch.drag(from, { x: from.x, y: from.y + 150 });
  await touch.end();
  await expect.poll(async () => (await cameraTarget(page))[2]).not.toBe(target0[2]);
  expect(await page.evaluate(() => window.game.world.buildings.size)).toBe(1);

  await touch.tap(await tileToScreen(page, 19, 19));
  await expect(page.locator('#info')).toContainText('Town Hall');
});

test('the settings menu fits the phone screen and can be scrolled to Done', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Settings' }).tap();
  const box = await page.locator('.settings-dialog').boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.height).toBeLessThanOrEqual(vp.height);
  await page.getByRole('button', { name: 'Done' }).tap();
  await expect(page.locator('#settings')).toBeHidden();
});

test('frame rate: Low caps at 30 fps and uses automatic render scale', { tag: '@smoke' }, async ({ page }) => {
  await openGame(page, { paused: false, map: 'terrain' });
  // The default High preset stays inside the draw-call budget on the terrain map too.
  expect(await page.evaluate(() => window.game.renderer.renderer.info.render.calls)).toBeLessThanOrEqual(25);
  await page.getByRole('button', { name: 'Settings' }).tap();
  await settingButton(page, 'Preset', 'Low').tap();
  await page.getByRole('button', { name: 'Done' }).tap();
  await expect(page.locator('#settings')).toBeHidden();
  const r = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const g = window.game;
        const f0 = g.renderer.renderer.info.render.frame;
        const t0 = performance.now();
        setTimeout(() => {
          const fps = ((g.renderer.renderer.info.render.frame - f0) * 1000) / (performance.now() - t0);
          resolve({ fps, cap: g.graphics.fpsCap, auto: !!g.dynamicResolution, scale: g.renderer.effectiveScale });
        }, 2000);
      }),
  );
  expect(r.cap).toBe(30);
  expect(r.fps).toBeLessThanOrEqual(32);
  expect(r.fps).toBeGreaterThan(0);
  expect(r.auto).toBe(true);
  expect(r.scale).toBeGreaterThanOrEqual(0.5);
  // The painted ground, terrain sprites and water shimmer stay inside the draw-call budget.
  expect(await page.evaluate(() => window.game.renderer.renderer.info.render.calls)).toBeLessThanOrEqual(25);
  // Painting the ground happens once per map; keep it quick on a phone.
  expect(await page.evaluate(() => window.game.renderer.terrainPaintMs)).toBeLessThan(1500);
});

test('showcase: a walled base with every tower and enemy renders without errors (screenshot attached)', async ({ page }, testInfo) => {
  const errors = await openGame(page, { map: 'terrain' });
  await buildShowcase(page, testInfo, 'showcase-phone');
  expect(errors).toEqual([]);
});

test('render scale goes up to the screen: Native and 300% draw at the phone’s own pixel density', async ({ page }) => {
  const errors = await openGame(page);
  const ratio = () => page.evaluate(() => window.game.renderer.renderer.getPixelRatio());
  const screen = await page.evaluate(() => window.devicePixelRatio);
  await page.getByRole('button', { name: 'Settings' }).tap();
  await settingButton(page, 'Render scale', 'Native').tap();
  expect(await ratio()).toBeCloseTo(screen, 3);
  await settingButton(page, 'Render scale', '300%').tap();
  expect(await ratio()).toBeCloseTo(Math.min(3, screen), 3); // never more pixels than the screen has
  await settingButton(page, 'Render scale', '200%').tap();
  expect(await ratio()).toBeCloseTo(Math.min(2, screen), 3);
  expect(errors).toEqual([]);
});

test('the bands: everything on the bar fits, the dock opens its trays, a card takes their place, and the dial sends a wave', { tag: '@smoke' }, async ({ page }) => {
  const errors = await openGame(page);
  await expect(page.locator('#rb-phase')).toContainText(/Wave 1|Paused/);
  await expect(page.locator('#rb-from')).toContainText('Wave from');
  // Everything sits on the screen, nothing overlapping its neighbours.
  const width = page.viewportSize().width;
  const boxes = {};
  for (const sel of ['.rb-hall', '.rb-wave', '.rb-gold', '#settings-btn', '#help-btn', '#rb-speed', '#rb-pause', '#dock-build', '#dock-sell', '#dock-wave', '#dock-news', '#dock-hall']) {
    const b = (boxes[sel] = await page.locator(sel).boundingBox());
    expect(b.x, sel).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, sel).toBeLessThanOrEqual(width);
  }
  const apart = (a, b) => a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
  for (const [a, b] of [['.rb-hall', '.rb-gold'], ['.rb-hall', '.rb-wave'], ['.rb-wave', '.rb-gold'], ['#help-btn', '.rb-wave'], ['.rb-wave', '#rb-speed']]) expect(apart(boxes[a], boxes[b]), `${a} ${b}`).toBe(true);
  // The Wave tray says who is coming; Sell waits for a building.
  await page.locator('#dock-wave').tap();
  await expect(page.locator('.realm-tray')).toContainText('Wave 1');
  await expect(page.locator('.wave-strip .foe').first()).toBeVisible();
  await page.locator('#dock-sell').tap();
  expect(await page.evaluate(() => window.game.build.mode)).toBe('sell');
  await page.locator('#dock-sell').tap();
  expect(await page.evaluate(() => window.game.build.mode)).toBeNull();
  await expect(page.locator('.realm-tray')).toBeHidden();
  // Towers under one tab, walls under the other; a selected building's card takes the tray's place over the dock.
  await buildButton(page, /Castle Wall/);
  await (await buildButton(page, /Archer Tower/)).tap();
  await page.evaluate(() => {
    window.game.build.setMode(null);
    window.game.build.select(window.game.world.townHall.id);
  });
  await expect(page.locator('#info')).toBeVisible();
  await expect(page.locator('.realm-tray')).toBeHidden();
  await expect(page.locator('#dock-build')).toBeVisible();
  await page.locator('#info-close').tap();
  await expect(page.locator('#info')).toBeHidden();
  // Tapping the dial twice sends the next wave early: the first tap only asks.
  await page.locator('#rb-dial').tap();
  expect(await page.evaluate(() => [window.game.world.phase, window.game.hud._waveConfirmUntil > performance.now()])).toEqual(['build', true]);
  await page.locator('#rb-dial').tap();
  await expect.poll(() => page.evaluate(() => window.game.world.phase)).toBe('wave');
  expect(errors).toEqual([]);
});

test('conquest on a phone: giving the hero orders, a drag still pans and the minimap sends them far', async ({ page }) => {
  test.setTimeout(150000); // the Conquest map takes a while to paint on a phone
  const errors = await openGame(page, { query: 'mode=conquest' });
  const touch = await touchInput(page);
  await page.evaluate(() => window.game.hud.toggleHeroMode());
  expect(await page.evaluate(() => window.game.build.mode)).toBe('hero');
  const before = await cameraTarget(page);
  await touch.drag({ x: 200, y: 600 }, { x: 200, y: 350 });
  await touch.end();
  await expect.poll(() => cameraTarget(page)).not.toEqual(before);
  expect(await page.evaluate(() => window.game.world.heroes.red.order)).toBeNull(); // a drag isn't an order
  // A press on the minimap, near the middle of the map, sends the hero there.
  const box = await page.locator('#minimap').boundingBox();
  await page.locator('#minimap').tap({ position: { x: box.width / 2, y: box.height / 2 } });
  const order = await page.evaluate(() => window.game.world.heroes.red.order);
  const H = await page.evaluate(() => window.game.world.grid.height);
  expect(Math.abs(order.z - H / 2)).toBeLessThan(H * 0.2);
  expect(errors).toEqual([]);
});


/** Realm on a phone: look at tile (x, z) (the middle of the screen is clear of the top bar and the bottom band). */
async function lookAt(page, x, z) {
  await page.evaluate(([x, z]) => window.game.renderer.focusOn(x + 0.5, z + 0.5), [x, z]);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return tileToScreen(page, x, z);
}

test('Realm on a phone: a guild placed from the Build tray with its ✓, and one tap on Hire hires one hero', async ({ page }) => {
  const errors = await openGame(page, { query: 'mode=realm' });
  const touch = await touchInput(page);
  await page.getByRole('button', { name: 'Build', exact: true }).tap();
  await page.getByRole('button', { name: /Rogues' Den/ }).tap();
  // The ✓ / ✕ wait in the tray, ✓ greyed until the map is tapped.
  await expect(page.locator('#confirm')).toBeVisible();
  await expect(page.locator('#confirm-yes')).toBeDisabled();
  await touch.tap(await lookAt(page, 14, 15));
  await expect(page.locator('#confirm-yes')).toBeEnabled();
  await expect(page.locator('#confirm-label')).toHaveText('60g');
  await page.locator('#confirm-yes').tap();
  await expect.poll(() => buildingAt(page, 14, 15)).toBe('roguesDen');

  await touch.tap(await lookAt(page, 14, 15));
  const hire = page.getByRole('button', { name: /Hire a Rogue/ });
  await expect(hire).toBeVisible();
  await hire.tap();
  await expect(page.locator('#info')).toContainText('Rogues: 1/4');
  // The card is redrawn under the finger: the browser's click after the tap mustn't hire a second.
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.game.world.realm.heroes.length)).toBe(1);
  expect(errors).toEqual([]);
});

test('Realm on a phone: the herald ribbon cries the news, and a tap unrolls the chronicle; a tap on an entry looks there', async ({ page }) => {
  const errors = await openGame(page, { query: 'mode=realm' });
  await expect(page.locator('#herald')).toBeVisible(); // the opening news
  await page.evaluate(() => {
    const w = window.game.world;
    w.realm.lairs[0].nextRaid = 0;
    w.update(1 / 30);
  });
  await expect(page.locator('#herald')).toContainText('Outlaws are out raiding');
  await expect(page.locator('#herald')).toHaveClass(/danger/);
  await page.locator('#herald').tap();
  await expect(page.locator('#chronicle')).toBeVisible();
  const camera = () => page.evaluate(() => window.game.renderer.controls.target.toArray().map((v) => Math.round(v)));
  await page.evaluate(() => window.game.renderer.focusOn(6, 6)); // look elsewhere first
  const before = await camera();
  await page.locator('#chronicle-list li.jump').first().tap();
  await expect(page.locator('#chronicle')).toBeHidden();
  await expect.poll(camera).not.toEqual(before);
  expect(errors).toEqual([]);
});

test('Realm on a phone: a bounty is marked with a tap, the tray says who would go, and ✓ puts it up', async ({ page }) => {
  const errors = await openGame(page, { query: 'mode=realm' });
  const touch = await touchInput(page);
  const spot = await page.evaluate(() => {
    const w = window.game.world;
    w.economy.earn(500);
    const h = w.townHall;
    let guild = null;
    for (let r = 4; r < 9 && !guild; r++) for (let dx = -r; dx <= r && !guild; dx++) for (let dz = -r; dz <= r && !guild; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) === r && w.canPlace('rangersLodge', h.x + dx, h.z + dz).ok) {
        w.place('rangersLodge', h.x + dx, h.z + dz);
        guild = w.buildingAt(h.x + dx, h.z + dz);
      }
    }
    w.recruit(guild.id);
    return { x: h.x - 5, z: h.z + 1 };
  });
  const start = await gold(page);
  await page.getByRole('button', { name: 'Bounty', exact: true }).tap();
  await page.getByRole('button', { name: 'Put up 50 gold' }).tap();
  await touch.tap(await lookAt(page, spot.x, spot.z));
  // Marked, not yet up: the tray says who would go, and waits for ✓.
  await expect(page.locator('.bounty-preview .tally.yes')).toContainText('1 would go');
  expect(await page.evaluate(() => window.game.world.realm.bounties.length)).toBe(0);
  await page.locator('#confirm-yes').tap();
  await expect.poll(() => page.evaluate(() => window.game.world.realm.bounties[0]?.gold)).toBe(50);
  expect(await gold(page)).toBe(start - 50);
  await expect(page.locator('#info h3')).toHaveText('Explore flag');
  expect(errors).toEqual([]);
});

test("Realm on a phone: a card is a sheet over the dock; drag its handle up for more, down to put it away", async ({ page }) => {
  const errors = await openGame(page, { query: 'mode=realm' });
  const touch = await touchInput(page);
  await page.evaluate(() => window.game.build.select(window.game.world.townHall.id));
  const sheet = page.locator('#info');
  await expect(sheet).toBeVisible();
  await expect(page.locator('.realm-dock')).toBeVisible(); // (the dock stays)
  const handle = async () => {
    const box = await page.locator('#info .sheet-handle').boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  let h = await handle();
  await touch.drag(h, { x: h.x, y: h.y - 140 });
  await touch.end();
  await expect(sheet).toHaveClass(/expanded/);
  h = await handle();
  await touch.drag(h, { x: h.x, y: h.y + 160 });
  await touch.end();
  await expect(sheet).toBeHidden();
  expect(errors).toEqual([]);
});
