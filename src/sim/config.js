// All gameplay tuning lives here. The simulation reads these tables; nothing
// else should hard-code balance numbers. Adding a new building or enemy is
// (mostly) a matter of adding an entry below and a model in render/models.js.

/**
 * The map grid. `width` × `height` is the default size (World's, and the tests'); the game picks one of `sizes`
 * (square, in tiles) per map: Settings → Map size, `?size=`.
 */
export const GRID = {
  width: 40,
  height: 40,
  sizes: { small: 40, medium: 52, large: 64 },
  defaultSize: 'medium',
  // Tiles this close to the map edge are the enemy spawn zone and can't be built on.
  spawnMargin: 2,
};

export const ECONOMY = {
  startingGold: 300,
  // Fraction of the build cost returned when selling, scaled by remaining HP.
  sellRefund: 0.5,
  // Repairing a building to full costs this fraction of all it cost (build plus upgrades), scaled by the damage.
  repairCost: 0.4,
  hallRepairWorth: 400, // the Town Hall cost nothing to build; repairs reckon it at this
  waveBonusBase: 30,
  waveBonusPerWave: 10,
};

export const TIMING = {
  firstBuildPhase: 60, // seconds before wave 1 auto-starts
  buildPhase: 30, // seconds between waves
  flowRefreshInterval: 0.5, // how often enemy pathing re-reads building HP
};

/**
 * Terrain (see sim/terrain.js). Water, rock and forest block both enemies and building; fords can be waded
 * (slowly) but not built on. Enemies can't break terrain, so it shapes routes and chokepoints.
 */
export const TERRAIN = {
  clearingRadius: 6, // open tiles around the Town Hall (from its edge)
  minOpenFraction: 0.65, // of the buildable area; maps below this are regenerated with less cover
  minSpawnTilesPerSide: 8, // reachable edge tiles each spawn side must keep
  fordSpeed: 0.6, // enemy speed multiplier while wading
  fordCost: 1.5, // extra pathing cost for entering a ford tile
  forest: { scale: 0.12, threshold: 0.62, edgeBoost: 0.3 },
  rock: { scale: 0.21, threshold: 0.75, ridges: [1, 3], ridgeLength: [3, 7] },
  // A way on from every ford: its band is cleared of woods and rock for at least `fordPath` tiles on each bank, and
  // on to open ground (at most `fordPathMax`).
  water: { streamChance: 0.8, lakeChance: 0.5, fords: [1, 2], fordWidth: 3, fordPath: 3, fordPathMax: 12 },
  // Coast: on this share of maps the sea lies along one edge (`depth` tiles of sea give or take `wobble`, then
  // `beach` tiles of sand). No enemies come from the sea.
  sea: { chance: 0.35, depth: [5, 7.5], wobble: 1.4, beach: [1.2, 2.4] },
  // Hills: on this share of maps, plateaus rise from a noise field (`scale`; level 1 above thresholds[0], level 2
  // above thresholds[1]), kept `flatMargin` tiles clear of the hall's clearing and `edgeFlat` of the map edge, no
  // smaller than `minPlateau` tiles, behind cliffs with 2-wide ramps (`ramps` per plateau, `rampSpacing` apart).
  // Each level is `levelHeight` high; towers gain `rangePerLevel` range per level up, and ramps slow enemies. Arrows
  // shot up at higher ground take `uphillReload` longer to reload per level up (+50%: two-thirds the rate of fire).
  hills: {
    chance: 0.6,
    scale: 0.085,
    thresholds: [0.56, 0.7],
    flatMargin: 2,
    edgeFlat: 3,
    minPlateau: 16,
    ramps: [1, 2],
    rampSpacing: 6,
    levelHeight: 0.85,
    rangePerLevel: 1,
    rampSpeed: 0.75,
    rampCost: 0.5,
    uphillReload: 0.5,
  },
};

/**
 * The partly built fort the game starts with (when World is created with `fort: true`). Positions are tiles
 * relative to the Town Hall's top-left tile (the hall covers 0..2). Walls are runs from one tile to another;
 * the gaps are left for the player to close. The gatehouse and towers go into the wall lines (replacing the walls
 * under them). Starter buildings sell for nothing (ECONOMY.sellRefund doesn't apply to them).
 */
export const START_FORT = {
  walls: [
    [-4, -4, 3, -4], // north, open at the north-east corner
    [-4, -4, -4, 7], // west
    [-1, 7, 7, 7], // south, with the gate (a gap next to the south-west corner)
    [7, 2, 7, 7], // east, open at the north-east corner
  ],
  gatehouse: { x: 1, z: 6 }, // across the south wall (the side the camera faces)
  towers: [{ type: 'archerTower', x: -4, z: 1 }], // in the west wall
};

export const PATHING = {
  // Each HP point on a blocking building costs this many "tiles" of detour.
  // A full-HP wall (400hp) is worth a 10-tile detour: enemies will walk around
  // short walls but smash through long ones (or damaged ones).
  breachCostPerHp: 1 / 40,
};

/**
 * Building definitions.
 *  size      footprint in tiles (size x size)
 *  height    world height, used for projectile origin and health bar placement
 *  attack    optional; any building with an attack acts as a tower:
 *              kind      'projectile' (default) fires at one target; 'pulse' hits everything in range at once
 *              minRange  enemies closer than this can't be targeted (siege weapons)
 *              splash    radius of area damage where a projectile lands (0 = single target)
 *              slow      { factor, duration }: speed multiplier applied to enemies hit
 */
export const BUILDINGS = {
  townHall: {
    name: 'Town Hall',
    description: 'The heart of your town. If it falls, the game is over.',
    size: 3,
    maxHp: 2500,
    cost: 0,
    buildable: false,
    height: 2.2,
    attack: {
      range: 5,
      damage: 8,
      cooldown: 1.0,
      projectile: 'arrow',
      projectileSpeed: 16,
      splash: 0,
      arc: 0.5,
    },
  },
  wall: {
    name: 'Castle Wall',
    description: 'Cheap and sturdy. Enemies must walk around or smash through. Drag to build a line.',
    size: 1,
    maxHp: 400,
    cost: 10,
    buildable: true,
    hotkey: '1',
    height: 1.3,
  },
  archerTower: {
    name: 'Archer Tower',
    description: 'Fast, accurate single-target arrows.',
    size: 2,
    maxHp: 300,
    cost: 75,
    buildable: true,
    hotkey: '2',
    height: 2.2,
    attack: {
      range: 7,
      damage: 14,
      cooldown: 0.8,
      projectile: 'arrow',
      projectileSpeed: 18,
      splash: 0,
      arc: 0.4,
    },
  },
  cannonTower: {
    name: 'Cannon Tower',
    description: 'Slow, heavy shots that damage every enemy in the blast.',
    size: 2,
    maxHp: 500,
    cost: 150,
    buildable: true,
    hotkey: '3',
    height: 1.1,
    attack: {
      range: 6,
      damage: 40,
      cooldown: 2.2,
      projectile: 'cannonball',
      projectileSpeed: 9,
      splash: 1.6,
      arc: 2.0,
    },
  },
  magicSpire: {
    name: 'Magic Spire',
    description: 'Pulses arcane energy, damaging and slowing every enemy around it.',
    size: 2,
    maxHp: 350,
    cost: 125,
    buildable: true,
    hotkey: '4',
    height: 1.5,
    attack: {
      kind: 'pulse',
      range: 3.5,
      damage: 12,
      cooldown: 1.4,
      slow: { factor: 0.6, duration: 1.5 },
    },
  },
  catapult: {
    name: 'Catapult',
    description: 'Lobs boulders a long way for heavy area damage, but cannot hit enemies close by.',
    size: 2,
    maxHp: 300,
    cost: 180,
    buildable: true,
    hotkey: '5',
    height: 1.2,
    attack: {
      range: 10,
      minRange: 3,
      damage: 55,
      cooldown: 3.5,
      projectile: 'boulder',
      projectileSpeed: 8,
      splash: 1.8,
      arc: 4,
    },
  },
  barracks: {
    name: 'Barracks',
    description: 'Trains soldiers in red who march out to meet the enemy near it and hold them up while your towers work.',
    size: 2,
    maxHp: 450,
    cost: 120,
    buildable: true,
    hotkey: '6',
    height: 1.4,
    // Trains one man every `every` seconds, in `roster` order, until `garrison` of its men are alive (see TROOPS).
    trains: { roster: ['swordsman', 'swordsman', 'archer'], garrison: 3, every: 8 },
    // Conquest: the men it adds to each wave's squad (CONQUEST.squad) and the extra health they march with.
    levy: { men: {}, hp: 0 },
  },
  flagFort: {
    name: 'Flag Fort',
    description: 'Conquest: a stockade round a flag you hold. Gives territory round it, pays gold, lets you have another Barracks, and the flag can\'t be taken while it stands.',
    size: 2,
    maxHp: 900,
    cost: 220,
    buildable: true,
    conquest: true, // Conquest only, and only on a flag you hold (see World.canPlace)
    hotkey: '7',
    height: 1.8,
    attack: {
      range: 6,
      damage: 12,
      cooldown: 1.2,
      projectile: 'arrow',
      projectileSpeed: 18,
      splash: 0,
      arc: 0.4,
    },
  },
  // Realm only (`realm: true`; see REALM and sim/realm/): guilds, whose heroes act on their own, and the smithy where
  // they buy their gear. A guild houses up to REALM.guildCap heroes of its class (REALM.classes), each hired for its cost.
  warriorsHall: {
    name: "Warriors' Hall",
    description: 'Realm: a guild of Men-at-arms. They defend the town, hunt raiders and raid lairs when they feel strong enough.',
    size: 2,
    maxHp: 600,
    cost: 80,
    buildable: true,
    realm: true,
    guild: 'manAtArms',
    hotkey: '7',
    height: 1.5,
  },
  rangersLodge: {
    name: "Rangers' Lodge",
    description: 'Realm: a lodge of Rangers. They explore the wilds, find the lairs and shoot beasts and outlaws from afar.',
    size: 2,
    maxHp: 320,
    cost: 70,
    buildable: true,
    realm: true,
    guild: 'ranger',
    hotkey: '8',
    height: 1.3,
  },
  roguesDen: {
    name: "Rogues' Den",
    description: 'Realm: a den of Rogues. Cheap, quick and greedy: first to any bounty, last to stand and fight, and they pay less tax.',
    size: 2,
    maxHp: 300,
    cost: 60,
    buildable: true,
    realm: true,
    guild: 'rogue',
    hotkey: '9',
    height: 1.2,
  },
  smithy: {
    name: 'Smithy',
    description: 'Realm: heroes buy better weapons and armour here with their own gold, and you take a tax on each sale. Forge a new tier to sell better gear.',
    size: 2,
    maxHp: 350,
    cost: 50,
    buildable: true,
    realm: true,
    shop: true,
    hotkey: '0',
    height: 1.3,
  },
  // Realm's lairs (see REALM.lairs): an outlaw camp in the wilds. Not built by anyone, and not on the grid.
  outlawCamp: {
    name: 'Outlaw Camp',
    description: 'A camp of outlaws in the wilds. Its men raid the town now and then, more often as it grows. Clear its guards and burn it down.',
    size: 2,
    maxHp: 420,
    cost: 0,
    buildable: false,
    realm: true,
    lair: true,
    height: 1.2,
  },
  gatehouse: {
    name: 'Gatehouse',
    description: "The fort's log gatehouse. While it stands, enemies can't get through: they must smash it or find another way in.",
    size: 2,
    maxHp: 1200,
    cost: 0,
    buildable: false, // only comes with the starting fort
    height: 2.5,
  },
};

/**
 * Upgrades: every tower, wall and the Town Hall has five stages (after the reference's upgrade rows), the Barracks
 * three. `stages[type]` lists them from stage 1 (the building as built, BUILDINGS above) on; each later stage gives its upgrade `cost`
 * and only the stats it changes (`maxHp`, `height`, and `attack` fields), the rest carry on from the stage before.
 * No building may stand more than `aboveHall` stages above the Town Hall, so the hall's upgrades open the way.
 */
