import { SKY } from '../sim/config.js';
import { errandRoom, errandsOut, minutesLeft } from '../sim/sky/away.js';
import { PIECES, toFit } from '../sim/sky/engine.js';
import { CAST, HERO_IDS } from '../sim/sky/cast.js';
import { DEEDS, ready, showing } from '../sim/sky/deeds.js';
import { CHAPTERS } from '../sim/sky/story.js';
import { chapter, known, progress, unfinished, waiting } from '../sim/sky/goals.js';
import { forecast } from '../sim/sky/expedition.js';
import { GAMES } from '../sim/sky/games.js';
import { bounty, captainOf, daysOff, planOf, trapsFor } from '../sim/sky/raids.js';
import { canChoose } from '../sim/sky/stats.js';
import { TREASURES, VISITORS } from '../sim/sky/tales.js';
import { BOX, SHOPS, backRoom, canFill, findOf, inTills, merchantFriend, minding, partCost, stockMost, tier, tillMost, upgradable, rivalSold } from '../sim/sky/town.js';
import { paint, portrait } from './art.js';
import { COIN, bar, btn, cost, dish, esc, face, glyph, gold, head, img, isleArt, mark, pictureOf, pips, prize, purse, row, sign, skulls, span, steps, tabs, thumb } from './bits.js';
import { icon } from './art.js';
import { huntRate, troubled, waitingFor } from '../sim/sky/hunt.js';
import { levelCap } from '../sim/sky/stats.js';

/**
 * What's on each sheet (they slide up over the bottom of the screen): each takes the interface and the world and gives HTML. Buttons say what
 * they do in `data-act` and to what in `data-id`; SkyHud._act does it.
 */
const GOALS = { idle: 'Taking the air', rest: 'Resting', board: 'Going to the ship', aboard: 'Aboard the ship', mind: 'Minding the shop', shop: 'Shopping', fire: 'By the fire', post: 'At their post', fight: 'Fighting', flee: 'Falling back', fallen: 'Down, but not out', march: 'On the move', mend: 'Mending someone' };
export const doing = (w, h) => {
  if (h.at === 'hunt') return 'On the Long Hunt';
  if (h.errand) return `${SKY.errands[h.errand.kind].name}: back in ${span(minutesLeft(w, h))}`;
  const shop = minding(w, h.id);
  return shop ? `Minding the ${shop.def.name}` : GOALS[h.goal] ?? '';
};
const KINDS = { healer: ['Healers', 'shaman-front'], beast: ['Big beasts', 'ogre-front'], flyer: ['Flyers', 'imp-front'], foot: ['Foot soldiers', 'goblin-front'], building: ['Buildings', 'hut'] };
export const LINE = ['1st', '2nd', '3rd', '4th', 'Last'];
const need = (w, n) => (n > w.hall.level ? `Needs a ${SKY.hall[n - 1].name}` : '');

/** What a chapter's chest does for good. */
export const PERKS = { meals: 'Meals last a trip longer', errands: 'One more hero can be out on errands', potions: 'You can carry one more of each potion', tills: 'Every till holds a quarter more' };
/** What stands for each thing there is to know. */
const HOW_ART = { engine: 'p:badge-cog', trips: 'p:chart-ship', isles: 'pin', fights: 'targets', hold: 'chest', evenings: 'moon', chart: 'chart', drift: 'p:chart-drift', build: 'build', wages: 'sack', skills: 'star', games: 'die', shops: 'shops', merchant: 'coin', deeds: 'medal', errands: 'boot', raids: 'arms', orders: 'orders', wayside: 'p:chart-way-meadow', hunt: 'arms', hall: 'home', treasures: 'aim', landmarks: 'p:chart-won-frost', today: 'p:chart-today', books: 'book', magic: 'magic', potions: 'mend', eggs: 'egg', table: 'p:game-table' };
export const howPic = (id, size) => { const a = HOW_ART[id]; return `<span class="gl-pic">${img(a.startsWith('p:') ? paint(a.slice(2)) : a === 'aim' ? paint('aim') : icon(a), size)}</span>`; };

/** What's kept count of on a hunt, and its picture. */
export const TRAY = [['gold', icon('coin'), 'Gold'], ['scrap', paint('badge-cog'), 'Scrap'], ['chests', icon('chest'), 'Chests opened'], ['bosses', icon('crown'), 'Bosses beaten'], ['keepsakes', icon('gem'), 'Keepsakes'], ['timber', icon('timber'), 'Timber'], ['crystal', icon('crystal'), 'Crystal']];
/** How far along a hero is to their next level, 0 to 1. */
export const xpPart = (h) => { const xp = SKY.growth.xp, from = xp[h.level - 2] ?? 0; return h.level > xp.length ? 1 : Math.min(1, (h.xp - from) / (xp[h.level - 1] - from)); };

