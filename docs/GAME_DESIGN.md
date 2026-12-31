# Game Design

## Pitch

You are the lord of a small town in hostile lands. Each night (wave) raiders come for the **Town Hall**. You
protect it the way medieval towns did: with **walls** that shape where the enemy can go, and **towers** that punish
them for coming. In the long run the town grows an **economy**, trains **troops**, and is led by **heroes** (see the
[roadmap](ROADMAP.md)).

## Design pillars

1. **Walls are a real decision.** Enemies are never fully blocked. They weigh "walk around" against "break through",
   so wall layout is about shaping the cost of each route, not building a maze the AI can't solve.
2. **Readable at a glance.** The next wave's size, type and direction is shown during the build phase. Ranges,
   valid and invalid placement, and damage are always visible.
3. **Survival, not levels.** One map, endless escalating waves, score = waves survived.
4. **Systems that stack.** Every new feature (troops, heroes, economy) should create a new decision that interacts
   with walls and towers, not sit beside them.

## Core loop

```
 Build phase ──► Wave ──► Wave cleared (+gold bonus) ──► Build phase ...
  (countdown,     (enemies spawn from         │
   Space to        1–4 sides, path to Hall,   └─► Town Hall destroyed ──► Game over
   skip)           attack what blocks them)
```

- The map is a 40×40 tile grid. The outer 2 tiles are the **spawn zone**: enemies appear there and you can't build on it.
- The Town Hall (3×3) sits in the centre.
- A partly built fort stands round it at the start (`START_FORT` in config.js): a palisade ring 4–5 tiles out with a
  log gatehouse (twin open-topped towers over a wide gateway) in the south wall and an archer tower in the west wall, open at the north-east corner and beside
  the south-west corner. Enemies come in through the gaps until the player closes them. Starter buildings are free
  and sell for nothing; on maps where terrain is in the way, those pieces are left out.
- You can build and sell during waves too, except on tiles an enemy is standing on or stepping into.

## Enemy pathing: the "breach cost" rule

All enemies share one flow field (Dijkstra from the Town Hall outward). Free tiles cost their step length (1 or √2).
A tile with a building costs an extra `1 + hp × breachCostPerHp`, where `breachCostPerHp = 1/40`. A full-HP wall
(400 HP) therefore counts as roughly an 11-tile detour.

When an enemy's cheapest next step is into a building, it stops and attacks that building. Consequences:

- Short walls get walked around. Long walls, or a full enclosure, get attacked.
- Damaged walls get cheaper, so attackers converge on the breach.
- Enemies re-check their route after every hit: if another breach opens nearby, they switch to it.
- Diagonal movement only works through fully open corners, so diagonal wall lines are solid.
- Terrain (water, rock, forest) can never be entered or broken. Fords cost extra and slow enemies down.

The flow field is recomputed whenever buildings change and every 0.5s during waves, to pick up HP changes.

## Terrain

Maps come in three sizes (Settings → Map size, for new maps): **Small** 40 × 40 tiles, **Medium** 52 × 52 (the
default) and **Large** 64 × 64. Bigger maps give more room to build and longer marches for the enemy.

There are no roads: the map's terrain shapes the routes. Every game generates a new map from its seed (shown in
the Battle Chronicle; `?seed=N` in the URL replays it). Values live in `TERRAIN` in `config.js`.

| Terrain | Enemies | Building | Notes |
| ------- | ------- | -------- | ----- |
| Open ground | walk | yes | |
| Water (stream or lake) | blocked | no | |
| Ford | wade at 60% speed (+1.5 path cost) | no | shallow crossings of a stream |
| Rock | blocked | no | outcrops and ridges; walls join onto them |
| Forest | blocked | no | denser towards the map edge |
| Sea | blocked | no | along one edge on coastal maps; no enemies come from it |
| Beach (sand) | walk | yes | 1–2 tiles between the sea and the land |
| Cliff | blocked | no | the rim of a plateau, standing one level above the ground below |
| Ramp | walk at 75% speed (+0.5 path cost) | no | 2 tiles wide; the only way up or down a level |

About 62% of maps have a stream (crossed at 1–2 fords, each with a way on cleared through any woods or rock on both banks, at least 3 tiles); the rest may have a lake. Settings → Rivers → Always gives
every new map a stream.

About 35% of maps have a **coast**: the sea along one edge (5–7.5 tiles deep, with coves and headlands) behind a
sandy beach. No attacks come from the sea, so there's one side less to defend; a stream that reaches the coast runs
out to sea. Settings → Coast → Never / Sometimes / Always.

About 60% of maps have **hills**: raised plateaus (level 1, sometimes with a level-2 top) ringed by cliffs and
climbed by 1–2 ramps each, kept 2+ tiles from the Town Hall's open area and 3 from the map edge. Walkable ground of
different levels only meets at a ramp. A tower reaches **+1 range per level** it stands on; a building's footprint
must sit on one level ("Uneven ground" otherwise). Arrows shot **up** at higher ground (by towers or enemy archers) reload 50% slower per level up (two-thirds the rate of fire); shooting down is unaffected. Each level is 0.85 units high. Settings → Hills → Never /
Sometimes / Always.

Enemies can't break terrain, so a full enclosure always includes some wall. Every generated map guarantees:

- an open area of 6 tiles around the Town Hall;
- every walkable tile can reach the hall;
- each land side keeps at least 8 reachable edge tiles (enemies only spawn on those; the coast side has none);
- passages are at least 2 tiles wide, so one wall piece can't seal a gap;
- at least 65% of the buildable land is open (the sea doesn't count).

## Buildings

Towers can be built **into a wall line**: the wall tiles under the tower are replaced, and their sell value
(50% of cost × HP fraction) counts towards the tower's price. The rest of the wall joins onto the tower, tied in
with an anchor post. Anything other than walls (another tower, the Town Hall) still blocks placement.
Hovering a wall tile with a tower selected snaps it into the wall: across the middle of a straight run (the wall
carries on from both sides), or onto a corner so both arms join it, preferring the side facing the Town Hall.
A tower in a straight run, on a corner or on a T-junction is drawn with its **in-wall model**: the palisade widens into a log
bastion around it (the watchtower rises out of it; the cannon and catapult stand on a planked rampart; the crystal
mound sits in a low ring), drawn on the wall line or on the corner or T junction (towers are 2 tiles wide and walls 1, so
it's drawn half a tile off its footprint; the footprint for the rules doesn't change). Other arrangements (a wall
alongside, a crossroads) keep the normal tower with anchor posts where the walls meet it.

| Building     | Size | Cost | HP   | Attack                                   | Notes |
| ------------ | ---- | ---- | ---- | ---------------------------------------- | ----- |
| Town Hall    | 3×3  | n/a  | 2500 | 8 dmg, range 5, 1 shot/s                 | Lose when destroyed |
| Castle Wall  | 1×1  | 10   | 400  | none                                     | Drag to plan a line (straight or L); snaps onto towers |
| Archer Tower | 2×2  | 75   | 300  | 14 dmg, range 7, 1.25 shots/s            | Homing arrows |
| Cannon Tower | 2×2  | 150  | 500  | 40 dmg splash r1.6, range 6, 0.45 shots/s | Fires at the ground where the target stood, so it can miss fast enemies |
| Magic Spire  | 2×2  | 125  | 350  | 12 dmg pulse to **all** enemies within 3.5, every 1.4s | Hit enemies are slowed to 60% speed for 1.5s. Best at chokepoints and wall breaches |
| Catapult     | 2×2  | 180  | 300  | 55 dmg splash r1.8, range 10, min range 3, every 3.5s | Long-range siege; can't hit anything closer than 3 tiles, so protect it |
| Barracks     | 2×2  | 120  | 450  | none (trains troops)                     | Trains a man every 8s (2 Men-at-arms, 1 Bowman) up to 3; see Troops |
| Gatehouse    | 2×2  | n/a  | 1200 | none                                     | Starting fort only (not buildable or sellable); blocks enemies while it stands, so they smash it or go round |

Towers target the enemy in range that is **closest to the Town Hall** by path distance.
Walls join visually with neighbouring walls and buildings (straight runs, corners and buttressed
junctions), so a line of walls ending at a tower reads as one fortification.
Selling refunds 50% of everything spent on the building (build plus upgrades) × remaining HP fraction (the
starting fort was free, so only its upgrades count).

### Upgrades

Select a building and press **Upgrade** (or <kbd>U</kbd>): towers, walls and the Town Hall have **five stages**,
the Barracks three.
Each costs gold and improves the stats below (unlisted stats carry on); a building keeps the damage it has taken
and gains the extra health. **Nothing may stand more than one stage above the Town Hall**, so the hall's upgrades
open the way. A selected wall offers **Upgrade the whole line**: every joined wall at the same stage, as far as the
gold goes. **Repair** (between waves only) restores full health for 40% of all the building cost × the damage
taken (the Town Hall is reckoned at 400).

| Building | Stage 2 | Stage 3 | Stage 4 | Stage 5 |
| -------- | ------- | ------- | ------- | ------- |
| Town Hall | Stone Keep · 200 · 3200 HP, 11 dmg | Fortified Keep · 350 · 4000 HP, 14 dmg, range 5.5 | Castle · 550 · 5000 HP, 18 dmg | Citadel · 800 · 6200 HP, 24 dmg, range 6 |
| Castle Wall | Reinforced Palisade · 8 · 600 HP | Dry Stone Wall · 14 · 900 HP | Stone Battlements · 22 · 1300 HP | Citadel Wall · 34 · 1800 HP |
| Archer Tower | Guard Tower · 60 · 380 HP, 18 dmg | Stone Tower · 100 · 480 HP, 22 dmg, range 7.5 | Arrow Keep · 150 · 600 HP, 28 dmg, 1.4 shots/s | Royal Tower · 220 · 760 HP, 36 dmg, range 8 |
| Cannon Tower | Gun Platform · 110 · 620 HP, 52 dmg | Stone Battery · 170 · 760 HP, 64 dmg, range 6.5, splash 1.8 | Bombard Tower · 240 · 920 HP, 80 dmg, every 2.0s | Great Bastion · 320 · 1100 HP, 100 dmg, range 7, splash 2.1 |
| Magic Spire | Rune Circle · 90 · 430 HP, 15 dmg | Mage Spire · 140 · 520 HP, 19 dmg, range 4 | Arcane Tower · 200 · 620 HP, 24 dmg, slows to 50% for 1.8s | Starfall Spire · 280 · 740 HP, 30 dmg, range 4.5 |
| Barracks | Drill Yard · 140 · 600 HP; keeps 4 men, one every 7s; Conquest squads +1 Man-at-arms, +1 Bowman, +15% HP | Garrison Hall · 240 · 800 HP; keeps 5 men (Man-at-arms, Bowman, Knight), one every 6s; Conquest squads +2 Men-at-arms, +1 Bowman, +1 Knight, +30% HP | – | – |
| Catapult | Reinforced Catapult · 130 · 370 HP, 70 dmg | Mangonel · 200 · 450 HP, 88 dmg, range 11 | Trebuchet · 280 · 540 HP, 110 dmg, splash 2.1 | Great Trebuchet · 380 · 650 HP, 140 dmg, range 12, every 3.1s |

Stage 1 names: Timber Hall, Wooden Palisade, Watchtower, Cannon Emplacement, Crystal Cairn, Catapult.

## Troops

The player's soldiers wear **red** (with straw-gold trim); the enemy army wears **blue** (with cream). The colours
are hints, not whole uniforms: a tabard, a cape and stripe, a shield's face, a plume. Troops are the same men as the
enemy's, so later both castles can field the same army.

A **Barracks** trains one man every 8 s, in roster order (Man-at-arms, Man-at-arms, Bowman), until 3 of its men are
alive; a fallen man is replaced the same way. Its men stand at its **post**, 2 tiles out from its door on the side
away from the Town Hall, and run themselves (no orders yet): they go out to fight any enemy within **5 tiles of the
post**, give up a chase more than 7 tiles from it, and walk back when none are left, healing 4 HP/s at the post.
They walk their own way (A* round walls; they can pass the gatehouse, not other buildings). A Barracks walled in
with no way out trains no one. Selling or losing a Barracks dismisses its men.

| Troop       | HP  | Speed | Damage | Hit every | Reach |
| ----------- | --- | ----- | ------ | --------- | ----- |
| Man-at-arms | 110 | 1.04  | 9      | 1.0s      | melee |
| Bowman      | 60  | 1.0   | 8      | 1.3s      | 4.5   |

Enemy men stop to fight a soldier who comes within 0.9 tiles (or strikes them), holding them up while the towers
work; enemy archers with no building to shoot shoot soldiers in range. Siege engines ignore soldiers, but soldiers
hack at them. Towers never target soldiers.

## Conquest (castle against castle)

Picked on the main menu (or `?mode=conquest`). Each kind of battle opens with a briefing (objective, how to play,
hints) when begun from the menu, until "Don't show this again"; Help shows it any time. A big map, 72 × 112 tiles, mirrored end to end (tile (x, z) matches
(71 − x, 111 − z)), so neither side has the easier ground: open meadows broken up by groves (45% of the map, from a
noise field), a castle clearing at each end, and three **lanes** between them (west, middle, east), crossed halfway
by a stream with fords where the lanes meet it, and rocks and camp clearings in the woods. The lanes aren't roads:
they're only carved as narrow gaps through the groves (out in the open there's no telling where one runs, and there
are other ways round); they're the routes the squads march by. Each map has one of three **layouts**: *The Three Roads* (the side lanes run
up the map's edges), *The Crossing* (the side lanes swing in to meet the middle one at a crossroads by the stream)
and *The Winding Way* (the middle lane zigzags; the stream bends more). Each side's half has two low, square-cut
**plateaus** (a cliff round the rim, two tiles of cleared ground round the cliff), one on the west lane and one on the middle
(mirrored onto the east and middle of the other half), which the lanes climb by ramps (3 tiles wide, in the middle of the side the lane crosses): towers up there reach
further, and arrows shot up at them reload slower (see Terrain). **Red** (you) holds the
south end, **blue** (the AI) the north.