export const UPGRADES = {
  maxStage: 5,
  aboveHall: 1,
  stages: {
    townHall: [
      { name: 'Timber Hall' },
      { name: 'Stone Keep', height: 2.6, cost: 200, maxHp: 3200, attack: { damage: 11 } },
      { name: 'Fortified Keep', height: 2.7, cost: 350, maxHp: 4000, attack: { damage: 14, range: 5.5 } },
      { name: 'Castle', height: 2.9, cost: 550, maxHp: 5000, attack: { damage: 18 } },
      { name: 'Citadel', height: 3.3, cost: 800, maxHp: 6200, attack: { damage: 24, range: 6 } },
    ],
    wall: [
      { name: 'Wooden Palisade' },
      { name: 'Reinforced Palisade', cost: 8, maxHp: 600 },
      { name: 'Dry Stone Wall', height: 0.85, cost: 14, maxHp: 900 },
      { name: 'Stone Battlements', height: 1.3, cost: 22, maxHp: 1300 },
      { name: 'Citadel Wall', height: 1.6, cost: 34, maxHp: 1800 },
    ],
    archerTower: [
      { name: 'Watchtower' },
      { name: 'Guard Tower', cost: 60, maxHp: 380, attack: { damage: 18 } },
      { name: 'Stone Tower', height: 2.75, cost: 100, maxHp: 480, attack: { damage: 22, range: 7.5 } },
      { name: 'Arrow Keep', height: 2.8, cost: 150, maxHp: 600, attack: { damage: 28, cooldown: 0.7 } },
      { name: 'Royal Tower', height: 3.05, cost: 220, maxHp: 760, attack: { damage: 36, range: 8 } },
    ],
    cannonTower: [
      { name: 'Cannon Emplacement' },
      { name: 'Gun Platform', cost: 110, maxHp: 620, attack: { damage: 52 } },
      { name: 'Stone Battery', height: 1.25, cost: 170, maxHp: 760, attack: { damage: 64, range: 6.5, splash: 1.8 } },
      { name: 'Bombard Tower', height: 1.7, cost: 240, maxHp: 920, attack: { damage: 80, cooldown: 2.0 } },
      { name: 'Great Bastion', height: 1.4, cost: 320, maxHp: 1100, attack: { damage: 100, range: 7, splash: 2.1 } },
    ],
    magicSpire: [
      { name: 'Crystal Cairn' },
      { name: 'Rune Circle', cost: 90, maxHp: 430, attack: { damage: 15 } },
      { name: 'Mage Spire', height: 2.4, cost: 140, maxHp: 520, attack: { damage: 19, range: 4 } },
      { name: 'Arcane Tower', height: 2.7, cost: 200, maxHp: 620, attack: { damage: 24, slow: { factor: 0.5, duration: 1.8 } } },
      { name: 'Starfall Spire', height: 3.0, cost: 280, maxHp: 740, attack: { damage: 30, range: 4.5 } },
    ],
    // Barracks have three stages: more men (and in Conquest, bigger and tougher squads each wave).
    barracks: [
      { name: 'Barracks' },
      {
        name: 'Drill Yard',
        height: 1.5,
        cost: 140,
        maxHp: 600,
        trains: { roster: ['swordsman', 'swordsman', 'archer'], garrison: 4, every: 7 },
        levy: { men: { swordsman: 1, archer: 1 }, hp: 0.15 },
      },
      {
        name: 'Garrison Hall',
        height: 1.75,
        cost: 240,
        maxHp: 800,
        trains: { roster: ['swordsman', 'archer', 'knight'], garrison: 5, every: 6 },
        levy: { men: { swordsman: 2, archer: 1, knight: 1 }, hp: 0.3 },
      },
    ],
    catapult: [
      { name: 'Catapult' },
      { name: 'Reinforced Catapult', height: 1.4, cost: 130, maxHp: 370, attack: { damage: 70 } },
      { name: 'Mangonel', height: 1.65, cost: 200, maxHp: 450, attack: { damage: 88, range: 11 } },
      { name: 'Trebuchet', height: 1.65, cost: 280, maxHp: 540, attack: { damage: 110, splash: 2.1 } },
      { name: 'Great Trebuchet', height: 2.0, cost: 380, maxHp: 650, attack: { damage: 140, range: 12, cooldown: 3.1 } },
    ],
  },
};

/**
 * Enemy definitions: a human army that marches in squads.
 *  speed     tiles per second
 *  damage    per hit (or per shot) against buildings; siege engines hit far harder than men
 *  ranged    optional: { range, projectile, projectileSpeed, arc, prefer }. Ranged enemies stop and shoot a
 *            building within `range` (measured to its nearest edge) instead of walking up to it. `prefer`:
 *            'towers' (shoot the nearest tower, else whatever blocks their path) or 'breach' (shoot whatever
 *            blocks their path, else the nearest tower)
 *  siege     a siege engine (it can only damage buildings; drawn as a machine with its crew)
 *  threat    wave-budget cost per enemy; waves are filled with squads up to a threat budget
 *  weight    relative chance of a squad of this type being picked when filling a wave
 *  squad     [min, max] enemies per squad; `escort`: { type, count } that march with it
 *  plural    for the wave preview
 */
export const ENEMIES = {
  swordsman: {
    name: 'Swordsman',
    plural: 'Swordsmen',
    maxHp: 70,
    speed: 0.88,
    damage: 6,
    attackCooldown: 1.0,
    reward: 4,
    threat: 1,
    weight: 5,
    minWave: 1,
    height: 0.95,
    squad: [3, 5],
  },
  pikeman: {
    name: 'Pikeman',
    plural: 'Pikemen',
    maxHp: 100,
    speed: 0.76,
    damage: 5,
    attackCooldown: 1.1,
    reward: 5,
    threat: 1,
    weight: 3,
    minWave: 2,
    height: 0.95,
    squad: [3, 4],
  },
  archer: {
    name: 'Archer',
    plural: 'Archers',
    maxHp: 45,
    speed: 0.84,
    damage: 3,
    attackCooldown: 1.6,
    ranged: { range: 5, projectile: 'arrow', projectileSpeed: 14, arc: 0.6, prefer: 'towers' },
    reward: 4,
    threat: 1,
    weight: 3,
    minWave: 3,
    height: 0.9,
    squad: [3, 4],
  },
  ram: {
    name: 'Battering Ram',
    plural: 'Battering Rams',
    maxHp: 450,
    speed: 0.44,
    damage: 90,
    attackCooldown: 2.2,
    siege: true,
    reward: 18,
    threat: 6,
    weight: 1,
    minWave: 4,
    height: 1.1,
    squad: [1, 1],
    escort: { type: 'swordsman', count: 2 },
  },
  knight: {
    name: 'Knight',
    plural: 'Knights',
    maxHp: 240,
    speed: 0.72,
    damage: 12,
    attackCooldown: 1.3,
    reward: 12,
    threat: 4,
    weight: 1,
    minWave: 5,
    height: 1.1,
    squad: [1, 2],
  },
  mangonel: {
    name: 'Siege Catapult',
    plural: 'Siege Catapults',
    maxHp: 220,
    speed: 0.4,
    damage: 70,
    attackCooldown: 5,
    ranged: { range: 8, projectile: 'boulder', projectileSpeed: 7, arc: 3, prefer: 'breach' },
    siege: true,
    reward: 20,
    threat: 7,
    weight: 1,
    minWave: 6,
    height: 1.2,
    squad: [1, 1],
    escort: { type: 'pikeman', count: 2 },
  },
};

/**
 * The player's troops, trained at a Barracks (see `trains` there). They wear red; the enemy army wears blue. Each
 * Barracks has a post (its rally point, out from its door): its men go out to fight any enemy that comes within
 * `guardRadius` of the post, chase it no further than `leash` from it, and walk back when none are left, healing
 * `regen` health a second while they stand at the post. Enemy men stop to fight a soldier who comes within
 * `engage` of them (siege engines don't). Types use the enemy models of the same name, in red livery.
 *  reach     how close a man must be to strike (tiles)
 *  ranged    optional: { range, projectile, projectileSpeed, arc }: stops and shoots from up to `range`
 */
export const TROOPS = {
  guardRadius: 5,
  leash: 7,
  regen: 4,
  engage: 0.9,
  postDistance: 2, // tiles out from the Barracks' edge
  types: {
    swordsman: {
      name: 'Man-at-arms',
      plural: 'Men-at-arms',
      maxHp: 110,
      speed: 1.04,
      damage: 9,
      attackCooldown: 1.0,
      reach: 0.7,
      height: 0.95,
      reward: 6, // Conquest: gold to the other side when he falls
    },
    archer: {
      name: 'Bowman',
      plural: 'Bowmen',
      maxHp: 60,
      speed: 1.0,
      damage: 8,
      attackCooldown: 1.3,
      reach: 0.7,
      height: 0.9,
      reward: 5,
      ranged: { range: 4.5, projectile: 'arrow', projectileSpeed: 15, arc: 0.6 },
    },
    // Conquest only (they come in later waves; see CONQUEST.squad). Siege engines only attack buildings.
    knight: {
      name: 'Knight',
      plural: 'Knights',
      maxHp: 260,
      speed: 0.8,
      damage: 16,
      attackCooldown: 1.3,
      reach: 0.75,
      height: 1.1,
      reward: 14,
    },
    ram: {
      name: 'Battering Ram',
      plural: 'Battering Rams',
      maxHp: 480,
      speed: 0.48,
      damage: 80,
      attackCooldown: 2.2,
      reach: 0.8,
      height: 1.1,
      siege: true,
      reward: 20,
    },
    mangonel: {
      name: 'Siege Catapult',
      plural: 'Siege Catapults',
      maxHp: 220,
      speed: 0.44,
      damage: 65,
      attackCooldown: 5,
      reach: 0.8,
      height: 1.2,
      siege: true,
      reward: 20,
      ranged: { range: 8, projectile: 'boulder', projectileSpeed: 7, arc: 3 },
    },
  },
};

/**
 * Conquest: castle against castle on a long mirrored map (see sim/lanes.js and sim/conquest.js). Red (the player)
 * holds the south end, blue (the AI) the north; three lanes run between them. Both start with the same fort: the
 * Town Hall, a Barracks and two Archer Towers on each lane. Every `pushEvery` seconds (the "wave"; the first after
 * `firstPush`) each Barracks sends a squad down its lane (see `squad`), with `hpPerWave` more health each wave. Squads march to the enemy's Town
 * Hall, fighting enemy soldiers within `aggro` (chasing them up to `chase`) and enemy buildings near the lane, and
 * breaking through walls in their way. Win by destroying the enemy's Town Hall.
 *  territory    where a side may build: within `hall[stage - 1]` tiles of its Town Hall (growing as the hall goes up
 *               stages), and within `flag` of each of its Flag Forts (see `flags`)
 *  flags        three capturable flags in the middle of the map (sim/flags.js): a side takes one by having men (or its
 *               hero) within `radius` of it, alone, for `capture` seconds (a hero counts as `heroWorth` men; more men
 *               take it faster, up to `maxMen`); the other side must first bring it down to no one's, then take it.
 *               A flag held is only worth having with a Flag Fort built on it (BUILDINGS.flagFort): the fort gives
 *               territory round it, pays `income` gold a second, and locks the flag (it can't be taken while the
 *               fort stands)
 *  barracksCap  how many Barracks a side may have: `base`, plus `perFort` for each Flag Fort it owns
 *  income       gold a second to each side, besides bounties (a soldier's `reward`, `buildingBounty` a building)
 *  repairDelay  repairs can be made at any time, but not within this many seconds of a hit
 */
export const CONQUEST = {
  width: 72,
  height: 112,
  startingGold: 250,
  income: 1.5,
  buildingBounty: 40,
  firstPush: 25,
  pushEvery: 40,
  squad: {
    // Men: `base` of each, plus `per` × the waves since `from` (wave 1 unless given), up to `max` men in all.
    men: { swordsman: { base: 2, per: 1 / 3 }, archer: { base: 1, per: 1 / 4 }, knight: { base: 1, per: 1 / 4, from: 5 } },
    max: 8,
    // Siege engines (on top of the men): one in wave `from`, and every `every` waves after.
    siege: [
      { type: 'ram', from: 4, every: 3 },
      { type: 'mangonel', from: 7, every: 3 },
    ],
  },
  hpPerWave: 0.04,
  aggro: 4.5,
  chase: 7,
  territory: { hall: [12, 14, 16, 18, 20], flag: 7 },
  flags: { radius: 2.5, capture: 8, maxMen: 4, heroWorth: 3, income: 0.8 },
  barracksCap: { base: 3, perFort: 1 },
  repairDelay: 5,
  // Where each side's fort stands along each lane, as fractions of the lane's length from its own Town Hall.
  fort: { barracks: 0.1, towers: [0.17, 0.33] },
  // The AI: how often it thinks, the gold it keeps back, its Town Hall's stages (no sooner than `hallEvery` seconds
  // a stage), and its walls: across a lane once an enemy comes within `wallWhen` × the map's length of its hall,
  // `wallAt` of the way along the lane from it, with a gap of `wallGap` tiles in the middle.
  ai: { think: 2.5, reserve: 30, hallEvery: 120, wallWhen: 0.5, wallAt: 0.2, wallGap: 3 },
};

