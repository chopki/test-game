// The heroes that are finely sculpted and lit by tracing rays (trace.c) rather than baked from the block kit. bake.mjs
// leaves these out and calls addTraced() to put their finished sheets, kept in ./pages/, in with the rest.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

export const TRACED = ['gwen'];
const PAGES = new URL('./pages/', import.meta.url).pathname;

/** Is this picture one of theirs? */
export const isTraced = (id) => TRACED.some((h) => id.startsWith(`${h}-`) || id === `big-${h}` || id === `big-${h}-fine`);

/** Puts their sheets into `out` (public/sky/) and their places into the atlas. */
export function addTraced(atlas, out) {
  for (const h of TRACED) {
    const { sheets } = JSON.parse(readFileSync(`${PAGES}${h}.json`, 'utf8'));
    for (const [group, sprites] of Object.entries(sheets)) {
      const name = `${h}-${group}`;
      let page = atlas.pages.indexOf(name);
      if (page < 0) (page = atlas.pages.push(name) - 1), (atlas.groups[page] = group);
      for (const [id, place] of Object.entries(sprites)) atlas.sprites[id] = [page, ...place];
      for (const t of ['day', 'night']) if (existsSync(`${PAGES}${name}-${t}.webp`)) copyFileSync(`${PAGES}${name}-${t}.webp`, `${out}${name}-${t}.webp`);
      if (!existsSync(`${PAGES}${name}-night.webp`) && !atlas.dayOnly.includes(name)) atlas.dayOnly.push(name);
    }
  }
}

// `node scripts/sky-art/traced/heroes.mjs` puts new sheets in without baking everything else again.
if (process.argv[1]?.endsWith('heroes.mjs')) {
  const out = new URL('../../../public/sky/', import.meta.url).pathname, atlas = JSON.parse(readFileSync(`${out}sky.json`, 'utf8'));
  addTraced(atlas, out);
  writeFileSync(`${out}sky.json`, JSON.stringify(atlas).replaceAll('],', '],\n'));
}
