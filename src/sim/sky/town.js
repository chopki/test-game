import { SKY } from '../config.js';
import { CAST } from './cast.js';
import { together } from './friends.js';
import { BUYERS, VISITORS } from './tales.js';
import { walk } from './move.js';

/**
 * The town: its shops (each a small builder of its own), who comes to buy, what they order, how well known the isle is, and what the heroes
 * do with their wages of an evening.
 */
const S = SKY.shops;
export const SHOPS = Object.keys(SKY.buildings).filter((t) => SKY.buildings[t].shop);

/** What each part is called in each shop, and how it's put to the player. */
export const PARTS = {
  works: { forge: 'Forge', kitchen: 'Oven', curio: 'Workbench', apothecary: 'Cauldron', text: 'Better goods, and more of them' },
  counter: { forge: 'Counter', kitchen: 'Counter', curio: 'Counter', apothecary: 'Counter', text: 'A bigger till, and better prices' },
  window: { forge: 'On show', kitchen: 'Cake stand', curio: 'Window', apothecary: 'Window', text: 'More visitors come to look' },
  bench: { forge: 'Anvil', kitchen: 'Tables', curio: 'Thinking sofa', apothecary: 'Herb rack', text: 'Everything made here is better' },
  store: { forge: 'Tool rack', kitchen: 'Larder', curio: 'Shelves', apothecary: 'Cellar', text: 'Room for more stock' },
  sign: { forge: 'Sign', kitchen: 'Sign', curio: 'Sign', apothecary: 'Sign', text: 'Adds to your renown' },
};
/** What a hero's like behind the counter: more people through the door (`draw`), or more from each (`price`). */
export const KEEPERS = {
  osric: { draw: 0.45, text: 'Gives free samples. More people come.' },
  gwen: { draw: 0.2, price: 0.1, text: 'Serves everyone in under four seconds.' },
  pip: { price: 0.4, text: 'Sells for more. The count’s sometimes off by one.', slips: 0.12 },
  amity: { draw: 0.3, price: 0.05, text: 'People come in for a sit down, and leave with something.' },
  merrick: { draw: 0.25, text: 'Gives the wrong change, in both directions. People love it.' },
  bjorn: { draw: 0.35, text: 'Hugs every customer. Most come back.' },
  rowan: { price: 0.2, text: 'Tells people what they need. They don’t argue.' },
  caspian: { draw: 0.15, text: 'Mostly talks to the mirror. Some come to watch.' },
  vexa: { price: 0.3, text: 'Nobody haggles with her. Nobody.' },
  nib: { draw: 0.3, price: 0.1, text: 'Salutes everybody. Has sold a lot of things to grandmothers.' },
};

export const newShop = () => ({ parts: { ...S.start }, spec: null, till: 0, stock: S.stock[0], keeper: null });
export const shopOf = (w, type) => w.building(type)[0]?.shop ?? null;
export const stockMost = (b) => S.stock[b.shop.parts.store];
export const tillMost = (w, b) => Math.round(S.till[b.shop.parts.counter] * S.dearer[b.type] * (1 + w.gain('potter', 'till')));
export const spec = (b) => (b?.shop?.spec ? S.specs[b.type].find((q) => q.id === b.shop.spec) : null);
export const price = (b) => S.price[b.shop.parts.works - 1] * S.dearer[b.type] * (1 + S.better * (b.shop.parts.counter - 1)) * (1 + (KEEPERS[b.shop.keeper]?.price ?? 0)) * (1 + S.bench * b.shop.parts.bench);
/** …and with the Pottery's best on the shelves. */
export const priceOf = (w, b) => price(b) * (1 + w.gain('potter', 'price'));
export const draw = (w, b) => 1 + w.gain('clock', 'punctual') + S.draw[b.shop.parts.window] + (KEEPERS[b.shop.keeper]?.draw ?? 0);

