// Renders the Town Hall's art reference renders (refsheet.html) and saves them as PNGs with a manifest:
//   node scripts/art-ref.mjs [outDir] [--ppu=256] [--detail=420]
// Each render is the hall (or one of its materials) through the sprite baker's lighting and ink style at reference
// resolution; `<key>.png` is the render, `<key>-shadow.png` its ground shadow (half resolution, same frame), and
// manifest.json gives each one's pixels per world unit and size and anchor in world units (as the atlas does).
// The reference sheets in docs/reference/town-hall/ are laid out from these.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const out = (args.find((a) => !a.startsWith('--')) ?? 'art-preview/ref/').replace(/\/?$/, '/');
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
mkdirSync(out, { recursive: true });

const server = await createServer({ root, server: { port: 0 }, logLevel: 'warn' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const failed = new Promise((_, reject) => page.on('pageerror', (e) => reject(new Error(`reference page error: ${e.message}`))));
  await page.goto(`${url}refsheet.html?ppu=${opt('ppu', 256)}&detail=${opt('detail', 420)}`, { waitUntil: 'commit' });
  await Promise.race([page.waitForFunction(() => window.__ref, null, { timeout: 1_800_000, polling: 1000 }), failed]);
  const { renders, seconds } = await page.evaluate(() => window.__ref);
  const manifest = {};
  for (const r of renders) {
    writeFileSync(`${out}${r.key}.png`, Buffer.from(r.image.split(',')[1], 'base64'));
    if (r.shadow) writeFileSync(`${out}${r.key}-shadow.png`, Buffer.from(r.shadow.split(',')[1], 'base64'));
    manifest[r.key] = { ppu: r.ppu, w: r.w, h: r.h, anchorX: r.anchorX, anchorY: r.anchorY, shadow: Boolean(r.shadow) };
  }
  writeFileSync(`${out}manifest.json`, JSON.stringify(manifest, null, 2));
  console.log(`rendered ${renders.length} reference images in ${seconds.toFixed(0)} s → ${out}`);
} finally {
  await browser.close();
  await server.close();
}