/** What the hunters managed while the game was closed. */
export const huntNews = (w, h) => `<div class="tale-star">${face(w.hunt.party[0], 60)}<p><b>On the Long Hunt</b>${h.full ? ' (the camp’s full)' : ''}: <b>+${h.gold} gold, ${h.scrap} scrap, ${h.xp} xp each</b>.${h.levels.length > 2 ? ` ${h.levels.length} of them have gone up a level.` : h.levels.map(([id, l]) => ` ${esc(CAST[id].name)} is level ${l}.`).join('')}${h.boss ? ' And something big’s waiting to be woken.' : ''}</p></div>`;

export const SHEETS = {
  // ---------------------------------------------------------------- build
  build(hud, w) {
    const v = hud.game.view, free = w.plots().some((p) => w.plotOpen(p.i));
    if (v.placing || v.moving) return `${head(v.moving ? `Move the ${esc(v.moving.def.name)}` : esc(SKY.buildings[v.placing].name), btn('unplace', 'Never mind', { cls: 'small' }))}<p class="sk-note">Tap a green spot. ${v.placing ? esc(SKY.buildings[v.placing].blurb) : ''}</p>`;
    const can = Object.entries(SKY.buildings).filter(([t]) => w.canBuild(t));
    const later = Object.entries(SKY.buildings).filter(([t, d]) => !w.building(t).length && w.open(t) && (d.hall ?? 1) > w.hall.level);
    return `${head('Build', `<small>${free ? `${w.plots().filter((p) => w.plotOpen(p.i)).length} spots free` : 'Every spot is taken'}</small>`)}
      ${can.map(([t, d]) => row({ pic: thumb(hud.art, t, 54), title: esc(d.name) + (d.shop ? ' <i class="sk-tag">shop</i>' : ''), sub: esc(d.blurb), right: cost(w, { gold: d.cost }), act: 'place', id: t, off: !free || w.gold < d.cost })).join('') || '<p class="sk-note">Nothing more to build for now. New ideas come as your story goes on.</p>'}
      ${later.map(([t, d]) => row({ pic: thumb(hud.art, t, 54), title: esc(d.name), sub: need(w, d.hall), cls: 'dim' })).join('')}
      ${free ? '' : '<p class="sk-note">Win an isle for two more spots, or raise your Hall.</p>'}`;
  },

  // ---------------------------------------------------------------- shops
  shops(hud, w) {
    const mine = w.buildings.filter((b) => b.shop), total = inTills(w), m = w.building('market')[0];
    const rows = mine.map((b) => row({
      pic: sign(b.type, 58), title: `${esc(b.def.name)}${upgradable(w, b) ? mark() : ''}`, sub: b.shop.keeper ? `${esc(CAST[b.shop.keeper].name)} is minding it` : `${b.shop.stock} of ${stockMost(b)} in stock`,
      below: steps(b.shop.stock, stockMost(b)), right: purse(Math.floor(b.shop.till), '<i class="sk-go"></i>'), act: 'shop', id: b.type, go: false,
    }));
    if (m) rows.push(row({ pic: sign('market', 58), title: `Market${upgradable(w, m) ? mark() : ''}`, sub: w.merchant ? 'The travelling merchant’s here' : `The merchant calls ${soon(w.merchantDay - w.day)}`, act: 'look', id: m.id }));
    const more = SHOPS.filter((t) => w.canBuild(t));
    return `${head('Your shops', total ? btn('collect', `Collect all ${gold(18)} ${total}`, { cls: 'wax' }) : '<small>Tills fill while you’re away</small>')}${rows.join('')}
      ${more.length ? row({ pic: `<span class="sk-pad">${glyph('build', 32)}</span>`, title: 'Room for one more', sub: more.map((t) => SKY.buildings[t].name).join(', '), act: 'open', id: 'build', cls: 'card' }) : ''}`;
  },

  // ---------------------------------------------------------------- heroes
  heroes(hud, w) {
    const missing = HERO_IDS.filter((id) => !w.hero(id)), out = errandsOut(w).length;
    return `${head(`Heroes ${w.heroes.length}/${HERO_IDS.length}`, `<small>${w.open('errands') ? `${out} of ${errandRoom(w)} on errands` : 'Tap one to get to know them'}</small>`)}
      ${w.heroes.map((h) => row({ pic: face(h.id, 50), title: `${esc(h.name)} <small>Level ${h.level}</small>${canChoose(h) ? mark() : ''}`, sub: canChoose(h) ? 'Has something new to learn' : esc(doing(w, h)), below: bar(h.hp / h.maxHp, 'hp'), right: w.open('gear') ? `<span class="sk-coins">${gold(17)}${Math.floor(h.purse)}</span>` : '', act: 'hero', id: h.id, cls: h.errand ? 'dim' : '' })).join('')}
      ${missing.length ? row({ pic: `<span class="sk-face sk-who" style="width:50px;height:50px"><img src="${portrait(missing[0])}" alt="" /></span>`, title: 'Somebody else', sub: esc(CAST[missing[0]].how), cls: 'card' }) : ''}`;
  },

  // ---------------------------------------------------------------- goals, deeds, your name, and how things work
  goals(hud, w) {
    const claims = DEEDS.filter((d) => ready(w, d)).length, known2 = w.open('deeds'), tab = !known2 && ['deeds', 'name'].includes(hud.tab) ? 'goals' : hud.tab ?? 'goals';
    const top = tabs([['goals', 'Goals', waiting(w)], ...(known2 ? [['deeds', 'Deeds', claims], ['name', 'Your name']] : []), ['how', 'How to']], tab);
    if (tab === 'deeds') return `${top}${showing(w, 7).map((d) => { const n = Math.min(d.of, d.count(w)), done = ready(w, d); return row({ title: esc(d.name), sub: esc(d.text), below: done ? '' : bar(n / d.of), right: done ? btn('claim', `Claim ${prize(d.prize)}`, { id: d.id, cls: 'small wax' }) : `<span>${n}/${d.of}</span>`, cls: done ? 'card' : '' }); }).join('')}<p class="sk-note">${w.deeds.length} of ${DEEDS.length} done.</p>`;
    if (tab === 'name') {
      const t = tier(w), T = SKY.renown.tiers;
      return `${top}<div class="sk-card"><h4>${glyph('star', 22)} ${esc(t.name)}</h4>${bar(t.part)}<small>${t.next ? `${t.n} of ${t.next.at} renown to be ${t.next.name.toLowerCase()}` : `${t.n} renown. Everybody’s heard of you`}</small></div>
        <p class="sk-note">Isles, villains beaten, orders filled and shop signs all add to it. The better known you are, the more people come, and the better the orders.</p>
        ${T.map((q, i) => row({ title: esc(q.name), sub: q.who.map((k) => VISITORS[k].name.replace(/^(A|The) /, '').replace(/^./, (c) => c.toUpperCase())).join(', '), cls: i === t.i ? 'card' : 'dim', right: `${q.at}` })).join('')}${w.regulars.length ? `${head('Friends from the quiet isles')}${w.regulars.map((k) => row({ pic: thumb(hud.art, `${VISITORS[k].looks}-front`, 48), title: esc(VISITORS[k].name), sub: 'Calls at your shops now' })).join('')}` : ''}`;
    }
    if (tab === 'how') return `${top}${known(w).slice().reverse().map((h) => `<details class="sk-row gl-how"><summary>${howPic(h.id, 40)}<b>${esc(h.name)}</b></summary><p>${esc(h.text)}</p></details>`).join('')}`;
    const now = chapter(w), c = progress(w, hud.chap ?? now), step = c.steps.find((q) => q.now), P = SKY.goals[c.i];
    const lead = (id) => btn('lead', hud.leading === id ? 'Stop' : 'Show me', { id, cls: 'small' });
    const story = step ? `<div class="sk-card gl-now"><small>Your story</small><h4>${esc(step.goal)}</h4><p>${esc(step.why)}</p><div>${prize(P.step)}${btn('lead', hud.leading === step.id ? 'Stop showing me' : 'Show me', { id: step.id, cls: 'small wax' })}</div></div>` : '';
    const tasks = c.tasks.map((t) => (t.state === 'collected' ? `<div class="gl-task off"><i class="gl-tick on"></i><b>${esc(t.name)}</b></div>`
      : `<div class="gl-task ${t.state}"><i class="gl-tick ${t.state === 'done' ? 'on' : ''}"></i><span><b>${esc(t.name)}</b><small>${t.state === 'later' ? 'A little further on in this chapter' : esc(t.how)}</small></span>${t.state === 'done' ? btn('claimtask', `Collect ${prize(P.task)}`, { id: t.id, cls: 'small wax' }) : t.state === 'later' ? '' : `<span class="gl-go">${prize(P.task)}${lead(t.id)}</span>`}</div>`)).join('');
    const inside = [prize(P.chest), ...(P.chest.finds ?? []).map((f) => `<span class="sk-got">${{ keepsake: `${glyph('gem', 17)} a keepsake`, recipe: `${glyph('meal', 17)} a recipe`, book: `${glyph('book', 17)} a book` }[f]}</span>`), P.chest.fame ? `<span class="sk-got">${glyph('star', 17)}+${P.chest.fame}</span>` : ''].join('');
    const chest = `<div class="sk-card gl-chest ${c.ready ? 'can' : ''}">${thumb(hud.art, c.opened ? 'chest-open' : 'chest', 66)}<div><b>${c.opened ? 'Opened' : 'For the whole chapter'}</b>${c.opened ? '' : `<p>${inside}</p>`}${P.chest.perk ? `<small>For good: ${esc(PERKS[Object.keys(P.chest.perk)[0]].toLowerCase())}</small>` : ''}${c.ready ? btn('chest', 'Open it', { id: c.id, cls: 'wax wide' }) : ''}</div></div>`;
    const back = unfinished(w).filter((q) => q.i !== c.i).map((q) => row({ title: `${q.i + 1}. ${esc(q.name)}`, sub: q.ready ? 'Everything’s done. The chest’s waiting' : `${q.of - q.done} still to do`, act: 'chap', id: q.i, cls: q.ready ? 'card' : '' })).join('');
    return `${top}<div class="gl-chap"><small>Chapter ${c.i + 1} of ${CHAPTERS.length}</small><h3>${esc(c.name)}</h3>${steps(c.done, c.of)}</div>${story}
      ${head('Things to try')}${tasks}${chest}${c.i !== now ? btn('chap', 'Back to where you are', { cls: 'wide' }) : ''}${back ? head('Not quite finished') + back : ''}`;
  },

  // ---------------------------------------------------------------- orders
  orders(hud, w) {
    const top = head('Orders', '<small>An order you miss costs nothing</small>');
    const rival = w.rival ? row({ pic: thumb(hud.art, 'trader-front', 50), title: 'Outsell Mr Grimble', sub: `He’s opposite till morning. Sold so far: ${Math.min(rivalSold(w), w.rival.need)} of ${w.rival.need}`, below: bar(rivalSold(w) / w.rival.need), cls: 'card' }) : '';
    return `${top}${rival}${w.orders.map((o) => {
      const b = w.building(o.shop)[0], can = canFill(w, o), days = o.due - w.day, goods = { forge: 'pans', kitchen: 'cakes', curio: 'trinkets', apothecary: 'bottles' }[o.shop];
      const why = !b ? '' : b.shop.parts.works < o.grade ? `Your ${b.def.name} can’t make ${SKY.gear.names[o.grade]} ones yet` : b.shop.stock < o.n ? `${b.shop.stock} of ${o.n} in stock. More are made each trip` : o.royal ? 'Whenever you can' : (days < 1 ? 'By tonight' : days === 1 ? 'By tomorrow night' : `Within ${days} days`);
      return row({ pic: sign(o.shop, 52), title: esc(o.who), sub: `${o.n} ${SKY.gear.names[o.grade]} ${goods}. ${why}`, right: can ? btn('fill', `Fill ${COIN.gold}${o.pay}`, { id: o.id, cls: 'small wax' }) : `${COIN.gold}${o.pay}${o.extra ? ' +' : ''}`, cls: can ? 'card' : '' });
    }).join('') || '<p class="sk-note">No orders just now. More come with the morning.</p>'}`;
  },

  // ---------------------------------------------------------------- setting sail
  sail(hud, w) {
    const s = w.ship, isle = w.sight(s.dest);
    if (w.raid?.here) { const p = planOf(w.raid); return `${head(esc(captainOf(w.raid).name))}<p class="sk-note">“${esc(p.come)}”</p><p class="sk-note">Nobody’s sailing anywhere till this is settled.</p>${btn('prepare', 'Get ready to face them', { cls: 'wax wide' })}`; }
    const home = w.heroes.filter((h) => !h.errand), short = s.crew.length < Math.min(w.partySize, home.length);
    return `${head(`Party ${s.crew.length}/${w.partySize}`, `<small>${w.tripsLeft} ${w.tripsLeft === 1 ? 'trip' : 'trips'} left today</small>`)}
      <div class="sk-chips">${w.heroes.map((h) => { const on = s.crew.includes(h.id); return `<button type="button" class="sk-chip ${on ? 'on' : ''}" data-act="crew" data-id="${h.id}" aria-pressed="${on}" ${h.errand ? 'disabled' : ''}>${face(h.id, 52)}<b>${h.errand ? span(minutesLeft(w, h)) : esc(h.name.replace('Ser ', ''))}</b><small>${h.level}</small></button>`; }).join('')}</div>
      <p class="sk-note">${short ? 'Tap a face to bring them along.' : 'Whoever stays at home learns too, and can mind a shop.'}</p>
      ${row({ pic: isleArt(hud, isle ? pictureOf(isle) : 'goblin', 58), title: isle ? `${esc(isle.def.name)} ${skulls(isle.def.skulls)}` : 'Where to?', sub: isle ? weather(w, isle) : 'Look at the chart', act: 'chart', cls: 'card' })}
      ${w.level('kitchen') ? row({ pic: w.meal ? dish(w.meal.id) : glyph('meal', 34), title: w.meal ? esc(SKY.meals.list[w.meal.id].name) : 'Nobody’s eaten', sub: w.meal ? `${esc(SKY.meals.list[w.meal.id].text)}. ${w.meal.trips} ${w.meal.trips === 1 ? 'trip' : 'trips'} left` : 'Cook something first?', act: 'shop', id: 'kitchen' }) : ''}
      ${w.stats.trips > 3 ? `<button type="button" class="sk-check" data-act="helm" aria-pressed="${hud.helm}"><i>${hud.helm ? '✓' : ''}</i> Take the helm yourself: a smooth flight gives the party a better start</button>` : ''}
      ${w.stats.trips ? row({ pic: glyph('chest', 34), title: 'The hold', sub: w.lastHaul ? `Last trip: ${Math.round(w.lastHaul.gold)} gold${w.lastHaul.things.length ? `, and ${w.lastHaul.things.length} other ${w.lastHaul.things.length === 1 ? 'thing' : 'things'}` : ''}` : 'Everything you’ve put by', act: 'hold' }) : ''}
      ${btn('sail', `${glyph('sail', 30)} Set sail`, { cls: 'wax wide big', off: Boolean(w.stuck) })}
      ${w.step >= 2 ? btn('day', `${glyph('moon', 18)} Call it a day`, { cls: 'plain wide' }) : ''}`;
  },

  // ---------------------------------------------------------------- the Long Hunt
  hunt(hud, w) {
    const H = SKY.hunt, out = w.hunt.party, got = waitingFor(w), rate = huntRate(w), cap = levelCap(w), next = w.isles.find((i) => i.state === 'wild'), full = w.heroes.some((h) => h.level >= cap);
    const chip = (h) => {
      const on = h.at === 'hunt';
      return `<button type="button" class="sk-chip ${on ? 'on' : ''}" data-act="hunter" data-id="${h.id}" aria-pressed="${on}" ${h.errand ? 'disabled' : ''}>${face(h.id, 52)}<b>${h.errand ? span(minutesLeft(w, h)) : esc(h.name.replace('Ser ', ''))}</b><small>${h.level >= cap ? `${h.level} max` : h.level}</small>${bar(xpPart(h))}</button>`;
    };
    return `${head('The Long Hunt', `<small>${out.length} of ${H.party} at the camp</small>`)}
      <div class="sk-chips hunters">${w.heroes.map(chip).join('')}</div>
      <p class="sk-note">${out.length ? 'Tap a face to call them home, or send them out.' : 'They’ll camp in the Wilds and fight whatever’s about, by themselves, even while you’re away. Call them back whenever you like.'}</p>
      ${out.length ? `${btn('watch', 'Go and watch', { cls: 'wax wide big' })}<div class="sk-card"><h4>${got?.gold || got?.xp || got?.scrap ? `${gold(18)}${got.gold} gold &nbsp; ${got.scrap} scrap &nbsp; ${got.xp} xp each` : 'Nothing to fetch yet'}</h4><small>${got?.full ? 'The camp’s full: fetch it to start them off again' : `About ${Math.round(rate.gold * H.away)} gold and ${Math.round(rate.xp * H.away)} xp each an hour, for up to ${H.hours} hours`}</small>${got?.gold || got?.xp || got?.scrap ? btn('huntget', 'Fetch it') : ''}</div>
        <div class="sk-card"><h4>So far this hunt</h4><div class="hunt-tray">${TRAY.map(([key, pic, name]) => { const n = key === 'keepsakes' ? w.hunt.got.keepsakes.length : Math.floor(w.hunt.got[key]); return `<div class="hx ${n ? '' : 'none'}"><img src="${pic}" alt="${name}" draggable="false" /><b>${n}</b></div>`; }).join('')}</div></div>
        <div class="sk-card"><h4>${troubled(w) ? `${mark()} Something’s waking up` : 'Trouble'}</h4>${bar(w.hunt.trouble / H.trouble)}<small>${troubled(w) ? 'It’ll wait till you’re there to see it' : 'When it’s full, something big wakes up'}</small></div>
        ${btn('huntback', `${glyph('home', 18)} Call everyone home`, { cls: 'plain wide' })}`
        : btn('huntall', w.heroes.length > H.party ? `Send the best ${H.party}` : 'Send everyone', { cls: 'wax wide big', off: !w.heroes.some((h) => h.at === 'home') })}
      <p class="sk-note">${w.mats.scrap ? `You have <b>${w.mats.scrap} scrap</b>. There’s nothing to spend it on yet. ` : ''}Heroes can reach <b>level ${cap}</b> for now${next ? `. Win ${esc(next.def.name)} and it’s ${Math.min(cap + SKY.growth.cap.seal, SKY.growth.xp.length + 1)}` : ''}.${full ? ' Whoever’s there already keeps one level’s worth of learning for then.' : ''}</p>`;
  },

  // ---------------------------------------------------------------- the evening
  evening(hud, w) {
    const E = w.evening;
    return `${head('This evening', `<small>Day ${w.day}</small>`)}
      ${E.games.map((g) => row({ pic: face(g.host, 50), title: esc(GAMES[g.id].name), sub: E.played.includes(g.id) ? 'Played' : esc(GAMES[g.id].gives), right: GAME_ART[g.id] ? img(paint(`game-${GAME_ART[g.id]}`), 44) : bottle('sneeze', 38), act: E.played.includes(g.id) ? '' : 'game', id: g.id, cls: E.played.includes(g.id) ? 'dim' : 'card' })).join('')}
      ${E.shopping.length ? `<p class="sk-note">${E.shopping.map((q) => esc(CAST[q.hero].name)).join(', ')} ${E.shopping.length > 1 ? 'are' : 'is'} off to the shops.</p>` : ''}
      ${btn('morning', `${glyph('sun', 22)} Good night`, { cls: 'wax wide big' })}`;
  },

  // ---------------------------------------------------------------- a building that isn't a shop, the Hall, or a won isle
  place(hud, w) {
    const b = hud.selected;
    if (b?.def?.mark) return isleSheet(hud, w, b);
    if (!b || (b.type !== 'hall' && !w.buildings.includes(b))) return '';
    const hall = b.type === 'hall';
    if (hall) {
      const now = SKY.hall[b.level - 1], up = SKY.hall[b.level], ready2 = up && w.open(`hall${b.level + 1}`);
      return `<div class="sk-top3">${thumb(hud.art, `hall-${b.level}`, 84)}<div><h3>${now.name}</h3><p>The heart of your isle. ${w.partySize} heroes to a party, ${w.rent} gold rent a day.</p></div></div>
        ${w.open('engine') ? row({ pic: img(paint('badge-cog'), 44), title: w.fitted.length ? 'The engine room' : 'The cellar', sub: toFit(w).length ? '<b>There’s a piece to fit</b>' : w.fitted.length ? `${w.fitted.length} of ${PIECES.length} pieces back where they belong` : 'It hums. Osric says that it’s the pipes', act: 'engine', cls: 'card' }) : ''}
        ${up ? `<div class="sk-card"><h4>Raise it to a ${up.name}</h4><small>${up.party} heroes to a party, more spots to build on, and shops can grow to level ${b.level + 1}.${ready2 ? '' : ' A bit further on in your story.'}</small>${btn('hall', `Raise it ${cost(w, up)}`, { cls: 'wax wide', off: !ready2 || !w.canPay(up) })}</div>` : longTable(w)}`;
    }
    const c = w.growCost(b), says = b.def.says ?? [];
    return `<div class="sk-top3">${thumb(hud.art, b.level > 1 ? `${b.type}-${b.level}` : b.type, 84)}<div><h3>${esc(b.def.name)} ${pips(b.level)}</h3><p>${esc(b.def.blurb)}</p><p><b>${esc(says[b.level - 1] ?? '')}</b></p></div></div>
      ${(EXTRA[b.type]?.(hud, w, b)) ?? ''}
      ${c ? `<div class="sk-card"><h4>Level ${b.level + 1}</h4><small>${esc(says[b.level] ?? '')}. ${need(w, c.need)}</small>${btn('grow', `${glyph('up', 18)} Upgrade ${cost(w, c)}`, { cls: 'wax wide', id: b.id, off: c.need > w.hall.level || !w.canPay(c) })}</div>` : ''}
      <div class="sk-two">${btn('move', 'Move it', { id: b.id, cls: 'small' })}${btn('sell', hud.sure === b.id ? 'Tap again to sell' : 'Sell it', { id: b.id, cls: 'small' })}</div>`;
  },

  // ---------------------------------------------------------------- out on an isle, or in a raid
  targets(hud, w) {
    const n = w.marks.length;
    return `${head('Who to hit first', n ? btn('unmark', 'Clear marks', { cls: 'small' }) : '<small>Or tap a foe to mark it</small>')}<div class="sk-kinds">${w.order.map((k, i) => `<button type="button" class="${i ? '' : 'on'}" data-act="kind" data-id="${k}"><img src="${hud.art.picture(KINDS[k][1], 120, 100)}" alt="" /><b>${KINDS[k][0]}</b><small>${LINE[i]}</small></button>`).join('')}</div>`;
  },
  magic(hud, w) {
    const v = hud.game.view, list = Object.entries(SKY.potions.list).filter(([k]) => w.potions[k]);
    return `${head('Magic', `<small>${v.aim ? 'Tap where it should land' : 'Potions work at once'}</small>`)}<div class="sk-kinds">
      ${w.canCast() ? Object.entries(SKY.spells).map(([k, d]) => { const wait = Math.ceil(w.spells[k]); return `<button type="button" class="${v.aim === k ? 'on' : ''}" data-act="spell" data-id="${k}" ${wait ? 'disabled' : ''}><img src="${paint(`spell-${k}`)}" alt="" /><b>${d.name}</b><small>${wait ? `${wait} s` : 'Ready'}</small></button>`; }).join('') : ''}
      ${list.map(([k, d]) => `<button type="button" data-act="drink" data-id="${k}">${bottle(k)}<b>${esc(d.name)}</b><small>×${w.potions[k]}</small></button>`).join('')}</div>${list.length || w.canCast() ? '' : '<p class="sk-note">No spells and no potions. A Wizards’ Tower or an Apothecary would see to that.</p>'}`;
  },
};
/** What stands for each evening game. */
const GAME_ART = { fishing: 'rod', cups: 'cups', targets: 'target', pot: 'pot', wrestle: 'table', rhyme: 'horn', storm: 'horn' };
export const bottle = (k, size = 44) => glyph(k, size);

