// Draws a finely sculpted hero: `node scripts/sky-art/traced/trace.mjs gwen` (~15 min on two cores). Every pose, from the
// front and the back, by day and at dusk, plain and in fine gear, and the two large ones for the book, on sheets in ./pages/.
// Then `node scripts/sky-art/traced/heroes.mjs` puts them in the game. Needs gcc, and Python with numpy and OpenCV.
// Finished pictures wait in the folder in TRACE_WORK (default /tmp/traced), so a stopped run carries on where it was.
import { execFileSync as run } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const who = process.argv[2], here = new URL('.', import.meta.url).pathname, work = process.env.TRACE_WORK ?? '/tmp/traced';
const SIZE = 0.88, TILT = 0.5, LOOK = { front: 0.55, back: 2.55 }, POSES = ['idle', 'walk1', 'walk2', 'hit1', 'hit2', 'cheer'];
mkdirSync(work, { recursive: true });
run('gcc', ['-O3', '-march=native', '-ffast-math', '-fopenmp', `${here}trace.c`, '-o', `${work}/trace`, '-lm']);

const jobs = [];
for (const [tag, fine] of [['', false], ['-fine', true]]) for (const pose of POSES) {
  const shots = [];
  for (const [side, ry] of Object.entries(LOOK)) if (side === 'front' || pose !== 'cheer') for (const dusk of [0, 1]) shots.push({ id: `${who}${tag}-${side}-${pose}`, t: dusk ? 'night' : 'day', ry, dusk, el: TILT, ppu: 220, edge: 1, spp: 110, box: [-0.8, 0.8, -0.5, 1.6] });
  if (pose === 'idle') shots.push({ id: `big-${who}${tag}`, t: 'day', ry: 0.35, dusk: 0, el: 0.13, ppu: 460, edge: 0, spp: 170, box: [-0.65, 0.65, -0.1, 1.42] });
  jobs.push({ pose, fine, shots });
}
for (const { pose, fine, shots } of jobs) {
  const todo = shots.filter((s) => !existsSync(`${work}/${s.id}-${s.t}.png`));
  if (!todo.length) continue;
  const mesh = `${work}/mesh.bin`;
  run('node', ['--max-old-space-size=6000', `${here}build.mjs`, who, JSON.stringify({ pose, fine, s: SIZE }), mesh]);
  for (const s of todo) {
    const [x0, x1, y0, y1] = s.box, w = Math.round((x1 - x0) * s.ppu), h = Math.round((y1 - y0) * s.ppu);
    run(`${work}/trace`, [mesh, `${work}/shot.raw`, w, h, x0, x1, y0, y1, s.el, s.ry, s.spp, s.dusk].map(String), { stdio: 'ignore' });
    run('python3', [`${here}finish.py`, `${work}/shot.raw`, `${work}/${s.id}-${s.t}.png`, w, h, s.edge].map(String));
    console.log(s.id, s.t);
  }
}
const place = (s) => ({ id: s.id, t: s.t, ox: -s.box[0] * s.ppu, oy: s.box[3] * s.ppu, ppu: s.ppu, group: s.id.startsWith('big-') ? 'book' : s.id.includes('-fine-') ? 'gear' : 'core' });
run('python3', [`${here}pack.py`, work, `${here}pages/`, who, JSON.stringify(jobs.flatMap((j) => j.shots.map(place)))], { stdio: 'inherit' });
