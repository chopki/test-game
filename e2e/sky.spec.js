import { expect, test } from '@playwright/test';

/** Sky Isles (sky.html): the bar, the first trip, an evening, a shop, a raid, saving, and time away, by the interface alone. */
async function open(page, query = 'seed=3&intro=0&save=0') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // (Isle fights as they were, unless a test's about the turn-based ones.)
  await page.goto(`/sky.html?${/turns=/.test(query) ? query : `${query}&turns=0`}`);
  await page.waitForFunction(() => window.sky?.world);
  return errors;
}
const spot = (page, x, z, y = 0) => page.evaluate(([x, z, y]) => window.sky.view.toScreen(x, z, y), [x, z, y]);
const world = (page, fn) => page.evaluate(fn);
/** Read and close whatever has come up. */
async function dismiss(page) {
  for (let i = 0; i < 12; i++) {
    const id = await world(page, () => window.sky.hud.dialog);
    if (!id) return;
    if (id === 'choice') await page.locator('#choice [data-act]:not([disabled])').first().click();
    else await page.locator(`#${id} [data-close]`).first().click();
    await page.waitForTimeout(80);
  }
}
/** Start the clock and the story a good way on, with this many friends. */
const later = (page, step, gold = 3000) => page.evaluate(([step, gold]) => {
  const g = window.sky, w = g.world;
  Object.assign(w, { step, gold, day: 6, tripsLeft: 2, tripsToday: 1 });
  Object.assign(w.mats, { timber: 90, crystal: 60 });
  for (const id of ['osric', 'pip', 'amity', 'merrick']) if (!w.hero(id)) w.join(id, { quiet: true });
  for (const h of w.heroes) w.learn(h, 400);
  g.hud.queue = [];
  g.hud.close();
}, [step, gold]);

test('Sky Isles opens from the main menu', async ({ page }) => {
  await page.goto('/?menu=1');
  await page.locator('#menu-sky').click();
  await page.waitForFunction(() => window.sky?.world);
  await expect(page.locator('#sk-page')).toContainText('Who’s buying the drinks?');
});

test('Sky Isles: choosing who to be, and winning Goblin Isle', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page);
  await page.locator('#sk-page [data-act=pick][data-id=merrick]').click();
  await expect(page.locator('#sk-page')).toContainText('Start with Merrick');
  await page.locator('#sk-page [data-act=begin-with]').click();
  // Only what's there yet is shown.
  await expect(page.locator('#sk-dock .sl')).toHaveCount(2);
  await page.locator('#dock-heroes').click();
  await page.locator('#sk-body [data-act=hero][data-id=merrick]').click();
  await expect(page.locator('#sk-page')).toContainText('Merrick');
  await page.locator('#sk-page [data-act=closepage]').click();

  // Somebody wants to come along.
  await page.locator('#dock-sail').click();
  await page.locator('#sk-body [data-act=sail]').click();
  await expect(page.locator('#meet')).toContainText('Bjorn');
  await dismiss(page);
  for (let i = 0; i < 40 && !(await world(page, () => window.sky.world.scene === 'isle')); i++) await page.waitForTimeout(500);
  for (let i = 0; i < 2; i++) await page.locator('#sk-speed').click();
  await expect(page.locator('.pf')).toHaveCount(2);
  await page.waitForFunction(() => window.sky.world.ship.state === 'landed' && window.sky.world.party().length === 2, null, { timeout: 60_000 });

  // Lead them from sign to sign till the king falls.
  for (let i = 0; i < 110 && !(await world(page, () => window.sky.world.exp?.won || window.sky.world.scene === 'home')); i++) {
    await dismiss(page);
    const sign = await world(page, () => {
      const w = window.sky.world;
      if (!w.exp?.nodes[w.exp.goal].done || w.party().some((h) => h.hp < h.maxHp * 0.7)) return null;
      window.sky.view.look('party');
      return window.sky.view.signs?.[0] ?? null;
    });
    if (sign) await page.mouse.click(sign[1], sign[2]);
    await page.waitForTimeout(1200);
  }
  expect(await world(page, () => window.sky.world.exp?.won)).toBe(true);
  await dismiss(page);
  await page.locator('#sk-dock [data-act=recall]').click();
  await expect(page.locator('#tale')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#tale')).toContainText('Goblin Isle won');
  await dismiss(page);

  // The day's done: an evening at home, then the morning, and something to build.
  await expect(page.locator('#dock-sail')).toContainText('Evening', { timeout: 20_000 });
  await dismiss(page);
  await page.locator('#dock-sail').click();
  // (A goal done can come up over it just then.)
  await page.waitForTimeout(700);
  await dismiss(page);
  if (!(await page.locator('#sk-body [data-act=morning]').isVisible())) await page.locator('#dock-sail').click();
  await page.locator('#sk-body [data-act=morning]').click();
  await expect(page.locator('#dock-build')).toBeVisible();
  expect(await world(page, () => window.sky.world.day)).toBe(2);
  expect(errors).toEqual([]);
});