const weather = (w, isle) => {
  if (isle.way) return 'A quiet isle. Nobody to fight, and things to gather';
  if (!w.level('watch')) return isle.today ? 'The same isle for everyone, today only' : isle.drift ? 'Somewhere new every time' : 'Nobody knows what it’s like till you get there';
  const f = SKY.weather[forecast(w, isle)];
  return `${f.name}${f.text ? `. ${f.text}` : ''}`;
};

/** What more there is to do at each building. */
const EXTRA = {
  market(hud, w) {
    const m = w.merchant, pip = backRoom(w);
    return `${m ? `${head('The travelling merchant', `<small>${m.until > w.day ? 'Here till tomorrow' : 'Here till tonight'}</small>`)}${m.items.map((it, i) => row({ title: esc(findOf(it.k).name), sub: it.sold ? 'Sold' : '', right: it.sold ? '' : btn('buyfind', `${COIN.gold}${it.cost}`, { id: i, cls: 'small', off: w.gold < it.cost }), cls: it.sold ? 'dim' : '' })).join('')}<p class="sk-note">${merchantFriend(w) ? 'He counts you as a friend now: he comes more often, and charges less.' : `Buy ${SKY.merchant.friend - w.stats.bought} more things and he’ll call you a friend.`}</p>` : `<p class="sk-note">The travelling merchant’s due ${soon(w.merchantDay - w.day)}.</p>`}
      ${pip ? row({ pic: face('pip', 46), title: 'Pip’s back room', sub: w.boxDay === w.day ? 'Come back tomorrow. Come alone' : 'A box. He won’t say what’s in it', right: w.boxDay === w.day ? '' : btn('box', `${COIN.gold}${BOX}`, { cls: 'small', off: w.gold < BOX || w.hero('pip').at !== 'home' }) }) : ''}
      ${w.captains.grub >= 3 ? row({ pic: thumb(hud.art, 'king-front', 46), title: 'Grubnose’s Hats', sub: 'Surprisingly good. Half as much rent again' }) : ''}
      <div class="sk-two">${btn('swap', `3 ${glyph('timber', 18)} for 2 ${glyph('crystal', 17)}`, { id: 'timber', cls: 'small', off: w.mats.timber < 3 })}${btn('swap', `3 ${glyph('crystal', 17)} for 2 ${glyph('timber', 18)}`, { id: 'crystal', cls: 'small', off: w.mats.crystal < 3 })}</div>`;
  },
  library(hud, w) {
    const who = w.heroes.filter((h) => h.books < SKY.growth.books && h.at === 'home');
    return w.books ? `${head(`${w.books} ${w.books === 1 ? 'book' : 'books'} to read`, '<small>Each is worth a skill point</small>')}<div class="sk-chips">${who.map((h) => `<button type="button" class="sk-chip" data-act="read" data-id="${h.id}">${face(h.id, 50)}<b>${esc(h.name.replace('Ser ', ''))}</b><small>${h.books}/${SKY.growth.books}</small></button>`).join('')}</div>` : '<p class="sk-note">No books to read just now. They turn up in chests, on isles, and on the merchant’s balloon.</p>';
  },
  shipyard(hud, w) {
    return `${head('Her figurehead')}<div class="sk-list2">${Object.entries(SKY.figureheads).map(([k, f]) => `<button type="button" class="${w.ship.figurehead === k ? 'on' : ''}" data-act="figure" data-id="${k}"><b>${f.name}</b><small>${esc(f.text)}</small></button>`).join('')}</div>`;
  },
  nursery(hud, w) {
    return `<p class="sk-note">${w.egg !== null ? `Something’s tapping. It’ll hatch in ${w.egg} ${w.egg === 1 ? 'trip' : 'trips'}.` : w.eggs ? 'There’s an egg by the stove. It’ll settle in after your next trip.' : 'No eggs just now. They turn up in chests, and on the path.'}</p>${w.pets.map((p) => { const h = w.heroes.find((q) => q.pet === p); return row({ pic: thumb(hud.art, `pet-${p}`, 46), title: SKY.pets[p].name, sub: `${esc(SKY.pets[p].text)}${h ? `. Lives with ${esc(h.name)}` : ''}` }); }).join('')}`;
  },
  trophies(hud, w) {
    return Object.entries(SKY.trophies).map(([k, t]) => (w.trophies.includes(k) ? row({ pic: glyph('star', 30), title: esc(t.name), sub: esc(t.text) }) : '')).join('') + `<p class="sk-note">${w.trophies.length} of ${Object.keys(SKY.trophies).length} on the wall.</p>`;
  },
  fishery: (hud, w) => `<p class="sk-note">${w.gain('fishery', 'net') >= 0.3 ? 'Nearly every third morning' : 'Some mornings'} there’s something in the nets.</p>`,
  herbalist: (hud, w) => row({ pic: bottle('mend', 40), title: 'Rosehip tonic', sub: `You’ve ${w.potions.mend ?? 0} of ${w.potionsMost}. Use it in a fight, from Magic` }),
  watch(hud, w) {
    return w.open('drift') ? row({ pic: isleArt(hud, 'drift', 56), title: `${esc(w.drift().def.name)} ${skulls(w.drift().def.skulls)}`, sub: weather(w, w.drift()), right: btn('another', w.level('watch') >= 3 && w.calledDay !== w.day ? 'Another, free' : `Another ${COIN.gold}${SKY.drift.call}`, { cls: 'small' }) }) : '';
  },
  warriors(hud, w) {
    return `<div class="sk-chips">${w.heroes.filter((h) => h.at === 'home').map((h) => `<button type="button" class="sk-chip" data-act="drill" data-id="${h.id}" ${h.drilled === w.day || w.gold < w.drillCost(h) || h.level > SKY.growth.xp.length ? 'disabled' : ''}>${face(h.id, 50)}<b>${esc(h.name.replace('Ser ', ''))}</b><small>${h.drilled === w.day ? 'Done' : `${w.drillCost(h)}g`}</small></button>`).join('')}</div><p class="sk-note">Tap a hero for a day’s hard drill: a quarter of the way to their next level. Once a day each.</p>`;
  },
};

