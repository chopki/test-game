import { SKY } from '../sim/config.js';
import { errandTime, errandGives, errandRoom, errandsOut, minutesLeft } from '../sim/sky/away.js';
import { CAST, HERO_IDS } from '../sim/sky/cast.js';
import { PIECES, pieceState, toFit } from '../sim/sky/engine.js';
import { forecast } from '../sim/sky/expedition.js';
import { friendsOf } from '../sim/sky/friends.js';
import { bounty, captainOf, daysOff, planOf } from '../sim/sky/raids.js';
import { SKILLS, canLearn, pointsLeft } from '../sim/sky/skills.js';
import { gearTimes, armour, every, knowsTrick, might, trickWait } from '../sim/sky/stats.js';
import { TREASURES, VISITORS } from '../sim/sky/tales.js';
import { KEEPERS, PARTS, SHOPS, gearName, inTills, partCost, callers, priceOf, shortBy, spec, stockMost, tier, tillMost, wants } from '../sim/sky/town.js';
import { finds, stranger } from '../sim/sky/wayside.js';
import { icon, paint } from './art.js';
import { FIND, PAINTED, PAINTED_WON, COIN, badge, dish, pictureOf, COLOUR, bar, btn, cost, esc, face, gearColour, glyph, gold, head, img, mark, pct, pips, row, skulls, span, tabs, isleArt, thumb } from './bits.js';
import { bottle, doing } from './sheets.js';

/** The full-screen pages: the bar where it all begins, a shop opened up like a doll's house, a hero's page in the book, and the sky chart. */
const { sin, cos, min, max, PI } = Math;
const short = (h) => esc((h.name ?? h).replace('Ser ', ''));
const bigOf = (hud, id, h = null) => hud.art.picture(`big-${id}${h && max(h.gear.weapon, h.gear.armour) > 1 ? '-fine' : ''}`, 420, 560);
const top = (title, sub, { back = true, next = false, grand = false } = {}) => `<header class="pg-top">${back ? '<button type="button" class="sk-round" data-act="closepage" aria-label="Back"><i class="ic back"></i></button>' : '<i></i>'}<div><h2 class="${grand ? 'grand' : ''}">${title}</h2><small>${sub}</small></div>${next ? '<button type="button" class="sk-round" data-act="nextpage" aria-label="Next"><i class="ic next"></i></button>' : '<i></i>'}</header>`;
/** A leather tile with a picture on it, a plaque, and what's there. */
const TILE = { osric: 'meal', merrick: 'magic', amity: 'magic', rowan: 'magic' };
const tileArt = (id, pic = '') => `<span class="pg-tile" style="background-image:url(${paint(`slot-${id}`)})">${pic}</span>`;
const gauge = (part, text, cls = '') => `<span class="sk-gauge ${cls}"><u style="width:${pct(max(0, min(1, part)))}"></u><i style="left:${pct(max(0.02, min(0.98, part)))}"></i>${text ? `<b>${text}</b>` : ''}</span>`;

// ---------------------------------------------------------------- the bar: who does the story begin with?
const BAR = { osric: ['Warrior', [5, 1, 2]], gwen: ['Ranger', [2, 5, 4]], merrick: ['Wizard', [1, 4, 1]] };
export function barPage(hud) {
  const on = hud.page.id ?? 'gwen', c = CAST[on], [role, n] = BAR[on];
  hud.art.want('bar');
  hud.art.want('book');
  return `<div class="pg-bar">${top('Who’s buying the drinks?', 'Choose who your story starts with', { back: false })}<div class="pg-room"><img class="pg-back" src="${hud.art.picture('bar-room', 1330, 800)}" alt="" />
    
    <div class="pg-three">${Object.keys(BAR).map((id) => `<button type="button" class="${id === on ? 'on' : ''}" data-act="pick" data-id="${id}"><img src="${bigOf(hud, id)}" alt="" draggable="false" /><span><b>${CAST[id].name}</b><small>${BAR[id][0]}</small></span></button>`).join('')}</div></div>
    <div class="pg-tray"><h3>${c.name}, the ${role.toLowerCase()}</h3><p class="sk-says">“${esc(c.bar)}”</p>
      <div class="pg-nums">${['Toughness', 'Reach', 'Speed'].map((t, i) => `<span>${t}${pips(n[i], 5)}</span>`).join('')}</div>
      <p><b>Plays like:</b> ${esc(c.plays)}</p>${btn('begin-with', `Start with ${c.name}`, { id: on, cls: 'wax wide big' })}${SKY.testing.on ? btn('tryhunt', 'Try the Long Hunt', { cls: 'wide' }) : ''}<div class="pg-two">${SKY.testing.on ? btn('trial', 'Try a battle', { cls: 'wide' }) : ''}${btn('opentour', 'Take the tour', { cls: 'wide' })}</div></div></div>`;
}