/** What the next level of a part would cost, or null if there isn't one. `need` is the Hall level it waits for. */
export function partCost(b, part) {
  const l = b.shop.parts[part];
  if (l >= 3) return null;
  return { gold: Math.round((S.cost[part][l] * S.dearer[b.type]) / 5) * 5, timber: S.timber[l], crystal: S.crystal[l], need: l + 1 };
}

export function improve(w, id, part) {
  const b = w.buildings.find((q) => q.id === id), c = b?.shop && partCost(b, part);
  if (!c || c.need > w.hall.level || !w.pay(c)) return false;
  b.shop.parts[part]++;
  w.stats.parts++;
  w.changed();
  w.events.emit('improved', { building: b, part });
  return true;
}

/** Choose what a shop's best at, once its works are as good as they get. */
export function specialise(w, id, which) {
  const b = w.buildings.find((q) => q.id === id);
  if (!b?.shop || b.shop.parts.works < 3 || !S.specs[b.type].some((q) => q.id === which) || b.shop.spec === which) return false;
  if (b.shop.spec && !w.pay({ gold: S.respec })) return false;
  b.shop.spec = which;
  w.changed();
  return true;
}

/** Put a hero behind the counter (or nobody). */
export function mind(w, id, hero) {
  const b = w.buildings.find((q) => q.id === id), h = hero && w.hero(hero);
  if (!b?.shop || (hero && (!h || h.at !== 'home'))) return false;
  for (const q of w.buildings) if (q.shop?.keeper === hero) q.shop.keeper = null;
  b.shop.keeper = hero || null;
  if (hero) w.ship.crew = w.ship.crew.filter((q) => q !== hero);
  return true;
}
export const minding = (w, id) => w.buildings.find((b) => b.shop?.keeper === id) ?? null;

export function collect(w, id) {
  const b = w.buildings.find((q) => q.id === id), n = Math.floor(b?.shop?.till ?? 0);
  if (!n) return 0;
  b.shop.till -= n;
  w.earn(n, b);
  w.stats.till += n;
  w.events.emit('collected', { building: b, gold: n });
  return n;
}
export const collectAll = (w) => w.buildings.filter((b) => b.shop).reduce((n, b) => n + collect(w, b.id), 0);
export const inTills = (w) => w.buildings.reduce((n, b) => n + Math.floor(b.shop?.till ?? 0), 0);
/** Is this till worth a coin over the door? */
export const tillReady = (w, b) => b.shop && b.shop.till >= Math.max(15, tillMost(w, b) * 0.3);

/** Something here could be made better, now. */
export function upgradable(w, b) {
  if (b.type === 'hall') return Boolean(SKY.hall[b.level]) && w.open(`hall${b.level + 1}`) && w.canPay(SKY.hall[b.level]);
  if (b.shop) return S.parts.some((p) => { const c = partCost(b, p); return c && c.need <= w.hall.level && w.canPay(c); });
  const c = w.growCost(b);
  return Boolean(c) && c.need <= w.hall.level && w.canPay(c);
}

// ---------------------------------------------------------------- how well known you are

export function renown(w) {
  const R = SKY.renown;
  let n = w.fame + w.drifts * R.drift + (w.hall.level - 1) * R.hall + w.trophies.length * R.trophy + w.stats.raids * R.raid + w.stats.orders * R.order + w.deeds.length * R.deed + w.gain('bandstand', 'renown') + w.markGain('renown');
  for (const i of w.isles) if (i.state === 'home') n += R.isle + (i.level - 1) * R.mark;
  for (const b of w.buildings) if (b.type !== 'hall') n += R.building + (b.shop ? S.renown[b.shop.parts.sign] : (b.level - 1) * R.building);
  return Math.floor(n);
}
export function tier(w) {
  const n = renown(w), T = SKY.renown.tiers;
  let i = 0;
  while (T[i + 1] && n >= T[i + 1].at) i++;
  return { i, n, ...T[i], next: T[i + 1] ?? null, part: T[i + 1] ? (n - T[i].at) / (T[i + 1].at - T[i].at) : 1 };
}

// ---------------------------------------------------------------- visitors