function isleSheet(hud, w, i) {
  const m = i.def.mark, c = w.markCost(i), others = w.isles.filter((q) => q !== i && q.slot);
  return `<div class="sk-top3">${thumb(hud.art, `mark-${i.id}-${i.level}`, 84)}<div><h3>${esc(m.name)} ${pips(i.level)}</h3><p>${esc(m.what)}. Room for two buildings.</p><p><b>${esc(m.says[i.level - 1])}</b></p></div></div>
    ${c ? `<div class="sk-card"><h4>Level ${i.level + 1}</h4><small>${esc(m.says[i.level])}. ${need(w, c.need)}</small>${btn('growmark', `${glyph('up', 18)} Improve ${cost(w, c)}`, { cls: 'wax wide', id: i.id, off: c.need > w.hall.level || !w.canPay(c) })}</div>` : ''}
    ${others.length ? `<p class="sk-note">Moor it somewhere else: swap places with</p><div class="sk-list2">${others.map((q) => `<button type="button" data-act="moor" data-id="${i.id}/${q.id}"><b>${esc(q.def.mark.name)}</b></button>`).join('')}</div>` : ''}`;
}

/** The Citadel's long table: something to spend on when everything's built. */
function longTable(w) {
  const c = w.benchCost(), pct = (k) => Math.round(SKY.table.gives[k] * w.benches * 100);
  if (!c) return '<p class="sk-note">It’s as grand as they come.</p>';
  return `<div class="sk-card"><h4>The long table</h4><small>${w.benches ? `${w.benches} ${w.benches === 1 ? 'bench' : 'benches'}: everyone has +${pct('hp')}% health and +${pct('might')}% might.` : 'Everyone eats together, and is the better for it.'} There’s always room for one more.</small>${btn('bench', `Add a bench ${cost(w, c)}`, { cls: 'wax wide', off: !w.canPay(c) })}</div>`;
}
const soon = (n) => (n <= 1 ? 'tomorrow' : `in ${n} days`);

