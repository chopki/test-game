// The heroes that are finely sculpted and lit by tracing rays (trace.c) rather than baked from the block kit. bake.mjs
// leaves these out and calls addTraced() to put their finished sheets, kept in ./pages/, in with the rest.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

export const TRACED = []; // (Gwen was, till all ten were painted: her model and renderer are still here)
const PAGES = new URL('./pages/', import.meta.url).pathname;

/** Is this picture one of theirs? */
export const isTraced = (id) => TRACED.some((h) => id.startsWith(`${h}-`) || id === `big-${h}` || id === `big-${h}-fine`);

/** The large pictures (the book, the tavern, the evening games) are painted ones: see scripts/sky-art/painted/heroes.py. */
export const isPainted = (id) => id.startsWith('big-');
const PAINTED = new URL('../painted/pages/', import.meta.url).pathname;
function addPainted(atlas, out) {
  let page = atlas.pages.indexOf('heroes');
  if (page < 0) (page = atlas.pages.push('heroes') - 1), (atlas.groups[page] = 'book'), atlas.dayOnly.push('heroes');
  for (const [h, place] of Object.entries(JSON.parse(readFileSync(`${PAINTED}heroes.json`, 'utf8')))) for (const tag of ['', '-fine']) atlas.sprites[`big-${h}${tag}`] = [page, ...place];
  copyFileSync(`${PAINTED}heroes-day.webp`, `${out}heroes-day.webp`);
}

/** Buildings and foes that are painted renders now, not models: see scripts/sky-art/painted/renders.py. */
const RENDERS = existsSync(`${PAINTED}renders.json`) ? JSON.parse(readFileSync(`${PAINTED}renders.json`, 'utf8')) : { sheets: {}, smoke: {} };
// Isles taken apart and put together by painted/isles.py: a list of sheets, each with its group.
const ISLES = existsSync(`${PAINTED}isles.json`) ? JSON.parse(readFileSync(`${PAINTED}isles.json`, 'utf8')) : {};
// Everyone who walks about, what they find, and the insides of the shops: painted/folk.py.
const FOLK = existsSync(`${PAINTED}folk.json`) ? JSON.parse(readFileSync(`${PAINTED}folk.json`, 'utf8')) : { sheets: {}, rooms: {} };
// …and the quiet isles: painted/ways.py.
const WAYS = existsSync(`${PAINTED}ways.json`) ? JSON.parse(readFileSync(`${PAINTED}ways.json`, 'utf8')) : {};
Object.assign(ISLES, FOLK.sheets, WAYS);
const rendered = new Set([...Object.values(RENDERS.sheets), ...Object.values(ISLES).map((s) => s.sprites)].flatMap((s) => Object.keys(s)));
export const isRendered = (id) => rendered.has(id) || id.startsWith('in-') || id.includes('-fine-');
function addRenders(atlas, out) {
  for (const [sheet, sprites] of Object.entries(RENDERS.sheets)) {
    const name = `renders-${sheet.replace('+', '-')}`, dayOnly = sheet.includes('-day');
    let page = atlas.pages.indexOf(name);
    if (page < 0) (page = atlas.pages.push(name) - 1), (atlas.groups[page] = sheet.replace(/-day|\+\d/g, ''));
    if (dayOnly && !atlas.dayOnly.includes(name)) atlas.dayOnly.push(name);
    for (const [id, place] of Object.entries(sprites)) atlas.sprites[id] = [page, ...place];
    for (const t of dayOnly ? ['day'] : ['day', 'night']) copyFileSync(`${PAINTED}${name}-${t}.webp`, `${out}${name}-${t}.webp`);
  }
  for (const [name, { group, dayOnly, sprites }] of Object.entries(ISLES)) {
    let page = atlas.pages.indexOf(name);
    if (page < 0) (page = atlas.pages.push(name) - 1), (atlas.groups[page] = group);
    if (dayOnly && !atlas.dayOnly.includes(name)) atlas.dayOnly.push(name);
    for (const [id, place] of Object.entries(sprites)) atlas.sprites[id] = [page, ...place];
    for (const t of dayOnly ? ['day'] : ['day', 'night']) copyFileSync(`${PAINTED}${name}-${t}.webp`, `${out}${name}-${t}.webp`);
  }
  atlas.smoke = RENDERS.smoke;
  atlas.rooms = FOLK.rooms;
}

/** Puts their sheets into `out` (public/sky/) and their places into the atlas. */
export function addTraced(atlas, out) {
  for (const h of TRACED) {
    const { sheets } = JSON.parse(readFileSync(`${PAGES}${h}.json`, 'utf8'));
    for (const [group, sprites] of Object.entries(sheets)) {
      if (group === 'book') continue;
      const name = `${h}-${group}`;
      let page = atlas.pages.indexOf(name);
      if (page < 0) (page = atlas.pages.push(name) - 1), (atlas.groups[page] = group);
      for (const [id, place] of Object.entries(sprites)) atlas.sprites[id] = [page, ...place];
      for (const t of ['day', 'night']) if (existsSync(`${PAGES}${name}-${t}.webp`)) copyFileSync(`${PAGES}${name}-${t}.webp`, `${out}${name}-${t}.webp`);
      if (!existsSync(`${PAGES}${name}-night.webp`) && !atlas.dayOnly.includes(name)) atlas.dayOnly.push(name);
    }
  }
  addPainted(atlas, out);
  addRenders(atlas, out);
}

// `node scripts/sky-art/traced/heroes.mjs` puts new sheets in without baking everything else again.
if (process.argv[1]?.endsWith('heroes.mjs')) {
  const out = new URL('../../../public/sky/', import.meta.url).pathname, atlas = JSON.parse(readFileSync(`${out}sky.json`, 'utf8'));
  addTraced(atlas, out);
  writeFileSync(`${out}sky.json`, JSON.stringify(atlas).replaceAll('],', '],\n'));
}