/**
 * Conquest heroes (sim/heroes.js): a champion each side, picked from `roster` (yours on the main menu, the AI's at
 * random), drawn as the crowned elite of its kind of soldier in its side's colours. Yours goes where you send it
 * (tap the ground) and fights whatever comes within `aggro` on the way and wherever it stands (chasing up to `leash`
 * from there), or attacks what you point it at. Blue's is the AI's: it follows its strongest squad and falls back to
 * its hall when hurt (below `retreatAt` of its health). Each hero has two `abilities` (see below), on Q and E.
 *  levels      XP needed for each level (level 1 at 0); each level adds `perLevel` of its base health and damage
 *  xpRange     a hero earns XP (the foe's gold reward) when a foe falls within this
 *  atHall      healing a second (fraction of its health) within `radius` of its own Town Hall
 *  respawn     seconds after it falls before it's back at its hall: `base` + `perLevel` × its level
 *  bounty      gold (and XP) to the other side when a hero falls
 */
export const HEROES = {
  roster: {
    knight: {
      title: 'Knight',
      type: 'knight',
      names: { red: 'Sir Aldric', blue: 'Lord Vane' },
      blurb: 'Heavy armour and a long sword: leads the charge and rallies the men round him.',
      stats: { maxHp: 650, speed: 1.16, damage: 26, attackCooldown: 1.0, reach: 0.8, height: 1.4 },
      abilities: ['warCry', 'charge'],
    },
    ranger: {
      title: 'Ranger',
      type: 'archer',
      names: { red: 'Mira', blue: 'Sable' },
      blurb: 'A longbow and light feet: strikes from afar and is gone before the enemy closes.',
      stats: { maxHp: 430, speed: 1.27, damage: 22, attackCooldown: 1.1, reach: 0.8, height: 1.3, ranged: { range: 6, projectile: 'arrow', projectileSpeed: 18, arc: 0.5 } },
      abilities: ['volley', 'fleetFoot'],
    },
    warden: {
      title: 'Warden',
      type: 'pikeman',
      names: { red: 'Captain Bram', blue: 'Captain Hask' },
      blurb: 'A great pike and a stout heart: holds the line and keeps the men about him alive.',
      stats: { maxHp: 820, speed: 1.04, damage: 20, attackCooldown: 1.1, reach: 1.1, height: 1.4 },
      abilities: ['shieldWall', 'rally'],
    },
  },
  default: 'knight',
  /**
   * What each ability does (and its `cooldown`, seconds):
   *  warCry      the hero and every ally within `radius` heal `heal` of their health and move and strike `haste`×
   *              as fast for `duration` s
   *  charge      at a foe within `range`: rushes it `haste`× as fast and strikes it for `damage`× (its next blow)
   *  volley      arrows on the foe it's fighting (or the nearest within `range`): `damage` to every foe within
   *              `radius` of it (bandits too)
   *  fleetFoot   the hero alone moves `haste`× as fast for `duration` s
   *  shieldWall  the hero and every ally within `radius` take `guard` less damage for `duration` s
   *  rally       the hero heals `heal` of its health
   */
  abilities: {
    warCry: { name: 'War Cry', radius: 4.5, heal: 0.25, haste: 1.35, duration: 6, cooldown: 30 },
    charge: { name: 'Charge', range: 6, haste: 3, duration: 1.5, damage: 3, cooldown: 18 },
    volley: { name: 'Volley', range: 7, radius: 2.2, damage: 70, cooldown: 16 },
    fleetFoot: { name: 'Fleet Foot', haste: 1.8, duration: 4, cooldown: 20 },
    shieldWall: { name: 'Shield Wall', radius: 4.5, guard: 0.5, duration: 6, cooldown: 28 },
    rally: { name: 'Rally', heal: 0.4, cooldown: 35 },
  },
  aggro: 5,
  leash: 6,
  levels: [0, 60, 150, 280, 450, 670, 950, 1300, 1720, 2200],
  perLevel: 0.12,
  xpRange: 7,
  atHall: { heal: 0.06, radius: 7 },
  respawn: { base: 20, perLevel: 4 },
  bounty: 120,
  retreatAt: 0.3,
};

/**
 * Conquest's neutral camps (sim/camps.js): bandits in grey in clearings in the woods, off the lanes. They keep to
 * their camp (chasing no further than `leash` from it, healing `regen` a second there) and fight anyone who comes
 * within `aggro` of it or strikes them; lane squads march past them, so it's heroes who clear them. Each is worth
 * `bounty` × his gold reward (and that in hero XP) to whichever side fells him. A cleared camp fills again after
 * `respawn` seconds, `growth` stronger for each minute of the battle.
 */
export const CAMPS = {
  guards: ['swordsman', 'swordsman', 'archer'],
  aggro: 3,
  leash: 6,
  regen: 12,
  bounty: 2.5,
  respawn: 90,
  growth: 0.05,
};

/**
 * Realm (sim/realm/): a kingdom in the wilds, after Majesty (see docs/research/). You don't command heroes: they act
 * on their own, by their class and traits, and you steer them with gold. Days (the build phase, `day` seconds;
 * `firstDay` before the first night) are for heroes and lairs; nights are Survival's waves against the walls.
 *  startingGold  the player's gold at the start (instead of ECONOMY.startingGold)
 *  guildCap      heroes each guild houses
 *  think         seconds between a hero's decisions (staggered)
 *  sight         how far a hero sees foes and lairs (tiles); also how far it explores the fog round it
 *  chunk         the fog of war is kept in chunks of this many tiles square; `startClear` tiles round the Town
 *                Hall start explored. Nothing can be built in a chunk no one has seen
 *  carryHome     a hero with this much gold heads home to pay tax and rest; `restBelow` of its health too
 *  heal          health a second (fraction of its most) while resting at home; `rest` seconds at least
 *  killGold      a foe's gold reward (ENEMIES / TROOPS `reward`) × this goes into the purse of the hero who fells it
 *  xp            XP a foe is worth: its reward × this. `levels`: XP needed for each level; each level adds
 *                `perLevel` of the class's base health and damage
 *  salesTax      share of each purchase that goes to the treasury (the rest is spent and gone)
 *  gear          the smithy's tiers: `cost` to forge (the player pays), `price` a hero pays, and the extra
 *                damage and health it gives (fractions of the class's base)
 *  bounty        flags: `base` gold when placed, `step` when topped up; an explore flag is claimed by the first
 *                hero within `reach` tiles of it; an attack bounty is shared by everyone who hurt the target
 *                (by damage), with at least `floor` of an equal share each. `seeAll`: heroes weigh flags this far
 *                away (tiles); a flag worth less than `tempt` to a hero (see bountyValue in realm/heroes.js) is ignored
 *  courage       a hero fights when its side's strength × its self-estimate beats the foes' × its enemy-estimate
 *                (strength = health × damage per second); allies within `group` tiles count with it
 *  traits        rolled at recruitment (`perHero` each): a name, words for the hero card, and what they change
 *  names         heroes' names, drawn in turn from a shuffled list
 *  classes       each class's guild building (BUILDINGS[…].guild), sprite `type` (TROOPS / ENEMIES models, in red),
 *                `cost`, `stats`, `greed` (1–26: how much a bounty's gold tempts it), `selfEst` / `enemyEst`
 *                (courage), `fleeAt` (share of health), `tax` (share of earnings paid at home), `likes` (bounty
 *                kinds it takes more readily) and `plan`: its ordered list of [activity, chance] (see heroes.js)
 *  lairs         `count` lairs per map, by its size; `minHall` / `minApart` tiles from the Town Hall / each
 *                other. Each has `guards` (refilled `refill` seconds after they all fall, until it's burnt), grows a
 *                level every `growEvery` seconds (up to `maxLevel`: `growth` more health a level), and every
 *                `raidEvery` seconds (less `raidFaster` a level) sends a raiding party of `raid` (+1 man per
 *                `raidPer` levels) at the nearest building. Burning it pays `loot` gold to the heroes there.
 */
export const REALM = {
  startingGold: 400,
  // What a Realm can build, to begin with (world.realm.buildable; more could be unlocked as it grows). For now only
  // the guilds: the kingdom is held by its heroes, not by walls and towers.
  buildable: ['warriorsHall', 'rangersLodge', 'roguesDen'],
  firstDay: 150,
  day: 110,
  dusk: 15, // seconds before nightfall that the herald warns of it
  guildCap: 4,
  think: 0.5,
  sight: 6.5,
  chunk: 4,
  startClear: 10,
  carryHome: 45,
  homeBelow: 0.8, // a hero with nothing better to do goes home to rest only below this share of its health
  roam: [12, 28], // how far from the Town Hall heroes roam the wilds (tiles), when there's nothing to explore
  restBelow: 0.55,
  heal: 0.08,
  rest: 4,
  killGold: 1.5,
  xp: 2,
  levels: [0, 30, 80, 150, 240, 350, 480, 640, 830, 1050],
  perLevel: 0.15,
  salesTax: 0.6,
  gear: [
    { name: 'Iron', cost: 0, price: 0, damage: 0, hp: 0 },
    { name: 'Steel', cost: 40, price: 20, damage: 0.25, hp: 0.15 },
    { name: 'Fine steel', cost: 90, price: 45, damage: 0.5, hp: 0.3 },
    { name: 'Masterwork', cost: 160, price: 80, damage: 0.8, hp: 0.5 },
  ],
  // `stakes`: the gold a new flag can be put up with (the bounty tray's coins; `base` is the first).
  bounty: { base: 25, step: 25, reach: 2, floor: 0.2, seeAll: 40, tempt: 8, stakes: [25, 50, 100, 200] },
  // Courage: allies within `group` tiles stand with a hero; so do heroes on the same errand (a bounty or raid on the
  // same camp or foe) within `party`; once on its way, a hero takes on odds `committed` times worse before it runs.
  courage: { group: 3.5, party: 9, committed: 1.5 },
  traits: {
    perHero: 1,
    list: {
      brave: { name: 'Brave', text: 'Stands against worse odds', selfEst: 1.25, fleeAt: -0.1 },
      craven: { name: 'Craven', text: 'Runs early from a fight', selfEst: 0.75, fleeAt: 0.15 },
      greedy: { name: 'Greedy', text: 'Bounties tempt them more', greed: 8 },
      frugal: { name: 'Frugal', text: 'Saves their gold; slow to buy gear', carry: 1.6 },
      tough: { name: 'Tough', text: 'More health', hp: 0.2 },
      quick: { name: 'Quick', text: 'Moves faster', speed: 0.15 },
      curious: { name: 'Curious', text: 'Loves to explore', explore: 1.5 },
      homebody: { name: 'Homebody', text: 'Never strays far from home', range: 0.6 },
    },
  },
  names: [
    'Aldric', 'Brenna', 'Cedric', 'Dunstan', 'Edith', 'Fenwick', 'Gwen', 'Hob', 'Isolde', 'Jory', 'Kester', 'Linnet',
    'Merrick', 'Nell', 'Osric', 'Piers', 'Rowan', 'Sabine', 'Tamsin', 'Ulric', 'Wynn', 'Yvaine', 'Godric', 'Maud',
  ],
  classes: {
    manAtArms: {
      name: 'Man-at-arms',
      plural: 'Men-at-arms',
      colour: '#a8301e', // the guild's colour: the ring under its heroes, their bark scrolls, their pips on a flag
      guild: 'warriorsHall',
      type: 'swordsman',
      cost: 45,
      stats: { maxHp: 150, speed: 0.95, damage: 10, attackCooldown: 1.0, reach: 0.7, height: 0.95 },
      greed: 12,
      selfEst: 1.0,
      enemyEst: 1.0,
      fleeAt: 0.3,
      tax: 0.4,
      likes: { attack: 1.4, explore: 0.7 },
      plan: [['defend', 0.95], ['hunt', 0.9], ['raid', 0.6], ['explore', 0.6], ['patrol', 0.3], ['roam', 0.5], ['home', 0.3]],
    },
    ranger: {
      name: 'Ranger',
      plural: 'Rangers',
      colour: '#4f7a3a',
      guild: 'rangersLodge',
      type: 'archer',
      cost: 35,
      stats: { maxHp: 90, speed: 1.15, damage: 9, attackCooldown: 1.2, reach: 0.7, height: 0.9, ranged: { range: 5, projectile: 'arrow', projectileSpeed: 15, arc: 0.6 } },
      greed: 6,
      selfEst: 1.0,
      enemyEst: 1.1,
      fleeAt: 0.35,
      tax: 0.4,
      likes: { explore: 2, attack: 0.9 },
      plan: [['explore', 0.95], ['hunt', 0.75], ['defend', 0.6], ['raid', 0.3], ['roam', 0.8], ['home', 0.15]],
    },
    rogue: {
      name: 'Rogue',
      plural: 'Rogues',
      colour: '#4b3f63',
      guild: 'roguesDen',
      type: 'rogue',
      cost: 28,
      stats: { maxHp: 75, speed: 1.25, damage: 8, attackCooldown: 0.8, reach: 0.65, height: 0.9 },
      greed: 26,
      selfEst: 0.8,
      enemyEst: 1.25,
      fleeAt: 0.45,
      tax: 0.3,
      likes: { attack: 1, explore: 1.2 },
      plan: [['hunt', 0.55], ['explore', 0.7], ['defend', 0.3], ['raid', 0.2], ['roam', 0.6], ['home', 0.5]],
    },
  },
  lairs: {
    type: 'outlawCamp',
    count: { 40: 3, 52: 4, 64: 5 },
    minHall: 13,
    minApart: 10,
    guards: ['swordsman', 'swordsman', 'archer'],
    aggro: 3.5,
    leash: 6,
    refill: 70,
    growEvery: 200,
    maxLevel: 6,
    growth: 0.18,
    raidEvery: 130,
    raidFaster: 10,
    raid: ['swordsman', 'swordsman'],
    raidPer: 2,
    respawn: 240,
    loot: 60,
    lootPerLevel: 15,
  },
};