test('Sky Isles: building a shop, and seeing off a raid', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await later(page, 11);
  await page.locator('#dock-build').click();
  await page.locator('#sk-body [data-act=place][data-id=forge]').click();
  await page.waitForTimeout(900); // (the view makes room for the sheet)
  await page.mouse.click(...(await spot(page, 6.3, -1.6, 0.3)));
  await page.waitForFunction(() => window.sky.world.building('forge').length === 1);
  // Inside, make something better.
  await page.locator('#dock-shops').click();
  await page.locator('#sk-body [data-act=shop][data-id=forge]').click();
  await page.locator('#sk-page .pg-pieces [data-id=window]').click();
  await page.locator('#sk-page [data-act=improve]').click();
  await page.waitForFunction(() => window.sky.world.building('forge')[0].shop.parts.window === 1);
  await page.locator('#sk-page [data-act=closepage]').click();

  // Somebody's on the chart; go out and meet them.
  await world(page, () => {
    const w = window.sky.world;
    Object.assign(w, { nextRaid: w.day });
    w.callItADay();
  });
  await dismiss(page);
  await page.locator('#dock-sail').click();
  await page.locator('#sk-body [data-act=morning]').click();
  await expect(page.locator('#note')).toContainText('Seen on the chart');
  await dismiss(page);
  await page.locator('#dock-chart').click();
  await world(page, () => (window.sky.hud.page.id = 'raid'));
  await page.locator('#sk-page [data-act=prepare]').click();
  await page.locator('#sk-dock [data-act=begin]').click();
  for (let i = 0; i < 2; i++) await page.locator('#sk-speed').click();
  await expect(page.locator('#note')).toContainText('You saw them off', { timeout: 100_000 });
  expect(errors).toEqual([]);
});

test('Sky Isles: every sheet and page opens, and every game can be played', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await open(page, 'seed=3&intro=0&save=0&first=osric');
  await later(page, 18);
  await world(page, () => {
    const w = window.sky.world;
    w.hall.level = 3; // (room for them all)
    ['forge', 'kitchen', 'curio', 'apothecary', 'market'].forEach((t, i) => w.build(t, i + 1));
  });
  for (const key of ['build', 'shops', 'heroes', 'orders']) {
    await page.locator(`#dock-${key}`).click();
    await expect(page.locator('#sk-sheet')).toBeVisible();
    await page.locator(`#dock-${key}`).click();
    await expect(page.locator('#sk-sheet')).toBeHidden();
  }
  for (const id of ['forge', 'kitchen', 'curio', 'apothecary']) {
    await world(page, `window.sky.hud._open({ kind: 'shop', id: '${id}' })`);
    for (let i = 0; i < 3; i++) await page.locator('#sk-page [data-act=tab]').nth(i).click();
  }
  // The chart, with a fair on it, seen from an Observatory.
  await world(page, () => {
    const w = window.sky.world;
    w.build('watch', 6);
    w.building('watch')[0].level = 3;
    w.drifts = 4;
    window.sky.hud._open({ kind: 'chart', id: 'drift' });
  });
  await expect(page.locator('#sk-page')).toContainText('The Drifting Fair');
  await world(page, () => window.sky.hud._open({ kind: 'book', id: 'osric' }));
  await page.locator('#sk-page [data-act=tab][data-id=skills]').click();
  await page.locator('#sk-page [data-act=node]').first().click();
  await page.locator('#sk-page [data-act=learn]').click();
  await page.waitForFunction(() => window.sky.world.hero('osric').skills[0] === 1);
  await page.locator('#sk-page [data-act=closepage]').click();
  for (const id of ['fishing', 'cups', 'targets', 'pot', 'bubbles', 'wrestle', 'rhyme', 'storm']) {
    await world(page, `window.sky.hud._play('${id}', () => null)`);
    const box = await page.locator('#game-stage').boundingBox();
    for (let i = 0; i < 6; i++) await page.mouse.click(box.x + box.width * (0.2 + 0.12 * i), box.y + box.height * 0.6);
    await page.waitForTimeout(400);
    await world(page, () => window.sky.hud.stage.end(0.5));
    await expect(page.locator('#game-over')).toBeVisible();
    await page.locator('#game [data-close]').click();
  }
  expect(errors).toEqual([]);
});