- **Forts**: both start the same, mirror images: the Town Hall, and on each lane a Barracks (10% of the way along it)
  and two Archer Towers (17% and 33%). Blue's buildings fly blue banners and pennants and their lookouts wear blue.
- **Waves**, in real time: the dial counts down 25 s to the first, then 40 s between them (two taps on the dial send
  the next at once, for both sides). Each wave, **every Barracks on both sides sends a squad** down its lane (a
  Barracks you build joins the nearest lane): 2 Men-at-arms and 1 Bowman, +1 Man-at-arms every 3 waves and +1
  Bowman every 4, and from wave 5 a Knight (+1 every 4 waves), up to 8 men, with +4% health a wave. An upgraded
  Barracks adds men of its own on top, and they march tougher (see Upgrades): upgrading is how a side breaks a
  stalemate in the middle. Siege engines
  come on top: a **Battering Ram** in wave 4 and every 3rd wave after, a **Siege Catapult** in wave 7 and every 3rd
  after. Siege engines only attack buildings (the catapult from 8 tiles); soldiers attack them.

  | Soldier        | HP  | Speed | Damage | Hit every | Reach | Gold to the other side |
  | -------------- | --- | ----- | ------ | --------- | ----- | ---------------------- |
  | Man-at-arms    | 110 | 1.04  | 9      | 1.0s      | melee | 6  |
  | Bowman         | 60  | 1.0   | 8      | 1.3s      | 4.5   | 5  |
  | Knight         | 260 | 0.8   | 16     | 1.3s      | melee | 14 |
  | Battering Ram  | 480 | 0.48  | 80     | 2.2s      | melee, buildings only | 20 |
  | Siege Catapult | 220 | 0.44  | 65     | 5s        | 8, buildings only     | 20 |
- **Squads** march their lane to the enemy's Town Hall. They fight enemy soldiers within 4.5 tiles (chasing up to
  7), then enemy buildings beside the lane (not walls), and break through any enemy wall in their way. A man struck
  by a sword turns to fight back. Towers shoot the nearest enemy soldier in range; your towers never hit your men.
- **Territory**: you may only build inside your territory: within 12 tiles of your Town Hall (14, 16, 18 and 20 as
  it goes up stages), and within 7 tiles of each of your Flag Forts. (Towers can't creep up the map one after
  another.) Build mode draws your territory's edges on the ground; the minimap shows both sides'. You can't sell,
  upgrade or repair the enemy's buildings, and the AI builds by the same rules.
- **Flags**: three, in the middle of the map, where play gathers: one on a dry islet in the stream at the very centre,
  and one on each side lane just short of the stream (on your side of it on the west lane, on blue's on the east).
  All no one's at the start. Men (or your hero, worth 3 men) by a flag, within 2.5 tiles and with no enemy there, pull
  it over to their side: 8 s with 2 men, 4 s with 4 or more. A flag the enemy holds must first be brought down to no
  one's; with both sides by it, it doesn't move. Squads take flags as they march past; the AI's hero goes for them.
- **Flag Forts** (220 gold, <kbd>7</kbd>, Conquest only): holding a flag only lets you build its fort, a stockade
  with archers on it (900 HP, 12 damage, range 6) right on the flag. The fort is what makes the flag count: territory
  within 7 tiles of it, 0.8 gold a second, and room for one more Barracks. While it stands the flag can't be taken;
  the enemy must bring the fort down first.
- **Barracks cap**: 3 Barracks each (the ones each side starts with), plus 1 for each Flag Fort. Barracks can be
  upgraded twice (Drill Yard, Garrison Hall) for bigger, tougher squads.
- **The AI** (blue) thinks every 2.5 s and spends its gold through the same commands as you, one thing a turn, in
  this order: a Flag Fort on any flag it holds; more Barracks (as many as its forts allow) on the lane with fewest, and once it has them all, Barracks
  upgrades (lowest stage first); its Town Hall's next stage
  (due every 2 minutes a stage, and saved up for unless red soldiers are deep in its half); once red soldiers come
  within half the map of its hall on a lane, a wall across that lane, a fifth of the way out, with a 3-tile gap in
  the middle (its own squads use the gap; attackers are funnelled through it or must break the wall); Archer Towers
  on the lane where red soldiers have come nearest its hall (or the lane with fewest towers); and the weakest tower
  on that lane up a stage (towers can go one stage above its hall, as yours can).
- **Heroes**: a champion each side, the crowned elite of its kind of soldier in its side's colours. You choose
  yours when you start a Conquest (the AI picks its own at random). Health and damage +12% a level.

  | Hero | Yours / theirs | HP | Damage | Hit every | Reach | Speed | Q | E |
  | ---- | -------------- | -- | ------ | --------- | ----- | ----- | - | - |
  | Knight | Sir Aldric / Lord Vane | 650 | 26 | 1.0s | melee | 1.16 | War Cry | Charge |
  | Ranger | Mira / Sable | 430 | 22 | 1.1s | 6 | 1.27 | Volley | Fleet Foot |
  | Warden | Captain Bram / Captain Hask | 820 | 20 | 1.1s | 1.1 | 1.04 | Shield Wall | Rally |

  - **War Cry** (30 s): the hero and every ally within 4.5 tiles heal 25% and move and strike 1.35× as fast for 6 s.
  - **Charge** (18 s): at a foe within 6 tiles: rushes it 3× as fast (1.5 s) and its next blow does 3× damage.
  - **Volley** (16 s): arrows on the foe it's fighting (or the nearest within 7): 70 damage to every foe within 2.2.
  - **Fleet Foot** (20 s): the hero moves 1.8× as fast for 4 s.
  - **Shield Wall** (28 s): the hero and every ally within 4.5 take half damage for 6 s.
  - **Rally** (35 s): the hero heals 40%.
  - **Orders**: tap the hero cog (or press <kbd>G</kbd>), then tap the map: on the ground to send them there (they
    hold that spot, fighting anything that comes within 5 tiles and chasing it up to 6 from the spot; a tap in the
    woods sends them to the nearest open ground), on an enemy soldier or building to attack it. A drag still pans
    the camera, and a press on the minimap sends them there, however far. With no orders they
    wait by their hall's door. Abilities on the two buttons beside the cog, or <kbd>Q</kbd> and <kbd>E</kbd>. They
    heal 6% a second within 7 tiles of their own hall.
  - **XP**: when a foe falls within 7 tiles, the hero earns its gold worth as XP (a soldier's reward, 40 for a
    building, 120 for the other hero). Levels at 60, 150, 280, 450, 670, 950, 1300, 1720 and 2200 XP (level 10).
  - **Falling**: the other side gets 120 gold; the hero is back at its hall after 20 s + 4 s a level, with its
    level and XP.
  - Blue's hero (the AI) goes with its most advanced soldier on the lane where it has most men, falls back to its
    hall below 30% health, and uses its abilities when they'd help (a war cry or shield wall in a fight among
    friends, a charge at a foe a little way off, a volley on three or more foes, fleet foot or rally when hurt).
