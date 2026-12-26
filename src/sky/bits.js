import { SKY } from '../sim/config.js';
import { icon, paint, portrait } from './art.js';

/** Small pieces of Sky Isles' interface, as HTML: everything on a sheet or a page is put together from these. */
export const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const span = (m) => (m < 1 ? 'a moment' : m < 60 ? `${Math.ceil(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}` : `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`);
export const pct = (v) => `${Math.round(v * 100)}%`;
export const COLOUR = { osric: '#c04a39', gwen: '#5b9140', pip: '#6c5a94', amity: '#d8b25c', merrick: '#c98a2c', bjorn: '#a5603a', rowan: '#64804a', caspian: '#3f6fae', vexa: '#5b4a80', nib: '#7f9a48' };

export const img = (src, size = 20, cls = '') => `<img class="${cls}" src="${src}" style="width:${size}px;height:${size}px;object-fit:contain" alt="" draggable="false" />`;
/** A small clay sign, in a line of words or on its own. */
export const glyph = (id, size = 20) => img(icon(id), Math.round(size * 1.15), 'gl');
export const gold = (size = 18) => glyph('coin', size);
export const COIN = { gold: gold(17), timber: glyph('timber', 18), crystal: glyph('crystal', 17) };
/** A cost, as its parts; the ones there isn't enough for stand out. */
export const cost = (w, c) => `<span class="sk-cost">${[['gold', c.gold ?? c.cost], ['timber', c.timber], ['crystal', c.crystal]].filter(([, n]) => n).map(([k, n]) => `<span class="${(k === 'gold' ? w.gold : w.mats[k]) < n ? 'short' : ''}">${COIN[k]}${n}</span>`).join('')}</span>`;
export const pips = (n, of = 3) => `<span class="pips" role="img" aria-label="Level ${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
export const mark = (text = '!') => `<i class="sk-mark">${text}</i>`;
export const bar = (part, c = '') => `<em class="sk-bar ${c}"><u style="width:${pct(Math.max(0, Math.min(1, part)))}"></u></em>`;
export const face = (id, size = 46, cls = '') => `<span class="sk-face ${cls}" style="--guild:${COLOUR[id]};width:${size}px;height:${size}px"><img src="${portrait(id)}" alt="" draggable="false" /></span>`;
export const btn = (act, label, { id = '', cls = '', off = false, title = '' } = {}) => `<button type="button" class="skb ${cls}" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''} ${title ? `aria-label="${esc(title)}"` : ''}>${label}</button>`;
/** A line on a sheet: a picture, a name, a few words, and something at the end. With `act`, all of it can be tapped. */
export const row = ({ pic = '', title, sub = '', right = '', act = '', id = '', cls = '', off = false, below = '', go = true }) => {
  const inside = `${pic}<span class="sk-words"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}${below}</span>${right ? `<span class="sk-right">${right}</span>` : ''}${act && go ? '<i class="sk-go"></i>' : ''}`;
  return act ? `<button type="button" class="sk-row ${cls}" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''}>${inside}</button>` : `<div class="sk-row ${cls}">${inside}</div>`;
};
export const head = (title, right = '') => `<div class="sk-head"><h3>${title}</h3>${right}</div>`;
export const tabs = (list, on) => `<div class="sk-tabs" role="tablist">${list.map(([id, t, n]) => `<button type="button" role="tab" aria-selected="${id === on}" class="${id === on ? 'on' : ''}" data-act="tab" data-id="${id}">${t}${n ? `<q>${n}</q>` : ''}</button>`).join('')}</div>`;
/** A gauge in pieces: this many of that many. */
export const steps = (n, of) => (of > 12 ? bar(n / of) : `<em class="sk-steps" role="img" aria-label="${n} of ${of}">${Array.from({ length: of }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</em>`);
/** A shop's sign, painted. */
export const sign = (id, size = 54) => `<img class="sk-sign" src="${paint(`shop-${id}`)}" style="width:${size}px;height:${size}px" alt="" draggable="false" />`;
/** Gold to be had: a price tag on the end of a line. */
export const purse = (n, more = '') => `<span class="sk-purse">${gold(18)}<b>${n}</b>${more}</span>`;
export const thumb = (atlas, id, size = 50) => `<span class="sk-thumb" style="width:${size}px;height:${size}px"><img src="${atlas.picture(id, 120, 120)}" alt="" draggable="false" /></span>`;
export const skulls = (n) => `<span class="sk-skulls" aria-label="${n} skulls">${n > 5 ? `☠×${n}` : '☠'.repeat(n)}</span>`;
/** What a prize or a find comes to, in signs and numbers. */
export const prize = (p) => ['gold', 'timber', 'crystal'].filter((k) => p[k]).map((k) => `<span class="sk-got">${COIN[k]}+${p[k]}</span>`).join('');
/** A meal's own picture, where it has one. */
export const dish = (id, size = 34) => { const p = { stew: 'game-pot', pie: 'food-pie', honey: 'food-honey', soup: 'food-teapot' }[id]; return p ? img(paint(p), Math.round(size * 1.15), 'gl') : glyph('meal', size); };
/** What each thing to gather is shown as, and called. */
export const FIND = { ore: ['iron', 'ore'], gold: ['gold', 'a seam of gold'], timber: ['logs', 'timber'], crystal: ['crystal', 'crystal'], herbs: ['herbs', 'herbs'], mushrooms: ['bread', 'mushrooms'] };
export const badge = (id, size = 34) => img(paint(`badge-${id}`), size, 'gl');
export const gearColour = ['#8a6a40', '#3d7a2c', '#2f64a0', '#a4431f'];
export const giftText = (k) => SKY.keepsakes[k].text;
/** The isles there are paintings of. */
export const PAINTED = ['goblin', 'crystal', 'frost', 'dragon', 'library', 'wreck', 'crown', 'drift', 'today'];
/** …and of these once they're won, too. */
export const PAINTED_WON = ['goblin', 'frost', 'dragon', 'library', 'wreck', 'crown'];
/** Which picture a place that can be sailed to has. */
export const pictureOf = (isle) => (isle.way ? `way-${isle.way}` : isle.today ? 'today' : isle.drift ? 'drift' : isle.id);
/** An isle's picture for a card: painted, or for the one that isn't, its model. */
export const isleArt = (hud, id, size, won) => `<img class="sk-isle" src="${won && PAINTED_WON.includes(id) ? paint(`chart-won-${id}`) : PAINTED.includes(id) || id.startsWith('way-') ? paint(`chart-${id}`) : hud.art.picture(`tow-${id}`, 160, 160)}" style="width:${size}px;height:${size}px" alt="" draggable="false" />`;
