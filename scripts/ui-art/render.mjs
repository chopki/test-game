/**
 * Paints the interface art (icons.mjs, hud.mjs) into src/assets/ui/. (The build cards' pictures aren't here: the game
 * takes them from the baked sprites, so a card always shows the building as it stands on the map.) After changing a drawing:
 *
 *   node scripts/ui-art/render.mjs            # everything
 *   node scripts/ui-art/render.mjs in-fight   # only the IDs that contain this
 *
 * Needs Playwright's Chromium (`npx playwright install chromium`); no web access.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { svg } from './kit.mjs';
import { icons, spells } from './icons.mjs';
import { hud } from './hud.mjs';

const require = createRequire(import.meta.url);
const load = () => {
  try {
    return require('@playwright/test');
  } catch {
    return require(process.env.PLAYWRIGHT ?? 'playwright');
  }
};
const { chromium } = load();
const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = `${ROOT}src/assets/ui/`;
const only = process.argv[2] ?? '';

const jobs = [];
for (const [id, art] of Object.entries(icons)) jobs.push({ file: `icons/${id}`, w: 160, h: 160, svg: svg(128, 128, art) });
for (const [id, art] of Object.entries(spells)) jobs.push({ file: `spells/${id}`, w: 160, h: 160, svg: svg(128, 128, art) });
for (const [id, [w, h, art, o = {}]] of Object.entries(hud)) {
  const out = o.out ?? Math.max(w, 160);
  jobs.push({ file: `hud/${id}`, w: out, h: Math.round((out * h) / w), svg: svg(w, h, art, { grit: 0.3, ...o }), hole: o.hole, unit: w });
}

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
const save = (file, url) => {
  mkdirSync(`${OUT}${file.split('/')[0]}`, { recursive: true });
  writeFileSync(`${OUT}${file}.webp`, Buffer.from(url.split(',')[1], 'base64'));
};
for (const j of jobs.filter((x) => x.file.includes(only))) {
  const url = await page.evaluate(async ({ w, h, svg: s, hole, unit }) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([s.replace('width="100%" height="100%"', `width="${w * 2}" height="${h * 2}"`)], { type: 'image/svg+xml' }));
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    if (hole) {
      x.scale(w / unit, w / unit);
      x.globalCompositeOperation = 'destination-out';
      x.fill(new Path2D(hole));
    }
    return c.toDataURL('image/webp', 0.92);
  }, j);
  save(j.file, url);
}
await browser.close();
