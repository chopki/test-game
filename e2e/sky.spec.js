import { expect, test } from '@playwright/test';

/** Sky Isles (sky.html): a first day and night, by the interface alone. */
async function open(page, query = 'seed=3&intro=0') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/sky.html?${query}`);
  await page.waitForFunction(() => window.sky);
  return errors;
}
const spot = (page, x, z, y = 0) => page.evaluate(([x, z, y]) => window.sky.view.toScreen(x, z, y), [x, z, y]);
const click = async (page, x, z, y) => page.mouse.click(...(await spot(page, x, z, y)));

test('Sky Isles opens from the main menu', async ({ page }) => {
  await page.goto('/?menu=1');
  await page.locator('#menu-sky').click();
  await page.waitForFunction(() => window.sky);
  await page.locator('#intro [data-close]').click();
  await expect(page.locator('#intro')).toBeHidden();
});

test('Sky Isles: build, hire, sail, mark a foe, win an isle, hold a night', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page);
  await page.locator('#dock-build').click();
  await page.waitForTimeout(700); // (the view makes room for the tray)
  await page.locator('[data-act=place][data-id=rangers]').click();
  await click(page, 3.4, -0.9, 0.3);
  await expect.poll(() => page.evaluate(() => window.sky.world.building('rangers').length)).toBe(1);
  await page.locator('#dock-heroes').click();
  await page.locator('[data-act=hire][data-id=ranger]').click();
  await expect(page.locator('.hero-chip')).toHaveCount(3);

  await page.locator('#dock-ship').click();
  await expect(page.locator('[data-act=sail]')).toBeDisabled();
  await page.locator('[data-act=chart]').click();
  await page.locator('[data-act=isle][data-id=goblin]').click();
  for (let i = 0; i < 2; i++) await page.locator('#rb-speed').click();
  await page.locator('[data-act=sail]').click();
  await page.waitForFunction(() => window.sky.world.ship.state === 'landed', null, { timeout: 60_000 });
  await page.waitForTimeout(800);
  await page.locator('#rb-pause').click();
  await expect(page.locator('#dock-ship .dock-label')).toHaveText('Targets');
  const foe = await page.evaluate(() => {
    const f = window.sky.world.foes.filter((q) => q.at === 'goblin').sort((a, b) => b.z - a.z)[0];
    return window.sky.view.toScreen(f.x, f.z, 0.45);
  });
  await page.mouse.click(...foe);
  expect(await page.evaluate(() => window.sky.world.marks.length)).toBe(1);
  await page.locator('#rb-pause').click();
  await page.waitForFunction(() => window.sky.world.isle('goblin').state === 'home', null, { timeout: 90_000 });

  for (let i = 0; i < 2; i++) await page.locator('#rb-dial').click();
  await page.waitForFunction(() => window.sky.world.phase === 'night');
  await page.waitForFunction(() => window.sky.world.day === 2, null, { timeout: 90_000 });
  expect(errors).toEqual([]);
});