test('Sky Isles: is kept, and carries on while you are away', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&first=osric');
  await world(page, () => {
    const g = window.sky, w = g.world;
    Object.assign(w, { step: 8, gold: 400 });
    w.join('gwen', { quiet: true });
    w.build('kitchen', 1);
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
  await expect(page.locator('#away')).toContainText('In the shops’ tills');
  await page.locator('#away [data-close]').click();
  expect(await world(page, () => window.sky.world.building('kitchen').length)).toBe(1);
  expect(errors).toEqual([]);
});

test('Sky Isles: the bars and buttons fit the screen, and have their pictures', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await later(page, 12);
  await expect(page.locator('#sk-dock .sl')).toHaveCount(6);
  const bad = () => page.evaluate(() => [...document.querySelectorAll('#hud button, #hud .res, #hud .dish')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width && !el.closest('.sk-chips, .sk-body, .pg-scroll') && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
  }).map((el) => el.id || el.className).concat([...document.querySelectorAll('#hud img')].filter((i) => i.offsetWidth && i.complete && !i.naturalWidth).map((i) => i.src)));
  await page.waitForTimeout(600);
  expect(await bad()).toEqual([]);
  for (const page2 of [{ kind: 'book', id: 'gwen' }, { kind: 'chart' }]) {
    await page.evaluate((p) => window.sky.hud._open(p), page2);
    await page.waitForTimeout(900);
    expect(await bad()).toEqual([]);
  }
  // The dock stays put under a page: another plate takes its place, and the lit one puts it away.
  await page.locator('#dock-chart').click();
  await expect(page.locator('#sk-page')).toBeHidden();
  await page.locator('#sk-journal').click();
  await expect(page.locator('#sk-body')).toContainText('Things to try');
  for (const tab of ['deeds', 'name', 'how']) await page.locator(`#sk-body [data-act=tab][data-id=${tab}]`).click();
  await page.locator('#sk-body summary').first().click();
  for (let i = 0; i < 2; i++) await page.locator('#dock-orders').click();
  await page.locator('#sk-trip').click();
  await expect(page.locator('#sk-page')).toContainText('The Sky Chart');
  await page.locator('#dock-shops').click();
  await expect(page.locator('#sk-sheet')).toBeVisible();
  await page.locator('#dock-shops').click();
  const zoom = await world(page, () => window.sky.view.zoom);
  await page.locator('#sk-zoom button').first().click();
  expect(await world(page, () => window.sky.view.zoom)).toBeGreaterThan(zoom);
  expect(errors).toEqual([]);
});

test('Sky Isles: goals show the way, pay, and say what’s new', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await world(page, () => Object.assign(window.sky.world, { step: 3, gold: 200 })); // (time for a Smithy)
  await page.locator('#sk-journal').click();
  await expect(page.locator('#sk-body')).toContainText('Open for business');
  await page.locator('#sk-body .gl-now [data-act=lead]').click();
  // The arrow leads from the plate, to the card, to a spot on the grass.
  await expect(page.locator('#sk-point')).toContainText('Tap Build');
  await page.locator('#dock-build').click();
  await expect(page.locator('#sk-point')).toContainText('Tap to build it');
  await page.locator('#sk-body [data-act=place][data-id=forge]').click();
  await expect(page.locator('#sk-point')).toContainText('Tap any green spot');
  await page.waitForTimeout(900);
  await page.mouse.click(...(await spot(page, 6.3, -1.6, 0.3)));
  await expect(page.locator('#fresh')).toContainText('You can now build');
  await expect(page.locator('#fresh')).toContainText('Kitchen');
  await page.locator('#fresh [data-close]').click();
  await expect(page.locator('#sk-point')).toBeHidden();
  // A small task: its reward's collected from the same place.
  await world(page, () => { const w = window.sky.world; w.learn(w.heroes[0], 200); w.learnSkill('gwen', 0); });
  await expect(page.locator('#sk-journal q')).toHaveText('1');
  await page.locator('#sk-journal').click();
  const before = await world(page, () => window.sky.world.gold);
  await page.locator('#sk-body [data-act=claimtask]').click();
  expect(await world(page, () => window.sky.world.gold)).toBe(before + 15);
  // Hints can be turned off.
  await page.locator('#sk-cog').click();
  await page.locator('#sky-hints').click();
  await expect(page.locator('#sky-hints')).toContainText('off');
  expect(errors).toEqual([]);
});

