import { SKY } from '../sim/config.js';
import { paint } from './art.js';
import { COIN, dish, esc, face, glyph, gold, head, img, row, tabs, thumb } from './bits.js';

/** The ship's hold, seen from inside: what's been won this trip (or was, last time) piled up on the floor, and everything else you've put by. */
const pile = (n, steps) => steps.filter((s) => n >= s).length;
/** What a found thing looks like, what it's called and what it's for. */
const THING = {
  keepsake: (hud, k) => ({ pic: glyph('gem', 32), name: SKY.keepsakes[k].name, text: SKY.keepsakes[k].text }),
  book: () => ({ pic: img(paint('badge-book'), 38, 'gl'), name: 'A book', text: 'Worth a skill point to whoever reads it' }),
  egg: (hud) => ({ pic: thumb(hud.art, 'egg', 42), bare: 'egg', name: 'An egg', text: 'It’ll want somewhere warm' }),
  recipe: (hud, k) => ({ pic: dish(k), name: `Recipe: ${SKY.meals.list[k].name}`, text: SKY.meals.list[k].text }),
  trophy: (hud, k) => ({ pic: glyph('star', 30), name: SKY.trophies[k].name, text: SKY.trophies[k].text }),
  pet: (hud, k) => ({ pic: thumb(hud.art, `pet-${k}`, 42), bare: `pet-${k}`, name: SKY.pets[k].name, text: SKY.pets[k].text }),
};
const thingRow = (hud, { kind, k }, more = {}) => { const t = THING[kind](hud, k); return row({ pic: t.pic, title: esc(t.name), sub: esc(t.text), ...more }); };

/** The piles: `[picture, left %, bottom %, width %]`, those at the back first. */
function piles(hud, h) {
  const g = pile(h.gold, [1, 150, 600]), t = pile(h.timber, [1, 10, 30]), c = pile(h.crystal, [1, 8, 24]);
  const list = [['keg', 7, 30, 11], ['keg', 15.5, 27, 12], ['amphora', 82, 30, 7], g > 2 && ['chest-open', 41, 31, 17], t > 1 && ['node-timber', 21, 25, 18], c > 1 && ['node-crystal', 64, 25, 15],
    [g ? 'chest-open' : 'chest', 38, 13, 23], g > 1 && ['chest', 56, 11, 18], t && ['node-timber', 9, 9, 24], t > 2 && ['node-timber', 25, 3, 23], c && ['node-crystal', 74, 8, 19], c > 2 && ['node-crystal', 62, 2, 17]].filter(Boolean);
  const things = (h.things ?? []).slice(-5).map((q, i) => { const t = THING[q.kind](hud, q.k); return `<i style="left:${35 + i * 8}%;bottom:3%">${t.bare ? img(hud.art.picture(t.bare, 120, 120), 44) : t.pic}</i>`; }).join('');
  return list.map(([id, x, y, wide]) => `<img src="${hud.art.picture(id, 200, 200)}" style="left:${x}%;bottom:${y}%;width:${wide}%" alt="" draggable="false" />`).join('') + things;
}

const loot = (hud, h, none) => `${h.gold ? row({ pic: gold(32), title: `${Math.round(h.gold)} gold` }) : ''}${h.timber ? row({ pic: glyph('timber', 32), title: `${h.timber} timber` }) : ''}${h.crystal ? row({ pic: glyph('crystal', 32), title: `${h.crystal} crystal` }) : ''}${h.things.map((t) => thingRow(hud, t)).join('')}` || `<p class="sk-note">${none}</p>`;

/** Everything that's yours and isn't being used, what it's good for, and where to use it. */
function stores(hud, w) {
  const home = w.scene === 'home', lib = w.building('library')[0], nest = w.building('nursery')[0], worn = w.heroes.filter((h) => h.keepsake);
  const potions = Object.entries(SKY.potions.list).filter(([k]) => w.potions[k]);
  const list = [
    row({ pic: glyph('timber', 32), title: `${w.mats.timber} timber`, sub: 'For bigger shops, buildings and your Hall' }),
    row({ pic: glyph('crystal', 32), title: `${w.mats.crystal} crystal`, sub: 'For the finest work, and polishing keepsakes' }),
    w.keepsakes.length || worn.length ? head('Keepsakes', w.keepsakes.length ? '<small>Tap one to give it to a hero</small>' : '') : '',
    ...w.keepsakes.map((k) => thingRow(hud, { kind: 'keepsake', k }, home ? { act: 'give', id: k } : {})),
    ...worn.map((h) => thingRow(hud, { kind: 'keepsake', k: h.keepsake }, { right: face(h.id, 34), cls: 'dim' })),
    w.books ? head('Books') + thingRow(hud, { kind: 'book' }, { title: `${w.books} ${w.books === 1 ? 'book' : 'books'} to read`, sub: lib ? 'Read them in the Library, for a skill point each' : 'You’ll need a Library to read them in', ...(lib && home ? { act: 'look', id: lib.id } : {}) }) : '',
    w.eggs ? head('Eggs') + thingRow(hud, { kind: 'egg' }, { title: `${w.eggs} ${w.eggs === 1 ? 'egg' : 'eggs'}`, sub: nest ? 'Waiting for a place by the Nursery stove' : 'You’ll need a Nursery to hatch them', ...(nest && home ? { act: 'look', id: nest.id } : {}) }) : '',
    potions.length ? head('Potions', '<small>Use them in a fight, from Magic</small>') : '',
    ...potions.map(([k, p]) => row({ pic: glyph(k, 36), title: esc(p.name), sub: esc(p.text ?? ''), right: `<b>×${w.potions[k]}</b>` })),
    w.trophies.length ? head('Trophies') : '',
    ...w.trophies.map((k) => thingRow(hud, { kind: 'trophy', k })),
  ];
  return list.join('');
}

export function holdPage(hud, w) {
  const out = w.scene === 'isle', now = out ? w.hold : w.lastHaul, tab = hud.page.tab ?? (out ? 'trip' : 'stores');
  const inside = tab === 'stores' && !out ? { gold: w.gold, ...w.mats, things: w.keepsakes.map((k) => ({ kind: 'keepsake', k })) } : now ?? { gold: 0, timber: 0, crystal: 0, things: [] };
  const got = (p, n) => (n ? `<span>${COIN[p]}<b>${Math.round(n)}</b></span>` : '');
  return `<div class="pg-hold"><header class="pg-top"><button type="button" class="sk-round" data-act="closepage" aria-label="Back"><i class="ic back"></i></button><div><h2>The Hold</h2><small>${out ? 'Unloaded when the ship’s home' : 'What’s below decks'}</small></div><i></i></header>
    <div class="pg-hull" style="background-image:url(${paint('hold')})">${piles(hud, inside)}<p>${got('gold', inside.gold)}${got('timber', inside.timber)}${got('crystal', inside.crystal)}</p></div>
    <div class="pg-tray">${tabs([['trip', out ? 'This trip' : 'Last trip', out ? now.things.length : 0], ['stores', 'Your stores', w.keepsakes.length + w.books + w.eggs]], tab)}<div class="pg-scroll">${tab === 'stores' ? stores(hud, w)
      : `${!out && now ? head(`From ${esc(now.name)}`) : ''}${loot(hud, now ?? inside, out ? 'Nothing yet. Beat some foes, open a chest, and see what turns up.' : 'Empty. She’s ready for the next trip.')}`}</div></div></div>`;
}
