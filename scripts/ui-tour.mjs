// A tour of the whole interface for UI review and redesign: every screen, panel and card, on a phone (Pixel 7,
// portrait) and a desktop (1280 × 800), saved as NN-name-phone.png / NN-name-desktop.png in the order a player meets
// them. Run by .github/workflows/art-preview.yml when the commit message has [ui], or locally after `npm run build`:
//   node scripts/ui-tour.mjs [outDir] [menus|survival|conquest|realm]
// The battle is held (game.setHeld) so nothing moves between steps; the script advances the simulation itself.
// Errors are logged rather than fatal, so one broken step still leaves the other shots.
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { chromium, devices } from '@playwright/test';

const out = (process.argv[2] ?? 'ui-tour/').replace(/\/?$/, '/');
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4175, strictPort: true }, logLevel: 'warn' });
const base = 'http://localhost:4175/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
const DEVICES = {
  phone: { ...devices['Pixel 7'] },
  desktop: { viewport: { width: 1280, height: 800 } },
};

async function open(device, query, { wait = true } = {}) {
  const context = await browser.newContext(DEVICES[device]);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${device} pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${device} console: ${m.text()}`));
  await page.goto(`${base}?${query}`, { waitUntil: 'domcontentloaded' });
  if (wait) await ready(page);
  return { context, page };
}

async function ready(page) {
  await page.waitForFunction(() => window.game?.world && window.game.renderer.renderer.info.render.frame > 2, null, { timeout: 180_000 });
  await page.waitForTimeout(800);
}

/** Hold the battle (no paused sign), and run it on by hand when needed. */
const hold = (page) => page.evaluate(() => window.game.setHeld(true));
const run = (page, seconds) =>
  page.evaluate((s) => {
    for (let t = 0; t < s; t += 1 / 30) window.game.world.update(1 / 30);
  }, seconds);

async function shot(page, device, name) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}${name}-${device}.png` });
  console.log(`saved ${name}-${device}.png`);
}

async function step(device, name, fn) {
  try {
    await fn();
  } catch (e) {
    problems.push(`${device} ${name}: ${e.message.split('\n')[0]}`);
  }
}

/** A free spot for a `type` near the Town Hall, `ring` tiles out or more. */
const freeSpot = (page, type, ring = 3) =>
  page.evaluate(
    ({ type, ring }) => {
      const w = window.game.world;
      const h = w.townHall;
      for (let r = ring; r < 12; r++)
        for (let dx = -r; dx <= r; dx++)
          for (let dz = -r; dz <= r; dz++)
            if (Math.max(Math.abs(dx), Math.abs(dz)) === r && w.canPlace(type, h.x + dx, h.z + dz).ok) return { x: h.x + dx, z: h.z + dz };
      return null;
    },
    { type, ring },
  );

/** Where a tile's middle is on screen. */
const screenAt = (page, x, z) => page.evaluate(({ x, z }) => window.game.renderer.toScreen(x + 0.5, 0, z + 0.5), { x, z });

const look = (page, x, z) => page.evaluate(({ x, z }) => window.game.renderer.focusOn(x, z), { x, z });

// ------------------------------------------------------------------------------------------------- the tour

async function menus(device) {
  // The loading screen, before the battlefield is ready.
  {
    // (The sprites are held back a few seconds, or the screen is gone before it can be seen.)
    const context = await browser.newContext(DEVICES[device]);
    const page = await context.newPage();
    await page.route(/\/sprites(-hd)?\//, async (route) => {
      await new Promise((r) => setTimeout(r, 6000));
      await route.continue();
    });
    await page.goto(`${base}?menu=0&seed=8&size=small`, { waitUntil: 'domcontentloaded' });
    await step(device, 'loading', async () => {
      await page.waitForSelector('#loading:not([hidden])');
      await page.waitForTimeout(2500);
      await shot(page, device, '01-loading-screen');
    });
    await context.close();
  }
  const { context, page } = await open(device, 'menu=1&seed=8&size=small');
  await step(device, 'menu', async () => {
    await page.waitForTimeout(1200);
    await shot(page, device, '02-main-menu');
  });
  await step(device, 'codex', async () => {
    await page.click('#menu-codex');
    await shot(page, device, '03-royal-codex');
    await page.evaluate(() => (document.getElementById('codex').hidden = true));
  });
  await step(device, 'options', async () => {
    await page.click('#menu-options');
    await shot(page, device, '04-options');
    await page.evaluate(() => window.game.settingsMenu.close());
  });
  await step(device, 'help', async () => {
    await page.evaluate(() => window.game.hud.toggleHelp(true));
    await shot(page, device, '05-help');
    await page.evaluate(() => window.game.hud.toggleHelp(false));
  });
  await step(device, 'hero pick', async () => {
    await page.evaluate(() => (document.getElementById('hero-pick').hidden = false));
    await shot(page, device, '06-conquest-choose-champion');
    await page.evaluate(() => (document.getElementById('hero-pick').hidden = true));
  });
  await step(device, 'briefing', async () => {
    await page.evaluate(() => {
      window.game.menu.close();
      window.game.intro.show('survival');
    });
    await shot(page, device, '07-battle-briefing');
  });
  await context.close();
}