test('Sky Isles: the hold shows what’s been won, on the way and at home', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await expect(page.locator('#sk-hold')).toBeHidden();
  await world(page, () => {
    const w = window.sky.world;
    w.sail();
    for (let i = 0; i < 4000 && !(w.ship.state === 'landed' && w.party().length > 1); i++) w.update(1 / 30);
    window.sky.hud.queue = [];
    window.sky.hud.close();
    w.earn(40, w.hall);
    w.findKeepsake();
  });
  await page.locator('#sk-hold').click();
  await expect(page.locator('#sk-page')).toContainText('This trip');
  await expect(page.locator('#sk-page')).toContainText('40 gold');
  await page.locator('#sk-page [data-act=closepage]').click();
  await world(page, () => { const w = window.sky.world; w.recall(); for (let i = 0; i < 4000 && w.ship.state !== 'berth'; i++) w.update(1 / 30); });
  await dismiss(page);
  await page.waitForTimeout(1300);
  await dismiss(page);
  await page.locator('#sk-hold').click();
  await expect(page.locator('#sk-page')).toContainText('Keepsakes');
  await page.locator('#sk-page [data-act=give]').first().click();
  await page.locator('#sk-page [data-act=carry]').first().click();
  expect(await world(page, () => window.sky.world.heroes.some((h) => h.keepsake))).toBe(true);
  expect(errors).toEqual([]);
});

test('Sky Isles: testing goes back to any chapter, and your own game can be had back', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&first=osric');
  await world(page, () => { window.sky.world.gold = 777; window.sky.save(); });
  const go = async (sel) => { await page.locator('#sk-cog').click(); await page.locator('#sky-testing').click(); await page.locator(`#testing-body ${sel}`).click(); await page.waitForTimeout(300); };
  await go('[data-id="3"]');
  expect(await world(page, () => window.sky.world.goal.id)).toBe('crystal');
  await go('[data-id="1"]');
  expect(await world(page, () => window.sky.world.goal.id)).toBe('smithy');
  // It's remembered through closing the page.
  await page.reload();
  await page.waitForFunction(() => window.sky?.world);
  expect(await world(page, () => window.sky.world.goal.id)).toBe('smithy');
  await go('[data-act=ownback]');
  expect(await world(page, () => window.sky.world.gold)).toBe(777);
  await go('[data-id="0"]');
  await expect(page.locator('#sk-page')).toContainText('Who’s buying the drinks?');
  await page.locator('#sk-page [data-act=begin-with]').click();
  expect(await world(page, () => window.sky.world.day)).toBe(1);
  expect(errors).toEqual([]);
});