- **Neutral camps**: two clearings in each half's woods, joined to a lane by a trail, each held by three bandits in
  grey (2 Men-at-arms, a Bowman). They keep to their camp (chasing no further than 6 tiles from it, healing 12 a
  second there) and fight anyone who comes within 3 or strikes one of them (the whole camp turns on whoever did);
  the lane squads march past them, so it's heroes who clear them. Each bandit is worth 2.5× his gold reward (and
  that in hero XP) to the side that fells him. A cleared camp fills again after 90 s, 5% stronger for each minute
  of the battle.
- **Winning**: bring down the blue Town Hall. Lose yours and it's over.
- **Minimap** (under the Town Hall): the whole map in the battlefield's angle, both sides' buildings and soldiers
  as red and blue, and a frame round what you're looking at. Press or drag on it to look there.

## Realm (heroes and the wilds)

Picked on the main menu (or `?mode=realm`); a first go at a Majesty-style kingdom (see `docs/research/`, and
`06-design-synthesis.md` for the reasoning). It's Survival's town, walls, towers and night waves, plus **heroes who
act on their own** and the **wilds** round the town: outlaw camps, and the fog of war. You never order a hero about:
you hire them, build what they need, and steer them with **bounty flags** (control model A in the research). The
code is all in `src/sim/realm/` behind a few World hooks, so the mode can be lifted out into a game of its own.

- **Day and night.** The day (the build phase) lasts 150 s the first time, then 110 s; each night is a Survival wave
  from the map's edges. The treasury starts with 400 gold. Heroes go about their business day and night.
- **Left to themselves** heroes go out: exploring is high on every class's list, an idle hero heads for the nearest
  unseen land however far (land found to be unreachable is not tried again) or roams the wilds 12–28 tiles from the
  Hall, and goes home only below 80% health or with half a purse to pay in (a homebody stays round its guild).
- **Fog of war**, in 4 × 4 tile chunks: only the ground within 10 tiles of the Town Hall is known at the start.
  Heroes out of doors reveal 6.5 tiles round them; your buildings 3 round theirs. **Nothing can be built in a chunk
  no one has seen**, and outlaws in the fog aren't shown.
- **Building**: for now a Realm builds only its **guilds** (keys 7–9), which hire heroes of their class, up to 4 a
  guild (`REALM.buildable`, kept per game in `world.realm.buildable` so more can be unlocked later). No walls, towers,
  Barracks or Smithy: the heroes and the starting fort hold the Hall at night. (The Smithy and its gear, below, are
  in the sim, waiting for an unlock.)

  | Building         | Cost | HP  | Heroes       |
  | ---------------- | ---- | --- | ------------ |
  | Warriors' Hall   | 80   | 600 | Men-at-arms  |
  | Rangers' Lodge   | 70   | 320 | Rangers      |
  | Rogues' Den      | 60   | 300 | Rogues       |
  | Smithy           | 50   | 350 | (sells gear) |

