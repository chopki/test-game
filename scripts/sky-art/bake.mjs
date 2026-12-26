// Bakes Sky Isles' pictures (`npm run sky-art`): each model in sprites.js, by day and by night, into public/sky/: the big
// isles each in a file of their own, everything else packed on sheets, with sky.json saying where each picture is and
// where its foot is. Needs Chromium (Playwright's); PLAYWRIGHT can point at another copy of the package.
// Each picture has a group: its sheets are loaded together, 'core' before the game starts and the rest when first wanted.
// Heroes in traced/heroes.mjs are drawn on their own by a finer renderer (traced/trace.mjs) and only copied in here.
// `npm run sky-art -- <id>…` only draws those, as a preview, into the folder in SKY_PREVIEW.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SKY } from '../../src/sim/config.js';
import { addTraced, isPainted, isRendered, isTraced } from './traced/heroes.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '@playwright/test');
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const plain = (f) => read(f).replace(/^export /gm, '').replace(/^import [\s\S]*?;\n/gm, '');
const only = process.argv.slice(2);
const out = process.env.SKY_PREVIEW ? `${process.env.SKY_PREVIEW}/` : new URL('../../public/sky/', import.meta.url).pathname;
const PAGE = 2048, GAP = 3;

const code = [
  plain('../../src/render/cosyKit.js'), plain('../../src/render/cosyModels.js'), read('./pieces.js'),
  `const HOME=${JSON.stringify(SKY.home)},RAID_R=${SKY.raidRadius},SPOT_R=${SKY.spotRadius};`, read('./people.js'), read('./sprites.js'), read('./town.js'), read('./shops.js'), read('./render.js'),
  `window.bake=(id)=>{const s=SPRITES[id];srand(id.length*7+id.charCodeAt(id.length-1));const k=new Kit({ground:false,grain:1.15});k.lights=[];s.build(k);const EL=s.el??EL0;
   let x0=9e9,x1=-9e9,y0=9e9,y1=-9e9;for(let i=0;i<k.n;i++){const q=i*11,x=k.v[q],y=k.v[q+1]*cos(EL)-k.v[q+2]*sin(EL);x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)}
   const m=.05,b={x0:x0-m,x1:x1+m,y0:y0-m,y1:y1+m},o=upload(k),r={w:0,h:0,ax:-b.x0*s.ppu,ay:b.y1*s.ppu,ppu:s.ppu,group:s.group,day:s.day??/^(isle-(?!home)|bit-|goblin|ogre|imp|shaman|slinger|hut|king|golem|yeti|dragon|tome|hollow|topsy|book|suit|ghost|thistle|bear|sheep|raft|chest|cage|ice|shrine|trap)/.test(id)};window.shots??={};
   window.shots[id]=(r.day?[s.dusk??0]:[0,1]).map(dusk=>{const c=shoot(o,{...b,ppu:s.ppu,el:EL,dusk,sh:s.sh,ink:s.ink});r.w=c.width;r.h=c.height;return c});return r};
   window.sheet=(w,h,list,i,q)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');for(const[id,X,Y]of list)x.drawImage(window.shots[id][i],X,Y);return c.toDataURL('image/webp',q)};
   window.ids=Object.keys(SPRITES);window.EL_=EL0;`,
].join('\n');

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
p.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 400)));
await p.setContent('<canvas id="c"></canvas>');
await p.addScriptTag({ content: code });
if ((await p.evaluate(() => window.EL_)) !== SKY.view.tilt) throw new Error('sprites.js and SKY.view.tilt disagree');
const ids = (await p.evaluate(() => window.ids)).filter((id) => !only.length || only.some((o) => id.startsWith(o))).filter((id) => !isTraced(id) && !isPainted(id) && !isRendered(id));
const info = {};
for (const id of ids) info[id] = await p.evaluate((id) => window.bake(id), id);

mkdirSync(out, { recursive: true });
if (!only.length) rmSync(out, { recursive: true }), mkdirSync(out);
// (Expeditions are by day, so their land has no night pictures.)
const atlas = { pages: [], groups: [], dayOnly: [], sprites: {} };
const save = async (name, w, h, list) => {
  const day = list.every(([id]) => info[id].day);
  if (day) atlas.dayOnly.push(name);
  for (const [i, t] of (day ? ['day'] : ['day', 'night']).entries()) writeFileSync(`${out}${name}-${t}.webp`, Buffer.from((await p.evaluate(([...a]) => window.sheet(...a), [w, h, list, i, 0.9])).split(',')[1], 'base64'));
};

const put = (id, page, x, y) => { const { w, h, ax, ay, ppu } = info[id]; const r = (n) => Math.round(n * 10) / 10; atlas.sprites[id] = [page, x, y, w, h, r(ax), r(ay), ppu]; };
const page = (name, group) => (atlas.pages.push(name), atlas.groups.push(group), atlas.pages.length - 1);
for (const id of ids.filter((id) => ['own', 'season'].includes(info[id].group))) { put(id, page(id, info[id].group), 0, 0); await save(id, info[id].w, info[id].h, [[id, 0, 0]]); }
// The rest on shelves, tallest first; each group on sheets of its own.
const kind = (id) => `${info[id].group}${info[id].day ? '-day' : ''}`;
for (const k of [...new Set(ids.map(kind))].filter((k) => !/^(own|season)/.test(k))) {
  let list = [], x = 0, y = 0, shelf = 0, n = 0;
  const flush = async () => { if (!list.length) return; const name = `${k}-${++n}`, i = page(name, info[list[0][0]].group); for (const [id, X, Y] of list) put(id, i, X, Y); await save(name, Math.max(...list.map(([id, X]) => X + info[id].w)), y + shelf, list); list = []; x = y = shelf = 0; };
  for (const id of ids.filter((id) => kind(id) === k).sort((a, c) => info[c].h - info[a].h)) {
    const { w, h } = info[id];
    if (x + w > PAGE) (x = 0), (y += shelf + GAP), (shelf = 0);
    if (y + h > PAGE) await flush();
    list.push([id, x, y]); x += w + GAP; shelf = Math.max(shelf, h);
  }
  await flush();
}
if (!only.length) addTraced(atlas, out);
writeFileSync(`${out}sky.json`, JSON.stringify(atlas).replaceAll('],', '],\n'));
console.log(`${ids.length} pictures on ${atlas.pages.length} pages`);
await b.close();