test('Sky Isles: a quiet isle is gathered by tapping, and somebody new is met there', async ({ page }) => {
  const errors = await open(page);
  await world(page, () => window.sky.tour('way-starfall'));
  await page.waitForFunction(() => window.sky.art.has('way-starfall') && window.sky.art.has('node-crystal'));
  await page.waitForFunction(() => window.sky.view.signs?.length > 1, null, { timeout: 20000 });
  // Nobody to fight, so there's nothing about fighting to press.
  await expect(page.locator('#sk-dock [data-id="targets"]')).toHaveCount(0);
  const [i, x, y] = await world(page, () => { const s = window.sky.view.signs.at(-1); return [s[0], s[1], s[2]]; });
  await page.mouse.click(x, y);
  expect(await world(page, () => window.sky.world.exp.spot)).toBe(i);
  await world(page, () => { for (let k = 0; k < 4000 && !window.sky.world.exp.won; k++) window.sky.world.update(1 / 30); });
  await expect(page.locator('#note')).toContainText('Brunna Cogwright');
  await dismiss(page);
  await page.locator('#sk-dock [data-act="recall"]').click();
  await world(page, () => { for (let k = 0; k < 4000 && window.sky.world.ship.state !== 'berth'; k++) window.sky.world.update(1 / 30); });
  await expect(page.locator('#tale-body')).toContainText('A quiet day at Starfall Isle');
  await dismiss(page);
  await world(page, () => window.sky.hud._open({ kind: 'chart' }));
  await expect(page.locator('#pg-map')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Sky Isles: the tour goes everywhere, and back to your own game as you left it', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0');
  await page.locator('[data-act="begin-with"]').click();
  await dismiss(page);
  await world(page, () => { window.sky.world.gold = 1234; window.sky.save(); });
  await page.locator('#sk-cog').click();
  await page.locator('#sky-tour').click();
  for (const id of ['winter', 'raid', 'wreck', 'way-orchard', 'summer']) {
    await page.locator(`#tour [data-id="${id}"]`).click();
    await expect(page.locator('#sk-tour')).toBeVisible();
    expect(await world(page, () => window.sky.world.scene)).toBe(['wreck', 'way-orchard'].includes(id) ? 'isle' : 'home');
    await page.waitForTimeout(900);
    await dismiss(page);
    if (id === 'raid') await page.locator('#sk-page [data-act="closepage"]').click();
    await page.locator('#sk-tour').click();
  }
  await page.locator('#tour [data-act="endtour"]').click();
  await expect(page.locator('#sk-tour')).toBeHidden();
  expect(await world(page, () => [window.sky.world.gold, window.sky.world.heroes.length])).toEqual([1234, 1]);
  expect(errors).toEqual([]);
});