- **Heroes** (crowned figures in red), each with a name and a trait:

  | Class       | Hire | HP  | Speed | Damage | Hit every | Reach | Greed | Tax | Flees below | What they like doing (in order, with the chance they try it) |
  | ----------- | ---- | --- | ----- | ------ | --------- | ----- | ----- | --- | ----------- | ----------------------------------------------------------- |
  | Man-at-arms | 45   | 150 | 0.95  | 10     | 1.0s      | melee | 12    | 40% | 30%         | defend 95%, hunt 90%, raid 60%, explore 60%, patrol 30%, roam 50%, home 30% |
  | Ranger      | 35   | 90  | 1.15  | 9      | 1.2s      | 5     | 6     | 40% | 35%         | explore 95%, hunt 75%, defend 60%, raid 30%, roam 80%, home 15% |
  | Rogue       | 28   | 75  | 1.25  | 8      | 0.8s      | melee | 26    | 30% | 45%         | hunt 55%, explore 70%, defend 30%, raid 20%, roam 60%, home 50% |

  Traits (one each): Brave (×1.25 self-estimate, flees later), Craven (×0.75, flees sooner), Greedy (+8 greed),
  Frugal (carries ×1.6 more before going home), Tough (+20% health), Quick (+15% speed), Curious (×1.5 liking for
  exploring) and Homebody (strays only 60% as far). Each level (XP at 30, 80, 150, 240, 350, 480, 640, 830, 1050;
  XP is 2 × a foe's gold) adds 15% health and damage.
- **How a hero thinks** (every 0.5 s, after Majesty's "thought process"): (1) foes within sight: fight the nearest
  group if their side's strength (health × damage a second, with allies within 3.5 tiles) × self-estimate beats the
  foes' × enemy-estimate, else keep away, and run home if badly hurt. A hero out to burn a camp or fell a foe (for a
  bounty, or raiding) reckons that target's men the way it did when it took the job on: with the bounty's boost and
  the other heroes on the same job (within 9 tiles) on its side, and once it has set out it takes on odds 1.5×
  worse before it runs, so a party doesn't walk up to a camp and scatter; (2) below 55% health, or carrying 45 gold or
  more, go home (unless burning a camp); (3) keep at the current task unless a bounty is worth a third more;
  (4) otherwise the best bounty flag, new gear if it can afford it, else down its class's list. Stuck for 18 s, it
  thinks again.
- **Gold.** A hero keeps the gold for what it fells (1.5 × the foe's reward; the treasury gets nothing for those,
  but still gets tower kills and the dawn bonus), and its bounties and loot. At its guild it pays its class's
  **tax** on what it carries, then rests indoors (8% health a second, at least 4 s).
- **Bounty flags** (B, 25 gold; +25 or +100 to top one up; gold isn't given back): on an outlaw camp or a foe
  (**attack**, shared when it falls by the heroes who hurt it, by damage, each taking at least 20% of an equal
  share; if no hero hurt it the gold comes back), or on open ground (**explore**, all to the first hero within 2
  tiles). A hero weighs a flag as gold × (0.5 + greed / 12) × its liking for the kind ÷ (1 + distance / 10), and
  passes on it under 8, if it's more than 40 tiles off, (attack) if it doesn't dare (a bigger bounty makes it
  braver: × 1 + gold / 100; the heroes already on it count on its side), or (explore) if a hero already on it is
  nearer, so one hero goes, not every one that likes it. A flag's card shows who's on it and who turned it down, and why.
- **Gear**, forged at a Smithy and bought by heroes with their own gold (the treasury takes 60% of each sale):

  | Tier       | Forge | Price to a hero | Damage | Health |
  | ---------- | ----- | --------------- | ------ | ------ |
  | Iron       | -     | -               | -      | -      |
  | Steel      | 40    | 20              | +25%   | +15%   |
  | Fine steel | 90    | 45              | +50%   | +30%   |
  | Masterwork | 160   | 80              | +80%   | +50%   |

- **Outlaw camps** (3 on a small map, 4 on a medium, 5 on a large; at least 13 tiles from the Town Hall and 10
  apart): 420 HP, guarded by 2 swordsmen and an archer in grey (a man more every 2 levels), who fight anyone within
  3.5 tiles and chase up to 6. The guards come back 70 s after they all fall. A camp grows a level every 200 s (up to
  6; +18% guard health a level) and, after the first night, sends **raiders** (2 swordsmen, +1 man every 2 levels)
  at the nearest building every 130 s (10 s sooner a level, never under 60 s). Barracks soldiers fight raiders near
  their post. Burning a camp gives its loot (60 + 15 a level) to the heroes who fought it and are still near; 240 s
  later a new camp rises elsewhere in the wilds, as strong as the time says.
- A hero who falls is gone for good, with its gold.

## Enemies

A human army in blue-and-cream livery, marching in **squads**. Men walk to the Town Hall and hack at whatever
blocks their way (walls, towers, the gatehouse); ranged enemies stop and shoot from range instead. Siege engines
hit buildings far harder than men. Damage is against buildings, and against the player's troops (see Troops).

| Enemy          | HP  | Speed (tiles/s) | Damage / hit | Hit every | Range | Gold | Threat | Squad | Appears from |
| -------------- | --- | --------------- | ------------ | --------- | ----- | ---- | ------ | ----- | ------------ |
| Swordsman      | 70  | 0.88            | 6            | 1.0s      | melee | 4    | 1      | 3–5   | wave 1 |
| Pikeman        | 100 | 0.76            | 5            | 1.1s      | melee | 5    | 1      | 3–4   | wave 2 |
| Archer         | 45  | 0.84            | 3            | 1.6s      | 5     | 4    | 1      | 3–4   | wave 3 |
| Battering Ram  | 450 | 0.44            | 90           | 2.2s      | melee | 18   | 6      | 1 + 2 Swordsmen | wave 4 |
| Knight         | 240 | 0.72            | 12           | 1.3s      | melee | 12   | 4      | 1–2   | wave 5 |
| Siege Catapult | 220 | 0.4             | 70           | 5s        | 8     | 20   | 7      | 1 + 2 Pikemen   | wave 6 |

- **Archers** shoot the nearest tower in range; if none, whatever blocks their route once it's in range. Towers
  out-range them (archer tower 7, archers 5).
- **Siege Catapults** batter the wall (or gatehouse, or tower) blocking their route from 8 tiles, else the
  nearest tower. Only the player's Catapult (range 10) out-ranges them.
- Enemy shots hit only the building they're aimed at.

**Elite Knights** (warlords: gold crown, 1.3× size) join every 5th wave as a squad of `n / 5`: ×1.5 HP,
×1.5 damage, ×3 gold.
(Internal ids: `swordsman`, `pikeman`, `archer`, `ram`, `knight`, `mangonel`.)

## Waves

- Each wave has a threat budget: `round(4 + 4n + 0.4n²)`, filled with squads (each squad one type, from one
  side; siege engines bring their escort). See the Threat and Squad columns above.
- Enemy HP scales by `+10%` per wave.
- Attack sides: 1 side for waves 1–2, 2 for waves 3–5, 3 for waves 6–9, and all 4 from wave 10.
- A squad's men step out side by side, 0.25 s apart. Squads follow each other every `max(1.5, 4 − 0.15(n − 1))`
  seconds (±30% jitter).
- Wave clear bonus: `30 + 10n` gold.

## Art direction

Realm mode has a look of its own on top of this one, "the realm as a living chart" (see
[research/10-ui-and-art-direction.md](research/10-ui-and-art-direction.md)): unseen land is blank vellum with an
ink-bleed edge where it's been drawn in, bounties are wax seals stamped with their gold, heroes' barks are scrolls in
their guild's colours (Men-at-arms red, Rangers green, Rogues violet), and the chronicle's entries are sealed by
severity (gold good news, grey neutral, amber bad, red a threat), with a herald line over the dock crying the latest.
Stages 1–3 of that plan are on the roadmap.

A Realm's interface follows the user's mockup (`docs/reference/ui-realm-phone.jpg`): one piece of joinery with no gaps.
A dark oak bar runs across the top with everything let into it (the Hall's crest and health, a half-disc day dial with
the day and "Wave from South" hung under it, the treasury and its income); the map is clear in the middle; the tray is
parchment in an oak frame, its tabs across its top edge, standing straight on the dock, whose five oak plates (Build,
Bounty, Spells, Heroes, Realm; the open one lit amber) fill the width. The herald lies on the dock and makes way for an
open tray. Its frames, medallions, badges and icons, and those of every other
mode, are drawn in code (`scripts/ui-art/`) in the models' storybook style: thick brown ink outlines, light from the
top left and a hatched darker edge, in the models' own woods, brass, parchment and enamel colours, with each shape bold
enough to read at 34 pixels. Build cards show the building's baked sprite. Body text is
at least 13 points and buttons at least 44, so it plays with one thumb.

![Art style reference](reference/art-style.jpg)

The reference sheet above ([`docs/reference/art-style.jpg`](reference/art-style.jpg)) set the look: an inked isometric
world with five-stage upgrades. The storybook models take it brighter and cosier: sunny meadow grass, honey-coloured
sandstone, scalloped red tiles, round leafy trees and lighter ink lines. The Town Hall grows from a small keep in a
fenced yard (1) to a timber-framed hall (2), a red-roofed castle with a clock tower (3), a tall keep behind a
gatehouse (4) and a pale citadel of slate-blue spires and gold (5). Archer towers go from a wooden watchtower to a
squat stone tower, a round tower with battlements, then a red and at last a slate-blue roof; walls from palisade to
planked palisade, sandstone with a timber wall walk, battlements and a citadel wall with turreted corners.

![UI style reference](reference/ui-style.jpg)

The UI follows [`docs/reference/ui-style.jpg`](reference/ui-style.jpg): bronze-framed plaques for Town Hall health
and gold, a wooden wave sign, arch-topped parchment tower cards with portraits and cost tags, bronze cog buttons,
a "Battle Chronicle" event scroll (desktop; toasts on small screens) and an "Engineer's Codex" panel for the
selected building. (The reference's Upgrade button and spells arrive with those features.)

![Menu and loading screen reference](reference/ui-menu.jpg)

The menus and HUD dress follow [`docs/reference/ui-menu.jpg`](reference/ui-menu.jpg) and
[`docs/reference/ui-hud-phone.jpg`](reference/ui-hud-phone.jpg): hand-inked parchment with dark iron trim. The
**main menu** is a parchment page with the crest (shield, crossed swords, title ribbon) and plank buttons
(Campaign, coming later; Continue; Endless Mode, or New Battle once one is under way; the Royal Codex of every tower
and foe; Options), the live battlefield showing through it as its picture. The **loading screen** is an
iron-framed page: the coming wave and its approach, an ink sketch of the generated battleground with the first
wave's arrows, its name ("The River Crossing"…), a lore & tactics tip and a progress bar. In play every mode has the same
bands (see "A Realm's interface" above: the oak bar, the map, the tray and the dock). In Endless Mode and Conquest the
dial's left side is the time to the next wave and its right side the wave being fought (tap it twice to send the next
wave early); the dock holds Build (Towers, Walls & Troops), Sell, Wave (who is coming, and Send it now), News (the
chronicle) and Hall (how the battle stands); Conquest's champion and their two abilities stand just over the bands.
Settings and help are under the bar on the left, speed and pause on the right. A selected building's card (stage, stats
now → next, Upgrade, Repair, Sell) takes the tray's place.
(There is no sound yet, so the reference's mute button waits for it.)

Warm, storybook medieval: sandstone blocks, red clay roofs, half-timbered plaster, chunky crenellations,
an enemy army of men in blue-and-cream livery (steel helms, round and kite shields, pikes, bows) with hide-roofed
battering rams and wheeled catapults. Terrain follows the reference's environment sheet: blocky olive oaks and
stepped pines, big flat-faced pale sandstone boulders, light straw-olive grass that's nearly flat colour with a fine painted grain, a faint tile grid over the
map, ink lines where kinds of ground meet, sparse dark grass clumps gathered by woods, rocks and water, bright turquoise water sunk below the grass with a brown earth bank on the far side, and strong dark
ground shadows. Sprites get a hand-drawn finish when baked: warm dark-brown ink outlines and inner lines, shading
pulled into soft bands, and light hatching in the shadows. Cloud shadows drift across the battlefield, and streams flow, with foam streaks running downstream round their
bends (lakes glint but stay still), and trees sway in gusts of wind. Battles kick up inked smoke and dust: arrow trails, cannon smoke, impact clouds,
splinters where enemies strike, and debris when a building falls. Damaged buildings and walls show it: soot and cracks below 2/3 health,
then holed roofs, broken stakes, smoke and flames below 1/3. Towers wear the ground bare round them, shots leave scorch marks and
craters that fade, and plank footbridges cross the fords (decoration: wading speed is unchanged). On High, a warm colour
grade and soft glows round crystals, torches and fires. Pennants wave, watchtower lookouts turn to
face their targets, the Town Hall's chimney smokes and crystals sparkle. Each map has a season (summer, autumn leaves, winter
snow) and weather that can change between waves (rain, snowfall); it's looks only and never changes the battle. Birds fly
over and scatter at cannon fire, fish leap in the streams, and deer and rabbits graze at the woods' edge until the
fighting comes near. Woods mix oaks, broad beeches, birch groves, pines
and tall spruces, with the odd dead tree.
Enemies are animated: they walk with a stride matched to their speed, wind up and swing their weapons in time
with their hits, and topple over when killed. Everything is built from code (procedural
textures in `render/textures.js`, models in `render/models.js`), so there are no asset files to manage.

## Economy (v0.1)

Deliberately minimal for now: one currency (gold), 300 to start, income from kills and wave bonuses.
This is the system planned to grow most. See the [roadmap](ROADMAP.md).

## Balance notes

All numbers live in [`src/sim/config.js`](../src/sim/config.js). Rough sanity checks from headless simulation:
an undefended town survives about 1 wave, and a naive bot that only spams towers (no walls) reaches about wave 26.
Balance hasn't been tuned against human play yet.

## Sky Isles

Your town stands on a floating isle. It begins in a tavern, with one hero of your choosing, and opens up a step at a time (`story.js`): the ribbon at the
top always says what to aim for, and nothing is shown before it matters. The story is 21 steps, about two to three hours; drifting isles, today's isle, deeds
and the shops go on after it. All numbers are in `SKY` in `src/sim/config.js`.

**The tour** (from the tavern or the menu) shows what's ahead without getting there: a grown-up town in summer, in the snow or of an evening, a raid about to land, and a strong
party at each lord's door. Nothing in it is kept, and your own game is as you left it.

**Goals.** The story's 21 steps come in six chapters. Each step pays a little as it's done, and a card says what's new and how it works. Beside them, 24 small tasks each teach one thing (mark a foe, use a
trick, mind a shop, cast a spell…) for a small reward, collected from the book at the side of the screen. Doing everything in a chapter opens its chest: gold, something found, and usually something for good.
"Show me" has an arrow lead the way, tap by tap; for beginners it turns up by itself after a few seconds' pause. Nothing but the story is needed to get on.

