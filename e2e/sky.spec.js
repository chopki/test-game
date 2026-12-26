import { expect, test } from '@playwright/test';

/** Sky Isles (sky.html): the opening, an expedition, saving, and time away, by the interface alone. */
async function open(page, query = 'seed=3&intro=0&save=0') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/sky.html?${query}`);
  await page.waitForFunction(() => window.sky?.world);
  return errors;
}
const spot = (page, x, z, y = 0) => page.evaluate(([x, z, y]) => window.sky.view.toScreen(x, z, y), [x, z, y]);
const world = (page, fn) => page.evaluate(fn);

test('Sky Isles opens from the main menu', async ({ page }) => {
  await page.goto('/?menu=1');
  await page.locator('#menu-sky').click();
  await page.waitForFunction(() => window.sky?.world);
  await page.locator('#intro [data-close]').click();
  await expect(page.locator('#intro')).toBeHidden();
});

test('Sky Isles: the opening, and winning Goblin Isle', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page);
  // One thing at a time: only Build is there to begin with.
  await expect(page.locator('.dock-slot:visible')).toHaveCount(1);
  await page.locator('#dock-build').click();
  await page.waitForTimeout(700); // (the view makes room for the tray)
  await page.locator('[data-act=place][data-id=inn]').click();
  await page.mouse.click(...(await spot(page, 3.4, -0.9, 0.3)));
  await expect(page.locator('#meet')).toContainText('Gwen');
  await page.locator('#meet [data-close]').click();

  await page.locator('#dock-heroes').click();
  await page.locator('.hero-chip[data-id=gwen]').click();
  await expect(page.locator('#info')).toContainText('Keeping score');
  await page.locator('#info .info-close').click();

  await page.locator('#dock-ship').click();
  await page.locator('[data-act=chart]').click();
  await page.locator('[data-act=isle][data-id=goblin]').click();
  for (let i = 0; i < 2; i++) await page.locator('#rb-speed').click();
  await page.locator('[data-act=sail]').click();
  await page.waitForFunction(() => window.sky.world.ship.state === 'landed' && window.sky.world.party().length === 2, null, { timeout: 60_000 });
  await expect(page.locator('.party-chip')).toHaveCount(2);

  // Lead them from sign to sign till the king falls.
  for (let i = 0; i < 90 && !(await world(page, () => window.sky.world.exp?.won || window.sky.world.scene === 'home')); i++) {
    if (await page.locator('#meet').isVisible()) await page.locator('#meet [data-close]').click(); // (Pip, out of his cage)
    const sign = await world(page, () => {
      const w = window.sky.world;
      if (!w.exp.nodes[w.exp.goal].done || w.party().some((h) => h.hp < h.maxHp * 0.7)) return null;
      window.sky.view.look('party');
      return window.sky.view.signs?.[0] ?? null;
    });
    if (sign) await page.mouse.click(sign[1], sign[2]);
    await page.waitForTimeout(1500);
  }
  expect(await world(page, () => window.sky.world.exp?.won)).toBe(true);
  while (await page.locator('#meet').isVisible()) await page.locator('#meet [data-close]').click();
  await page.locator('#dock-recall').click();
  await expect(page.locator('#tale')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#tale')).toContainText('Goblin Isle won');
  await page.locator('#tale [data-close]').click();
  await expect(page.locator('#dock-realm')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Sky Isles: is kept, and carries on while you are away', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0');
  await world(page, () => {
    const g = window.sky, w = g.world;
    Object.assign(w, { step: 4, gold: 100 });
    w.join('gwen', { quiet: true });
    w.hero('gwen').errand = { kind: 'map', ends: Date.now() - 1000 };
    w.hero('gwen').at = 'errand';
    // As if it had been closed three hours ago.
    const now = w.clock;
    w.clock = () => now() - 3 * 3600_000;
    g.save();
    g.save = () => {};
  });
  await page.reload();
  await page.waitForFunction(() => window.sky?.world);
  await expect(page.locator('#away')).toContainText('While you were away');
  await expect(page.locator('#away')).toContainText('Gwen charted nine new isles');
  await page.locator('#away [data-close]').click();
  expect(await world(page, () => window.sky.world.gold)).toBeGreaterThan(200);
  expect(errors).toEqual([]);
});