/** Who comes to call: whoever your name brings, and friends from the quiet isles. */
export const callers = (w, t = tier(w)) => [...t.who, ...w.regulars];

/** Where to stand to go in: before the door, or at the bridge to an isle a building's on. */
export function door(b) {
  if (!b.isle) return [b.x * 0.84, b.z + 1.2];
  const d = Math.hypot(b.x, b.z);
  return [(b.x / d) * SKY.home.r * 0.86, (b.z / d) * SKY.home.r * 0.86];
}

/** Goods kept back for orders this shop could fill; visitors only get what's spare. */
export const keptBack = (w, b) => Math.max(0, ...w.orders.filter((o) => o.shop === b.type && o.grade <= b.shop.parts.works).map((o) => o.n));

/** One sale over the counter. */
function sell(w, b, kind) {
  const s = b.shop, spare = s.stock - keptBack(w, b);
  if (spare < 1) return 0;
  const n = Math.min(3, 1 + Math.floor(w.rng.next() * SKY.visitors[kind])), sold = Math.min(n, spare);
  const gold = Math.round(sold * priceOf(w, b) * (0.8 + 0.4 * w.rng.next()));
  s.stock -= sold;
  if (KEEPERS[s.keeper]?.slips && w.rng.next() < KEEPERS[s.keeper].slips && s.stock > 0) s.stock--;
  s.till = Math.min(tillMost(w, b), s.till + gold);
  w.stats.sold += sold;
  return gold;
}

/** Everyone who'd have come by in `seconds`, all at once (while the party was out). */
export function tradeFor(w, seconds) {
  const shops = w.buildings.filter((b) => b.shop), t = tier(w);
  for (const b of shops) {
    b.shop.stock = Math.min(stockMost(b), b.shop.stock + S.make[b.shop.parts.works - 1]);
    const n = Math.min(6, ((seconds / t.every) * draw(w, b) * (1 + w.markGain('draw'))) / Math.max(1, shops.length));
    for (let i = 0; i < n; i++) if (i + 1 <= n || w.rng.next() < n - i) sell(w, b, w.rng.pick(callers(w, t)));
  }
}

export function updateVisitors(w, dt) {
  const shops = w.buildings.filter((b) => b.shop && !b.shut), t = tier(w);
  const open = w.phase === 'day' && shops.length && !w.raid?.here;
  w.visitWait -= dt * (shops.reduce((n, b) => n + draw(w, b), 0) / Math.max(1, shops.length)) * (1 + w.markGain('draw'));
  if (open && w.visitWait <= 0 && w.visitors.length < 7) {
    w.visitWait = t.every * w.rng.range(0.7, 1.3);
    const kind = w.rng.pick(callers(w, t)), total = shops.reduce((n, b) => n + draw(w, b), 0);
    let roll = w.rng.next() * total;
    const b = shops.find((q) => (roll -= draw(w, q)) <= 0) ?? shops[0];
    const v = { id: w.nextId++, visitor: true, kind, looks: VISITORS[kind].looks, at: 'home', x: SKY.home.pier[0] + w.rng.range(-0.2, 0.2), z: SKY.home.pier[1] - 0.3, shop: b.id, state: 'in', t: 0, face: 1, away: true, moving: true, alive: true, bag: false, speech: null, def: {} };
    w.visitors.push(v);
    if (w.rng.next() < 0.5) v.speech = { text: w.rng.pick(VISITORS[kind].hello), t: 3.2 };
  }
  for (const v of w.visitors) {
    v.t += dt;
    if (v.speech && (v.speech.t -= dt) <= 0) v.speech = null;
    const b = w.buildings.find((q) => q.id === v.shop);
    if (!b || !open) v.state = 'out';
    if (v.state === 'in') {
      if (walk(v, ...door(b), 1.25, dt, 0.3) || v.t > 14) (v.state = 'look'), (v.t = 0);
    } else if (v.state === 'look') {
      v.moving = false;
      if (v.t < 2.2) continue;
      const gold = sell(w, b, v.kind);
      if (gold) (v.bag = true), w.events.emit('sale', { building: b, gold, visitor: v });
      v.state = 'out';
      v.t = 0;
    } else if (walk(v, ...(v.z < SKY.home.r * 0.78 && Math.abs(v.x - SKY.home.pier[0]) > 0.5 ? [SKY.home.pier[0], SKY.home.r * 0.8] : SKY.home.pier), 1.45, dt, 0.25) && v.z > SKY.home.pier[1] - 0.6) v.gone = true;
    else if (v.t > 25) v.gone = true;
  }
  w.visitors = w.visitors.filter((v) => !v.gone);
}