| Chapter | Each step | Each task | Chest | For good |
| ---- | ---- | ---- | ---- | ---- |
| 1. A ship and a tavern | 20 gold | 10 gold | 40 gold, a keepsake | |
| 2. Open for business | 30 gold | 15 gold | 60 gold, 6 timber, a recipe | meals last a trip longer |
| 3. Word gets round | 50 gold, 2 timber | 30 gold | 120 gold, 8 timber, 4 crystal, a keepsake | one more hero on errands |
| 4. Further out | 80 gold, 3 timber, 2 crystal | 50 gold | 200 gold, 10 crystal, a book | one more of each potion |
| 5. Everyone's here | 160 gold, 4 crystal | 90 gold | 400 gold, 12 timber, 12 crystal, a book, a keepsake | tills hold 25% more |
| 6. Off the edge of the chart | 350 gold, 8 crystal | 160 gold | 1000 gold, 25 crystal, a book, a keepsake | 25 renown |

**Turn-based isles (a trial).** An isle is one long battle, in as many areas as it has camps, and one more for its lord. Clear an area and a bridge swings over to the next; hurts carry on, but
everyone gets 12% of their health back, whoever's down gets up with 35%, and the party gains 2 spark. Chests, shrines, a cage or somebody with a question are on the board: end a walk beside them, or
fetch them once it's quiet. Heroes and foes stand on a board of squares and take turns, the quickest first. A turn has 3 actions: walk (1 for each stretch), or use a skill (1 or 2, and
some take spark, which the whole party shares: 4 to start, 1 a turn, 1 for each foe beaten, 10 at most). Each hero has four skills by kind: knight, brute, mage, archer, rogue, healer. Pushing somebody
into something hurts them more. Every third round the steam vents blow and hurt whoever stands on them. The list down the side shows who's next, and what each foe means to do. From round 8 everybody hits
harder every round (20% more each), so it always ends. The rounds are counted from 1 again in each area. There are three battlefields so far: the Airship Dock (40 squares, where every isle begins), the Foundry (54) and the Boiler Hall (83); `SKY.battle.routes` says which come in what order. The isle is won when its lord falls.