test('Sky Isles: a shop shows its room, and any part of it can be chosen', async ({ page }) => {
  const errors = await open(page);
  await world(page, () => window.sky.tour('summer'));
  await page.waitForTimeout(400);
  for (const id of ['forge', 'kitchen', 'curio', 'apothecary']) {
    await page.evaluate((k) => window.sky.hud._open({ kind: 'shop', id: k, tab: 'part' }), id);
    await expect(page.locator('.pg-pieces button')).toHaveCount(6);
    await page.locator('.pg-pieces [data-id="store"]').click();
    await expect(page.locator('.pg-about h3')).toContainText(await page.locator('.pg-pieces [data-id="store"] b').innerText());
    await page.waitForFunction((k) => window.sky.art.has(`room-${k}-3`), id);
    expect(await page.locator('#pg-house .pg-part').evaluateAll((l) => l.every((b) => { const r = b.getBoundingClientRect(), h = b.parentElement.getBoundingClientRect(); return r.left >= h.left && r.right <= h.right && r.top >= h.top && r.bottom <= h.bottom + 1; }))).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('a turn-based battle: walk, look, strike, end the turn, let them get on with it, and go home', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen&turns=1');
  await dismiss(page);
  await page.locator('#sk-cog').click();
  await page.locator('#sky-battle').click();
  await page.waitForFunction(() => window.sky.battle?._mine());
  await expect(page.locator('#battle')).toBeVisible();
  await expect(page.locator('#bt-tip')).toContainText('Gwen’s turn');
  const tap = async (i, j) => { const [x, y] = await page.evaluate(([i, j]) => window.sky.battle._spot(i, j), [i, j]); await page.mouse.click(x, y); };
  // Walk somewhere empty.
  const to = await world(page, () => { const s = window.sky.battle, taken = new Set(s.b.units.map((u) => `${u.cell}`)); return [[0, 0], [1, 0], [0, 1], [1, 1]].find((c) => !taken.has(`${c}`)); });
  await tap(...to);
  await page.waitForFunction(() => window.sky.battle._mine());
  expect(await world(page, () => window.sky.battle.b.units.find((u) => u.look === 'gwen').cell)).toEqual(to);
  // A tap on one of ours is for a look at them.
  await tap(...to);
  await expect(page.locator('#bt-who')).toContainText('Volley');
  await page.locator('[data-bt=whodone]').click();
  await page.locator('#bt-cards button').first().click();
  await expect(page.locator('#bt-who')).toContainText('Crystal Knight');
  await page.locator('[data-bt=whodone]').click();
  await expect(page.locator('#bt-who')).toBeHidden();
  // Pick a skill, and see what it does.
  await page.locator('#bt-skills button').nth(3).click();
  await expect(page.locator('#bt-tip')).toContainText('Tap it again to do it');
  await page.locator('#bt-turn').click();
  await page.waitForFunction(() => window.sky.battle.b.units.find((u) => u.look === 'gwen') && window.sky.battle.turn !== window.sky.battle.b.units.find((u) => u.look === 'gwen').uid);
  // The rest by themselves.
  await page.locator('.bt-gear').click();
  await page.locator('[data-bt=auto]').click();
  await world(page, () => { const s = window.sky.battle; s.quick = 8; });
  await expect(page.locator('#bt-end')).toBeVisible({ timeout: 90000 });
  await page.locator('[data-bt="done:back"]').click();
  await expect(page.locator('#battle')).toBeHidden();
  expect(await world(page, () => window.sky.world.scene)).toBe('home');
  expect(errors).toEqual([]);
});

test('an isle is one turn-based battle: area after area, over the bridges, to its lord, and home', async ({ page }) => {
  test.setTimeout(180000);
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen&turns=1');
  await dismiss(page);
  await world(page, () => {
    const g = window.sky, w = g.world;
    for (const id of ['osric', 'pip']) if (!w.hero(id)) w.join(id, { quiet: true });
    for (const h of w.heroes) w.learn(h, 200);
    w.chooseIsle('goblin');
    w.ship.crew = w.heroes.slice(0, w.partySize).map((h) => h.id);
    w.sail();
    for (let i = 0; i < 9000 && w.ship.state !== 'landed'; i++) w.update(1 / 30);
    g.hud.queue = [];
    g.hud.close();
  });
  for (let i = 0; i < 40 && !(await world(page, () => Boolean(window.sky.battle))); i++) { await dismiss(page); await page.waitForTimeout(150); }
  await page.waitForFunction(() => window.sky.battle);
  expect(await world(page, () => window.sky.battle.b.areas.length)).toBeGreaterThan(2);
  await world(page, () => Object.assign(window.sky.battle, { auto: true, quick: 8 }));
  // Take over again when the first area's clear, and lead the way on.
  await page.waitForFunction(() => { const s = window.sky.battle; if (s.b.calm) s.auto = false; return s.b.calm && s._idle(); }, null, { timeout: 60000 });
  await expect(page.locator('#bt-tip')).toContainText('The way on is open');
  await expect(page.locator('#bt-turn')).toContainText('Go on');
  await page.locator('#bt-turn').click();
  await page.waitForFunction(() => window.sky.battle.a === 1 && !window.sky.battle.crossing, null, { timeout: 20000 });
  await expect(page.locator('#bt-goal')).toContainText('Area 2 of');
  await world(page, () => { window.sky.battle.auto = true; });
  await page.locator('[data-bt="done:on"]').click({ timeout: 90000 });
  expect(await world(page, () => [window.sky.battle, window.sky.world.exp.won, window.sky.world.foes.some((f) => f.alive)])).toEqual([null, true, false]);
  await dismiss(page);
  await world(page, () => { const w = window.sky.world; w.recall(); for (let i = 0; i < 6000 && w.scene !== 'home'; i++) w.update(1 / 30); });
  expect(await world(page, () => window.sky.world.scene)).toBe('home');
  expect(errors).toEqual([]);
});

test('on an isle, somebody with a question gets an answer, in the middle of it all', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen&turns=1');
  await dismiss(page);
  await world(page, () => window.sky.trial());
  await page.waitForFunction(() => window.sky.battle?._mine());
  await world(page, () => {
    const { b } = window.sky.battle;
    b.asking = { title: 'A test', text: 'Well?', options: [{ i: 0, text: 'No', can: false }, { i: 1, text: 'Yes', can: true }], thing: { cell: [0, 0] }, who: b.units[0].uid, answer: () => ({ text: '5 gold', say: 'Splendid.' }) };
  });
  await expect(page.locator('#bt-ask')).toContainText('Well?');
  await expect(page.locator('[data-bt="answer:0"]')).toBeDisabled();
  await page.locator('[data-bt="answer:1"]').click();
  await expect(page.locator('#bt-ask')).toContainText('Splendid');
  await page.locator('[data-bt=told]').click();
  await expect(page.locator('#bt-ask')).toBeHidden();
  await page.waitForFunction(() => window.sky.battle._mine());
  expect(errors).toEqual([]);
});

test('a battle can be tried from the very first screen, and leads back to it', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0');
  await page.locator('#sk-page [data-act=trial]').click();
  await page.waitForFunction(() => window.sky.battle);
  await expect(page.locator('#battle')).toBeVisible();
  await page.locator('.bt-gear').click();
  await page.locator('[data-bt=fly]').click();
  await page.locator('[data-bt="done:back"]').click({ timeout: 15000 });
  await expect(page.locator('#sk-page')).toContainText('Who’s buying the drinks?');
  await expect(page.locator('#battle')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Sky Isles: the Long Hunt, watched and left alone', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page);
  await page.evaluate(() => window.sky.restart(3));
  await page.locator('#sk-hunt').click();
  await page.locator('#sk-body [data-act=huntall]').click();
  await page.locator('#sk-body [data-act=watch]').click();
  await expect(page.locator('#sk-top')).toContainText('The Wilds');
  await expect(page.locator('#sk-trouble')).toBeVisible();
  // Nothing to order about: the tray, a card for each of them, and a chest to tap.
  await expect(page.locator('#sk-dock [data-card]')).toHaveCount(5);
  await expect(page.locator('#sk-dock [data-act=trick], #sk-dock [data-id=targets]')).toHaveCount(0);
  await expect(page.locator('#sk-dock [data-tile=gold] b')).not.toHaveText('0', { timeout: 30_000 });
  const at = await page.evaluate(() => {
    const { world: w, view: v } = window.sky, e = w.exp, h = w.party()[0], f = { id: 999, kind: 'small', x: h.x + 0.6, z: h.z + 0.6, t: 0, taps: 1 };
    e.finds = [f];
    e.findT = 99;
    window.sky.speed = 0;
    return v.toScreen(f.x, f.z, 0.4);
  });
  await page.mouse.click(...at);
  expect(await world(page, () => window.sky.world.hunt.got.chests)).toBe(1);
  // A tap on a hero, or their card, opens their page.
  const pip = await page.evaluate(() => { const { world: w, view: v } = window.sky, h = w.hero('pip'); w.exp.finds = []; for (const q of w.party()) q.z += 5; Object.assign(h, { x: v.cx, z: v.cz }); return v.toScreen(h.x, h.z, 0.6); });
  await page.mouse.click(...pip);
  await expect(page.locator('#sk-page')).toContainText('Might');
  expect(await world(page, () => window.sky.hud.page.id)).toBe('pip');
  await page.locator('#sk-page [data-act=closepage]').click();
  await page.locator('#sk-dock [data-card=gwen]').click();
  expect(await world(page, () => window.sky.hud.page.id)).toBe('gwen');
  await page.locator('#sk-page [data-act=closepage]').click();
  await expect(page.locator('#sk-dock [data-tile=chests] b')).toHaveText('1');
  await page.evaluate(() => (window.sky.speed = 1));
  // Something big wakes, and says so.
  await page.evaluate(() => (window.sky.world.hunt.trouble = 99));
  await expect(page.locator('#sk-enter')).toContainText('Thump', { timeout: 60_000 });
  await page.locator('#sk-enter').click();
  await expect(page.locator('#sk-enter')).toBeHidden();
  await expect(page.locator('#sk-lord')).toContainText('Thump');
  await page.locator('#sk-dock [data-act=leavehunt]').click();
  expect(await world(page, () => window.sky.world.scene)).toBe('home');
  await page.evaluate(() => window.sky.skipHours(8));
  await expect(page.locator('#away')).toContainText('On the Long Hunt');
  await page.locator('#away [data-close]').click();
  await page.locator('#sk-hunt').click();
  await page.locator('#sk-body [data-act=huntback]').click();
  expect(await world(page, () => window.sky.world.heroes.every((h) => h.at === 'home'))).toBe(true);
  expect(errors).toEqual([]);
});

test('Sky Isles: a tap on a hero opens their page, wherever they are', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await page.evaluate(() => { window.sky.restart(4); window.sky.speed = 0; });
  await dismiss(page);
  // (Everybody else is stood well out of the way.)
  const look = async (set) => {
    const at = await page.evaluate((set) => {
      const { world: w, view: v } = window.sky, h = w.hero('gwen');
      Object.assign(w, set);
      if (set.scene) for (const q of w.heroes) q.at = set.scene;
      w.heroes.forEach((q, i) => Object.assign(q, { x: q === h ? 0.5 : -7 + i, z: q === h ? 3.4 : -5 }));
      return v.toScreen(h.x, h.z, 0.6);
    }, set);
    await page.mouse.click(...at);
  };
  const seen = async () => {
    await expect(page.locator('#sk-page')).toContainText('Might');
    expect(await world(page, () => window.sky.hud.page.id)).toBe('gwen');
    await page.locator('#sk-page [data-act=closepage]').click();
    await expect(page.locator('#sk-page')).toBeHidden();
  };
  await look({});
  await seen();
  // Of an evening a dice is a game, and whoever's under it is still themselves.
  await look({ phase: 'evening', evening: { games: [{ id: 'targets', host: 'gwen' }], played: [] } });
  await seen();
  await page.mouse.click(...(await page.evaluate(() => { const { world: w, view: v } = window.sky, h = w.hero('gwen'); return v.toScreen(h.x, h.z, 1.75); })));
  await expect(page.locator('#game-ask')).toBeVisible();
  await page.evaluate(() => window.sky.hud.close());
  await look({ phase: 'raid', evening: null });
  await seen();
  // Out on an isle, in the middle of it all.
  await page.evaluate(() => { window.sky.tour('wreck'); window.sky.speed = 0; });
  await dismiss(page);
  await page.waitForTimeout(400);
  const id = await page.evaluate(() => window.sky.world.party()[0].id);
  await page.mouse.click(...(await page.evaluate(() => { const { world: w, view: v } = window.sky, h = w.party()[0]; for (const q of [...w.party(), ...w.foes]) q.x += 9; Object.assign(h, { x: v.cx, z: v.cz }); return v.toScreen(h.x, h.z, 0.6); })));
  await expect(page.locator('#sk-page')).toContainText('Might');
  expect(await world(page, () => window.sky.hud.page.id)).toBe(id);
  await page.locator('#sk-page [data-act=closepage]').click();
  // Before a raid, the first tap chooses who to place, and another's for a look at them.
  await page.evaluate(() => { window.sky.tour('raid'); });
  await dismiss(page);
  await page.locator('#sk-page [data-act=prepare]').click();
  await page.waitForTimeout(900); // (the view draws back first)
  await page.evaluate(() => { window.sky.view.posting = 'osric'; window.sky.speed = 0; });
  const spot = () => page.evaluate(() => { const { world: w, view: v } = window.sky, h = w.hero('gwen'); for (const q of w.heroes) if (q !== h) q.x = -9; Object.assign(h, { x: 0.5, z: 3.4 }); return v.toScreen(h.x, h.z, 0.6); });
  await page.mouse.click(...(await spot()));
  expect(await world(page, () => window.sky.view.posting)).toBe('gwen');
  await page.mouse.click(...(await spot()));
  await expect(page.locator('#sk-page')).toContainText('Might');
  expect(errors).toEqual([]);
});

test('Sky Isles: a piece of the engine goes in the cellar, and new land comes up', async ({ page }) => {
  const errors = await open(page, 'seed=3&intro=0&save=0&first=gwen');
  await page.evaluate(() => window.sky.restart(4));
  await dismiss(page);
  await page.locator('#sk-cellar').click();
  await expect(page.locator('#sk-page')).toContainText('The Great Cog');
  await page.locator('#sk-page [data-act=fit]').click();
  await expect(page.locator('#sk-page')).toContainText('It was never the pipes');
  await page.locator('#sk-page [data-act=piece][data-id=crystal]').click();
  await page.locator('#sk-page [data-act=fit]').click();
  await expect(page.locator('#sk-page')).toContainText('One city');
  await page.locator('#sk-page [data-act=outside]').click();
  // The land comes up, and then the post arrives.
  await expect(page.locator('#note-body')).toContainText('Aerial Reclamation', { timeout: 15_000 });
  expect(await world(page, () => window.sky.world.plots().filter((p) => p.i >= 100).length)).toBe(2);
  await page.locator('#note [data-close]').click();
  await expect(page.locator('#note-body')).toContainText('Second notice');
  expect(errors).toEqual([]);
});
