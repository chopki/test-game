/**
 * What's standing about in town that isn't a building: only to look at, but for the noticeboard (tap it for the orders). More of it appears as
 * the Hall is raised, and a building that's grown as far as it goes has something put out beside its door.
 */
export const DECOR = [
  { id: 'signpost', x: 2.05, z: 5.35, hall: 1 },
  { id: 'bollard', x: 1.75, z: 7.25, hall: 1, size: 0.62 },
  { id: 'keg', x: -4.95, z: -1.3, hall: 1, size: 0.8 },
  { id: 'lamp', x: 0.1, z: 5.95, hall: 1, glow: 2.05 },
  { id: 'well', x: 1.95, z: -1.1, hall: 1, size: 0.86 },
  { id: 'bench', x: -1.55, z: 2.55, hall: 1, size: 0.9 },
  { id: 'daisies', x: 1.75, z: 0.15, hall: 2, size: 0.8 },
  { id: 'lamp', x: 2.0, z: 4.05, hall: 2, glow: 2.05 },
  { id: 'hay', x: -5.6, z: 0.75, hall: 2, size: 0.8 },
  { id: 'berries', x: 5.55, z: 0.35, hall: 2, size: 0.8 },
  { id: 'lantern', x: -1.75, z: 0.45, hall: 2, glow: 1.0, dx: 0.27 },
  { id: 'picnic', x: 1.65, z: 2.55, hall: 2, size: 0.8 },
  { id: 'brazier', x: -1.95, z: -0.55, hall: 3, glow: 1.25, size: 0.8 },
  { id: 'brazier', x: 1.35, z: -0.35, hall: 3, glow: 1.25, size: 0.8 },
  { id: 'glowcaps', x: -5.35, z: 3.45, hall: 3, glow: 0.45, size: 0.8 },
  { id: 'apples', x: 5.2, z: 3.0, hall: 3, size: 0.8 },
  { id: 'amphora', x: 5.0, z: -2.1, hall: 3, size: 0.8 },
];
/** The orders are pinned up here once they start to come. */
export const BOARD = { id: 'noticeboard', x: -0.45, z: 4.5, size: 0.86 };
/** Put out beside a building at its best. */
export const BESIDE = {
  forge: 'grindstone', kitchen: 'hearth', curio: 'loom', carpenter: 'woodbench', potter: 'wheel', herbalist: 'dryrack', market: 'pumpkins', mill: 'hay', rangers: 'glowcaps', inn: 'keg', apothecary: 'dryrack',
};