export const WAVES = {
  budgetBase: 4,
  budgetPerWave: 4,
  budgetQuadratic: 0.4,
  hpGrowthPerWave: 0.1, // +10% enemy HP per wave
  squadGap: [4, 1.5], // seconds between squads: wave 1, and the floor it shrinks to (−0.15 s per wave)
  memberGap: 0.25, // seconds between the men of one squad stepping out
  bossEvery: 5, // every Nth wave adds a squad of elite Knights (warlords)
  bossType: 'knight',
  bossHpMultiplier: 1.5,
};

/**
 * Sky Isles (src/sim/sky/, src/sky/): a floating home isle, a ship, and expeditions to other isles, each a place of its own. Distances are in
 * the mode's own units (a hero is about one unit tall); times are in seconds, but for errands and time away, which run on the real clock.
 * `x` runs right, `z` towards the viewer. Who the heroes are (their words, not their numbers) is in src/sim/sky/cast.js; their skills are in
 * src/sim/sky/skills.js.
 */
export const SKY = {
  view: { tilt: 0.5 }, // the camera's tilt in radians: the pictures are baked for it (npm run sky-art after changing it)
  startingGold: 60,
  /** A day is so many trips, then an evening in town. The first days are shorter, so the first evening comes soon. */
  trips: [1, 2, 3],
  /**
   * Goals (src/sim/sky/goals.js), a chapter at a time: what each step of the story pays, what each small task does, and what's in the chest for
   * finishing the lot. `perk` is for good: meals last a trip longer, tills hold more, another errand at once, another of each potion.
   */
  goals: [
    { step: { gold: 20 }, task: { gold: 10 }, chest: { gold: 40, finds: ['keepsake'] } },
    { step: { gold: 30 }, task: { gold: 15 }, chest: { gold: 60, timber: 6, finds: ['recipe'], perk: { meals: 1 } } },
    { step: { gold: 50, timber: 2 }, task: { gold: 30 }, chest: { gold: 120, timber: 8, crystal: 4, finds: ['keepsake'], perk: { errands: 1 } } },
    { step: { gold: 80, timber: 3, crystal: 2 }, task: { gold: 50 }, chest: { gold: 200, crystal: 10, finds: ['book'], perk: { potions: 1 } } },
    { step: { gold: 160, crystal: 4 }, task: { gold: 90 }, chest: { gold: 400, timber: 12, crystal: 12, finds: ['book', 'keepsake'], perk: { tills: 0.25 } } },
    { step: { gold: 350, crystal: 8 }, task: { gold: 160 }, chest: { gold: 1000, crystal: 25, finds: ['book', 'keepsake'], fame: 25 } },
  ],
  /** The tour (src/sim/sky/tour.js): how far along its worlds are. */
  tour: { day: 40, gold: 6000, timber: 200, crystal: 120, xp: 6000, purse: 80, till: 60,
    lord: { goblin: 6, crystal: 3, frost: 2, dragon: 0.8, library: 0.6, wreck: 0.17, crown: 0.06 } }, // (how much of each lord there is to beat, so that a fight lasts about half a minute)
  /**
   * Turn-based battles (src/sim/sky/battle.js), a trial. A turn is `ap` actions: a walk of up to `move` squares, or a skill (each once a turn).
   * Bigger skills also use the party's `spark`. A blow is worth so many seconds of the old sort of fighting. `range` is in squares, not cornerwise.
   */
  battle: {
    on: true, ap: 3, spark: { start: 4, max: 10, turn: 1, kill: 1 }, blow: 2.9, foeBlow: 2.1, least: 24, crash: 0.35, guard: 0.5, weak: 0.4, hot: { from: 8, more: 0.2 }, // (from that round on everyone hits harder every round, so it always ends)
    vent: { every: 3, part: 0.16 }, potion: { mend: 0.45, spark: 5 },
    skills: {
      hammer: { name: 'Hammer', text: 'A blow that knocks them back a square', ap: 1, on: 'foe', range: 1, times: 1, push: 1 },
      quake: { name: 'Quake', text: 'Hits everyone round about, and stuns them', ap: 2, ep: 4, on: 'near', reach: 1, times: 0.8, stun: 1 },
      hook: { name: 'Chain', text: 'Drags a foe next to you', ap: 1, on: 'foe', range: 4, times: 0.4, pull: true },
      wall: { name: 'Stand firm', text: 'Take half, and make those nearby come for you', ap: 1, on: 'self', guard: true, taunt: 3 },
      axe: { name: 'Cleave', text: 'A heavy blow', ap: 1, on: 'foe', range: 1, times: 1.15 },
      burst: { name: 'Vent steam', text: 'Scalds everyone round about, and shoves them off', ap: 2, ep: 3, on: 'near', reach: 1, times: 1, push: 1 },
      roar: { name: 'Klaxon', text: 'Foes nearby hit less hard for a turn', ap: 1, ep: 1, on: 'near', reach: 2, times: 0, weaken: true },
      patch: { name: 'Patch up', text: 'Mend yourself a bit', ap: 1, on: 'self', heal: 0.2 },
      bolt: { name: 'Shard bolt', text: 'From a safe way off', ap: 1, on: 'foe', range: 4, times: 1 },
      storm: { name: 'Storm', text: 'Strikes a square and those beside it', ap: 2, ep: 4, on: 'square', range: 5, area: 1, times: 1.3 },
      blink: { name: 'Blink', text: 'Be somewhere else', ap: 1, ep: 1, on: 'empty', range: 4, leap: true },
      ward: { name: 'Ward', text: 'A shield for a friend, till it breaks', ap: 1, on: 'friend', range: 4, shield: 1.1 },
      shot: { name: 'Shot', text: 'The longest reach there is', ap: 1, on: 'foe', range: 5, times: 1 },
      volley: { name: 'Volley', text: 'An arrow each for the nearest three', ap: 2, ep: 3, on: 'nearest', range: 5, count: 3, times: 0.9 },
      snare: { name: 'Snare', text: 'They can’t walk next turn', ap: 1, on: 'foe', range: 4, times: 0.4, hold: 1 },
      watch: { name: 'Lie in wait', text: 'Shoot whoever next comes close', ap: 1, on: 'self', watch: 3 },
      stab: { name: 'Stab', text: 'Half as much again if a friend’s beside them', ap: 1, on: 'foe', range: 1, times: 0.8, flank: 1.5 },
      vanish: { name: 'Vanish', text: 'Turn up beside a foe, blade first', ap: 2, ep: 3, on: 'foe', range: 6, beside: true, times: 1.6 },
      bomb: { name: 'Smoke bomb', text: 'A square and those beside it', ap: 1, ep: 1, on: 'square', range: 3, area: 1, times: 0.5 },
      dodge: { name: 'Dodge', text: 'The next blow misses', ap: 1, on: 'self', dodge: 1 },
      light: { name: 'Glare', text: 'A burning light', ap: 1, on: 'foe', range: 3, times: 0.9 },
      prayer: { name: 'Second wind', text: 'Mends the whole party', ap: 2, ep: 4, on: 'friends', heal: 0.35 },
      tonic: { name: 'Tonic', text: 'Mends one friend', ap: 1, on: 'friend', range: 3, heal: 0.24 },
    },
    kits: { knight: ['hammer', 'quake', 'hook', 'wall'], brute: ['axe', 'burst', 'roar', 'patch'], mage: ['bolt', 'storm', 'blink', 'ward'], archer: ['shot', 'volley', 'snare', 'watch'], rogue: ['stab', 'vanish', 'bomb', 'dodge'], healer: ['light', 'prayer', 'tonic', 'ward'] },
    heroes: { osric: 'knight', caspian: 'knight', gwen: 'archer', merrick: 'mage', pip: 'rogue', vexa: 'rogue', amity: 'healer', rowan: 'healer', bjorn: 'brute', nib: 'brute' },
    // The trial raid's own sides.
    trial: {
      heroes: [
        { id: 'knight', name: 'Crystal Knight', look: 'knight', kit: 'knight', hp: 240, power: 40, armour: 0.25, move: 3, speed: 1.7 },
        { id: 'mage', name: 'Arcanist', look: 'mage', kit: 'mage', hp: 130, power: 42, move: 3, speed: 2 },
        { id: 'gwen', name: 'Gwen', look: 'gwen', kit: 'archer', hp: 140, power: 40, move: 4, speed: 2.3 },
        { id: 'golem', name: 'Automaton', look: 'golem', kit: 'brute', hp: 270, power: 44, armour: 0.2, move: 2, speed: 1.4 },
      ],
      foes: {
        scrap: { name: 'Scrapper', look: 'scrap', hp: 92, power: 25, range: 1, move: 2, speed: 1.6 },
        spider: { name: 'Skitter', look: 'spider', hp: 66, power: 21, range: 1, move: 4, speed: 2.2 },
        drone: { name: 'Sentry', look: 'drone', hp: 58, power: 22, range: 4, move: 3, speed: 1.9, fly: true },
        shard: { name: 'Shard Brute', look: 'shard', hp: 230, power: 42, range: 1, move: 2, speed: 1.1, size: 1.35 },
        core: { name: 'The Core', look: 'core', hp: 250, power: 20, range: 5, move: 0, speed: 0.6, size: 1.15, makes: { type: 'scrap', every: 3, most: 3 } },
      },
      name: 'Raid the Foundry Isle',
      areas: [
        { board: 'dock', name: 'The Airship Dock', foes: ['scrap', 'scrap', 'drone', 'spider'], things: ['chest'] },
        { board: 'hall', name: 'The Boiler Hall', foes: ['spider', 'spider', 'drone', 'scrap', 'shard'], things: ['chest', 'chest'] },
        { board: 'dock', name: 'The Signal Tower', foes: ['shard', 'shard', 'drone', 'drone', 'scrap'], things: ['shrine'] },
        { board: 'foundry', name: 'The Core', goal: 'core', foes: ['core', 'shard', 'shard', 'drone', 'scrap', 'scrap'], things: ['chest'] },
      ],
    },
    rest: { mend: 0.12, up: 0.35, spark: 2 }, // between areas: health back, health for whoever was down, and spark
    places: { land: 'The Landing Dock', dock: 'The Signal Tower', foundry: 'The Foundry', hall: 'The Boiler Hall', lord: 'The Lord’s Gate' },
    // The battlefields on the way, by how many areas there are. (Out of the hall and the foundry the bridge only goes well one way: second, fourth or last.)
    routes: { 1: [['dock']], 2: [['dock', 'hall'], ['dock', 'foundry']], 3: [['dock', 'hall', 'foundry'], ['dock', 'foundry', 'hall']], 4: [['dock', 'hall', 'dock', 'foundry'], ['dock', 'foundry', 'dock', 'hall']], 5: [['dock', 'hall', 'dock', 'foundry', 'hall'], ['dock', 'foundry', 'dock', 'hall', 'dock']] },
    // Who plays whom when a camp out on an isle turns into a battle.
    masks: { goblin: 'scrap', slinger: 'drone', imp: 'spider', book: 'drone', ghost: 'spider', suit: 'scrap', ogre: 'shard' },
  },
  /** Menu > Testing: go back to the start, or to the start of any chapter, with about what one would have by then. Off for a release. */
  testing: { on: true, starts: [null, { day: 3, gold: 130, xp: 45 }, { day: 6, gold: 260, timber: 14, xp: 130 }, { day: 12, gold: 600, timber: 24, crystal: 12, xp: 420 }, { day: 22, gold: 2600, timber: 46, crystal: 34, xp: 1300 }, { day: 32, gold: 3200, timber: 70, crystal: 60, xp: 2600 }] },
  raidRadius: 5.6, // the last islet, where an isle's lord waits
  spotRadius: 3.4, // the islets on the way there
  home: {
    r: 9.4,
    hall: [0, -2.8],
    // Where buildings may stand; `plotHall` is the Hall level each needs.
    plots: [[-6.2, -1.6], [6.3, -1.6], [-5.6, 2.9], [5.7, 2.8], [-4.5, -5.45], [4.7, -5.5], [-2.9, 6.1], [3.5, 6.0]],
    plotHall: [1, 1, 1, 1, 2, 2, 2, 3],
    pier: [1.0, 10.7], // the jetty's end, where heroes board
    berth: [2.6, 14.1], // where the ship lies (her keel)
    fire: [-0.2, 2.4], // where everyone sits of an evening
    trees: [[-8.3, -2.3], [8.4, -2.3], [-6.7, -5.9], [6.9, -5.7], [1.9, -8.4], [-1.6, -8.5], [-8.6, 2.2], [8.6, 2.1]], // painted on the isle (scripts/sky-art/painted/isles_plan.py)
    // Where won isles are moored, and what stands on one: its landmark at the back, and two plots.
    towSlots: [[-16.2, -4.0], [16.3, -4.2], [-15.8, 7.0], [16.0, 6.8], [-11.6, -14.6], [11.8, -14.8], [0.2, -19.0]],
    // The bridge to each: where it lands at home (in the gaps between plots), and where on the isle, from its middle.
    bridges: [[[-8.1, 0.5], [2.7, 3.1]], [[8.1, 0.6], [-2.7, 3.1]], [[-7.2, 4.6], [3.0, 2.8]], [[7.2, 4.5], [-3.0, 2.8]], [[-7.4, -3.9], [1.5, 3.8]], [[7.5, -3.9], [-1.5, 3.8]], [[0.2, -8.2], [0, 4.0]]],
    isle: { r: 4.7, mark: [0, -2.3], plots: [[-2.15, 1.05], [2.2, 1.1]] },
    // What comes up out of the clouds with the engine's second piece: where, how big, its bridge (from home, and to where on it), and its plots, numbered from `first`.
    land: { at: [-12.4, 18.6], r: 4.5, bridge: [[-5.7, 6.8], [2.3, -3.2]], plots: [[-2.1, 0.5], [2.1, 0.5]], first: 100 },
  },
  hall: [
    { name: 'Hall', hp: 900, cost: 0, party: 3 },
    { name: 'Keep', hp: 1500, cost: 600, timber: 14, party: 4 },
    { name: 'Citadel', hp: 2400, cost: 2400, timber: 34, crystal: 26, party: 5 },
  ],
  hallAttack: { damage: 9, range: 7.5, every: 1.4 },
  /**
   * One of each. A shop (`shop`) is built up part by part inside (SKY.shops); the others grow through three levels, `grow` saying what each
   * level gives. `hall` is the Hall level it needs.
   */
  buildings: {
    inn: { name: 'Tavern', cost: 70, hp: 420, blurb: 'Beds, a fire, and word getting round. Heroes mend faster at home.', grow: { heal: [8, 14, 22], errands: [0, 1, 2] }, says: ['Heroes mend faster', 'One more errand at once', 'Two more errands at once'] },
    forge: { name: 'Smithy', cost: 60, hp: 460, shop: true, blurb: 'Makes weapons and armour. Heroes buy their own, from their wages.' },
    kitchen: { name: 'Kitchen', cost: 90, hp: 420, shop: true, blurb: 'A good meal sees the whole party through its next trips.' },
    market: { name: 'Market', cost: 90, hp: 320, blurb: 'Rents every day you sail, and a mooring for the travelling merchant.', grow: { rent: [30, 60, 110], finds: [3, 4, 5] }, says: ['Rents, and a merchant who calls', 'More rent, and four things to choose from', 'Most rent, and five things to choose from'] },
    warriors: { name: 'Training Yard', cost: 110, hp: 520, blurb: 'Heroes at home learn by the hour, even while you’re away.', grow: { train: [30, 55, 90], bench: [0, 0.15, 0.3] }, says: ['Heroes at home learn', 'They learn nearly twice as fast', 'Three times as fast'] },
    curio: { name: 'Curio Shop', cost: 130, hp: 380, shop: true, blurb: 'Keepsakes bought, sold, and polished till they work better.' },
    wizards: { name: 'Wizards’ Tower', cost: 160, hp: 380, hall: 2, blurb: 'Gives you two spells to cast yourself: Storm and Mend.', grow: { power: [1, 1.4, 1.9], wait: [1, 0.85, 0.7] }, says: ['Two spells', 'Stronger, and back sooner', 'Stronger still'] },
    apothecary: { name: 'Apothecary', cost: 150, hp: 380, hall: 2, shop: true, blurb: 'Potions to throw into a fight yourself.' },
    watch: { name: 'Observatory', cost: 120, hp: 480, hall: 2, blurb: 'See what’s on an isle before you go, and call a different one closer.', grow: { sight: [1, 2, 3] }, says: ['Shows an isle’s weather and lord', 'Shows everything on it', 'Calls a new drifting isle, free, once a day'], attack: { damage: 13, range: 6.5, every: 0.95 } },
    rangers: { name: 'Old Grove', cost: 170, hp: 400, hall: 2, blurb: 'A quiet, green corner. Something out there has been waiting for one.', grow: { herbs: [0.1, 0.2, 0.3] }, says: ['Heroes set out with 10% more health', '20% more', '30% more'] },
    library: { name: 'Library', cost: 180, hp: 380, hall: 2, blurb: 'Books found on isles are read here: each is worth a skill point.', grow: { study: [0.08, 0.16, 0.25] }, says: ['Read books. Everyone learns 8% faster', '16% faster', '25% faster'] },
    shipyard: { name: 'Shipyard', cost: 200, hp: 460, hall: 2, blurb: 'A bigger, faster ship, with a figurehead you choose.', grow: { hold: [0.1, 0.2, 0.3], berths: [0, 0, 1], fast: [1.25, 1.5, 1.9] }, says: ['A faster ship, 10% more from each trip', '20% more, and a second boat for errands', '30% more, room for one more hero, and a second crew'] },
    bandstand: { name: 'Bandstand', cost: 140, hp: 300, hall: 2, blurb: 'Evenings go better, and friendships grow faster.', grow: { bond: [0.5, 1, 1.5], renown: [5, 12, 20] }, says: ['Friendships grow half as fast again', 'Twice as fast', 'Faster still, and the whole sky hums it'] },
    nursery: { name: 'Nursery', cost: 180, hp: 320, hall: 3, blurb: 'Eggs found on isles hatch here, into small creatures who follow a hero about.', grow: { hatch: [4, 3, 2] }, says: ['An egg hatches in four trips', 'In three', 'In two'] },
    trophies: { name: 'Trophy Hall', cost: 220, hp: 420, hall: 3, blurb: 'Every villain leaves something behind. Shown off here, each one helps a little.', grow: { shine: [1, 1.5, 2] }, says: ['Trophies help', 'They help half as much again', 'Twice as much'] },
    // …and seven more, for when there's room: each a small steady help.
    carpenter: { name: 'Carpenter’s', cost: 110, hp: 400, hall: 2, blurb: 'Sawn timber every morning. Mind the shavings.', grow: { timber: [2, 4, 7] }, says: ['Timber each morning', 'Twice as much', 'Nearly twice that again'] },
    fishery: { name: 'Fishing Hut', cost: 120, hp: 380, hall: 2, blurb: 'Nets hung under the isle catch what falls off the others.', grow: { rent: [20, 40, 70], net: [0.12, 0.2, 0.3] }, says: ['Rent, and now and then something odd in the nets', 'More of both', 'Most of both'] },
    mill: { name: 'Mill', cost: 150, hp: 440, hall: 2, blurb: 'Flour for the whole sky. A windmill first, and then a proper wheel.', grow: { rent: [35, 70, 120] }, says: ['Rent every day you sail', 'Twice as much', 'Most of all'] },
    bakery: { name: 'Bakery', cost: 150, hp: 420, hall: 2, blurb: 'Fresh bread with everything the Kitchen cooks.', grow: { trips: [1, 1, 2], good: [0, 0.15, 0.3] }, says: ['Meals last a trip longer', 'And do a bit more', 'Two trips longer, and do more still'] },
    potter: { name: 'Pottery', cost: 140, hp: 400, hall: 2, blurb: 'Bigger pots for the tills, and prettier ones for the shelves.', grow: { till: [0.25, 0.5, 0.9], price: [0.06, 0.12, 0.2] }, says: ['Tills hold a quarter more, goods fetch a bit more', 'Half as much again, and better prices', 'Nearly twice as much, and the best prices'] },
    herbalist: { name: 'Herb Garden', cost: 130, hp: 320, hall: 2, blurb: 'A physic garden, and one day a cottage to go with it.', grow: { tonic: [1, 1, 2], strong: [0, 0.2, 0.4] }, says: ['A bottle of rosehip tonic each morning', 'And stronger tonic', 'Two bottles, stronger still'] },
    clock: { name: 'Clocktower', cost: 190, hp: 480, hall: 2, blurb: 'Everyone’s on time, now that there’s a time to be on.', grow: { early: [0.1, 0.2, 0.35], punctual: [0.1, 0.2, 0.35] }, says: ['Errands a tenth shorter, a few more visitors', 'A fifth shorter, more visitors', 'A third shorter, and more still'] },
  },
  /** What raising a building to level 2 and 3 costs, beside what it cost to build. */
  grow: { cost: [2.4, 6.5], timber: [5, 10], crystal: [3, 13] },
  sellBack: 0.5,
  rent: 24, // what the Hall itself brings in each trip day
  mendCost: 0,
  // ---------------------------------------------------------------- shops
  shops: {
    /** Each part of a shop has three levels (0: not there yet). `works` and `counter` come with it. */
    parts: ['works', 'counter', 'window', 'bench', 'store', 'sign'],
    start: { works: 1, counter: 1, window: 0, bench: 0, store: 0, sign: 0 },
    cost: { works: [0, 220, 850], counter: [0, 140, 520], window: [45, 180, 620], bench: [60, 220, 720], store: [50, 170, 560], sign: [40, 160, 540] },
    timber: [2, 5, 9],
    crystal: [0, 3, 12],
    dearer: { forge: 1, kitchen: 0.9, curio: 1.1, apothecary: 1.1 },
    bench: 0.08, // each level: this much better goods
    stock: [4, 7, 11, 16], // how many spare goods it holds, by the store's level
    make: [3, 5, 8], // how many it makes each trip, by the works' level
    till: [60, 150, 320, 600], // how much it holds, by the counter's level
    price: [6, 9, 14], // what a visitor pays for one, by the works' level
    better: 0.12, // and more for each level of counter
    draw: [0, 0.35, 0.75, 1.3], // more visitors, by the window's level
    renown: [0, 5, 12, 24], // by the sign's level
    hours: 8, // a till fills in this many while you're away
    respec: 60, // gold, to change your mind about a speciality
    specs: {
      forge: [{ id: 'heavy', name: 'Heavy gear', text: 'Osric, Bjorn, Caspian and Nib get 40% more from their gear', to: ['osric', 'bjorn', 'caspian', 'nib'] }, { id: 'light', name: 'Light gear', text: 'Gwen, Pip, Vexa and the robes get 40% more from their gear', to: ['gwen', 'pip', 'vexa', 'amity', 'merrick', 'rowan'] }],
      kitchen: [{ id: 'hearty', name: 'Big breakfasts', text: 'Meals last two trips longer' }, { id: 'sweet', name: 'Puddings', text: 'Meals do half as much again' }],
      curio: [{ id: 'lucky', name: 'Lucky things', text: 'Keepsakes turn up twice as often in chests' }, { id: 'shiny', name: 'Fine polish', text: 'Polishing costs half as much' }],
      apothecary: [{ id: 'strong', name: 'Strong brews', text: 'Potions do 40% more' }, { id: 'plenty', name: 'Big bottles', text: 'Carry two more of each potion' }],
    },
  },
  /** Gear, by grade: none, plain, fine, masterwork. */
  gear: {
    names: ['', 'plain', 'fine', 'masterwork'],
    cost: [0, 45, 170, 520],
    weapon: [0, 0.12, 0.27, 0.46], // more might
    armour: [0, 0.05, 0.1, 0.16], // less harm
    health: [0, 0.06, 0.14, 0.24], // and more health, from armour
    spec: 0.4,
    wages: 0.2, // the heroes' own part of a trip's gold
  },
  /** Meals: each does something for the whole party for a few trips. A recipe is learnt by finding its one odd ingredient. */
  meals: {
    lasts: 2,
    list: {
      stew: { name: 'Turnip stew', cost: 12, gives: { hp: 0.12 }, text: '+12% health' },
      pie: { name: 'Cloud-trout pie', cost: 20, gives: { might: 0.1 }, text: '+10% might', from: 'a cloud-trout', where: 'fishing' },
      honey: { name: 'Honey cake', cost: 26, gives: { purse: 0.25 }, text: 'A quarter more gold from foes', from: 'a comb of sky honey', where: 'goblin' },
      ice: { name: 'Frostberry ice', cost: 34, gives: { armour: 0.07 }, text: '7% less harm', from: 'a frostberry', where: 'frost' },
      curry: { name: 'Dragon pepper curry', cost: 44, gives: { might: 0.2 }, text: '+20% might', from: 'a dragon pepper', where: 'dragon' },
      jelly: { name: 'Crystal jelly', cost: 38, gives: { ability: 0.2 }, text: 'Tricks come back a fifth sooner', from: 'a spoonful of crystal dew', where: 'crystal' },
      soup: { name: 'Alphabet soup', cost: 40, gives: { xp: 0.3 }, text: 'They learn 30% more', from: 'a loose alphabet', where: 'library' },
      stew2: { name: 'Ghost chilli', cost: 52, gives: { hp: 0.2, might: 0.12 }, text: '+20% health, +12% might', from: 'a chilli that isn’t there', where: 'wreck' },
    },
  },
  /** Potions, thrown or poured by the player in a fight. `works` is the Apothecary's level that each needs. */
  potions: {
    carry: 2, // of each, and one more with each level of store
    list: {
      mend: { name: 'Rosehip tonic', cost: 24, works: 1, heal: 0.4, text: 'The whole party gets 40% of its health back' },
      sneeze: { name: 'Sneezing powder', cost: 28, works: 1, hold: 3.5, text: 'Every foe nearby stops to sneeze' },
      bang: { name: 'Bottled bang', cost: 40, works: 2, damage: 110, text: 'A bang, for every foe nearby' },
      zest: { name: 'Lemon zest', cost: 46, works: 3, text: 'Every trick is ready again at once' },
    },
  },
  // ---------------------------------------------------------------- renown and visitors
  renown: {
    tiers: [
      { at: 0, name: 'Unheard of', who: ['fisher'], every: 34, orders: 1 },
      { at: 30, name: 'Talked about', who: ['fisher', 'traveller', 'pedlar'], every: 24, orders: 1 },
      { at: 90, name: 'Well known', who: ['traveller', 'pedlar', 'trader', 'baker', 'smith'], every: 18, orders: 2 },
      { at: 190, name: 'Famous', who: ['traveller', 'trader', 'noble', 'scholar', 'smith', 'viking'], every: 13, orders: 3 },
      { at: 340, name: 'Legendary', who: ['trader', 'noble', 'scholar', 'royal', 'knight'], every: 9, orders: 3 },
    ],
    isle: 14, drift: 2, hall: 12, trophy: 8, raid: 6, order: 2, deed: 3, mark: 6, building: 2,
  },
  visitors: { fisher: 0.7, traveller: 1, pedlar: 1.2, trader: 1.6, noble: 2.4, scholar: 1.8, royal: 3.2, baker: 1.3, smith: 1.5, viking: 1.9,
    herbalist: 1.6, guard: 1.5, knight: 2.2, lad: 1.1, engineer: 1.9, lamplighter: 1.4 }, // how freely each spends
  orders: { days: 3, pays: 2.1, goods: [2, 6] },
  /** Mr Grimble sets up across the way once you're famous (`tier`): sell more than he does by morning. */
  rival: { tier: 3, every: [3, 5], sales: 14, more: 3, most: 32, gold: 130, step: 45, fame: 3 },
  /** The Sky King has one thing to ask, once you're a legend. Everyone who fills it walks taller for good. */
  royal: { goods: 6, pay: 1500, crystal: 20, fame: 40, gives: { might: 0.06, hp: 0.06, speed: 0.04 } },
  swap: [3, 2], // at the Market: so much of one material for so much of the other
  merchant: { every: 3, sooner: 2, friend: 6 }, // days between his calls; and once he's a friend (so many things bought)
  // ---------------------------------------------------------------- heroes
  heroes: {
    // The numbers of each hero. `might` is a blow's damage; `flee` the health they run at (0: never); `ability.kind` is in abilities.js.
    osric: { hp: 240, might: 13, every: 1.15, range: 0.95, speed: 1.7, armour: 0.28, flee: 0.18, ability: { kind: 'taunt', cooldown: 16, radius: 3.6, lasts: 5, guard: 0.35 } },
    gwen: { hp: 125, might: 13, every: 0.85, range: 4.7, speed: 2.15, armour: 0, flee: 0.25, vs: { flyer: 1.6 }, streak: { per: 0.06, max: 5, lasts: 6 }, ability: { kind: 'volley', cooldown: 13, shots: 5, times: 1.5 } },
    pip: { hp: 105, might: 15, every: 0.65, range: 0.9, speed: 2.5, armour: 0.05, flee: 0.4, purse: 0.4, ability: { kind: 'backstab', cooldown: 11, range: 6, times: 4.5, gold: 3 } },
    amity: { hp: 120, might: 8, every: 1.3, range: 4.0, speed: 1.75, armour: 0.05, flee: 0.25, mends: { hp: 15, every: 1.7, range: 4.4 }, ability: { kind: 'prayer', cooldown: 18, radius: 4.6, heal: 60 } },
    merrick: { hp: 105, might: 23, every: 1.75, range: 4.4, speed: 1.55, armour: 0, flee: 0.3, splash: 1.2, ability: { kind: 'boom', cooldown: 17, radius: 2.2, times: 3.2, oops: 0.25, sheep: 5 } },
    bjorn: { hp: 230, might: 23, every: 1.25, range: 1.05, speed: 1.95, armour: 0.08, flee: 0, rage: 0.6, ability: { kind: 'whirl', cooldown: 12, radius: 2.0, times: 2.1 } },
    rowan: { hp: 130, might: 15, every: 1.5, range: 4.2, speed: 1.65, armour: 0.05, flee: 0.25, ability: { kind: 'roots', cooldown: 16, radius: 2.6, lasts: 4.5, times: 1.4 } },
    caspian: { hp: 215, might: 21, every: 1.1, range: 1.0, speed: 1.85, armour: 0.24, flee: 0.12, vs: { beast: 1.35 }, ability: { kind: 'charge', cooldown: 14, range: 7, times: 3, stun: 2.2 } },
    vexa: { hp: 165, might: 19, every: 0.95, range: 1.0, speed: 2.2, armour: 0.12, flee: 0.2, vs: { flyer: 1.3 }, ability: { kind: 'broadside', cooldown: 18, shots: 4, times: 2.2, radius: 1.5 } },
    nib: { hp: 180, might: 12, every: 0.9, range: 0.9, speed: 1.8, armour: 0.2, flee: 0, ability: { kind: 'squire', cooldown: 15, radius: 5, lasts: 6, guard: 0.2, haste: 0.3 } },
  },
  /** The three at the bar when the game begins, and who asks to come along at the ship: someone who covers what the first one lacks. */
  starters: { osric: 'gwen', gwen: 'osric', merrick: 'bjorn' },
  growth: {
    xp: [22, 100, 240, 470, 830, 1360, 2100, 3100, 4450, 6200, 8500, 11500, 15300, 20000, 26000, 33500, 43000, 55000, 70000], // to reach level 2, 3… 20
    cap: { base: 6, seal: 2 }, // nobody goes past level 6 till a lord's been beaten; each of the seven raises that by 2
    each: 0.14, // more health and might with each level
    ability: 2, // the level a hero learns their own trick at
    points: 10, // a skill point with each level from 2 up to this one
    books: 2, // and how many books each can read, a point apiece
    master: 6, // and masters the trick: it comes back sooner
    mastery: 0.7,
    bench: 0.6, // what heroes left at home learn from a trip, beside those who went
    drill: { cost: 30, part: 0.25 }, // at a Training Yard: gold for each level they have, and the part of the way to the next it takes them
  },
  /**
   * The Long Hunt (sim/sky/hunt.js): heroes camped on a wild isle, fighting whatever's about by themselves, watched or not. `pay` is what a foe is
   * worth out there beside what it is on an isle in the story; `away` what's paid while nobody's watching, beside what they'd been managing.
   */
  hunt: {
    party: 5, // at most
    r: 20.5, // the isle, from the middle to the shore
    tough: 1.7,
    pay: { gold: 0.05, xp: 0.0095 },
    scrap: 0.3, // how often a pack has any on it
    // Where packs live ([x, z]) and who's in each. They're back `back` seconds after they've been seen to, once nobody's within `shy` of the place.
    packs: [
      { at: [7.5, -3.5], foes: ['goblin', 'goblin', 'goblin'] }, { at: [-8, -2], foes: ['goblin', 'goblin', 'slinger'] }, { at: [1.5, 9.5], foes: ['imp', 'imp', 'imp'] },
      { at: [-5, -11], foes: ['ogre', 'goblin'] }, { at: [6.5, -12.5], foes: ['slinger', 'slinger', 'goblin', 'goblin'] }, { at: [14.5, 3], foes: ['imp', 'imp', 'shaman'] },
      { at: [-14.5, 4.5], foes: ['ogre', 'slinger'] }, { at: [-6, 13.5], foes: ['shaman', 'goblin', 'goblin', 'goblin'] }, { at: [9.5, 13], foes: ['goblin', 'goblin', 'imp', 'imp'] },
    ],
    back: 24, shy: 6.5,
    leash: 8, // how far from home a pack will chase
    close: 4.6, // the party comes this near before it goes for a pack
    rest: [0.5, 0.86], breath: 0.055, // they stop for breath when they're this worn, till they're this well; and how much comes back a second
    wake: 25, // seconds till somebody who's fallen gets up again, back at camp
    trouble: 10, // packs seen to before something big wakes up
    boss: { type: 'thump', calm: 1.4, entrance: 3.6, more: 0.1, most: 12, gold: 16, scrap: 4, xp: 8, keepsake: 0.12 }, // `more`: tougher each time it's back (and pays that much more), up to `most` times
    // Little chests that turn up near the party for whoever's quick enough to tap them: another every so many seconds, gone again after `life`.
    finds: {
      every: [11, 19], life: 12, most: 3,
      small: { taps: 1, holds: [{ gold: 3 }, { gold: 3 }, { gold: 4 }, { scrap: 2 }, { scrap: 1 }, { xp: 2 }, { xp: 3 }] },
      grand: { taps: 3, chance: 0.12, holds: [{ gold: 18, scrap: 3 }, { gold: 10, crystal: 2 }, { gold: 10, timber: 3 }, { gold: 8, xp: 8 }], keepsake: 0.12 },
    },
    away: 0.6, hours: 8,
    rate: { gold: 100, xp: 100, scrap: 60, packs: 200 }, // an hour, till they've been seen at it
    measure: 45, // seconds of watching before their own rate counts
    scenery: 74,
  },
  skillCost: [1, 1, 2], // points for the first, second and third skill on a path
  /** Friendships: the closeness each step takes, and what it gives: more might side by side, and at the last a trick for two. */
  /** The long table in the Citadel: once there's nothing left to raise, a bench at a time, for as long as there's gold. Each does this much for everyone. */
  table: { cost: 500, more: 1.16, timber: 4, gives: { might: 0.02, hp: 0.02 } },
  bonds: { trip: 1, evening: 0.5, natural: 1.5, steps: [3, 8, 16], might: [0, 0.08, 0.14, 0.2], duet: 26, near: 5 },
  mind: { back: 0.75, rest: 7, calm: 4, calmAfter: 3, bond: 0.12, bondRange: 3.5 }, // `calm`: health a second out on an isle once nothing has hurt them for `calmAfter`; `bond`: more might beside a friend
  // How a hero picks who to fight: the best score wins (see sim/sky/minds.js).
  targets: {
    near: 1, // lost for each unit away
    mark: [11, 8, 6], // marks 1, 2 and 3
    maxMarks: 3,
    order: [4.5, 3, 1.5, 0.5, 0], // the standing order: from "hit first" to "leave till last"
    attacker: 3.5, // it's hitting me
    protect: 6, // it's going for what we're to protect
    keep: 1.5, // stick with the one I'm on
    vs: 3, // times how much better (or worse) than usual I hurt its kind
    crowd: 0.7, // lost for each friend already on it
    trait: 3, // what a hero's own nature is worth (Pip's eye for the weak, Caspian's for glory…)
  },
  kinds: ['healer', 'beast', 'flyer', 'foot', 'building'], // the standing order's five kinds, in the order it starts in
  foes: {
    goblin: { name: 'Goblin', kind: 'foot', hp: 88, damage: 10, every: 1.1, range: 0.85, speed: 1.35, xp: 8, gold: 2 },
    slinger: { name: 'Slinger', kind: 'foot', hp: 62, damage: 10, every: 1.5, range: 4.0, speed: 1.25, xp: 9, gold: 2, shot: 'stone' },
    ogre: { name: 'Ogre', kind: 'beast', hp: 440, damage: 33, every: 1.9, range: 1.15, speed: 0.95, xp: 28, gold: 6, size: 1.5 },
    imp: { name: 'Imp', kind: 'flyer', hp: 66, damage: 11, every: 1.0, range: 0.9, speed: 2.1, xp: 9, gold: 2, fly: 1.5 },
    shaman: { name: 'Shaman', kind: 'healer', hp: 130, damage: 9, every: 1.6, range: 3.6, speed: 1.1, xp: 16, gold: 5, heals: { hp: 18, every: 1.4, range: 3.6 }, shot: 'curse' },
    hut: { name: 'War hut', kind: 'building', hp: 260, damage: 0, every: 1, range: 0, speed: 0, xp: 18, gold: 15, size: 2, spawns: { type: 'goblin', every: 14, max: 3 } },
    tower: { name: 'Watchtower', kind: 'building', hp: 230, damage: 15, every: 1.8, range: 5.4, speed: 0, xp: 20, gold: 14, size: 2, shot: 'stone', from: 2.6 },
    book: { name: 'Overdue Book', kind: 'flyer', hp: 80, damage: 12, every: 0.9, range: 0.9, speed: 2.0, xp: 11, gold: 3, fly: 1.3 },
    suit: { name: 'Empty Suit', kind: 'foot', hp: 210, damage: 17, every: 1.4, range: 0.95, speed: 1.1, xp: 20, gold: 5, size: 1.15 },
    ghost: { name: 'Deckhand', kind: 'flyer', hp: 105, damage: 14, every: 1.2, range: 0.95, speed: 1.6, xp: 14, gold: 4, fly: 0.5 },
    king: { name: 'King Grubnose', kind: 'beast', hp: 820, damage: 28, every: 1.9, range: 1.3, speed: 0.9, xp: 60, gold: 25, size: 2, lord: true, calls: { type: 'goblin', at: [0.66, 0.33], count: 2, say: 'Guards! GUARDS!' } },
    golem: { name: 'Old Shardback', kind: 'beast', hp: 1700, damage: 40, every: 2.3, range: 1.4, speed: 0.75, xp: 100, gold: 35, size: 2.1, lord: true, splash: 1.5, calls: { type: 'imp', at: [0.5], count: 3, say: '*grinds furiously*' } },
    yeti: { name: 'Mother Frost', kind: 'beast', hp: 2500, damage: 48, every: 2.0, range: 1.4, speed: 1.1, xp: 150, gold: 50, size: 2.1, lord: true, splash: 1.3, calls: { type: 'imp', at: [0.6, 0.3], count: 2, say: 'Children! We have GUESTS.' } },
    dragon: { name: 'Cinder', kind: 'beast', hp: 4600, damage: 54, every: 2.3, range: 3.3, speed: 0.7, xp: 260, gold: 110, size: 3, lord: true, splash: 1.5, shot: 'fire', calls: { type: 'goblin', at: [0.7, 0.4], count: 3, say: 'You will make excellent kindling.' } },
    tome: { name: 'The Head Librarian', kind: 'beast', hp: 5200, damage: 58, every: 2.0, range: 3.4, speed: 0.9, xp: 320, gold: 110, size: 2.1, lord: true, splash: 1.3, shot: 'curse', calls: { type: 'book', at: [0.75, 0.5, 0.25], count: 3, say: 'SHHHHH!' } },
    hollow: { name: 'Captain Hollow', kind: 'beast', hp: 6200, damage: 64, every: 1.8, range: 1.4, speed: 1.2, xp: 420, gold: 130, size: 2, lord: true, splash: 1.4, calls: { type: 'ghost', at: [0.7, 0.4], count: 3, say: 'All hands! …Where ARE my hands?' } },
    topsy: { name: 'King Topsy-Turvy', kind: 'beast', hp: 8200, damage: 70, every: 2.0, range: 1.5, speed: 1.0, xp: 600, gold: 300, size: 2.2, lord: true, splash: 1.6, calls: { type: 'suit', at: [0.75, 0.5, 0.25], count: 2, say: 'Up is DOWN! Guards, fall UPWARDS!' } },
    // The raiders' captains (sim/sky/raids.js); each comes back, sillier.
    grub: { name: 'King Grubnose', kind: 'beast', hp: 700, damage: 26, every: 1.9, range: 1.3, speed: 1.0, xp: 60, gold: 25, size: 2, captain: true, looks: 'king' },
    // …and what wakes up on the Long Hunt
    thump: { name: 'Thump', kind: 'beast', hp: 1500, damage: 30, every: 2.2, range: 1.5, speed: 1.15, xp: 0, gold: 0, size: 2.5, grow: 2.1, captain: true, looks: 'ogre', splash: 1.6, says: 'WHO keeps hitting my NEIGHBOURS?', falls: 'Oh. It’s YOU lot. Carry on.', calls: { type: 'goblin', at: [0.6, 0.3], count: 2, say: 'NEIGHBOURS! Help!' } },
    corsair: { name: 'Captain Vexa', kind: 'foot', hp: 760, damage: 24, every: 1.0, range: 1.0, speed: 1.8, xp: 70, gold: 30, size: 1.1, captain: true, looks: 'vexa' },
    thistle: { name: 'Mother Thistle', kind: 'healer', hp: 820, damage: 22, every: 1.6, range: 3.8, speed: 1.0, xp: 80, gold: 35, size: 1.5, captain: true, heals: { hp: 34, every: 1.6, range: 4.5 }, shot: 'curse' },
  },
  aggro: 3.4,
  /**
   * The isles to visit. Each is a place of its own: islets joined by bridges, with a camp or a find on each, and its lord on the last
   * (sim/sky/expedition.js lays them out). `path` is what stands on the way, `sides` what's off it, `lord` the last fight, `haul` the
   * materials it's good for, `mark` what it becomes once it's part of town: a landmark that grows through three levels.
   */
  isles: [
    { id: 'goblin', name: 'Goblin Isle', land: 'goblin', skulls: 1, tough: 1, loot: 60, haul: { timber: 6 }, path: [['goblin', 'goblin'], ['goblin', 'goblin', 'slinger']], sides: ['hero', 'chest'], hero: 'pip', lord: ['king', 'goblin'], at: [-1.6, -1.2],
      mark: { name: 'Farm Isle', what: 'Fields and a mill', grow: { rent: [20, 40, 75], timber: [2, 4, 7] }, says: ['Rent, and a little timber each day', 'Twice as much', 'Nearly twice that again'] } },
    { id: 'crystal', name: 'Crystal Isle', land: 'crystal', skulls: 2, tough: 1.8, loot: 90, haul: { crystal: 6 }, path: [['imp', 'imp', 'goblin'], ['ogre', 'shaman'], ['imp', 'imp', 'slinger', 'slinger']], sides: ['hero', 'chest', 'shrine', 'choice'], hero: 'merrick', lord: ['golem', 'shaman'], at: [1.7, -2.0],
      mark: { name: 'Crystal Isle', what: 'Merrick’s workshop', grow: { crystal: [1, 2, 3], spells: [0.8, 0.65, 0.5] }, says: ['Crystal each day, and spells come back sooner', 'More of both', 'Most of both'] } },
    { id: 'frost', name: 'Frost Pass', land: 'frost', skulls: 3, tough: 3, loot: 130, haul: { timber: 8, crystal: 3 }, path: [['goblin', 'goblin', 'slinger', 'slinger'], ['ogre', 'ogre', 'shaman'], ['imp', 'imp', 'imp', 'shaman'], ['ogre', 'goblin', 'goblin', 'slinger']], sides: ['hero', 'shrine', 'chest', 'choice'], hero: 'bjorn', lord: ['yeti', 'imp', 'imp'], at: [-2.2, -3.6],
      mark: { name: 'Lodge Isle', what: 'A hunting lodge', grow: { errands: [0.25, 0.5, 0.9], eggs: [0, 0.08, 0.16] }, says: ['Errands bring home a quarter more', 'Half as much again, and now and then an egg', 'Nearly double'] } },
    { id: 'dragon', name: 'Dragon Rock', land: 'dragon', skulls: 5, tough: 4.9, loot: 400, haul: { timber: 8, crystal: 10 }, path: [['tower', 'ogre', 'goblin', 'slinger'], ['imp', 'imp', 'imp', 'shaman'], ['ogre', 'ogre', 'shaman', 'slinger'], ['hut', 'goblin', 'goblin', 'slinger', 'slinger']], sides: ['shrine', 'chest', 'chest', 'choice'], lord: ['dragon', 'shaman', 'shaman'], at: [0.4, -5.2],
      mark: { name: 'Gold Isle', what: 'The market square', grow: { rent: [60, 110, 190], draw: [0.2, 0.4, 0.7] }, says: ['Rent, and more visitors', 'More of both', 'Most of both'] } },
    { id: 'library', name: 'The Overdue Library', land: 'library', skulls: 6, tough: 7.2, loot: 380, haul: { timber: 14 }, path: [['book', 'book', 'book'], ['suit', 'suit', 'book'], ['book', 'book', 'shaman', 'suit'], ['suit', 'suit', 'suit', 'book']], sides: ['book', 'chest', 'shrine', 'choice'], lord: ['tome', 'book', 'book'], at: [3.0, -5.4],
      mark: { name: 'Reading Isle', what: 'The returned books', grow: { study: [0.1, 0.2, 0.35] }, says: ['Everyone learns 10% faster', '20% faster', '35% faster'] } },
    { id: 'wreck', name: 'The Ghost Ship', land: 'wreck', skulls: 7, tough: 9.6, loot: 440, haul: { timber: 16, crystal: 6 }, path: [['ghost', 'ghost', 'ghost'], ['ghost', 'suit', 'shaman'], ['ghost', 'ghost', 'ghost', 'suit'], ['suit', 'suit', 'shaman', 'ghost']], sides: ['chest', 'chest', 'shrine', 'choice'], lord: ['hollow', 'ghost', 'ghost'], at: [-3.4, -6.4],
      mark: { name: 'Lantern Isle', what: 'The old crew, reformed', grow: { hold: [0.1, 0.2, 0.3] }, says: ['10% more from every trip', '20% more', '30% more'] } },
    { id: 'crown', name: 'The Upside-Down Isle', land: 'crown', skulls: 9, tough: 13, loot: 900, haul: { crystal: 24 }, last: true, path: [['suit', 'suit', 'imp', 'imp'], ['ogre', 'ogre', 'shaman', 'shaman'], ['book', 'book', 'ghost', 'ghost', 'suit'], ['ogre', 'suit', 'suit', 'shaman', 'imp']], sides: ['shrine', 'shrine', 'chest', 'choice'], lord: ['topsy', 'suit', 'suit', 'shaman'], at: [0.2, -8.4],
      mark: { name: 'The Crown', what: 'Right way up, at last', grow: { rent: [100, 180, 300], renown: [20, 45, 80] }, says: ['Rent, and renown', 'More of both', 'The whole sky knows your name'] } },
  ],
  /** A drifting isle: somewhere new each time, as tough as you've grown. */
  drift: { id: 'drift', name: 'Drifting Isle', skulls: 0, loot: 30, lootPer: 4, camps: [['goblin', 'goblin', 'slinger'], ['imp', 'imp', 'imp'], ['ogre', 'goblin'], ['tower', 'goblin', 'goblin'], ['shaman', 'goblin', 'goblin'], ['ogre', 'slinger', 'slinger'], ['imp', 'imp', 'shaman']], far: [['book', 'book', 'suit'], ['ghost', 'ghost', 'ghost'], ['suit', 'shaman', 'ghost']], lords: ['king', 'golem', 'yeti'], farLords: ['dragon', 'tome', 'hollow'], farFrom: 24, tough: [1, 0.23], lands: ['goblin', 'crystal', 'frost', 'dragon'], farLands: ['library', 'wreck'], haul: { goblin: { timber: 6 }, crystal: { timber: 2, crystal: 4 }, frost: { timber: 5, crystal: 1 }, dragon: { timber: 4, crystal: 3 }, library: { timber: 8 }, wreck: { timber: 6, crystal: 3 } }, call: 40 }, // `tough`: at first, and more for each one done; `call`: gold to call a different one closer
  /**
   * Quiet isles: one within reach each day, till you've been. Nobody fights; there are three things to gather (`has`, see `finds`) and somebody
   * who lives there. Meet them once, and a creature comes along home (`pet`), or a new visitor calls at your shops from then on (`who`).
   */
  wayside: {
    gather: 2.4, pause: 0.9, xp: [10, 2], gift: 25, room: 9, // seconds at each; between them; learnt each time, and more with each level; gold from a friend you've met before; how far one may walk
    finds: { ore: { gold: 18 }, gold: { gold: 32 }, timber: { timber: 4 }, crystal: { crystal: 3 }, herbs: { tonic: 1 }, mushrooms: { stock: 0.5 } },
    instead: 12, // gold, for herbs or mushrooms there's no use for
    list: {
      meadow: { name: 'Cloud Meadow', text: 'Long grass, and a bench with a view of nothing in particular.', has: ['herbs', 'timber', 'herbs'], pet: 'spirit' },
      dock: { name: 'The Old Dock', text: 'Somebody’s left the crane running.', has: ['timber', 'timber', 'ore'], pet: 'turtle' },
      lavender: { name: 'Lavender Terraces', text: 'You can smell it from two isles away.', has: ['herbs', 'herbs', 'timber'], who: 'herbalist' },
      orchard: { name: 'Windfall Orchard', text: 'It’s always autumn here. Nobody’s complained.', has: ['timber', 'mushrooms', 'timber'], pet: 'squirrel' },
      quarry: { name: 'The Quiet Quarry', text: 'It was noisy until everyone went for lunch, in 1412.', has: ['ore', 'gold', 'crystal'], pet: 'golem' },
      mushroom: { name: 'Mushroom Grove', text: 'The big ones are for sitting under. The small ones talk.', has: ['mushrooms', 'mushrooms', 'herbs'], who: 'lad' },
      outpost: { name: 'Halfway Outpost', text: 'Halfway to where, they’ve never said.', has: ['timber', 'gold', 'ore'], who: 'guard' },
      beacon: { name: 'The Cloud Beacon', text: 'Its light goes round so the clouds know where to stop.', has: ['crystal', 'gold', 'crystal'], pet: 'whale' },
      shrine: { name: 'The Wishing Tree', text: 'Wishes are granted in the order they’re received.', has: ['herbs', 'crystal', 'herbs'], who: 'lamplighter' },
      spire: { name: 'Sunset Spire', text: 'The sun goes down here twice, for anyone who missed it.', has: ['herbs', 'gold', 'ore'], pet: 'griffin' },
      starfall: { name: 'Starfall Isle', text: 'Something landed here, and it’s still warm.', has: ['crystal', 'crystal', 'gold'], who: 'engineer' },
    },
  },
  /** Every so often what drifts by is a fair: nobody fights, and there's always something to bring home. */
  fair: { every: 5, first: 4, gold: 70, more: 5 },
  /** Today's isle: the same for everyone, by the date, with a score to beat. */
  today: { tough: 2, camps: 4, points: { foe: 10, lord: 100, chest: 25, quick: 300, fallen: -40 }, prize: { gold: 120, timber: 4, crystal: 4 } },
  /** What the weather does out there. `odds` are out of the whole. */
  weather: {
    clear: { name: 'Clear skies', odds: 5, text: '' },
    fog: { name: 'Fog', odds: 2, text: 'You can’t tell what’s ahead till you’re next to it' },
    wind: { name: 'High wind', odds: 2, text: 'Arrows and spells do a fifth less, theirs as well' },
    snow: { name: 'Snow', odds: 2, text: 'Everyone walks slowly, but for Bjorn' },
    sun: { name: 'Glorious sun', odds: 2, text: 'Everybody’s 10% stronger' },
  },
  giveUp: 0.34, // when no more of the party than this are on their feet, the captain calls everyone home
  chest: { gold: [16, 30], keepsake: 0.3, book: 0.07, egg: 0.06 },
  ship: { leave: 3.2, arrive: 2.6, wipe: 0.7, hop: 0.45, speed: 5.2, away: [15, 4] }, // seconds to fly off, to come in, for the clouds to close; how far off she starts
  /** With a full Shipyard, whoever's idle at home takes the little ship out on a short trip of their own each time you sail. */
  second: { from: 2, most: 4, gold: 34, each: 9, xp: 18, timber: 2, crystal: 2 },
  figureheads: {
    swan: { name: 'Swan', gives: { hp: 0.06 }, text: 'The party has 6% more health' },
    lion: { name: 'Lion', gives: { might: 0.06 }, text: 'The party hits 6% harder' },
    owl: { name: 'Owl', gives: { xp: 0.12 }, text: 'The party learns 12% more' },
    fox: { name: 'Fox', gives: { purse: 0.15 }, text: 'Foes drop 15% more gold' },
  },
  // ---------------------------------------------------------------- raids: rare, seen coming, and faced when you choose
  raids: {
    first: 2, gap: [1, 3], notice: 2, // the day the first is spotted; days between them; days from being spotted to arriving
    early: 0.25, // more bounty for not waiting till the last day
    timber: 5, // from what's left of their rafts, and one more for each raid
    bounty: [70, 45], // for the first, and more for each after
    rafts: { gap: 8, holds: 4, from: 12, speed: 1.6 },
    tough: [1, 0.2], // raiders' health, and more for each raid faced
    size: [5, 1.6], // how many, and more for each
    lose: { part: 0.2, most: 400 }, // what they make off with if they win
    traps: { most: 3, list: {
      net: { name: 'Net', from: 'forge', cost: 15, radius: 1.5, hold: 5, text: 'Holds whoever walks in' },
      butter: { name: 'Butter', from: 'kitchen', cost: 15, radius: 1.8, slow: 7, damage: 15, text: 'Slippery. They fall over a lot' },
      itch: { name: 'Itching powder', from: 'apothecary', cost: 20, radius: 1.7, damage: 60, text: 'They won’t enjoy it' },
    } },
  },
  spells: {
    storm: { name: 'Storm', icon: 'sp-lightning', cooldown: 45, damage: 75, radius: 1.9, blurb: 'Lightning strikes where you tap.' },
    heal: { name: 'Mend', icon: 'sp-heal', cooldown: 50, heal: 80, radius: 2.4, blurb: 'Mends heroes and buildings where you tap.' },
  },
  // ---- while you're away: these run on the real clock, whether the game is open or not
  /** Errands: a hero goes off for a while and comes back with gold, something learnt and a tale. `minutes` are real ones. */
  errands: {
    fish: { name: 'Fish the cloud banks', minutes: 10, gold: 18, xp: 8, keepsake: 0 },
    map: { name: 'Map the drift', minutes: 60, gold: 45, xp: 35, keepsake: 0.1, timber: 2 },
    barge: { name: 'Guard a merchant barge', minutes: 240, gold: 110, xp: 80, keepsake: 0.25, timber: 5 },
    relics: { name: 'Hunt for old relics', minutes: 480, gold: 130, xp: 120, keepsake: 1, crystal: 6 },
  },
  errandFavourite: 1.5, // times as much for the errand a hero loves
  errandsAtOnce: 2, // and one more with each level of Hall
  away: { least: 5, hours: 8 }, // minutes gone before anything's said
  /** Keepsakes: each hero may carry one. Each can be polished twice at the Curio Shop (`polish`: how much more it does, and the cost). */
  polish: { times: [1, 1.5, 2], cost: [0, 80, 220], crystal: [0, 2, 6] },
  keepsakes: {
    button: { name: 'Lucky Button', gives: { purse: 0.25 }, text: 'A quarter more gold from every foe they beat' },
    tooth: { name: 'Wolf’s Tooth', gives: { might: 0.14 }, text: '+14% might' },
    tin: { name: 'Tin Breastplate', gives: { armour: 0.1 }, text: '10% less harm from every blow' },
    socks: { name: 'Warm Socks', gives: { speed: 0.18 }, text: '+18% speed' },
    pie: { name: 'Everlasting Pie', gives: { hp: 0.2 }, text: '+20% health' },
    specs: { name: 'Owl Spectacles', gives: { ability: 0.2 }, text: 'Their trick comes back a fifth sooner' },
    compass: { name: 'Moon Compass', gives: { xp: 0.3 }, text: 'Learns 30% faster' },
    feather: { name: 'Phoenix Feather', gives: { rise: 0.4 }, text: 'Gets back up, once each trip' },
    spoon: { name: 'Bent Spoon', gives: { thorns: 0.25 }, text: 'Whoever hits them up close is hurt back' },
    bell: { name: 'Goat Bell', gives: { regen: 2.5 }, text: 'Slowly mends, even mid-fight' },
    dice: { name: 'Loaded Dice', gives: { crit: 0.12 }, text: 'One blow in eight lands twice as hard' },
    kettle: { name: 'Singing Kettle', gives: { healFriends: 2 }, text: 'Friends nearby slowly mend' },
    medal: { name: 'Somebody’s Medal', gives: { glory: 0.25 }, text: 'A quarter more harm to lords and captains' },
    marble: { name: 'Glass Marble', gives: { every: -0.1 }, text: 'Strikes a tenth faster' },
    scarf: { name: 'Endless Scarf', gives: { cover: 0.08 }, text: 'Friends close by take 8% less harm' },
    snail: { name: 'Racing Snail', gives: { leech: 0.08 }, text: 'Mends a little with every blow' },
  },
  /** Small creatures from the Nursery: each follows one hero about. */
  pets: {
    owlet: { name: 'Owlet', gives: { xp: 0.15 }, text: 'Learns 15% faster' },
    piglet: { name: 'Flying Piglet', gives: { purse: 0.3 }, text: 'Sniffs out 30% more gold' },
    drake: { name: 'Tea-kettle Drake', gives: { might: 0.1 }, text: '+10% might, and keeps the tea hot' },
    puff: { name: 'Cloud Lamb', gives: { hp: 0.12 }, text: '+12% health' },
    mole: { name: 'Star Mole', gives: { ability: 0.1 }, text: 'Their trick comes back a tenth sooner' },
    snapper: { name: 'Snapdragon', gives: { crit: 0.1 }, text: 'One blow in ten lands twice as hard' },
    // These don't come out of eggs: each lives on a quiet isle (`wild`), and comes along if you call.
    squirrel: { name: 'Flying Squirrel', wild: true, gives: { every: -0.07 }, text: 'Strikes 7% faster, mostly out of worry' },
    turtle: { name: 'Winged Turtle', wild: true, gives: { armour: 0.07 }, text: 'Takes 7% less harm' },
    spirit: { name: 'Small Cloud', wild: true, gives: { regen: 2 }, text: 'Slowly mends, even mid-fight' },
    golem: { name: 'Pebble', wild: true, gives: { thorns: 0.2 }, text: 'Whoever hits them up close is hurt back' },
    griffin: { name: 'Griffin Chick', wild: true, gives: { might: 0.08, speed: 0.08 }, text: '+8% might and speed' },
    whale: { name: 'Sky Calf', wild: true, gives: { healFriends: 1.6 }, text: 'Hums. Friends nearby slowly mend' },
  },
  /** What each villain leaves behind; it helps once there's a Trophy Hall to hang it in. */
  trophies: {
    king: { name: 'A very small crown', gives: { purse: 0.08 }, text: '8% more gold from foes' },
    golem: { name: 'Shardback’s heart', gives: { armour: 0.03 }, text: 'Everyone takes 3% less harm' },
    yeti: { name: 'One enormous mitten', gives: { hp: 0.05 }, text: 'Everyone has 5% more health' },
    dragon: { name: 'Cinder’s second-best tooth', gives: { might: 0.06 }, text: 'Everyone hits 6% harder' },
    tome: { name: 'The final fine', gives: { xp: 0.08 }, text: 'Everyone learns 8% more' },
    hollow: { name: 'An empty hat', gives: { ability: 0.05 }, text: 'Every trick comes back 5% sooner' },
    topsy: { name: 'A crown, wrong way up', gives: { might: 0.08, hp: 0.08 }, text: 'Everyone’s 8% stronger and hardier' },
    grub: { name: 'Grubnose’s disguise', gives: { purse: 0.06 }, text: '6% more gold from foes' },
    corsair: { name: 'Vexa’s old flag', gives: { speed: 0.05 }, text: 'Everyone’s 5% quicker' },
    thistle: { name: 'A jar of something', gives: { hp: 0.04 }, text: 'Everyone has 4% more health' },
  },
  /** Mini games, an evening's fun: `least` of the prize for sitting it out, all of it for playing well. */
  games: { least: 0.35, each: 2 },
};