// ---------------------------------------------------------------- orders

/** New orders come with the morning, as many as your name brings. */
export function takeOrders(w) {
  const t = tier(w), shops = w.buildings.filter((b) => b.shop);
  w.orders = w.orders.filter((o) => o.due >= w.day);
  if (!shops.length || !w.open('orders')) return;
  // A legend hears from the Sky King, once. He's in no hurry.
  if (t.i >= 4 && !w.stats.royal && !w.orders.some((o) => o.royal)) {
    const b = [...shops].sort((p, q) => q.shop.parts.works + q.shop.parts.store - p.shop.parts.works - p.shop.parts.store)[0];
    w.orders.push({ id: w.nextId++, royal: true, who: 'The Sky King', shop: b.type, grade: 3, n: Math.min(SKY.royal.goods, S.stock[3]), pay: SKY.royal.pay, extra: 'medal', due: w.day + 9999 });
    w.events.emit('royal', { state: 'asks' });
  }
  while (w.orders.filter((o) => !o.royal).length < t.orders) {
    const b = w.rng.pick(shops), works = b.shop.parts.works, grade = Math.max(1, Math.min(3, works + (w.rng.next() < 0.18 ? 1 : 0) - (w.rng.next() < 0.3 ? 1 : 0)));
    const [lo, hi] = SKY.orders.goods, n = Math.min(stockMost(b), Math.round(w.rng.range(lo, lo + ((hi - lo) * (t.i + 1)) / 4)));
    const pay = Math.round((n * S.price[grade - 1] * S.dearer[b.type] * SKY.orders.pays * (1 + 0.12 * t.i)) / 5) * 5;
    const extra = t.i > 2 && w.rng.next() < 0.3 ? 'keepsake' : w.rng.next() < 0.45 ? w.rng.pick(['timber', 'crystal']) : null;
    w.orders.push({ id: w.nextId++, who: w.rng.pick(BUYERS[w.rng.int(0, t.i)]), shop: b.type, grade, n, pay, extra, due: w.day + SKY.orders.days - 1 });
  }
}
export function canFill(w, o) {
  const b = w.building(o.shop)[0];
  return Boolean(b?.shop && b.shop.parts.works >= o.grade && b.shop.stock >= o.n);
}
export function fillOrder(w, id) {
  const o = w.orders.find((q) => q.id === id);
  if (!o || !canFill(w, o)) return false;
  const b = w.building(o.shop)[0];
  b.shop.stock -= o.n;
  w.orders = w.orders.filter((q) => q !== o);
  w.stats.orders++;
  w.earn(o.pay, b);
  if (o.royal) {
    w.stats.royal = 1;
    w.fame += SKY.royal.fame;
    w.haul({ crystal: SKY.royal.crystal }, b);
    w.changed();
    w.events.emit('royal', { state: 'thanks' });
  } else if (o.extra === 'keepsake') w.findKeepsake() ?? w.earn(60, b);
  else if (o.extra) w.haul({ [o.extra]: 3 + tier(w).i }, b);
  w.events.emit('orderFilled', { order: o });
  return true;
}

// ---------------------------------------------------------------- Mr Grimble, across the way

