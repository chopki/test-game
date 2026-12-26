import { SKY } from '../config.js';
import { FRIENDS } from './tales.js';
import { SHOPS, tier } from './town.js';

/** Deeds: things worth doing, big and small, each with a prize to claim. `count` says how far along it is, out of `of`. */
const isles = (w) => w.isles.filter((i) => i.state === 'home').length;
const best = (w) => Math.max(0, ...w.heroes.map((h) => h.level));
const parts = (w) => w.buildings.reduce((n, b) => n + (b.shop ? SKY.shops.parts.filter((p) => b.shop.parts[p] >= 3).length : 0), 0);
export const DEEDS = [
  { id: 'crew3', name: 'Good company', text: 'Have three heroes', of: 3, count: (w) => w.heroes.length, prize: { gold: 40 } },
  { id: 'slain50', name: 'A bit of a scuffle', text: 'Beat 50 foes', of: 50, count: (w) => w.stats.slain, prize: { gold: 60 } },
  { id: 'eve3', name: 'Early nights', text: 'Spend three evenings by the fire', of: 3, count: (w) => w.stats.evenings, prize: { timber: 4 } },
  { id: 'gear1', name: 'Dressed for it', text: 'Heroes buy three pieces of gear', of: 3, count: (w) => w.stats.gear, prize: { gold: 60 } },
  { id: 'parts6', name: 'Open for business', text: 'Improve six parts of your shops', of: 6, count: (w) => w.stats.parts, prize: { gold: 80, timber: 4 } },
  { id: 'orders3', name: 'As ordered', text: 'Fill three orders', of: 3, count: (w) => w.stats.orders, prize: { gold: 70 } },
  { id: 'raid1', name: 'Not today, thank you', text: 'See off a raid', of: 1, count: (w) => w.stats.raids, prize: { gold: 80 } },
  { id: 'games5', name: 'A good sport', text: 'Play five evening games', of: 5, count: (w) => w.stats.games, prize: { crystal: 3 } },
  { id: 'scene1', name: 'Getting on', text: 'See two heroes become friends', of: 1, count: (w) => w.stats.scenes, prize: { gold: 60 } },
  { id: 'choices5', name: 'It takes all sorts', text: 'Meet five odd things on the way', of: 5, count: (w) => w.stats.choices, prize: { crystal: 4 } },
  { id: 'errands5', name: 'Postcards', text: 'Send out five errands', of: 5, count: (w) => w.stats.errands, prize: { gold: 90 } },
  { id: 'drift5', name: 'Drifters', text: 'Win five drifting isles', of: 5, count: (w) => w.drifts, prize: { timber: 6, crystal: 4 } },
  { id: 'isles3', name: 'A small archipelago', text: 'Bring home three isles', of: 3, count: isles, prize: { gold: 200 } },
  { id: 'level8', name: 'Seasoned', text: 'Get a hero to level 8', of: 8, count: best, prize: { gold: 160 } },
  { id: 'shops4', name: 'The high street', text: 'Have all four shops', of: 4, count: (w) => SHOPS.filter((s) => w.level(s)).length, prize: { gold: 150, timber: 6 } },
  { id: 'known', name: 'Well known', text: 'Become well known', of: 1, count: (w) => (tier(w).i >= 2 ? 1 : 0), prize: { crystal: 6 } },
  { id: 'recipes', name: 'A varied diet', text: 'Learn all eight recipes', of: 8, count: (w) => w.recipes.length, prize: { gold: 240 } },
  { id: 'keepsakes10', name: 'Bits and bobs', text: 'Find ten keepsakes', of: 10, count: (w) => w.keepsakes.length + w.heroes.filter((h) => h.keepsake).length, prize: { crystal: 8 } },
  { id: 'part3', name: 'The best there is', text: 'Finish four parts of your shops', of: 4, count: parts, prize: { gold: 300 } },
  { id: 'raid9', name: 'Three new leaves', text: 'Win round all three captains', of: 3, count: (w) => Object.values(w.captains).filter((n) => n >= 3).length, prize: { gold: 400, crystal: 10 } },
  { id: 'pets3', name: 'Small feet', text: 'Look after three creatures', of: 3, count: (w) => w.pets.length, prize: { gold: 220 } },
  { id: 'treasure3', name: 'Lost and found', text: 'Find three heroes’ treasures', of: 3, count: (w) => w.heroes.filter((h) => h.treasure === 2).length, prize: { gold: 300 } },
  { id: 'orders25', name: 'By appointment', text: 'Fill 25 orders', of: 25, count: (w) => w.stats.orders, prize: { gold: 400 } },
  { id: 'drift20', name: 'Further out', text: 'Win 20 drifting isles', of: 20, count: (w) => w.drifts, prize: { timber: 20, crystal: 20 } },
  { id: 'friends', name: 'Thick as thieves', text: 'See five pairs become the best of friends', of: 5, count: (w) => FRIENDS.filter((f) => (w.scenes[[...f.pair].sort().join('+')] ?? 0) >= 3).length, prize: { gold: 500 } },
  { id: 'legend', name: 'A name in lights', text: 'Become legendary', of: 1, count: (w) => (tier(w).i >= 4 ? 1 : 0), prize: { gold: 600, crystal: 20 } },
  { id: 'isles7', name: 'The whole sky', text: 'Bring home every isle', of: 7, count: isles, prize: { gold: 1000 } },
  { id: 'ways3', name: 'A bit of quiet', text: 'Call at three quiet isles', of: 3, count: (w) => Object.keys(w.ways).length, prize: { gold: 120, timber: 6 } },
  { id: 'ways11', name: 'Off the map', text: 'Call at every quiet isle', of: 11, count: (w) => Object.keys(w.ways).length, prize: { gold: 500, crystal: 16 } },
  { id: 'fairs2', name: 'All the fun', text: 'Go to two drifting fairs', of: 2, count: (w) => w.stats.fairs, prize: { gold: 200 } },
  { id: 'rival3', name: 'Fair competition', text: 'Outsell Mr Grimble three times', of: 3, count: (w) => w.rivalWins, prize: { gold: 350 } },
  { id: 'royal', name: 'By royal appointment', text: 'Do the Sky King a favour', of: 1, count: (w) => w.stats.royal, prize: { gold: 800 } },
  { id: 'table', name: 'Room for one more', text: 'Put ten benches at the long table', of: 10, count: (w) => w.benches, prize: { crystal: 25 } },
  { id: 'citizens', name: 'All ten', text: 'Have every hero under one roof', of: 10, count: (w) => w.heroes.length, prize: { gold: 500 } },
];
export const ready = (w, d) => !w.deeds.includes(d.id) && d.count(w) >= d.of;
export const toClaim = (w) => DEEDS.filter((d) => ready(w, d));
/** What to show: whatever can be claimed, then the next few under way. */
export const showing = (w, n = 6) => [...toClaim(w), ...DEEDS.filter((d) => !w.deeds.includes(d.id) && !ready(w, d))].slice(0, n);

export function claim(w, id) {
  const d = DEEDS.find((q) => q.id === id);
  if (!d || !ready(w, d)) return false;
  w.deeds.push(id);
  if (d.prize.gold) w.earn(d.prize.gold, w.hall);
  w.haul(d.prize, w.hall);
  w.events.emit('deed', { deed: d });
  return true;
}
