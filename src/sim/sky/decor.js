/**
 * What's standing about in town that isn't a building: to look at, and to walk round (`r`), but for the noticeboard (tap it for the orders). More of
 * it appears as the Hall is raised, and a building that's grown as far as it goes has something put out beside its door.
 */
export const DECOR = [
  { id: 'signpost', x: 2.1, z: 8.45, hall: 1, r: 0.2 },
  { id: 'bollard', x: 1.75, z: 10.3, hall: 1, size: 0.62, r: 0 },
  { id: 'lamp', x: -0.1, z: 7.4, hall: 1, glow: 2.05, r: 0.2 },
  { id: 'well', x: 2.5, z: 2.7, hall: 1, r: 0.55 },
  { id: 'bench', x: -2.3, z: 2.2, hall: 1, size: 0.9, r: 0.55 },
  { id: 'lamp', x: 1.75, z: 4.0, hall: 2, glow: 2.05, r: 0.2 },
  { id: 'lantern', x: -1.1, z: 0.0, hall: 2, glow: 1.0, dx: 0.27, r: 0.2 },
  { id: 'daisies', x: 2.4, z: -0.6, hall: 2, size: 0.8, r: 0.35 },
  { id: 'picnic', x: -2.0, z: 3.5, hall: 2, size: 0.8, r: 0.3 },
  { id: 'brazier', x: -1.6, z: -1.6, hall: 3, glow: 1.25, size: 0.8, r: 0.3 },
  { id: 'brazier', x: 1.6, z: -1.6, hall: 3, glow: 1.25, size: 0.8, r: 0.3 },
  { id: 'glowcaps', x: -8.1, z: 3.9, hall: 3, glow: 0.45, size: 0.8, r: 0.4 },
  { id: 'apples', x: 7.9, z: 3.5, hall: 3, size: 0.8, r: 0.3 },
];
/** The orders are pinned up here once they start to come. */
export const BOARD = { id: 'noticeboard', x: -0.9, z: 5.6, size: 0.9, r: 0.5 };
/** Put out beside a building at its best. */
export const BESIDE = {
  forge: 'grindstone', kitchen: 'hearth', curio: 'loom', carpenter: 'woodbench', potter: 'wheel', herbalist: 'dryrack', market: 'pumpkins', mill: 'hay', rangers: 'glowcaps', inn: 'keg', apothecary: 'dryrack',
};
/** Where that stands: on the side towards the middle of its island. */
export const beside = (b) => [b.x + ((b.isle ? b.plot % 2 : b.x > 0) ? -2.05 : 2.05), b.z + 0.75];

/** Everything standing in the town of world `w` just now: { id, x, z, r, … }. */
export function standing(w) {
  const list = DECOR.filter((d) => d.hall <= w.hall.level);
  if (w.open('orders') && w.buildings.some((b) => b.shop)) list.push(BOARD);
  for (const b of w.buildings) if (BESIDE[b.type] && !b.shut && (b.shop ? b.shop.parts.works : b.level) > 2) { const [x, z] = beside(b); list.push({ id: BESIDE[b.type], x, z, size: 0.72, r: 0.35 }); }
  return list;
}