/** Of a morning: does he set up shop today? (He only bothers with somewhere famous.) */
export function rivalCalls(w) {
  const R = SKY.rival;
  if (tier(w).i < R.tier || w.rival || w.day < w.rivalDay) return;
  w.rival = { from: w.stats.sold, need: Math.min(R.most, R.sales + R.more * w.rivalWins) };
  w.events.emit('rival', { state: 'here', need: w.rival.need });
}
/** What you've sold since he set up. */
export const rivalSold = (w) => (w.rival ? w.stats.sold - w.rival.from : 0);
/** Of an evening's end: who sold more? */
export function rivalDone(w) {
  if (!w.rival) return;
  const R = SKY.rival, won = rivalSold(w) >= w.rival.need, gold = won ? R.gold + R.step * w.rivalWins : 0;
  w.rival = null;
  w.rivalDay = w.day + w.rng.int(...R.every);
  if (won) {
    w.rivalWins++;
    w.fame += R.fame;
    w.earn(gold, w.hall);
  }
  w.events.emit('rival', { state: won ? 'won' : 'lost', gold, wins: w.rivalWins });
}

// ---------------------------------------------------------------- the travelling merchant, and Pip's back room

const FINDS = {
  timber: { name: 'A bundle of timber', cost: 45, does: (w) => w.haul({ timber: 6 }) },
  crystal: { name: 'A box of crystal', cost: 70, does: (w) => w.haul({ crystal: 5 }) },
  keepsake: { name: 'Something in a box', cost: 95, can: (w) => w.keepsakesLeft().length > 0, does: (w) => w.findKeepsake() },
  book: { name: 'A book, only slightly chewed', cost: 160, can: (w) => w.booksLeft() > 0, does: (w) => w.findBook() },
  recipe: { name: 'A recipe on the back of a map', cost: 80, can: (w) => w.recipesLeft().length > 0, does: (w) => w.findRecipe() },
  egg: { name: 'An egg. He won’t say whose', cost: 130, can: (w) => w.petsLeft().length > 0, does: (w) => w.findEgg() },
  potion: { name: 'Two bottles, unlabelled', cost: 40, can: (w) => w.level('apothecary') > 0, does: (w) => { const k = w.rng.pick(['mend', 'sneeze']); w.potions[k] = (w.potions[k] ?? 0) + 2; } },
};
export const findOf = (k) => FINDS[k];
export const merchantFriend = (w) => w.stats.bought >= SKY.merchant.friend;

export function merchantCalls(w) {
  if (w.merchant && w.day > w.merchant.until) w.merchant = null;
  if (w.merchant || !w.level('market') || w.day < w.merchantDay) return;
  const kinds = w.rng.shuffle(Object.keys(FINDS).filter((k) => !FINDS[k].can || FINDS[k].can(w))).slice(0, w.gain('market', 'finds'));
  const off = merchantFriend(w) ? 0.8 : 1;
  w.merchant = { until: w.day + (w.isle('dragon').state === 'home' ? 1 : 0), items: kinds.map((k) => ({ k, cost: Math.round((FINDS[k].cost * off * w.rng.range(0.85, 1.2)) / 5) * 5, sold: false })) };
  w.merchantDay = w.day + (merchantFriend(w) ? SKY.merchant.sooner : SKY.merchant.every);
  w.events.emit('merchant', {});
}
export function buyFind(w, i) {
  const it = w.merchant?.items[i];
  if (!it || it.sold || !w.pay({ gold: it.cost })) return false;
  it.sold = true;
  w.stats.bought++;
  const got = FINDS[it.k].does(w);
  w.events.emit('found', { kind: it.k, got });
  return true;
}
/** Swap some of one material for some of the other, at the Market. */
export function swap(w, from) {
  const [a, b] = SKY.swap, to = from === 'timber' ? 'crystal' : 'timber';
  if (!w.level('market') || !w.pay({ [from]: a })) return false;
  w.haul({ [to]: b }, w.building('market')[0]);
  return true;
}
/** Pip's back room opens once he's been about a while. One box a day, contents uncertain. */
export const backRoom = (w) => Boolean(w.hero('pip') && w.hero('pip').level >= 5 && w.level('market'));
export const BOX = 55;
export function buyBox(w) {
  if (!backRoom(w) || w.boxDay === w.day || w.hero('pip').at !== 'home' || !w.pay({ gold: BOX })) return null;
  w.boxDay = w.day;
  const roll = w.rng.next();
  let got;
  if (roll < 0.16) got = { say: 'It’s empty. “Ah,” says Pip. “It’s an INVISIBLE one.” He gives you half back.', gold: 28 };
  else if (roll < 0.45) got = { say: 'It’s full of coins. Pip looks as surprised as you do.', gold: 60 + Math.round(w.rng.next() * 90) };
  else if (roll < 0.65) got = { say: 'Good dry timber, with somebody’s name sanded off.', timber: 9 };
  else if (roll < 0.85) got = { say: 'Crystals, wrapped in a bishop’s sock.', crystal: 7 };
  else got = { say: 'It rattles. It’s something rather nice.', keepsake: w.findKeepsake() };
  if (got.keepsake === null) got.gold = 120;
  if (got.gold) w.earn(got.gold, w.hero('pip'));
  w.haul(got, w.hero('pip'));
  w.events.emit('box', got);
  return got;
}

