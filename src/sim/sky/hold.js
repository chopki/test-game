/**
 * The ship's hold. Whatever's won on an isle is stowed here, and unloaded into your stores when she's back at the jetty. `things` are the odd
 * finds ({ kind, k }): keepsakes, books, eggs, recipes, creatures and trophies. What was in it last time is kept to look back at.
 */
export const empty = () => ({ gold: 0, timber: 0, crystal: 0, things: [] });

/** Stow something found; at home it's simply yours. */
export function stow(w, kind, k = null) {
  if (w.exp) w.hold.things.push({ kind, k });
}

/** Back at the jetty: everything ashore. */
export function unload(w, isle) {
  const h = w.hold;
  w.gold += h.gold;
  w.mats.timber += h.timber;
  w.mats.crystal += h.crystal;
  w.lastHaul = { ...h, name: isle.def.name };
  w.hold = empty();
  w.events.emit('unloaded', { haul: w.lastHaul });
}

/** Have a look inside. */
export function look(w) {
  w.stats.hold++;
  return w.scene === 'isle' ? w.hold : w.lastHaul;
}
