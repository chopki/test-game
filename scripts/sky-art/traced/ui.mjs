// Draws Sky Isles' interface pictures into src/assets/ui/soft/: `node scripts/sky-art/traced/ui.mjs` for all (~10 min), or
// name some. Frames are nine-slices: their cut lines are at the top of src/soft.css.
import { execFileSync as run } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const here = new URL('.', import.meta.url).pathname, work = process.env.TRACE_WORK ?? '/tmp/traced', out = process.env.UI_OUT ?? new URL('../../../src/assets/ui/soft/', import.meta.url).pathname;
mkdirSync(work, { recursive: true });
mkdirSync(out, { recursive: true });
run('gcc', ['-O3', '-march=native', '-ffast-math', '-fopenmp', `${here}trace.c`, '-o', `${work}/trace`, '-lm']);
const ctx = vm.createContext({ console, Math, Float32Array, Int32Array });
vm.runInContext(`${['sdf.js', 'sheet.js', 'ui.js'].map((f) => readFileSync(here + f, 'utf8')).join('\n')}\nglobalThis.ALL=[...Object.entries(FRAMES).map(([n,[w,h,,ppu]])=>[n,w,h,ppu??200]),...Object.keys(ICONS).map(n=>[n,1.12,1.12,60])]`, ctx);
const only = process.argv.slice(2), spp = Number(process.env.SPP ?? 220);
for (const [name, w, h, ppu] of ctx.ALL) {
  if (only.length && !only.includes(name)) continue;
  const W = Math.round(w * 2 * ppu), H = Math.round(h * 2 * ppu);
  run('node', ['--max-old-space-size=6000', `${here}build.mjs`, 'ui', JSON.stringify({ name }), `${work}/ui.bin`]);
  run(`${work}/trace`, [`${work}/ui.bin`, `${work}/ui.raw`, W, H, -w, w, -h, h, 0, 0, spp, 0].map(String), { stdio: 'ignore' });
  run('python3', [`${here}finish.py`, `${work}/ui.raw`, `${work}/ui-${name}.png`, W, H, 0, 'warm'].map(String));
  run('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=92,method=6)', `${work}/ui-${name}.png`, `${out}so-${name}.webp`]);
  console.log(name, W, H);
}