/** The bottom of the screen while you place everyone before a raid. */
export function prepDock(hud, w) {
  const traps = trapsFor(w), v = hud.game.view, day = daysOff(w);
  return `<div class="sk-prep"><p><b>${esc(planOf(w.raid).title)}.</b> They’ll land on the ${w.raid.side}. Tap a hero, then where they should stand.</p>
    <div class="sk-chips">${w.heroes.filter((h) => h.at === 'home').map((h) => `<button type="button" class="sk-chip ${v.posting === h.id ? 'on' : ''}" data-act="post" data-id="${h.id}">${face(h.id, 46)}<small>${esc(h.name.split(' ').pop())}</small></button>`).join('')}
    ${traps.map(([k, t]) => `<button type="button" class="sk-chip trap ${v.trapping === k ? 'on' : ''}" data-act="trap" data-id="${k}" ${w.traps.length >= SKY.raids.traps.most || w.gold < t.cost ? 'disabled' : ''}>${thumb(hud.art, `trap-${k}`, 46)}<small>${COIN.gold}${t.cost}</small></button>`).join('')}</div>
    <div class="sk-two">${btn('begin', `Let them come${day > 0 ? ' early' : ''} ${COIN.gold}${bounty(w)}`, { cls: 'wax' })}</div></div>`;
}
export const partOf = partCost;
export const treasureOf = (id) => TREASURES[id];