// ---------------------------------------------------------------- the engine under the tavern
/** The old city, in brown ink, out of the isles it became. */
const oldCity = () => `<div class="eng-old">${[['chart-won-crown', 50, 22, 34], ['chart-won-library', 24, 34, 32], ['chart-won-dragon', 76, 34, 32], ['chart-won-wreck', 12, 58, 30], ['chart-won-frost', 88, 58, 30], ['chart-home', 50, 54, 46], ['chart-won-goblin', 30, 76, 32], ['chart-crystal', 70, 76, 32]].map(([id, x, y, s]) => `<img src="${paint(id)}" alt="" style="left:${x}%;top:${y}%;width:${s}%" />`).join('')}</div>`;
export function enginePage(hud, w) {
  const n = w.fitted.length, waits = toFit(w), on = PIECES.find((p) => p.id === hud.page.piece) ?? waits[0] ?? PIECES.find((p) => p.id === w.fitted.at(-1)) ?? PIECES[0], state = pieceState(w, on.id), shut = !n && !waits.length;
  const at = PIECES.map((_, i) => { const a = (i / PIECES.length) * PI * 2 - PI / 2; return [50 + 37 * cos(a), 50 + 37 * sin(a)]; });
  const pipes = `<svg viewBox="0 0 100 100" aria-hidden="true">${at.map(([x, y], i) => { const lit = w.fitted.includes(PIECES[i].id); return `<path d="M50 50L${x} ${y}" class="eng-pipe" /><path d="M50 50L${x} ${y}" class="eng-shine ${lit ? 'lit' : ''}" />`; }).join('')}<circle cx="50" cy="50" r="37" class="eng-pipe" /><circle cx="50" cy="50" r="37" class="eng-shine" /></svg>`;
  const gap = (p, i) => { const s = pieceState(w, p.id), can = s === 'here' && p.memory; return `<button type="button" class="eng-gap ${s} ${can ? 'can' : ''} ${p === on && !shut ? 'on' : ''}" style="left:${at[i][0]}%;top:${at[i][1]}%" data-act="piece" data-id="${p.id}" aria-label="${s === 'missing' ? 'An empty gap' : esc(p.name)}">${s === 'missing' || !p.pic ? `<b>${s === 'missing' ? '?' : '…'}</b>` : `<img src="${paint(p.pic)}" alt="" draggable="false" />`}</button>`; };
  const m = on.memory, told = state === 'fitted' && m;
  const says = told ? m.says.filter(([id]) => w.hero(id)).map(([id, text]) => `<div class="eng-say">${face(id, 44)}<p><b>${short(CAST[id])}</b>${esc(text)}</p></div>`).join('') : '';
  const words = shut ? `<h3>The cellar door</h3><p>It’s locked, it’s warm, and it’s humming. There’s a hole in the middle where something round ought to go, with teeth.</p><p class="sk-note">Osric says that it’s the pipes. It’s always the pipes.</p>`
    : told ? `<h3>${esc(m.title)}</h3>${m.old ? oldCity() : ''}${m.plate ? `<div class="eng-plate">${m.plate.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}${says}<p><b>${esc(on.gives)}</b></p>${on.id === 'crystal' ? btn('outside', 'Go and look', { cls: 'wax wide' }) : ''}`
      : state === 'here' ? `<h3>${esc(on.name)}</h3><p>${esc(on.was)}</p>${m ? btn('fit', 'Fit it', { id: on.id, cls: 'wax wide big' }) : '<p class="sk-note">It’s been put somewhere safe. This part of the story isn’t written yet.</p>'}`
        : '<h3>A gap</h3><p>Something’s missing here. Somebody out there has it, and very likely has no idea what it is.</p>';
  return `<div class="pg-engine ${shut ? 'shut' : ''}">${top(shut ? 'The cellar' : 'The engine room', shut ? 'Something down here is humming' : `${n} of ${PIECES.length} pieces`)}
    <div class="eng-room"><i class="eng-back" style="background-image:url(${hud.art.base}bt-hall.webp)"></i><div class="eng-ring">${pipes}<div class="eng-heart ${n ? 'on' : ''}" style="--turn:${max(4, 26 - n * 5)}s"><img src="${paint('badge-cog')}" alt="" draggable="false" /></div>${shut ? '' : PIECES.map(gap).join('')}</div></div>
    <div class="pg-tray"><div class="pg-scroll">${words}</div></div></div>`;
}

// ---------------------------------------------------------------- a shop, opened up
export function shopPage(hud, w) {
  const b = w.building(hud.page.id)[0];
  if (!b) return null;
  const s = b.shop, on = hud.page.part ?? 'works', best = spec(b);
  const canBetter = (p) => { const c = partCost(b, p); return c && c.need <= w.hall.level && w.canPay(c); };
  // In the room, a pin on each part: its level, or a ! if it could be better. Its name shows on the one that's chosen.
  const label = (p) => {
    const l = s.parts[p], name = PARTS[p][b.type];
    return `<button type="button" class="pg-part ${p === on ? 'sel' : ''} ${l ? '' : 'none'} ${canBetter(p) ? 'can' : ''}" data-act="part" data-id="${p}" aria-label="${esc(name)}${l ? `, level ${l}` : ', not built yet'}"><i>${l || '+'}</i>${p === on ? `<b>${name}</b>` : ''}</button>`;
  };
  // Under it, all its furniture in a row.
  const pieces = `<div class="pg-pieces">${SKY.shops.parts.map((p) => `<button type="button" class="${p === on ? 'on' : ''} ${s.parts[p] ? '' : 'none'}" data-act="part" data-id="${p}">${canBetter(p) ? mark() : ''}<img src="${hud.art.picture(`part-${b.type}-${p}`, 120, 104)}" alt="" draggable="false" /><b>${PARTS[p][b.type]}</b>${s.parts[p] ? pips(s.parts[p]) : '<small>New</small>'}</button>`).join('')}</div>`;
  const tab = hud.page.tab ?? 'part';
  return `<div class="pg-shop">${top(esc(b.def.name), best ? `Speciality: ${esc(best.name.toLowerCase())}` : s.parts.works > 1 ? 'Growing nicely' : 'Just opened', { next: w.buildings.filter((q) => q.shop).length > 1 })}
    <div class="pg-house" id="pg-house"><canvas id="pg-canvas"></canvas>${SKY.shops.parts.map(label).join('')}</div>
    <div class="pg-till"><button type="button" data-act="till" data-id="${b.id}" ${s.till >= 1 ? '' : 'disabled'}>${gold(24)}<span><b>Till ${Math.floor(s.till)} of ${tillMost(w, b)}</b>${bar(s.till / tillMost(w, b))}</span></button><span>${s.stock} of ${stockMost(b)} in stock<br /><b>${gold(15)} ${priceOf(w, b).toFixed(0)} each</b></span></div>
    <div class="pg-tray">${tabs([['part', 'Upgrade'], ['goods', { forge: 'Gear', kitchen: 'Meals', curio: 'Keepsakes', apothecary: 'Potions' }[b.type]], ['counter', 'Counter']], tab)}<div class="pg-scroll">${tab === 'goods' ? GOODS[b.type](hud, w, b) : tab === 'counter' ? counterTab(hud, w, b) : pieces + partTab(w, b, on)}</div></div></div>`;
}
function partTab(w, b, p) {
  const l = b.shop.parts[p], c = partCost(b, p), S = SKY.shops, name = PARTS[p][b.type];
  const now = { works: (n) => (n ? `Makes ${SKY.gear.names[n]} goods, ${S.make[n - 1]} each trip` : ''), counter: (n) => `The till holds ${Math.round(S.till[n] * S.dearer[b.type])}`, window: (n) => (n ? `${pct(S.draw[n])} more visitors` : 'Nothing to see from the path'), bench: (n) => (n ? `Everything made here is ${pct(S.bench * n)} better` : 'Not built yet'), store: (n) => `Room for ${S.stock[n]} goods`, sign: (n) => (n ? `+${S.renown[n]} renown` : 'Nobody knows you’re here') }[p];
  return `<div class="pg-about"><h3>${name} ${pips(l)}</h3><p>${esc(PARTS[p].text)}. <b>${now(l)}.</b></p>${c ? `<p>${glyph('up', 16)} ${now(l + 1)}.</p>${btn('improve', `${l ? 'Upgrade' : 'Build it'} ${cost(w, c)}`, { id: `${b.id}/${p}`, cls: 'wax wide', off: c.need > w.hall.level || !w.canPay(c) })}${c.need > w.hall.level ? `<p class="sk-note">Needs a ${SKY.hall[c.need - 1].name}.</p>` : ''}` : '<p class="sk-note">As good as it gets.</p>'}</div>`;
}
function counterTab(hud, w, b) {
  const s = b.shop, list = SKY.shops.specs[b.type];
  return `${head('Who’s minding it?')}<div class="sk-chips">${w.heroes.map((h) => `<button type="button" class="sk-chip ${s.keeper === h.id ? 'on' : ''}" data-act="keeper" data-id="${b.id}/${s.keeper === h.id ? '' : h.id}" ${h.at === 'home' ? '' : 'disabled'}>${face(h.id, 48)}<b>${short(h)}</b></button>`).join('')}</div>
    <p class="sk-note">${s.keeper ? esc(KEEPERS[s.keeper].text) : 'Somebody behind the counter sells more. They can’t go sailing while they’re there.'}</p>
    ${head('What it’s best at')}${s.parts.works >= 3 ? `<div class="sk-list2">${list.map((q) => `<button type="button" class="${s.spec === q.id ? 'on' : ''}" data-act="spec" data-id="${b.id}/${q.id}" ${s.spec && s.spec !== q.id && w.gold < SKY.shops.respec ? 'disabled' : ''}><b>${esc(q.name)}</b><small>${esc(q.text)}${s.spec && s.spec !== q.id ? `. ${SKY.shops.respec}g to change` : ''}</small></button>`).join('')}</div>` : `<p class="sk-note">Once the ${PARTS.works[b.type].toLowerCase()} is at level three, choose: ${list.map((q) => esc(q.name.toLowerCase())).join(', or ')}.</p>`}`;
}
const GOODS = {
  forge: (hud, w) => `<p class="sk-note">Heroes buy their own, of an evening, from their wages. You can always lend a hand.</p>${w.heroes.map((h) => {
    const it = wants(w, h), lack = it ? shortBy(w, h) : 0;
    return row({ pic: face(h.id, 46), title: short(h), sub: !it ? 'Has the best there is' : `Wants a ${gearName(h.id, it.what, it.grade)}${it.can ? '' : '. Your forge isn’t up to it yet'}`, right: it?.can ? btn('chip', lack ? `Chip in ${COIN.gold}${lack}` : 'Tell them to', { id: h.id, cls: 'small', off: w.gold < lack || h.at !== 'home' }) : '', below: it ? bar(h.purse / it.cost) : '' });
  }).join('')}`,
  kitchen: (hud, w, b) => `${w.meal ? `<p class="sk-note">On the table: <b>${esc(SKY.meals.list[w.meal.id].name)}</b>, for ${w.meal.trips} more ${w.meal.trips === 1 ? 'trip' : 'trips'}.</p>` : '<p class="sk-note">A meal does the whole party good for a few trips.</p>'}${Object.entries(SKY.meals.list).map(([k, m]) => (w.recipes.includes(k) ? row({ pic: dish(k), title: esc(m.name), sub: esc(m.text), right: btn('cook', `Cook ${COIN.gold}${m.cost}`, { id: k, cls: 'small', off: w.gold < m.cost }) }) : row({ pic: glyph('meal', 34), title: 'Something new', sub: `Needs ${esc(m.from)}`, cls: 'dim' }))).join('')}${b.shop.parts.bench ? '' : ''}`,
  curio: (hud, w) => {
    const all = [...w.keepsakes, ...w.heroes.map((h) => h.keepsake).filter(Boolean)];
    return `${w.curio.some((q) => !q.sold) ? `${head('In the window today')}${w.curio.map((q, i) => (q.sold ? '' : row({ pic: glyph('gem', 32), title: esc(SKY.keepsakes[q.k].name), sub: esc(SKY.keepsakes[q.k].text), right: btn('curio', `${COIN.gold}${q.cost}`, { id: i, cls: 'small', off: w.gold < q.cost }) }))).join('')}` : '<p class="sk-note">Nothing new in the window till tomorrow.</p>'}
      ${head('Polish a keepsake', '<small>It works half as well again</small>')}${all.map((k) => { const c = w.polishCost(k), n = w.polished[k] ?? 0, h = w.heroes.find((q) => q.keepsake === k); return row({ pic: glyph('gem', 32), title: `${esc(SKY.keepsakes[k].name)} ${pips(n, 2)}`, sub: `${esc(SKY.keepsakes[k].text)}${h ? `. ${short(h)} has it` : ''}`, right: c ? btn('polish', cost(w, c), { id: k, cls: 'small', off: !w.canPay(c) || w.level('curio') < c.works }) : '' }); }).join('') || '<p class="sk-note">No keepsakes yet.</p>'}`;
  },
  apothecary: (hud, w) => `<p class="sk-note">Take them out and use them yourself, in a fight. You can carry ${w.potionsMost} of each.</p>${Object.entries(SKY.potions.list).map(([k, p]) => { const n = w.potions[k] ?? 0, ok = w.level('apothecary') >= p.works; return row({ pic: bottle(k, 36), title: `${esc(p.name)} <small>${n}/${w.potionsMost}</small>`, sub: ok ? esc(p.text) : `Needs a level ${p.works} cauldron`, cls: ok ? '' : 'dim', right: ok ? btn('brew', `Brew ${COIN.gold}${w.potionCost(k)}`, { id: k, cls: 'small', off: n >= w.potionsMost || w.gold < w.potionCost(k) }) : '' }); }).join('')}`,
};

/** Draw the inside of the shop, and put the labels where its parts are. */
export function drawShop(hud, w, t) {
  const box = document.getElementById('pg-house'), c = document.getElementById('pg-canvas'), b = w.building(hud.page.id)[0];
  if (!box || !c || !b) return;
  const W = box.clientWidth, H = box.clientHeight, d = min(2, window.devicePixelRatio || 1), { parts } = b.shop;
  if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) Object.assign(c, { width: Math.round(W * d), height: Math.round(H * d) });
  const g = c.getContext('2d'), shape = hud.art.sprites[`room-${b.type}-${roomOf(parts)}`], k = min(W / 6.1, (H - 10) / (shape[4] / shape[7] + 0.7)), ox = W / 2, oy = H - max(0.95 * k, 34);
  g.setTransform(d, 0, 0, d, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6fb0c4');
  sky.addColorStop(1, '#d9e6d0');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#a9bf5c';
  g.beginPath();
  g.ellipse(W / 2, oy + 0.2 * k, W, 0.62 * k, 0, PI, PI * 2);
  g.fill();
  g.fillRect(0, oy + 0.18 * k, W, H);
  g.fillStyle = '#cbb48a';
  for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(((i * 0.618) % 1) * W, oy + (0.42 + ((i * 0.37) % 0.42)) * k, 0.13 * k, 0.05 * k, 0, 0, PI * 2); g.fill(); }
  const { art } = hud;
  const put = (id, dx = 0, dy = 0, size = 1, flip = false) => {
    if (!art.has(id)) return;
    const [page, x, y, sw, sh, ax, ay, ppu] = art.sprites[id], q = (k / ppu) * size;
    g.save();
    g.translate(ox + dx * k, oy - dy * k);
    if (flip) g.scale(-1, 1);
    g.drawImage(art.day[page], x, y, sw, sh, -ax * q, -ay * q, sw * q, sh * q);
    g.restore();
  };
  const who = (id, x, y, pose = 'idle', flip = false, size = 1) => put(`${id}-front-${pose}`, x, y, size, flip);
  const beat = Math.floor(t * 1.6) % 2, n = roomOf(parts), room = art.rooms[`${b.type}-${n}`], base = -0.3;
  const spot = (i) => [room[i][0], room[i][1] + base];
  put(`room-${b.type}-${n}`, 0, base);
  // Whoever's in: a friend at the works, and the keeper by the counter.
  const home = w.heroes.filter((h) => h.at === 'home' && h.id !== b.shop.keeper), day = w.day + b.type.length, host = home.length ? home[day % home.length] : null;
  if (host) who(host.id, ...spot('host'), b.type === 'forge' ? (beat ? 'hit1' : 'hit2') : beat && Math.floor(t / 3) % 3 === 0 ? 'cheer' : 'idle', room.host[0] > 0.3);
  if (b.shop.keeper) who(b.shop.keeper, ...spot('keeper'), Math.floor(t) % 5 === 0 ? 'cheer' : 'idle', room.keeper[0] > 0.6);
  // Out in front: the sign on one side and the window on the other, and people coming to look.
  if (parts.sign) put(`part-${b.type}-sign`, -2.35, -0.25, 0.85 + 0.12 * parts.sign);
  if (parts.window) put(`part-${b.type}-window`, 2.3, -0.3, 0.82 + 0.12 * parts.window);
  const kinds = callers(w), crowd = min(3, 1 + parts.window);
  for (let i = 0; i < crowd; i++) {
    const p = ((t * 0.06 + i / crowd) % 1), look = VISITORS[kinds[(day + i) % kinds.length]].looks;
    // In from the right, a look round, and out again.
    const stop = 0.75 + i * 0.55, x = p < 0.3 ? 3.9 - (p / 0.3) * (3.9 - stop) : p < 0.72 ? stop : stop + ((p - 0.72) / 0.28) * (3.9 - stop), going = p >= 0.3 && p < 0.72;
    put(`${look}-${going ? 'back' : 'front'}`, x, -0.52 + (going ? 0 : 0.05 * Math.abs(sin(t * 9 + i))), 1, p < 0.3);
  }
  for (const el of box.querySelectorAll('.pg-part')) {
    const w2 = el.offsetWidth / 2, x = ox + (room[el.dataset.id]?.[0] ?? OUTSIDE[el.dataset.id][0]) * k, y = oy - (room[el.dataset.id] ? room[el.dataset.id][1] + base : OUTSIDE[el.dataset.id][1]) * k;
    el.style.left = `${min(W - w2 - 4, max(w2 + 4, x))}px`;
    el.style.top = `${max(36, min(H - 20, y))}px`;
  }
}
/** Where the labels go of what's out in front (the rest are in the sheet: art.rooms). */
const OUTSIDE = { sign: [-2.35, 0.35], window: [2.3, 0.35] };
/** Which of the three rooms a shop has: a bigger one once there's something in it, and the grandest when it's nearly all there. */
const roomOf = (parts) => { const n = Object.values(parts).reduce((q, l) => q + l, 0); return n >= 11 ? 3 : n >= 5 ? 2 : 1; };

// ---------------------------------------------------------------- a hero's page in the book
export function bookPage(hud, w) {
  const h = w.hero(hud.page.id);
  if (!h) return null;
  hud.art.want('book');
  const c = CAST[h.id], tab = hud.page.tab ?? 'story', G = SKY.growth, next = G.xp[h.level - 1], prev = G.xp[h.level - 2] ?? 0, pts = pointsLeft(h), k = SKY.keepsakes[h.keepsake], T = TREASURES[h.id];
  const slot = (cls, tile, name, sub, colour = '') => `<button type="button" class="pg-slot ${cls}" data-act="tab" data-id="gear">${tile}<b>${name}</b><i style="${colour ? `color:${colour}` : ''}">${sub}</i></button>`;
  const owns = (what) => [h.gear[what] ? SKY.gear.names[h.gear[what]] : 'Their own', h.gear[what] ? gearColour[h.gear[what]] : ''];
  const stat = (n, v) => `<span>${n} <b>${v}</b></span>`;
  return `<div class="pg-book" style="--guild:${COLOUR[h.id]}">${top(short(h), `${c.role} • Level ${h.level} • ${esc(doing(w, h))}`, { next: w.heroes.length > 1, grand: true })}
    <div class="pg-figure"><img src="${bigOf(hud, h.id, h)}" alt="" draggable="false" />
      ${slot('s1', h.id === 'gwen' ? tileArt('bow') : tileArt('blank', glyph(TILE[h.id] ?? 'blade', 40)), 'Weapon', ...owns('weapon'))}${slot('s2', tileArt('armour'), 'Armour', ...owns('armour'))}
      ${slot('s3', k ? tileArt('blank', glyph('gem', 40)) : tileArt('keepsake'), 'Keepsake', k ? esc(k.name) : 'None')}
      ${h.treasure === 2 ? slot('s4', tileArt('blank', glyph('star', 40)), 'Treasure', esc(T.name), '#a4431f') : slot('s4', h.pet ? tileArt('blank', `<img src="${hud.art.picture(`pet-${h.pet}`, 90, 80)}" alt="" />`) : tileArt('company'), 'Company', h.pet ? SKY.pets[h.pet].name : 'Nobody yet')}
      ${w.open('gear') ? `<span class="pg-purse">${glyph('sack', 34)}<b>${Math.floor(h.purse)}</b> in purse</span>` : ''}</div>
    ${tabs([['story', 'Story'], ['skills', 'Skills', pts > 0 && h.skills.some((_, i) => canLearn(h, i)) ? pts : 0], ['gear', 'Gear'], ['friends', 'Friends']], tab)}
    <div class="pg-panel"><div class="pg-scroll">${tab === 'story' ? `<div class="sk-stat"><b>${next ? 'Next level' : 'As good as they get'}</b>${gauge(next ? (h.xp - prev) / (next - prev) : 1, next ? `${Math.floor(h.xp - prev)} / ${next - prev}` : '')}</div>${storyTab(hud, w, h, c, T)}` : tab === 'skills' ? skillsTab(hud, w, h, pts) : tab === 'gear' ? gearTab(hud, w, h) : friendsTab(hud, w, h)}</div>
      <p class="pg-stats">${stat('Health', `${Math.ceil(h.hp)}/${h.maxHp}`)}${stat('Might', Math.round(might(w, h)))}${stat('Attack', `${every(w, h).toFixed(1)}s`)}${stat('Armour', pct(armour(w, h)))}</p></div></div>`;
}
function storyTab(hud, w, h, c, T) {
  const line = (pic, title, text, dim, below = '') => `<div class="pg-line ${dim ? 'dim' : ''}">${pic}<p><b>${esc(title)}</b>${esc(text)}${below}</p></div>`, art = (id) => `<img src="${paint(id)}" alt="" />`;
  const home = h.at === 'home' && w.scene === 'home' && w.phase === 'day' && w.ship.state === 'berth';
  if (hud.page.errands) {
    const full = errandsOut(w).length >= errandRoom(w);
    return `${head(`Send ${short(h)} on an errand`, btn('noerrand', 'Back', { cls: 'small' }))}<p class="sk-note">${full ? 'Everyone who can be spared is out already.' : 'Errands run on the real clock, whether the game’s open or not.'}</p>${Object.entries(SKY.errands).map(([k, d]) => { const g = errandGives(w, h, k); return row({ pic: `<b class="sk-time">${span(errandTime(w, k))}</b>`, title: `${esc(d.name)}${g.loved ? ` ${glyph('heart', 16)}` : ''}`, sub: `${g.gold} gold, ${g.xp} xp${g.timber ? `, ${g.timber} timber` : ''}${g.crystal ? `, ${g.crystal} crystal` : ''}${g.keepsake ? g.keepsake >= 1 ? ', and a keepsake' : `, ${pct(g.keepsake)} chance of a keepsake` : ''}${g.loved ? '. A favourite: half as much again' : ''}`, act: 'errand', id: k, off: full, cls: 'card' }); }).join('')}`;
  }
  return `<p class="sk-bio">${esc(c.bio)}</p>
    ${line(art('trait'), c.trait[0], c.trait[1])}
    ${line(h.id === 'gwen' ? art('trick') : `<img class="tan" src="${icon('magic')}" alt="" />`, `Trick: ${c.trick[0]}`, knowsTrick(h) ? `${c.trick[1]} Every ${Math.round(trickWait(w, h))} seconds.` : `${c.trick[1]} Learnt at level ${SKY.growth.ability}.`, !knowsTrick(h))}
    ${h.treasure === 2 ? line(art('star'), T.name, T.found) : w.open('treasures') && h.level >= 5 ? line(art('aim'), 'Something they’re looking for', T.quest, false, `<span class="pg-count">${Math.floor(h.done[T.what] ?? 0)} / ${T.n} ${gauge((h.done[T.what] ?? 0) / T.n, '', 'thin')}</span>`) : line(art('aim'), 'Something they’re looking for', 'They’ll tell you, once they know you better (level 5).', true)}
    <div class="sk-two">${home && w.open('errands') ? btn('errands', 'Send on an errand', { cls: 'wax' }) : h.errand ? `<p class="sk-note">Back in ${span(minutesLeft(w, h))}.</p>` : ''}${['home', 'isle'].includes(h.at) ? btn('find', 'Find them', { id: h.id }) : ''}</div>`;
}
function skillsTab(hud, w, h, pts) {
  const P = SKILLS[h.id], at = hud.page.node ?? null, [a, b] = at ? at.split('/').map(Number) : [];
  const s = at ? P[a].skills[b] : null, got = at && h.skills[a] > b, nextOne = at && h.skills[a] === b;
  return `<div class="pg-paths">${P.map((p, i) => `<div><h4>${esc(p.name)}</h4>${p.skills.map((q, j) => `<button type="button" class="pg-node ${h.skills[i] > j ? 'got' : h.skills[i] === j && canLearn(h, i) ? 'next' : 'shut'} ${at === `${i}/${j}` ? 'sel' : ''}" data-act="node" data-id="${i}/${j}"><i>${h.skills[i] > j ? '✓' : SKY.skillCost[j]}</i><span>${esc(q.title)}</span></button>`).join('')}</div>`).join('')}</div>
    <div class="sk-card pg-skill">${s ? `<h4>${esc(s.title)}</h4><small>${esc(s.text)}.</small>${got ? '' : btn('learn', nextOne ? `Learn it: ${SKY.skillCost[b]} ${SKY.skillCost[b] > 1 ? 'points' : 'point'}` : 'Learn the one above first', { id: `${h.id}/${a}`, cls: 'wax wide', off: !nextOne || !canLearn(h, a) })}` : `<h4>${pts} ${pts === 1 ? 'point' : 'points'} to spend</h4><small>${P.map((p) => `<b>${esc(p.name)}</b>: ${esc(p.about.charAt(0).toLowerCase() + p.about.slice(1))}`).join('. ')}.</small>`}</div>
    <div class="sk-two"><p class="sk-note">${s ? `${pts} ${pts === 1 ? 'point' : 'points'} left` : 'One with each level up to 10, and one for each book they read.'}</p>${h.skills.some(Boolean) ? btn('unlearn', 'Start again, free', { id: h.id, cls: 'small', off: w.scene !== 'home' }) : ''}</div>`;
}
function gearTab(hud, w, h) {
  const it = wants(w, h), lack = it ? shortBy(w, h) : 0, G = SKY.gear, t = gearTimes(w, h), home = w.scene === 'home';
  const has = (what) => { const n = h.gear[what]; return row({ pic: glyph(what === 'weapon' ? { gwen: 'bow', amity: 'magic', merrick: 'magic', rowan: 'magic' }[h.id] ?? 'blade' : ['gwen', 'pip', 'amity', 'merrick', 'rowan'].includes(h.id) ? 'cloak' : 'arms', 34), title: `<span style="color:${gearColour[n]}">${gearName(h.id, what, n).replace(/^./, (q) => q.toUpperCase())}</span>`, sub: n ? (what === 'weapon' ? `+${pct(G.weapon[n] * t)} might` : `${pct(G.armour[n] * t)} less harm, +${pct(G.health[n] * t)} health`) : 'What they came with', right: pips(n) }); };
  const k = h.keepsake, spare = w.keepsakes;
  return `${has('weapon')}${has('armour')}
    ${it ? row({ pic: gold(30), title: `Saving for a ${gearName(h.id, it.what, it.grade)}`, below: bar(h.purse / it.cost), sub: it.can ? `${Math.floor(h.purse)} of ${it.cost}` : `${it.cost} gold, once your Smithy can make one`, right: it.can ? btn('chip', lack ? `Chip in ${COIN.gold}${lack}` : 'Tell them to', { id: h.id, cls: 'small', off: w.gold < lack || h.at !== 'home' }) : '', cls: 'card' }) : w.level('forge') ? '' : '<p class="sk-note">With a Smithy in town they’ll buy better, out of their wages.</p>'}
    ${head('Keepsake', k ? btn('carry', 'Put it back', { id: `${h.id}/`, cls: 'small', off: !home }) : '')}${k ? row({ pic: glyph('gem', 32), title: `${esc(SKY.keepsakes[k].name)} ${pips(w.polished[k] ?? 0, 2)}`, sub: esc(SKY.keepsakes[k].text) }) : ''}
    ${spare.map((q) => row({ pic: glyph('gem', 28), title: esc(SKY.keepsakes[q].name), sub: esc(SKY.keepsakes[q].text), act: home ? 'carry' : '', id: `${h.id}/${q}` })).join('') || (k ? '' : '<p class="sk-note">Nothing spare. Look in chests, and send someone to hunt for relics.</p>')}
    ${w.pets.length ? `${head('Company')}${w.pets.map((p) => { const o = w.heroes.find((q) => q.pet === p); return row({ pic: thumb(hud.art, `pet-${p}`, 44), title: SKY.pets[p].name, sub: `${esc(SKY.pets[p].text)}${o && o !== h ? `. Lives with ${short(o)}` : ''}`, act: 'pet', id: `${h.id}/${o === h ? '' : p}`, cls: o === h ? 'card' : '' }); }).join('')}` : ''}`;
}
function friendsTab(hud, w, h) {
  const hearts = (n) => `<span class="pg-hearts">${[0, 1, 2].map((i) => `<i class="${i < n ? '' : 'off'}">${glyph('heart', 18)}</i>`).join('')}</span>`;
  return `<p class="sk-note">They grow closer by travelling together, and sitting up of an evening. Side by side, friends hit harder.</p>${friendsOf(w, h.id).map((f) => {
    const step = SKY.bonds.steps[f.level], d = f.pair.duet;
    return f.known ? `<div class="sk-card">${row({ pic: face(f.id, 46), title: `${short(CAST[f.id])} ${hearts(f.level)}`, sub: f.level < 3 ? (f.level ? `+${pct(SKY.bonds.might[f.level])} might together` : 'Getting to know each other') : `<b>${esc(d.name)}</b>: ${esc(d.text.charAt(0).toLowerCase() + d.text.slice(1))}`, below: f.level < 3 ? bar(f.points / step) : '' })}${f.level ? `<div class="sk-list2 thin">${f.pair.scenes.slice(0, f.level).map(([t], i) => `<button type="button" data-act="scene" data-id="${f.pair.pair.join('+')}/${i}"><b>${esc(t)}</b></button>`).join('')}</div>` : ''}</div>` : row({ pic: `<span class="sk-face sk-who" style="width:46px;height:46px"></span>`, title: 'Somebody they’ve yet to meet', cls: 'dim' });
  }).join('')}`;
}

// ---------------------------------------------------------------- the sky chart
const loaded = {};
const painting = (id) => (loaded[id] ??= Object.assign(new Image(), { src: paint(id) }));
export function chartPage(hud, w) {
  const id = hud.page.id ?? (w.raid ? 'raid' : w.sight(w.ship.dest)?.id ?? w.sights[0]?.id), isle = w.isles.find((i) => i.id === id) ?? w.sight(id);
  hud.page.id = id;
  let about;
  if (id === 'raid' && w.raid) {
    const c = captainOf(w.raid), p = planOf(w.raid), n = daysOff(w), hero = w.raid.who === 'corsair';
    about = `<div class="sk-top3">${thumb(hud.art, hero ? 'vexa-front-idle' : c.face, 70)}<div><h3>${esc(c.name)}</h3><p>${esc(p.title)}. ${n ? `${n} ${n === 1 ? 'day' : 'days'} off.` : 'Here!'}</p></div></div><p class="sk-note">${esc(p.text)}</p>${btn('prepare', `${n ? 'Go out and meet them now' : 'Face them'} ${COIN.gold}${bounty(w)}`, { cls: 'wax wide', off: w.phase !== 'day' || w.ship.state !== 'berth' })}<p class="sk-note">${n ? 'Going to meet them early earns a bit more. It takes up one of the day’s trips.' : ''}</p>`;
  } else if (!isle) about = '<p class="sk-note">Nothing in reach just now.</p>';
  else if (isle.state === 'home') about = `<div class="sk-top3">${isleArt(hud, isle.id, 74, true)}<div><h3>${esc(isle.def.mark.name)}</h3><p>${esc(isle.def.mark.what)}. It’s ours.</p></div></div>${btn('mark', 'Go and see', { id: isle.id, cls: 'wide' })}`;
  else {
    const near = Boolean(w.sight(isle.id)), f = SKY.weather[forecast(w, isle)], see = w.level('watch'), d = isle.def, haul = Object.entries(d.haul ?? {}).map(([k, n]) => `${COIN[k]}${n}`).join(' ');
    about = near ? `<div class="sk-top3">${isleArt(hud, pictureOf(isle), 74)}<div><h3>${esc(d.name)} <span class="sk-hard">${skulls(d.skulls)}</span></h3><p>${isle.way ? esc(d.text) : isle.today ? `The same for everybody, today only. Best score: ${w.today.best || 'none yet'}${w.today.won ? '' : `. First win: ${COIN.gold}${SKY.today.prize.gold} ${COIN.timber}${SKY.today.prize.timber} ${COIN.crystal}${SKY.today.prize.crystal}`}` : d.fair ? 'Nobody fights at a fair. There’s a prize in the big tent.' : isle.drift ? 'Somewhere new every time.' : esc(w.goal?.id === isle.id ? w.goal.why : `Win it, and it’s ours: ${d.mark.what.toLowerCase()}.`)}</p></div></div>
      ${isle.way ? `<p class="sk-finds">${finds(isle.way).map(([k, n]) => `<span>${badge(FIND[k][0], 36)}${n > 1 ? `×${n}` : ''}</span>`).join('')}<small>${stranger(w, isle.way) ? 'Somebody lives there you haven’t met.' : 'An old friend lives there.'} Gone tomorrow.</small></p>` : ''}
      <p class="sk-note" ${isle.way ? 'hidden' : ''}>${see && !isle.way ? `<b>${f.name}.</b> ${f.text} ` : ''}${see && !d.fair && !isle.way ? `Its lord: ${esc(SKY.foes[d.lord[0]].name)}. ` : ''}${see > 1 && !d.fair && !isle.way ? `On the way: ${d.path.length} camps, ${d.sides.map((q) => ({ hero: 'someone lost', chest: 'a chest', shrine: 'a spring', choice: 'something odd', book: 'a book' })[q]).join(', ')}.` : ''} ${haul ? `Good for ${haul}` : ''}</p>
      ${btn('course', w.ship.dest === isle.id ? 'Get the ship ready' : 'Set course', { id: isle.id, cls: 'wax wide big' })}` : `<h3>Beyond the mist</h3><p class="sk-note">You can just make out the shape of something. Not yet.</p>`;
  }
  return `<div class="pg-chart"><div class="pg-sky" id="pg-sky"><canvas id="pg-map"></canvas><button type="button" class="sk-round" data-act="closepage" aria-label="Back"><i class="ic back"></i></button><p class="pg-ribbon"><b>The Sky Chart</b><small>Drag to look about</small></p></div><div class="pg-tray" data-kind="${id}">${about}</div></div>`;
}
export function drawChart(hud, w, t) {
  const box = document.getElementById('pg-sky'), c = document.getElementById('pg-map');
  if (!box || !c) return;
  const W = box.clientWidth, H = box.clientHeight, d = min(2, window.devicePixelRatio || 1), p = hud.page;
  if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) Object.assign(c, { width: Math.round(W * d), height: Math.round(H * d) });
  const g = c.getContext('2d'), u = min(W / 7.6, H / 7), { art } = hud;
  if (!p.pan) { const a = w.isle(p.id)?.def.at ?? [0, -2.05]; p.pan = [max(-1.4, min(1.4, a[0] * 0.55)), max(1.9, min(7, -a[1] + 0.35))]; } // (looking at whichever's picked)
  const X = (x) => W / 2 + (x - p.pan[0]) * u, Y = (y) => H / 2 + (y + p.pan[1]) * u * 0.92;
  g.setTransform(d, 0, 0, d, 0, 0);
  const S = u * 0.92, draw = (img, x, y, w2, o = {}) => { if (!img.complete || !img.naturalWidth) return; const h2 = (w2 * img.naturalHeight) / img.naturalWidth; g.save(); g.globalAlpha = o.alpha ?? 1; g.translate(x, y); if (o.flip) g.scale(-1, 1); g.drawImage(img, -w2 / 2, -h2 / 2, w2, h2); g.restore(); };
  // the painted paper, which moves with whatever's drawn on it, and the rose, which hangs back a little
  g.fillStyle = '#efe3c8';
  g.fillRect(0, 0, W, H);
  const k = max((W + 6.4 * u) / 1400, (H + 8.2 * S) / 1500);
  draw(painting('chart-paper'), W / 2 - p.pan[0] * u, H / 2 + (p.pan[1] - 3.5) * S, 1400 * k);
  draw(painting('compass'), W * 0.2 - p.pan[0] * u * 0.5, 118 + (p.pan[1] - 2.05) * S * 0.5, min(118, W * 0.27), { alpha: 0.85 });
  p.spots = [];
  const spots = [];
  for (const i of w.isles) spots.push({ id: i.id, at: i.def.at, pic: i.id, near: Boolean(w.sight(i.id)), won: i.state === 'home', name: i.state === 'home' ? i.def.mark.name : i.def.name });
  if (w.open('drift')) spots.push({ id: 'drift', at: [2.7 + 0.25 * sin(t * 0.3), -0.35 + 0.12 * cos(t * 0.4)], pic: 'drift', near: true, name: w.drift().def.name });
  const quiet = w.sight('way');
  if (quiet) spots.push({ id: 'way', at: [0.15 + 0.12 * cos(t * 0.35), -3.3 + 0.1 * sin(t * 0.45)], pic: `way-${quiet.way}`, near: true, name: quiet.def.name });
  if (w.open('today')) spots.push({ id: 'today', at: [-2.8, -0.1 + 0.08 * sin(t * 0.5)], pic: 'today', near: true, name: 'Today’s Isle' });
  // the way there: a dotted line to each isle that's ours, and a bold one, with the ship on it, to the one you've picked
  const way = (s) => [[X(0), Y(0.2)], [X(s.at[0] * 0.15), Y(s.at[1] * 0.62)], [X(s.at[0]), Y(s.at[1] + 0.1)]], on = ([a, b, c2], q) => [0, 1].map((i) => a[i] * (1 - q) ** 2 + 2 * b[i] * q * (1 - q) + c2[i] * q * q);
  const trail = (s, bold) => {
    const [a, b, c2] = way(s);
    g.lineCap = 'round';
    g.setLineDash(bold ? [6, 7] : [1, 7]);
    g.lineDashOffset = bold ? -t * 9 : 0;
    g.strokeStyle = bold ? '#a8763a' : 'rgba(140,100,55,.55)';
    g.lineWidth = bold ? 3 : 2.4;
    g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c2); g.stroke();
    g.setLineDash([]);
  };
  const to = spots.find((s) => s.id === p.id && (s.near || s.won));
  for (const s of spots) if (s.won && s !== to) trail(s, false);
  if (to) { trail(to, true); for (const q of [0.3, 0.72]) { const [x, y] = on(way(to), q); g.fillStyle = '#e6b75e'; g.strokeStyle = '#8a5c2a'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 4.5, 0, PI * 2); g.fill(); g.stroke(); } }
  const pic = (id, x, y, size, o = {}) => { if (!art.has(id)) return; const [page, sx, sy, sw, sh] = art.sprites[id], q = (size * u) / sw; g.save(); g.globalAlpha = o.alpha ?? 1; g.translate(X(x), Y(y)); if (o.flip) g.scale(-1, 1); g.drawImage(art.day[page], sx, sy, sw, sh, (-sw * q) / 2, (-sh * q) / 2, sw * q, sh * q); g.restore(); g.globalAlpha = 1; };
  /** A name on a little ribbon. */
  const name = (text, x, y, lit = false, red = false) => {
    const size = max(12, min(15, u * 0.26)), cx = X(x), cy = Y(y), hh = size * 0.78;
    g.font = `700 ${size}px "Crimson Text", Georgia, serif`;
    const w2 = g.measureText(text).width / 2 + 7;
    g.lineWidth = 1.1; g.lineJoin = 'round'; g.strokeStyle = '#7d5a34';
    for (const q of [-1, 1]) { g.fillStyle = lit ? '#d9a446' : '#d3b888'; g.beginPath(); g.moveTo(cx + q * (w2 - 5), cy - hh + 4); g.lineTo(cx + q * (w2 + 8), cy - hh + 4); g.lineTo(cx + q * (w2 + 4), cy + 3.5); g.lineTo(cx + q * (w2 + 8), cy + hh + 3); g.lineTo(cx + q * (w2 - 5), cy + hh + 3); g.closePath(); g.fill(); g.stroke(); }
    const f = g.createLinearGradient(0, cy - hh, 0, cy + hh); f.addColorStop(0, lit ? '#fff0c4' : '#f7ebcf'); f.addColorStop(1, lit ? '#f3cd79' : '#e8d3a6');
    g.fillStyle = f; g.beginPath(); g.rect(cx - w2, cy - hh, w2 * 2, hh * 2); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = red ? '#9a2a1a' : '#4a2c18'; g.fillText(text, cx, cy + 0.5);
  };
  /** Light round the isle you've picked, with a point to each side. */
  const halo = (x, y, r) => {
    const f = g.createRadialGradient(x, y, r * 0.3, x, y, r * 1.25);
    f.addColorStop(0, 'rgba(255,246,205,.95)'); f.addColorStop(0.7, 'rgba(255,232,160,.55)'); f.addColorStop(1, 'rgba(255,232,160,0)');
    g.fillStyle = f; g.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
    g.strokeStyle = '#e9bf68'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.stroke();
    g.strokeStyle = '#fff6d6'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r - 3.2, 0, PI * 2); g.stroke();
    g.fillStyle = '#fbe3a0'; g.strokeStyle = '#c08c40'; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, e = r * (1.16 + 0.03 * sin(t * 2.4)); g.beginPath(); for (const [q, z] of [[0, e], [0.075, r], [0, r * 0.88], [-0.075, r]]) g.lineTo(x + cos(a + q) * z, y + sin(a + q) * z); g.closePath(); g.fill(); g.stroke(); }
  };
  draw(painting('chart-home'), X(0), Y(0.85 + 0.03 * sin(t * 0.7)), u * 2.0);
  name('Home', 0, 1.85);
  for (const s of spots.sort((a, b) => a.at[1] - b.at[1])) {
    const [x, y0] = s.at, y = y0 + 0.04 * sin(t * 0.8 + x * 3), size = ['drift', 'today', 'way'].includes(s.id) ? 1.35 : 1.75;
    if (s.near || s.won) {
      if (p.id === s.id) halo(X(x), Y(y), u * size * 0.60);
      if (PAINTED.includes(s.pic) || s.id === 'way') draw(painting(`chart-${s.won && PAINTED_WON.includes(s.pic) ? 'won-' : ''}${s.pic}`), X(x), Y(y), u * size); else pic(`tow-${s.pic}`, x, y, size);
      name(s.name, x, y0 + size * 0.60, p.id === s.id || s.won);
      p.spots.push([s.id, X(x), Y(y), u * size * 0.66]);
    } else for (const [a, b, z, i] of [[0, 0, 2.1, 1], [-0.3, 0.3, 1.5, 2], [0.4, 0.26, 1.6, 1]]) draw(painting(`cloud-${i}`), X(x + a + 0.05 * sin(t * 0.3 + x)), Y(y0 + b), u * z, { alpha: 0.95 });
  }
  if (to) { const [x, y] = on(way(to), 0.52), [x2] = on(way(to), 0.6); draw(painting('chart-ship'), x + (x2 < x ? -u * 0.34 : u * 0.34), y - u * 0.2 + 2.5 * sin(t * 1.3), u * 0.95, { flip: x2 < x }); }
  if (w.raid) {
    // Whoever's coming, a bit nearer each day.
    const k = Math.min(1, daysOff(w) / SKY.raids.notice), s = w.raid.side === 'west' ? -1 : 1, x = s * (1.3 + 2.0 * k), y = 1.2 + 0.4 * k + 0.05 * sin(t * 1.5);
    pic('raft', x, y, 0.72, { flip: s > 0 });
    name(captainOf(w.raid).name, x, y + 0.62, p.id === 'raid', true);
    p.spots.push(['raid', X(x), Y(y), u * 0.6]);
  }
}
export const chartTap = (hud, x, y) => hud.page.spots?.map(([id, a, b, r]) => [id, Math.hypot(a - x, b - y) / r]).filter(([, q]) => q < 1).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;

export const nextHero = (w, id) => { const L = HERO_IDS.filter((q) => w.hero(q)); return L[(L.indexOf(id) + 1) % L.length]; };
export const nextShop = (w, id) => { const L = SHOPS.filter((q) => w.level(q)); return L[(L.indexOf(id) + 1) % L.length]; };
export { inTills };