**A tap on a hero is a look at them**, wherever they are: at home, of an evening, on an isle, in a raid or on the hunt it opens their page, and everything waits meanwhile. Tricks are used from the faces along the bottom, and an evening's game is asked for by its dice. Before a raid lands the first tap chooses a hero to place, and a second opens their page. It fills the screen, with a button to go back. In a turn-based battle it's a page of its own, with their health, might, armour, squares, speed and four skills (unless a skill's being aimed).

**Under the tavern** (the start of the main story). The Hall's cellar hums. Each lord of the story has a piece of the engine down there without knowing what it is, and it comes home when their isle's won. Tap the Hall, or the button beside the town while a piece is waiting, to see the **engine room**: seven gaps, and whatever's been fitted. Fitting a piece tells a bit of the story and brings a letter from **the Aerial Reclamation Company**, who'd rather the engine stayed broken.

| Piece | From | What it does |
| ---- | ---- | ---- |
| The Great Cog | King Grubnose, who wore it | The engine turns |
| The Spark | The golem's heart | New land comes up beside home, with two plots |
| The other five | The other lords | Kept safe: not written yet |

The new land is a small copy of home for now, till home's painted at its bigger size.

**The Long Hunt** (a rough version, from the Training Yard on). Up to five heroes camp in the Wilds, one big isle with nine packs on it, and fight whatever's nearest by themselves. A pack is back 24
seconds after it's been beaten, once nobody's near. Nobody's told what to do: heroes pick their own fights and use their own tricks. When they're worn they stop for breath, and
whoever falls wakes at the camp 25 seconds later. Ten packs fill the **Trouble** bar, and then Thump wakes up: he makes an entrance, is 10% tougher each time (up to 12 times), and pays 16 gold, 4 scrap and 8
experience each (10% more each time), now and then with a keepsake. It takes no trip, and anybody can be called home at once.
While you watch, a tray counts up what the hunt's won (gold, scrap, chests, bosses, keepsakes, timber, crystal) and a card for each hero shows health, level and experience won. The count starts again when a new party's sent out.
Every 11 to 19 seconds a little **chest** turns up near the party and stays for 12: tap it for a few gold, scrap or experience. About one in eight is a grand one, which takes three taps and can hold timber, crystal or a keepsake. Chests are extra, and never count towards what's paid while you're away.
Left to themselves they're paid by the clock: 60% of what they managed an hour while they were watched (100 gold, 100 experience each and 60 scrap till they've been seen at it), for up to 8 hours. Trouble
builds up meanwhile, but whatever wakes waits to be watched. **Scrap** has no use yet. Numbers are in `SKY.hunt`.

**The level cap.** Heroes stop at level 6 until a lord's been beaten; each of the seven isles won raises that by 2, up to 20. At the cap a hero keeps one level's worth of experience for later.

**The hold.** What's won on an isle goes into the ship's hold, and is unloaded when she's home (win or lose). The chest at the side of the screen looks inside: this trip's loot, or the last one's, and
everything put by (keepsakes, books, eggs, potions, trophies), with what each is for.

**The day.** One, then two, then three **trips** a day (by Hall level), then an **evening** by the fire: heroes do their shopping, two games are on offer, friends have a
word, and "Good night" brings the rents in. Nothing runs on a clock, and nothing attacks unasked.

**The heroes** are the heart of it: ten of them, each a character. You begin with a warrior, a ranger or a wizard; somebody who suits them asks to come along as they first board.