/** What's in the Curio Shop's window today: a keepsake or so nobody has. */
export function stockCurio(w) {
  const n = w.level('curio');
  w.curio = n ? w.rng.shuffle(w.keepsakesLeft()).slice(0, n).map((k) => ({ k, cost: Math.round(w.rng.range(80, 120) / 5) * 5, sold: false })) : [];
}
export function buyCurio(w, i) {
  const it = w.curio[i];
  if (!it || it.sold || !w.keepsakesLeft().includes(it.k) || !w.pay({ gold: it.cost })) return false;
  it.sold = true;
  w.keepsakes.push(it.k);
  w.events.emit('found', { kind: 'keepsake', got: it.k });
  return true;
}

// ---------------------------------------------------------------- wages, and what they're spent on

const FOND = { osric: 'armour', gwen: 'weapon', pip: 'weapon', amity: 'armour', merrick: 'weapon', bjorn: 'weapon', rowan: 'armour', caspian: 'armour', vexa: 'weapon', nib: 'armour' };

/** What a hero's saving up for at the Smithy: { what, grade, cost }, or null when there's nothing better to be had there. */
export function wants(w, h) {
  const b = w.building('forge')[0];
  if (!b) return null;
  const { weapon, armour } = h.gear, first = FOND[h.id], other = first === 'weapon' ? 'armour' : 'weapon';
  const what = h.gear[first] <= h.gear[other] ? first : other, grade = Math.min(weapon, armour, h.gear[what]) + 1;
  if (grade > 3) return null;
  const haggle = h.id === 'pip' ? 0.8 : 1;
  return { what, grade, cost: Math.round((SKY.gear.cost[grade] * haggle) / 5) * 5, can: b.shop.parts.works >= grade };
}
const GEAR_WORDS = {
  osric: ['ladle', 'coat of mail'], gwen: ['bow', 'cloak'], pip: ['pair of knives', 'coat'], amity: ['staff', 'habit'], merrick: ['staff', 'robe'],
  bjorn: ['axe', 'furs'], rowan: ['staff', 'coat of leaves'], caspian: ['sword', 'suit of plate'], vexa: ['cutlass', 'coat'], nib: ['flag', 'helmet'],
};
export const gearName = (id, what, grade) => (grade ? `${SKY.gear.names[grade]} ${GEAR_WORDS[id][what === 'weapon' ? 0 : 1]}` : `own ${GEAR_WORDS[id][what === 'weapon' ? 0 : 1]}`);