async function survival(device) {
  const { context, page } = await open(device, 'menu=0&seed=8&size=small');
  await hold(page);
  await step(device, 'start', () => shot(page, device, '10-endless-start'));
  await step(device, 'trays', async () => {
    await page.evaluate(() => window.game.hud.realmHud.toggleTray('build'));
    await shot(page, device, '11-endless-build-tray');
    for (const key of ['wave', 'hall']) {
      await page.evaluate((key) => window.game.hud.realmHud.toggleTray(key), key);
      await shot(page, device, `11-endless-${key}-tray`);
    }
    await page.evaluate(() => window.game.hud.realmHud.closeTray());
  });
  await step(device, 'placing', async () => {
    const spot = await freeSpot(page, 'archerTower', 4);
    await page.evaluate(() => window.game.build.setMode('archerTower'));
    const at = await screenAt(page, spot.x, spot.z);
    if (device === 'phone') await page.touchscreen.tap(at.x, at.y);
    else await page.mouse.move(at.x, at.y, { steps: 4 });
    await shot(page, device, '12-endless-placing-a-tower');
  });
  await step(device, 'wall', async () => {
    await page.evaluate(() => window.game.build.setMode('wall'));
    const from = await freeSpot(page, 'wall', 6);
    const to = { x: from.x, z: from.z + 5 };
    if (device === 'phone') {
      await page.evaluate(({ from, to }) => {
        const b = window.game.build;
        b._usingTouch = true;
        b.wallPlan = { from, to };
      }, { from, to });
    } else {
      const a = await screenAt(page, from.x, from.z);
      const b = await screenAt(page, to.x, to.z);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 8 });
    }
    await shot(page, device, '13-endless-planning-a-wall');
    await page.keyboard.press('Escape');
    if (device === 'desktop') await page.mouse.up();
    await page.evaluate(() => window.game.build.setMode(null));
  });
  await step(device, 'tower card', async () => {
    const spot = await freeSpot(page, 'archerTower', 4);
    await page.evaluate((spot) => {
      const w = window.game.world;
      w.economy.earn(300);
      w.place('archerTower', spot.x, spot.z);
      const b = w.buildingAt(spot.x, spot.z);
      b.hp = Math.round(b.maxHp * 0.7);
      window.game.build.select(b.id);
      window.game.renderer.focusOn(b.cx, b.cz);
    }, spot);
    await shot(page, device, '14-endless-tower-card');
    await page.evaluate(() => window.game.build.select(null));
  });
  await step(device, 'wave', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      w.startWave();
      window.game.renderer.focusOn(w.townHall.cx, w.townHall.cz);
    });
    await run(page, 9);
    await shot(page, device, '15-endless-wave-under-way');
  });
  await step(device, 'chronicle', async () => {
    await page.evaluate(() => window.game.hud.toggleChronicle(true));
    await shot(page, device, '16-endless-chronicle');
    await page.evaluate(() => window.game.hud.toggleChronicle(false));
  });
  await step(device, 'game over', async () => {
    await page.evaluate(() => window.game.hud.showGameOver({ wavesSurvived: 7, kills: 142 }));
    await shot(page, device, '17-endless-game-over');
  });
  await context.close();
}