| Hero | Role | Trait | Trick | Joins |
| ---- | ---- | ----- | ----- | ----- |
| Osric, Keeper of the Pot | Shield | Goes for whoever's hitting his friends | Dinner Bell: draws every foe | from the start, or as Gwen boards |
| Gwen Larkspur | Archer | Each kill makes her shoot harder | Five at Once | from the start, or as Osric boards |
| Merrick the Mostly Wise | Wizard | His bolts burst | Something Big (sometimes: sheep) | from the start, or on Crystal Isle |
| Bjorn Ashmane | Berserker | Never runs; stronger when hurt | Big Spin | as Merrick boards, or in the ice at Frost Pass |
| Pip Farthing | Thief | More gold; picks on the weakest | Lift and Twist | caged on Goblin Isle |
| Amity of the Morning | Healer | Mends before she strikes | Sunlit Prayer | with a Kitchen |
| Nib | Squire (a goblin) | Copies whoever he admires | Squire's trick | with a Training Yard |
| Rowan the Greenmother | Druid | Thorns slow | Hold Still: roots | with an Old Grove |
| Ser Caspian of Dawnmere | Knight | Goes for the biggest | Have At Thee | with a Citadel |
| Captain Vexa | Corsair | | Broadside | beat her three times |

- **Skills:** a point a level (to 10) and one for each book, spent on three paths of three; the last on a path changes their trick. Nobody can learn it all. Levels go to 20, as far as the level cap allows.
- **Friendships:** eleven pairs. Travelling and sitting up together brings them closer; three scenes each, a bonus side by side, and at the last a trick for two.
- **Treasures:** each hero is looking for something of their own, found by doing what they do best. **Keepsakes:** small wonders from chests, errands and the Curio Shop.
- **Gear:** two pieces, three grades (fine work shows). Heroes have wages, a share of every trip, and buy their own at the Smithy; you can chip in.

**The shops** (Smithy, Kitchen, Curio Shop, Apothecary) are built up inside, part by part: the works (better goods), counter (till and prices), window (visitors), bench (what it
gives your heroes), store and sign (renown); at the top the works take one of two specialities. A hero can mind the counter. Travellers buy what's in stock, by day,
by evening and while you're away, and the gold waits in the till. **Renown** has five names, from "Unheard of" to "Legendary": the better known, the more and the richer
the visitors and the better the **orders**. A Market brings the travelling merchant. Eighteen other buildings each do one thing and grow through three levels.

**Isles.** An expedition goes from islet to islet over bridges: camps, chests, shrines, something that wants an answer, and the lord on the last. Seven isles in the story (Goblin,
Crystal, Frost Pass, Dragon Rock, the Overdue Library, the Ghost Ship, the Upside-Down Isle). A won isle moors beside home for good: its landmark gives something
and grows, and there's room on it for two buildings. **Weather** changes how an isle plays. A **drifting isle** is always about, tougher each time; **today's isle** is the same for everyone that day, with a score.

**Quiet isles** come within reach one a day, once the first orders are in: a trip with nobody to fight. There are three things to gather, in whatever order you tap them, and somebody lives there. The first visit brings
home a wild creature for a hero, or a new regular for the shops; after that an old friend has a small present. Herbs make a bottle of tonic, and mushrooms go in the pot.

| Quiet isle | To gather | Who lives there |
| ---- | ---- | ---- |
| Cloud Meadow | herbs ×2, timber | Small Cloud (slowly mends) |
| The Old Dock | timber ×2, ore | Winged Turtle (7% less harm) |
| Lavender Terraces | herbs ×2, timber | Granny Thyme |
| Windfall Orchard | timber ×2, mushrooms | Flying Squirrel (strikes 7% faster) |
| The Quiet Quarry | ore, gold, crystal | Pebble (hurts whoever hits them) |
| Mushroom Grove | mushrooms ×2, herbs | Fennel |
| Halfway Outpost | timber, gold, ore | Sergeant Bootle |
| The Cloud Beacon | crystal ×2, gold | Sky Calf (friends nearby mend) |
| The Wishing Tree | herbs ×2, crystal | Wren, who lights the lamps |
| Sunset Spire | herbs, gold, ore | Griffin Chick (+8% might and speed) |
| Starfall Isle | crystal ×2, gold | Brunna Cogwright |

**Later buildings** (all need a Keep; levels 1, 2, 3):

| Building | Gives |
| ---- | ---- |
| Carpenter's | 2, 4, 7 timber each morning |
| Fishing Hut | rent 20, 40, 70; something in the nets 12%, 20%, 30% of mornings |
| Mill | rent 35, 70, 120 |
| Bakery | meals last 1, 1, 2 trips longer and do 0, 15, 30% more |
| Pottery | tills 25, 50, 90% bigger; prices 6, 12, 20% better |
| Herb Garden | 1, 1, 2 bottles of tonic each morning; tonic 0, 20, 40% stronger |
| Clocktower | errands 10, 20, 35% shorter; 10, 20, 35% more visitors |

**Raids** are seen on the chart days off, and come when you're ready: face them early for more. Place your heroes, set traps, and they come over one edge. Three captains
return with a new plan each time, and are won round at the third. Losing costs some gold and nothing else.

**Evening games** (eight, under a minute each): fishing, cups, target practice, the big pot, bubbles, arm wrestling, verse forty-one, and the helm through a storm.
Each gives something small: a better meal, learning, potions, renown, gold.

**While you're away** (real time): shops sell till their tills are full, errands of 10 minutes to 8 hours bring gold, learning and a tale (with a letter on the way), and
the Training Yard teaches. Nothing bad ever happens while you're gone.

**The long table** in the Citadel takes gold for as long as there is any: a bench at a time, each dearer, each making everyone a little hardier and stronger, to keep up with the drifting isles.

**Company:** every fifth drifting isle is a **fair**, where nobody fights; **Mr Grimble** sets up against anybody famous, and pays up when he's outsold; a full Shipyard sends whoever's idle out as a **second crew**; and the **Sky King** asks a legend for one thing, once.

**Deeds** are a list of things worth doing once, each with a small prize.

### Look

The interface follows the painted screens in `docs/reference/sky-ui/`. Over your own town it is light and floats: a pale bar, the quest on a ribbon, a tray of coloured tiles, and a wheel to set sail. Open anything and it's framed in wood and stitched leather with gold trim, with the same tiles in the same places as a wooden dock, the lit one glowing. Drawers are paper with a plate to pull them by, lines on them are cards, a red gem of a button gets things going, and gold ones spend or collect. Heroes in pages and faces are the painted clay figures in `docs/reference/sky-heroes/`; the ones that walk about are still models (Gwen's is the finely sculpted one).