function wear(w, h, it, by) {
  h.gear[it.what] = it.grade;
  h.cheer = 1.6;
  w.changed();
  w.stats.gear++;
  w.events.emit('bought', { hero: h, ...it, by, name: gearName(h.id, it.what, it.grade) });
}
/** You put in whatever a hero's short of for the next thing they want. */
export function chipIn(w, id) {
  const h = w.hero(id), it = h && wants(w, h);
  if (!it?.can || h.at !== 'home') return false;
  const short = Math.max(0, it.cost - Math.floor(h.purse));
  if (short && !w.pay({ gold: short })) return false;
  h.purse = Math.max(0, h.purse - it.cost);
  wear(w, h, it, short ? 'you' : null);
  w.say(h, 'buys', true);
  return true;
}
export const shortBy = (w, h) => { const it = wants(w, h); return it ? Math.max(0, it.cost - Math.floor(h.purse)) : 0; };

/** Everyone who went shares the wages of a trip. */
export function payWages(w, gold, crew) {
  if (!crew.length || gold <= 0) return 0;
  const each = (gold * SKY.gear.wages) / crew.length;
  for (const h of crew) h.purse += each;
  return Math.round(each * crew.length);
}

// ---------------------------------------------------------------- evenings

/** The lamps are lit: who goes to the shops, and which games there are tonight. */
export function startEvening(w) {
  w.phase = 'evening';
  w.chat = null;
  w.visitors.forEach((v) => (v.state = 'out'));
  w.stats.evenings++;
  const home = w.heroes.filter((h) => h.at === 'home');
  together(w, home, SKY.bonds.evening);
  w.evening = { t: 0, shopping: [], games: w.gamesTonight(), played: [], fireside: 5 };
  const smithy = w.building('forge')[0];
  if (smithy) for (const h of home) {
    const it = wants(w, h);
    if (it?.can && h.purse >= it.cost) w.evening.shopping.push({ hero: h.id, shop: smithy.id });
    else if (h.id === 'bjorn') {
      const friend = home.find((q) => { const o = q !== h && wants(w, q); return o && o.can && q.purse < o.cost && h.purse >= o.cost; });
      if (friend) w.evening.shopping.push({ hero: 'bjorn', shop: smithy.id, present: friend.id });
    }
  }
  w.events.emit('evening', { day: w.day });
}

/** Where a hero should be of an evening: off to a shop, or at their place by the fire. True while it holds them. */
export function evenOut(w, h, dt, speed) {
  const E = w.evening, job = E.shopping.find((q) => q.hero === h.id);
  if (job) {
    const b = w.buildings.find((q) => q.id === job.shop);
    if (!b || E.t > 40) return finishJob(w, h, job), true;
    if (walk(h, ...door(b), speed * 0.75, dt, 0.35)) {
      job.t = (job.t ?? 0) + dt;
      h.goal = 'shop';
      h.moving = false;
      h.away = true;
      if (job.t > 1.1) finishJob(w, h, job);
    }
    return true;
  }
  const seats = w.heroes.filter((q) => q.at === 'home'), i = seats.indexOf(h), a = (i / Math.max(4, seats.length)) * Math.PI * 2 - 0.5;
  const [fx, fz] = SKY.home.fire;
  if (walk(h, fx + Math.cos(a) * 1.55, fz + Math.sin(a) * 1.3, speed * 0.6, dt, 0.18)) {
    h.moving = false;
    h.goal = 'fire';
    h.face = Math.cos(a) > 0 ? -1 : 1;
    h.away = Math.sin(a) > 0.35;
  }
  return true;
}
function finishJob(w, h, job) {
  w.evening.shopping = w.evening.shopping.filter((q) => q !== job);
  const f = job.present && w.hero(job.present), it = wants(w, f || h);
  if (!it?.can || h.purse < it.cost) return;
  h.purse -= it.cost;
  if (f) (h.done.presents = (h.done.presents ?? 0) + 1), w.closer(h.id, f.id, 1);
  wear(w, f || h, it, f ? h.id : null);
  w.say(h, 'buys', true);
}
/** Whatever was still to be bought, when the player turns in early. */
export function finishShopping(w) {
  for (const job of [...w.evening.shopping]) finishJob(w, w.hero(job.hero), job);
}
export const favourite = (id) => FOND[id];
export const nameOf = (id) => CAST[id].name.replace('Ser ', '');