async function conquest(device) {
  const { context, page } = await open(device, 'menu=0&seed=8&mode=conquest');
  await hold(page);
  await step(device, 'conquest', () => shot(page, device, '20-conquest-start'));
  await step(device, 'conquest hero', async () => {
    await page.evaluate(() => window.game.hud.toggleHeroMode());
    await shot(page, device, '21-conquest-ordering-the-hero');
    await page.evaluate(() => window.game.build.setMode(null));
  });
  await step(device, 'conquest fight', async () => {
    await page.evaluate(() => window.game.world.startWave());
    await run(page, 12);
    await shot(page, device, '22-conquest-wave-under-way');
  });
  await context.close();
}

async function realm(device) {
  const { context, page } = await open(device, 'menu=0&seed=8&size=small&mode=realm');
  await hold(page);
  const tray = (key) => page.evaluate((key) => window.game.hud.realmHud.toggleTray(key), key);
  const closeTray = () => page.evaluate(() => window.game.hud.realmHud.closeTray());
  // Touch on the phone, a mouse on the desktop (the ✓ / ✕ and the bounty preview follow the pointer kind).
  const touch = device === 'phone';
  await step(device, 'realm start', () => shot(page, device, '30-realm-start'));
  await step(device, 'build tray', async () => {
    await tray('build');
    await shot(page, device, '31-realm-build-tray');
  });
  await step(device, 'placing a guild', async () => {
    const spot = await freeSpot(page, 'warriorsHall', 4);
    await page.evaluate(
      ({ spot, touch }) => {
        const b = window.game.build;
        b._usingTouch = touch;
        b.setMode('warriorsHall');
        if (touch) b.pending = { ...spot };
        else b.hover = { ...spot };
      },
      { spot, touch },
    );
    await shot(page, device, '32-realm-placing-a-guild');
    await page.evaluate(() => window.game.build.setMode(null));
    await closeTray();
  });
  await step(device, 'realm town', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      w.economy.earn(2000);
      w.realm.buildable.add('smithy'); // (not on offer at the start)
      const h = w.townHall;
      window.tourGuilds = [];
      for (const type of ['warriorsHall', 'rangersLodge', 'roguesDen', 'smithy']) {
        let done = false;
        for (let r = 4; r < 11 && !done; r++)
          for (let dx = -r; dx <= r && !done; dx++)
            for (let dz = -r; dz <= r && !done; dz++)
              if (Math.max(Math.abs(dx), Math.abs(dz)) === r && w.canPlace(type, h.x + dx, h.z + dz).ok) {
                w.place(type, h.x + dx, h.z + dz);
                window.tourGuilds.push(w.buildingAt(h.x + dx, h.z + dz));
                done = true;
              }
      }
      w.realm.buildable.delete('smithy');
      for (const g of window.tourGuilds) if (g.type !== 'smithy') for (let i = 0; i < 3; i++) w.recruit(g.id);
      w.placeBounty({ kind: 'explore', x: h.cx + 6.5, z: h.cz + 0.5 }, 60);
      w.placeBounty({ kind: 'explore', x: h.cx - 5.5, z: h.cz + 3.5 }, 25);
    });
    await run(page, 5);
    await look(page, ...(await page.evaluate(() => [window.game.world.townHall.cx + 2, window.game.world.townHall.cz + 1])));
    await shot(page, device, '33-realm-town-with-heroes');
  });
  await step(device, 'hero sheet', async () => {
    await page.evaluate(() => {
      const hero = window.game.world.realm.heroes.find((x) => x.alive);
      window.game.build.pick({ kind: 'hero', unit: hero });
    });
    await shot(page, device, '34-realm-hero-sheet');
    if (touch) {
      await page.evaluate(() => window.game.hud.el.info.classList.add('expanded'));
      await shot(page, device, '35-realm-hero-sheet-pulled-up');
      await page.evaluate(() => window.game.hud.el.info.classList.remove('expanded'));
    }
    await page.evaluate(() => window.game.build.pick(null));
  });
  await step(device, 'heroes tray', async () => {
    await page.evaluate(() => {
      // One of them in trouble, so the strip sorts them.
      const h = window.game.world.realm.heroes[4];
      if (h) h.hp = h.maxHp * 0.3;
    });
    await tray('heroes');
    await shot(page, device, '36-realm-heroes-tray');
    await closeTray();
  });
  await step(device, 'bounty tray', async () => {
    await page.evaluate(
      ({ touch }) => {
        const w = window.game.world;
        const b = window.game.build;
        w.realm.fog.seen.fill(1);
        for (const l of w.realm.lairs) l.discovered = true;
        const lair = w.realm.lairs[0];
        window.game.renderer.focusOn((lair.cx + w.townHall.cx) / 2, (lair.cz + w.townHall.cz) / 2);
        b._usingTouch = touch;
        window.game.hud.realmHud.toggleTray('bounty');
        b.bountyGold = 100;
        const tile = { x: Math.floor(lair.cx), z: Math.floor(lair.cz) };
        if (touch) b._placeBounty(tile);
        else b.hover = tile;
      },
      { touch },
    );
    await shot(page, device, '37-realm-bounty-tray');
    await closeTray();
  });
  await step(device, 'flag card', async () => {
    await page.evaluate(() => window.game.build.pick({ kind: 'flag', flag: window.game.world.realm.bounties[0] }));
    await shot(page, device, '38-realm-bounty-flag-card');
    await page.evaluate(() => window.game.build.pick(null));
  });
  await step(device, 'guild card', async () => {
    await page.evaluate(() => {
      const g = window.tourGuilds.find((b) => b.type === 'warriorsHall');
      window.game.build.select(g.id);
      window.game.renderer.focusOn(g.cx, g.cz);
    });
    await shot(page, device, '39-realm-guild-card');
    await page.evaluate(() => window.game.build.select(null));
  });
  await step(device, 'realm chronicle', async () => {
    await page.evaluate(() => window.game.hud.toggleChronicle(true));
    await shot(page, device, '40-realm-chronicle');
    await page.evaluate(() => window.game.hud.toggleChronicle(false));
  });
  await step(device, 'realm ledger', async () => {
    await tray('realm');
    await shot(page, device, '41-realm-ledger');
    await closeTray();
  });
  await step(device, 'spells', async () => {
    await tray('spells');
    await shot(page, device, '42-realm-spells-tray');
    await closeTray();
  });
  await step(device, 'camp card', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      const lair = w.realm.lairs[0];
      window.game.renderer.focusOn(lair.cx, lair.cz);
      window.game.build.pick({ kind: 'lair', lair });
    });
    await run(page, 0.2);
    await shot(page, device, '43-realm-outlaw-camp-card');
    await page.evaluate(() => window.game.build.pick(null));
  });
  await step(device, 'raid pings', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      const lair = w.realm.lairs[0];
      lair.nextRaid = 0;
      w.update(1 / 30);
      window.game.renderer.focusOn(2 * w.townHall.cx - lair.cx, 2 * w.townHall.cz - lair.cz);
    });
    await run(page, 1);
    await shot(page, device, '44-realm-raid-bell-and-arrows');
  });
  await step(device, 'dusk', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      w.phaseTimer = 12;
      window.game.renderer.focusOn(w.townHall.cx, w.townHall.cz);
    });
    await run(page, 0.5);
    await shot(page, device, '45-realm-dusk-warning');
  });
  await step(device, 'night', async () => {
    await page.evaluate(() => window.game.world.startWave());
    await run(page, 8);
    await shot(page, device, '46-realm-night-attack');
  });
  await step(device, 'dawn', async () => {
    await page.evaluate(() => {
      const w = window.game.world;
      const names = w.realm.heroes.slice(0, 2).map((h) => `${h.name} (level 2)`);
      window.game.hud.realm._showDawn(1, 60, { taxes: w.realm.stats.taxes - 34, fallen: [], rose: names, razed: w.realm.stats.lairsRazed });
    });
    await shot(page, device, '47-realm-dawn-report');
  });
  await context.close();
}

/** `node scripts/ui-tour.mjs <outDir> realm` takes only the Realm's shots (the art-preview workflow: `[ui:realm]`). */
const only = process.argv[3];

for (const device of ['phone', 'desktop']) {
  for (const [name, fn] of [['menus', menus], ['survival', survival], ['conquest', conquest], ['realm', realm]]) {
    if (only && name !== only) continue;
    const t = Date.now();
    try {
      await fn(device);
    } catch (e) {
      problems.push(`${device} ${name}: ${e.message.split('\n')[0]}`);
    }
    console.log(`${device} ${name}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
}

console.log(problems.length ? `problems:\n${problems.join('\n')}` : 'no problems');
await browser.close();
server.httpServer.close();
