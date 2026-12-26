import { SKY } from '../sim/config.js';
import { hud as art, icon, portrait } from './art.js';

/** Small pieces of Sky Isles' interface, as HTML: everything on a sheet or a page is put together from these. */
export const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const span = (m) => (m < 1 ? 'a moment' : m < 60 ? `${Math.ceil(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}` : `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`);
export const pct = (v) => `${Math.round(v * 100)}%`;
export const COLOUR = { osric: '#c04a39', gwen: '#5b9140', pip: '#6c5a94', amity: '#d8b25c', merrick: '#c98a2c', bjorn: '#a5603a', rowan: '#64804a', caspian: '#3f6fae', vexa: '#5b4a80', nib: '#7f9a48' };
export const TRICK_ART = { osric: 'sp-call-to-arms', gwen: 'sp-rain-of-arrows', pip: 'sp-reveal', amity: 'sp-sanctuary', merrick: 'sp-lightning', bjorn: 'sp-rage', rowan: 'sp-resurrect', caspian: 'sp-royal-decree', vexa: 'sp-rain-of-arrows', nib: 'sp-bless' };

const svg = (inside, size) => `<svg class="gl" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="#33200f" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inside}</svg>`;
/** Little drawn signs that have no painted icon. */
const GLYPH = {
  timber: '<g fill="#b27c48"><rect x="2" y="13" width="20" height="7" rx="3.5"/><rect x="5" y="5" width="16" height="7" rx="3.5"/></g><circle cx="18.5" cy="16.5" r="2" fill="#e8c48a"/><circle cx="17.5" cy="8.5" r="2" fill="#e8c48a"/>',
  crystal: '<path d="M12 2l6 7-6 13L6 9z" fill="#6fd0ea"/><path d="M6 9h12M12 2v20" fill="none"/>',
  star: '<path d="M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7l-6.2 3.5 1.4-7L2 9.400l7-.8z" fill="#f0bf4a"/>',
  heart: '<path d="M12 21C5 15 2.5 11.5 3 8c.5-4 6-5.5 9-1 3-4.5 8.5-3 9 1 .5 3.5-2 7-9 13z" fill="#e0574a"/>',
  blade: '<path d="M4 20l3-3m-1-4l5 5M8.5 15.500L19 5l1-1-.5 3L9.5 17.5" fill="#dfe5ec"/>',
  cloak: '<path d="M9 3h6l5 17c-5 2-11 2-16 0z" fill="#5b9140"/><path d="M9 3c0 4 6 4 6 0" fill="#e0b04a"/>',
  gem: '<circle cx="12" cy="13" r="7" fill="#c58bff"/><path d="M8 5l4-3 4 3-4 3z" fill="#f0bf4a"/>',
  paw: '<ellipse cx="12" cy="16" rx="5" ry="4.5" fill="#a5603a"/><circle cx="5.5" cy="11" r="2.2" fill="#a5603a"/><circle cx="10" cy="7" r="2.3" fill="#a5603a"/><circle cx="15" cy="7" r="2.3" fill="#a5603a"/><circle cx="19" cy="11" r="2.2" fill="#a5603a"/>',
  book: '<path d="M3 5c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1v14c-3-1.5-6-1.5-9 1-3-2.5-6-2.5-9-1z" fill="#fbf0d2"/><path d="M12 6v14" fill="none"/>',
  up: '<path d="M12 3l8 9h-5v9H9v-9H4z" fill="#7fc05a"/>',
  moon: '<path d="M20 14.500A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.500z" fill="#f7d98a"/>',
  meal: '<path d="M3 11h18c0 6-3.5 9-9 9s-9-3-9-9z" fill="#c98f56"/><path d="M8 8c-1-2 1-2 0-4m4 4c-1-2 1-2 0-4m4 4c-1-2 1-2 0-4" fill="none"/>',
  flask: '<path d="M9 3h6v5l5 10c.8 2-.5 3-2 3H6c-1.5 0-2.8-1-2-3l5-10z" fill="#8dda7a"/><path d="M6.5 14h11" fill="none"/>',
  die: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#fbf0d2"/><g fill="#c0392b" stroke="none"><circle cx="8.5" cy="8.5" r="1.7"/><circle cx="15.5" cy="15.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/></g>',
  egg: '<path d="M12 2c4 0 7 7 7 12a7 7 0 01-14 0c0-5 3-12 7-12z" fill="#a5d8e8"/>',
  sun: '<circle cx="12" cy="12" r="5" fill="#ffd45e"/><path d="M12 1.500v3M12 19.500v3M1.5 12h3M19.5 12h3M4.5 4.500l2 2M17.5 17.500l2 2M4.5 19.500l2-2M17.5 6.500l2-2" fill="none"/>',
  swap: '<path d="M4 8h13l-3-4M20 16H7l3 4" fill="none" stroke-width="2.4"/>',
};
export const glyph = (id, size = 20) => svg(GLYPH[id], size);
export const img = (src, size = 20, cls = '') => `<img class="${cls}" src="${src}" style="width:${size}px;height:${size}px;object-fit:contain" alt="" draggable="false" />`;
export const gold = (size = 18) => img(icon('res-gold'), size);
export const COIN = { gold: gold(17), timber: glyph('timber', 18), crystal: glyph('crystal', 17) };
/** A cost, as its parts; the ones there isn't enough for stand out. */
export const cost = (w, c) => `<span class="sk-cost">${[['gold', c.gold ?? c.cost], ['timber', c.timber], ['crystal', c.crystal]].filter(([, n]) => n).map(([k, n]) => `<span class="${(k === 'gold' ? w.gold : w.mats[k]) < n ? 'short' : ''}">${COIN[k]}${n}</span>`).join('')}</span>`;
export const pips = (n, of = 3) => `<span class="pips" role="img" aria-label="Level ${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
export const mark = (text = '!') => `<i class="sk-mark">${text}</i>`;
export const bar = (part, c = '') => `<em class="sk-bar ${c}"><u style="width:${pct(Math.max(0, Math.min(1, part)))}"></u></em>`;
export const face = (id, size = 46, cls = '') => `<span class="sk-face ${cls}" style="--guild:${COLOUR[id]};width:${size}px;height:${size}px"><img src="${portrait(id)}" alt="" draggable="false" /></span>`;
export const btn = (act, label, { id = '', cls = '', off = false, title = '' } = {}) => `<button type="button" class="skb ${cls}" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''} ${title ? `aria-label="${esc(title)}"` : ''}>${label}</button>`;
/** A line on a sheet: a picture, a name, a few words, and something at the end. With `act`, all of it can be tapped. */
export const row = ({ pic = '', title, sub = '', right = '', act = '', id = '', cls = '', off = false, below = '' }) => {
  const inside = `${pic}<span class="sk-words"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}${below}</span>${right ? `<span class="sk-right">${right}</span>` : ''}${act ? '<b class="sk-go" aria-hidden="true">›</b>' : ''}`;
  return act ? `<button type="button" class="sk-row ${cls}" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''}>${inside}</button>` : `<div class="sk-row ${cls}">${inside}</div>`;
};
export const head = (title, right = '') => `<div class="sk-head"><h3>${title}</h3>${right}</div>`;
export const tabs = (list, on) => `<div class="sk-tabs" role="tablist">${list.map(([id, t, n]) => `<button type="button" role="tab" aria-selected="${id === on}" class="${id === on ? 'on' : ''}" data-act="tab" data-id="${id}">${t}${n ? `<q>${n}</q>` : ''}</button>`).join('')}</div>`;
export const thumb = (atlas, id, size = 50) => `<span class="sk-thumb" style="width:${size}px;height:${size}px"><img src="${atlas.picture(id, 120, 120)}" alt="" draggable="false" /></span>`;
export const roundArt = art('ui-btn-round');
export const skulls = (n) => `<span class="sk-skulls" aria-label="${n} skulls">${n > 5 ? `☠×${n}` : '☠'.repeat(n)}</span>`;
/** What a prize or a find comes to, in signs and numbers. */
export const prize = (p) => ['gold', 'timber', 'crystal'].filter((k) => p[k]).map((k) => `<span class="sk-got">${COIN[k]}+${p[k]}</span>`).join('');
export const gearColour = ['#8a6a40', '#3d7a2c', '#2f64a0', '#a4431f'];
export const giftText = (k) => SKY.keepsakes[k].text;
