// Renders the battlefield at fixed views for reviewing art changes (used by .github/workflows/art-preview.yml, or
// locally after `npm run build`): node scripts/art-preview.mjs [outDir]
//
// Shots: every upgrade stage of the Town Hall, towers and walls lined up close; the e2e showcase (a walled base
// with every enemy) on desktop and phone, plus a close-up of the enemies; and a close-up of woods and rocks.
// The HUD is hidden so only the battlefield shows. Errors are logged rather than fatal, so one bad view still
// leaves the others.
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { chromium, devices } from '@playwright/test';

const out = (process.argv[2] ?? 'art-preview/').replace(/\/?$/, '/');
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'warn' });
const base = 'http://localhost:4174/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];

async function open(context, query) {
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto(`${base}?menu=0&${query}`);
  await page.waitForFunction(() => window.game?.world && window.game.renderer.renderer.info.render.frame > 2, null, { timeout: 180_000 });
  await page.evaluate(() => window.game.togglePause());
  await page.addStyleTag({ content: '#hud, .toast, #toasts { display: none !important; }' });
  return page;
}

async function zoomTo(page, x, z, zoom) {
  await page.evaluate(
    ({ x, z, zoom }) => {
      const r = window.game.renderer;
      const to = r.toScene(x, 0, z);
      r.camera.position.add(to.clone().sub(r.controls.target));
      r.controls.target.copy(to);
      r.camera.zoom = zoom;
      r.camera.updateProjectionMatrix();
    },
    { x, z, zoom },
  );
  await page.waitForTimeout(1500);
}

async function shot(page, name, clip) {
  await page.screenshot({ path: `${out}${name}.png`, ...(clip ? { clip } : {}) });
  console.log(`saved ${name}.png`);
}

async function scene(name, fn) {
  const t = Date.now();
  try {
    await fn();
  } catch (e) {
    problems.push(`${name}: ${e.message}`);
  }
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
}

// Every stage of everything, on the open map (the hall goes up first: nothing may stand two stages above it).
await scene('stages', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await open(context, 'seed=8&map=open&fort=0&size=small&sea=0&hills=0');
  for (let s = 1; s <= 5; s++) {
    await zoomTo(page, 19.5, 19.5, 3);
    await shot(page, `hall-s${s}`, { x: 340, y: 120, width: 600, height: 560 });
    await page.evaluate(() => {
      const w = window.game.world;
      w.economy.earn(1e6);
      w.upgrade(w.townHall.id);
    });
  }
  await page.evaluate(() => {
    const w = window.game.world;
    w.economy.earn(1e7);
    const rows = { archerTower: 5, cannonTower: 8, magicSpire: 26, catapult: 29 };
    for (const [type, z] of Object.entries(rows)) {
      for (let i = 0; i < 5; i++) {
        const r = w.place(type, 7 + i * 3, z);
        for (let k = 0; k < i && r.ok; k++) w.upgrade(r.building.id);
      }
    }
    // A short wall with a corner at each stage, west to east across the middle, south of the hall's row.
    for (let i = 0; i < 5; i++) {
      const x0 = 3 + i * 7;
      const tiles = [[x0, 14], [x0 + 1, 14], [x0 + 2, 14], [x0 + 3, 14], [x0 + 3, 15], [x0 + 3, 16]];
      const ids = tiles.map(([x, z]) => w.place('wall', x, z)).filter((r) => r.ok).map((r) => r.building.id);
      for (let k = 0; k < i; k++) for (const id of ids) w.upgrade(id);
    }
  });
  await zoomTo(page, 14.5, 7.5, 1.9);
  await shot(page, 'stages-archer-cannon');
  await zoomTo(page, 14.5, 28, 1.9);
  await shot(page, 'stages-spire-catapult');
  await zoomTo(page, 9, 15, 2.2);
  await shot(page, 'stages-walls-1-3');
  await zoomTo(page, 26, 15, 2.2);
  await shot(page, 'stages-walls-3-5');
  await context.close();
});

/** The e2e showcase (see buildShowcase in e2e/helpers.js): a walled base with every tower and enemy. */
async function showcase(page) {
  await page.evaluate(() => {
    const w = window.game.world;
    w.economy.earn(100000);
    for (let i = 14; i <= 24; i++) for (const [x, z] of [[i, 14], [i, 24], [14, i], [24, i]]) w.place('wall', x, z);
    w.place('archerTower', 15, 15);
    w.place('cannonTower', 22, 15);
    w.place('magicSpire', 15, 22);
    w.place('catapult', 22, 22);
    w.place('archerTower', 18, 16);
    w.place('archerTower', 13, 16);
    w.place('cannonTower', 20, 23);
    const corner = w.anchorFor('archerTower', 14, 24);
    w.place('archerTower', corner.x, corner.z);
    w.phase = 'wave';
    ['swordsman', 'pikeman', 'archer', 'knight', 'ram', 'mangonel'].forEach((type, i) => {
      const siege = type === 'ram' || type === 'mangonel';
      for (let n = 0; n < (siege ? 1 : 3); n++) {
        w._spawnEnemy({ type, side: 'north', hpMult: 1, elite: type === 'knight' && n === 0 });
        const e = w.enemies.at(-1);
        e.x = 12 + i * 2.2 + n * 0.7;
        e.z = 11.5 + n * 0.6;
        e.def = { ...e.def, speed: 0 };
      }
    });
  });
  await page.waitForTimeout(1500);
}

await scene('showcase desktop', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await open(context, 'seed=8&fort=0&size=small&sea=0&hills=0');
  await showcase(page);
  await shot(page, 'showcase-desktop');
  await zoomTo(page, 18, 12.5, 3.2);
  await shot(page, 'enemies-close');
  await zoomTo(page, 19, 19, 2.2);
  await shot(page, 'base-close');
  // Woods and rocks: the forest and rock tiles nearest the hall.
  const spot = (name) =>
    page.evaluate((name) => {
      const g = window.game.world.grid;
      const want = ['open', 'water', 'ford', 'rock', 'forest'].indexOf(name);
      let best = null;
      for (let z = g.spawnMargin; z < g.height - g.spawnMargin; z++) {
        for (let x = g.spawnMargin; x < g.width - g.spawnMargin; x++) {
          if (g.terrainAt(x, z) !== want) continue;
          const d = Math.hypot(x - 19.5, z - 19.5);
          if (!best || d < best.d) best = { x, z, d };
        }
      }
      return best;
    }, name);
  const forest = await spot('forest');
  if (forest) {
    await zoomTo(page, forest.x + 0.5, forest.z + 0.5, 2.6);
    await shot(page, 'woods-close');
  }
  const rock = await spot('rock');
  if (rock) {
    await zoomTo(page, rock.x + 0.5, rock.z + 0.5, 2.6);
    await shot(page, 'rocks-close');
  }
  await context.close();
});

await scene('showcase phone', async () => {
  const context = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await open(context, 'seed=8&fort=0&size=small&sea=0&hills=0');
  await showcase(page);
  await shot(page, 'showcase-phone');
  await context.close();
});

await browser.close();
await new Promise((resolve) => server.httpServer.close(resolve));
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exitCode = 1;
}
