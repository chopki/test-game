# Architecture

## Overview

```
          ┌────────────── Game (src/game/Game.js) ───────────────┐
          │   main loop · keyboard · speed/pause · new game       │
          └──┬─────────────┬──────────────────┬──────────────────┘
             │ update(dt)  │ read state       │ read state
             ▼             ▼                  ▼
   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
   │ World (sim)  │  │  Renderer    │  │     HUD      │
   │ pure JS, no  │  │  three.js    │  │  DOM overlay │
   │ three / DOM  │  └──────────────┘  └──────────────┘
   └──────▲───────┘          ▲  events          ▲ events
          │ commands         └──────────────────┴──── world.events
   ┌──────┴────────────┐
   │ BuildController   │  mouse → place / sell / select
   └───────────────────┘
```

**The single most important rule: `src/sim/` never imports three.js or touches the DOM.** The simulation is a
plain object you can `update(dt)` in Node. That's what makes it unit-testable (`test/`), and it leaves the door open
to a fixed-timestep server, replays or AI opponents later.

- **Sim → view** is pull-based: each frame the renderer walks `world.buildings`, `world.enemies` and
  `world.projectiles`, keeps one view per entity `id`, and creates or removes views as entities appear and disappear.
- **One-off happenings** (impacts, deaths, wave start) go through `world.events` (a tiny `EventBus`) and drive
  effects and toasts.
- **View → sim** goes only through `World` command methods: `place`, `sell`, `startWave`. Input code never mutates
  entity state directly.

## Modules

### `src/sim/`, the simulation

| File             | Responsibility |
| ---------------- | -------------- |
| `config.js`      | **All balance data**: grid (and the map sizes), economy, timings, building and enemy tables, wave tuning |
| `World.js`       | Game state and rules: phases, placement, combat, enemy AI, projectiles, events |
| `lanes.js`       | The Conquest map: `generateLaneMap` (mirrored terrain, both Town Halls, three lanes of waypoints), `nearestLane` |
| `heroes.js`      | Conquest heroes (`HEROES.roster`): `spawnHero`, `orderHero`, `useAbility`, XP and levels (`heroXp`), falling and coming back, the blue hero's orders and abilities (`updateHeroes`) |
| `flags.js`       | Conquest's capturable flags (`updateFlags`) and territory (`inTerritory`, `territoryOf`): where a side may build |
| `camps.js`       | Conquest's neutral camps: their guards (team 'neutral'), the camp turning on attackers, filling again |
| `realm/`         | Realm mode (`World({ mode: 'realm' })`), see below: `index.js` (setup and the World hooks), `heroes.js` (hero AI, tax, gear), `bounties.js` (flags and payouts), `lairs.js` (outlaw camps, guards, raids), `fog.js` (the fog of war) |
| `conquest.js`    | Conquest: the mirrored forts (`buildForts`), each wave's squads (`sendSquads`), lane soldiers (`updateLaneSoldier`), the AI (`aiThink(world, team)`: blue, and red as well for sides listed in `world.aiTeams`, as tests do) |
| `troops.js`      | The player's troops: Barracks posts (`findPost`), training (`updateBarracks`), troop AI and movement (`updateTroop`) |
| `pathfind.js`    | A* over the grid (`findPath`) for units that go somewhere of their own (troops) |
| `upgrades.js`    | Building stages: `stageDef(type, stage)` lays UPGRADES' stage changes over BUILDINGS (World swaps `b.def` on `upgrade`) |
| `Grid.js`        | Tile occupancy (building id per cell), terrain per cell (`isBlocked`, `isBuildable`), footprints, spawn zone |
| `terrain.js`     | Terrain types (incl. `sea`, `sand`, `cliff`, `ramp`) and the seeded map generator (`generateMap` → `{ types, levels }`, with an optional `coast` side and `hillsRng`; `generateTerrain` returns just the types); height helpers `tileCorners` / `groundHeight`: features, then repair passes; `analyzeTerrain` checks the map rules |
| `noise.js`       | Seeded value noise and fBm for the generator (and the ground painter) |
| `FlowField.js`   | Dijkstra distance-to-Town-Hall map with building "breach cost"; terrain can't be entered, fords cost extra; `nextStep()` for enemies |
| `WaveManager.js` | Procedural wave generation (`generateWave`) and the spawn queue |
| `Economy.js`     | Gold: `canAfford`, `spend`, `earn` |
| `wallPlanner.js` | Wall-line planning for the drag tool: straight/L path, snapping onto towers, per-tile validity, cost (`world.planWall` / `world.buildWall`) |
| `EventBus.js`, `MinHeap.js`, `rng.js` | Utilities (`rng` is seeded, so tests are deterministic) |

Coordinates are in **tile units**. Tile `(x, z)` covers `[x, x+1) × [z, z+1)`. `x` runs west→east, `z` runs north→south.
Building centres are `(x + size/2, z + size/2)`.

Entities are plain objects (no classes) so they're easy to inspect and, later, serialise:

- **Building**: `{ id, type, def, x, z, size, cx, cz, hp, maxHp, cooldown, aim }`
- **Enemy**: `{ id, type, def, elite, squad, x, z, tx, tz, target, hp, maxHp, attackTargetId, attackTimer, retarget, heading, moving, alive }`
  (`tx, tz` is the tile the enemy is committed to, `target` the tile it's walking into; `attackTargetId` the
  building it's hitting or, for ranged enemies, shooting)
- **Troop**: `{ id, type, def, team, barracksId, slot, x, z, tx, tz, hp, maxHp, heading, moving, fighting, attackTimer, target, path, post, alive }`
  (`def` is from `TROOPS.types`; `target` the enemy it's going for). Enemies fighting one hold it in `troopTarget`.
- **Projectile**: towers' and troops' shots, plus enemy shots (`hostile: true`, aimed at `building` or `troop`; they only damage it)
- **Projectile**: `{ id, kind, x, y, z, target?, damage, splash, t, flightTime, alive }`

`def` points at the entry in `config.js`, so behaviour is data-driven: anything with `def.attack` acts as a tower,
including the Town Hall.

**World events:** `goldChanged`, `buildingPlaced`, `buildingSold`, `buildingDestroyed`, `enemySpawned`,
`enemyKilled`, `projectileFired`, `projectileImpact`, `waveStarted`, `waveCleared`, `gameOver`, `troopTrained`,
`troopKilled` (`dismissed: true` when its Barracks went).

### `src/render/`, presentation

The battlefield is drawn like a classic isometric game: a **fixed iso camera** (`iso.js`) and **pre-rendered
sprites**. Every building, wall shape, turret direction, enemy direction and scenery piece is a 3D model
(`models.js`) rendered once, with soft shadows and studio lighting, into a sprite atlas (`spriteBaker.js`,
list of sprites in `spriteCatalog.js`, packed onto pages by kind in `atlasPacking.js`, so what's seen together
shares pages and draw calls). In game, `SpriteLayer` draws them all as instanced camera-facing quads,
so the whole battlefield is ~15 draw calls and a few hundred triangles however detailed the models are.

- **Baking is done ahead of time**: `npm run bake` (scripts/bake-sprites.mjs) renders the atlases in headless
  Chromium and writes `atlas.json` + WebP pages (lossless alpha; AVIF was tried and dropped, see ROADMAP) for each set in `SPRITE_SETS`: `public/sprites/`
  (standard, 72 px per tile; soldiers 56, heroes 72) and `public/sprites-hd/` (144 px per tile for buildings,
  walls, towers, scenery and icons; soldiers 80, heroes 112). Soldier and hero specs carry `res: 'unit' | 'hero'`
  and take `unitPx` / `heroPx` from the set's options. Production builds load one (`spriteAssets.js`): desktops get HD, touch screens standard (to save GPU
  memory: uncompressed with mips, standard is ~325 MiB and HD ~1 GiB, and phones close tabs that use too much; zoomed in
  past ~2× a phone at its own density does show more pixels than the standard set has, see
  docs/research/11-high-res-graphics.md); `?sprites=standard|hd` overrides it. `SpriteLayer` makes meshes only for
  pages that hold battlefield sprites, so the UI-icon pages stay off the GPU, and on High (MSAA) it uses
  alpha-to-coverage for anti-aliased sprite edges.
  The dev server bakes live, so model edits show immediately. `test/sprites.test.js` fails when the atlas is
  stale (hash of the model/texture sources), so a deploy can't ship out-of-date sprites. A missing sprite at
  runtime falls back to a live bake.
- **The bake is incremental**: each sprite's fingerprint (`spriteFingerprint` in spriteBaker.js: its model's
  geometry, materials, texture pixels and placement, its bake options, the set's options and a hash of the baker's
  own sources) is looked up in a local cache (`node_modules/.cache/sprite-bake/`); only sprites with a new
  fingerprint are rendered, so a model change re-renders only that model's sprites. `npm run bake -- --fresh`
  starts from an empty cache (about 8 minutes for both sets, almost all of it the sprites with ground shadows).
  Each sprite's shadow map is drawn once, sized to the sprite.
- Sprite depth: each quad faces the camera, so it shares the depth of its ground anchor, which gives correct
  back-to-front occlusion without sorting. The ground doesn't write depth (so sprite bases aren't clipped);
  baked shadows, blob shadows, the grid and selection marks are drawn as underlays (`underlay()` in
  Renderer.js: blended in the opaque pass, renderOrder 1); sprites are renderOrder 2; live 3D projectiles,
  effects and the build ghost renderOrder 3.
- Moving parts get their own sprites: 16 turret aim directions (cannon, catapult × 4 arm reload frames), the
  spire crystal (bobbed by offset).
- Wall variants: each of the 16 wall shapes is baked in `WALL_VARIANTS` versions (`wall:<key>:<variant>`: stake
  heights, lean and shades, props and grass differ; logs and rails stay on the shared grid so they still join), and
  each tile picks one by a hash of its position (`wallVariant()` in Renderer.js), so long runs don't repeat.
- Wall joints: where a wall touches a tower or the Town Hall, `Renderer._drawWallJoints()` adds a `join:<dir>`
  sprite (the `wallJoint` model: a palisade arm into the building's edge tile, ending at an anchor post).
  `wallSeat.js` (pure, unit-tested) decides whether a tower sits in a wall: a straight run ('we'/'ns'), a
  corner ('wn', 'ws', 'en', 'es') or a T-junction ('wen', 'wes', 'nsw', 'nse'), plus the half-tile draw offset
  that puts it on the wall line or junction. Those towers use their in-wall model (`IN_WALL_MODELS` in models.js:
  a log bastion plus wall arms on the walls' log grid). For the atlas the two are baked apart: one bastion per type
  (`bw:<type>`, whatever the shape) and small shared arm sprites (`arm:<dir>:<bastion radius>:run|end`, centred on
  the arm so each sorts by its own depth), which `Renderer._drawWallArms()` lays out per shape. (Baking whole
  towers per shape filled ~6 of the HD set's pages.) In-wall turrets sit at their own heights (`turretHeight(type, shape)`).
  The renderer and the build preview both use it; other towers touching walls get joint pieces.
- **Animated enemies**: each man is a rig (legs, body and arms as separate parts, plus the pike; see `models.js`)
  that `poseEnemy()` puts into baked frames: 6 walk, 4 attack (swing, thrust or shoot) and 4 death
  (`ENEMY_ANIMS`), for each of 8 headings. Siege engines pose themselves (`userData.pose`: the ram's log, the
  catapult's arm) and carry crews that are men rigs.
  Sprite keys are `e:<type>[:elite]:<dir>:<anim>:<frame>`. The renderer advances walk frames by distance
  covered (`WALK_STRIDE`), takes attack frames from the sim's attack timer (the blow lands on the hit), and keeps
  killed enemies as corpses that play their death frames before vanishing.
- Atlas size: sprites can bake at their own resolution (`pxPerUnit` per spec: enemies 56, catapult frames 60,
  everything else 72), frames use tight bounds, and pages are packed tallest-first with the last page trimmed.
  ~680 sprites fit in about 2.5 pages of 2048².
- `Renderer.js`: scene, terrain, the iso `MapControls` camera (pan and zoom only), entity view sync into the
  sprite layers, health bars, burst effects, ground picking (`pickGround` → sim coords).
- `graphicsSettings.js`: graphics presets (Low/Medium/High), per-setting options, `startupSettings()` and
  `stepDown()` for after a GPU crash. Every launch starts on `STARTUP_PRESET` (High) and nothing is remembered between visits; the
  menu's "Reload now" carries the current settings through that one reload via `sessionStorage`. It has no
  three.js dependency and is unit-tested in `test/graphics.test.js`. `Renderer.applySettings()` applies everything
  live except anti-aliasing, which is fixed when the WebGL context is created. The frame-rate cap is enforced in
  `Game._frame`, and the menu is `ui/SettingsMenu.js`. When the context is lost, `Game` drops one preset
  automatically.
- `models.js`: the detailed models, built after `docs/reference/art-style.jpg`. They are only rendered when
  sprites are baked, so polygon count doesn't matter. Animated parts (`userData.turret`, `arm`/`ammo` on the
  catapult, `crystal` on the spire) stay separate and get their own sprites. Walls take
  `{ connections: { n, e, s, w } }`, and every shape is baked as `wall:<key>`.
- `stageModels.js`: the upgrade stages 2 to 5 (`createStagedModel(type, stage, opts)`, stage 1 being models.js),
  built on models.js's pieces. Stage sprites carry `:s<stage>` (`b:archerTower:s3`, `wall:<key>:<v>:s4`,
  `join:e:s2`, `arm:…:s3`, `icon:townHall:s5`); the renderer picks them by `building.stage`, turret and crystal
  heights by stage, a tower's wall arms by the stage of the wall they join, and the Town Hall's chimney and
  pennant from `hallEffects(stage)`. From stage 3 a tower built into a wall uses its normal stone sprite.
- `modelKit.js`: the building blocks the models share. `Parts` merges primitives into one mesh per material and
  adds height-based ambient occlusion. The builders lay real masonry (`stoneBlocks`, `stoneRing`, with mortar gaps),
  `merlonsRect`/`merlonsRing`, shingled roofs (`shingleGable`, `shingleCone`), half-timbering (`timberFace`),
  windows, doors, wheels, barrels, banners and ground dressing. Stone, roof and other palettes are shared materials.
  Nothing is razor-sharp: `box()` bevels its edges, `stoneBlocks` lays worn, slightly askew blocks in courses of
  uneven height, merlons are rounded, and `door()` sits in jamb stones under an arch of voussoirs. The worn-stone
  kit (after an uploaded stone tower model) adds smooth walls of painted rough stonework (`WORN_WALL`, from
  `roughStoneTexture`) on tapering blocks (`frustum`), rough corner `quoins`, `roughBlocks`, `deepWindow`,
  `slopedDoor` (on a battered wall) and buttress `wedge`s.
  Wood follows the same ideas: peeled logs are painted with grain, knots, splits and slivers of bark
  (`logTexture` in textures.js), sharpened tips show pale fresh-cut wood, palisade logs are lashed with rope, planks
  (`woodTexture`) carry knots, worn edges and weathering, and the watchtower's legs are iron-strapped and its braces
  rope-lashed.
- `cosyKit.js`, `cosyModels.js`, `cosyBuildings.js`, `cosyUnits.js`, `cosyMesh.js`: the storybook models. `cosyModels.js`
  has every stage of the Town Hall and archer tower, the magic spire, stone walls (stages 3 to 5), trees and rocks;
  `cosyBuildings.js` the 2 x 2 buildings, gun and catapult platforms and the footbridge; `cosyUnits.js` the parts of
  soldiers and siege engines, each built about its pivot for the rigs in models.js. `cosyKit.js` builds plain geometry coloured
  by vertex (rounded stones, scalloped tile roofs, timber framing, arched windows, leafy crowns) with no three.js, so
  the models are unit-tested in Node (`test/cosyModels.test.js`); `cosyMesh.js` makes meshes of a finished kit.
  models.js and stageModels.js use them where the older models stood, so keys, footprints and heights are as before.
  `HALL_EFFECTS` and `PLOT_EFFECTS` list where chimneys and flagpoles are; the test checks them against the models.
  Colours that belong to a side are material codes 12 to 15, which `cosyMesh.js` takes from MATERIALS (see `withTeam`).
- `inkStyle.js`: the hand-drawn look, applied by the baker to every sprite (no runtime cost): ink outlines on the
  silhouette and on inner edges (found from extra normal and depth renders), shading flattened into soft bands,
  warmer shadows and light hatching. Pure pixel code, unit-tested in `test/inkStyle.test.js`; tune `INK_STYLE`.
- Flowing water: `waterFlow.js` (pure, unit-tested) gives each water tile a flow direction (streams run off the
  map from one edge to the other, round their bends; lakes are still). The water mesh carries it per corner, and
  its shader draws ripple bands and soft foam streaks carried downstream (`waterTextures.js`: streaks in R, noise
  in G), sun glints, and foam lapping at the shoreline (from the painted water mask). On a coast the mesh also
  covers the sea out through the painted border, each corner carrying its distance from land (the painter's
  `seaDist`), which drives lines of surf rolling in to the beach and a slow swell further out; an `OCEAN` plane
  carries the sea on to the horizon (`isOffshore()` keeps scenery trees out of it). Its quads must stay wound
  to face up, or they're culled.
- Hills: `hills.js` builds the raised plateau tops (wearing the painted ground) and the cliff faces from
  `grid.levels` (`tileCorners`). Both write depth, pushed back from the camera (`pushDepth`) so a sprite card on a
  plateau isn't cut by the ground in front of its anchor. `toScene()` lifts everything to `groundHeight()` (pass
  `flat` for things at sea level), `pickGround()` tries each level's plane from the top, and the painter draws the
  rims stony and the ramps as earth. In front of the mesh, baked cliff sprites (`createCliffPiece`, keys
  `cliff:{s|e}:{full|up|down}:{variant}`) stand along every south and east edge that drops a level
  (`Renderer._cliffSpots`); `CLIFF_HEIGHT` in models.js must equal `TERRAIN.hills.levelHeight` (a unit test checks).
- Damage states: `damage.js` (pure) gives a building's stage from its health; the renderer passes it per sprite
  (`SpriteLayer.add(..., damage)`) and the sprite shader draws soot, cracks and knocked-out pieces from noise in
  the sprite's own world units, seeded by position. Badly damaged buildings also emit smoke and flame particles.
- Ground marks: `groundMarks.js` draws flat decals (worn earth under towers, scorch marks and craters where shots
  land) from one small painted atlas as an InstancedMesh between the ground and the shadows. Footbridges:
  `bridges.js` (pure, unit-tested) finds each ford's middle line across the flow; the renderer adds the baked
  `bridge:<axis>:<mid|start|end>` pieces to the terrain sprites, only where both banks lead on over open ground
  (`fordPaths` in terrain.js clears that way when generating), and paints a worn track on from each end. Fords
  stay fords for the sim.
- Arrows and health bars (settings `arrows`, `healthBars`): `arrows.js` draws arrows in flight as ink streaks
  laid flat to the camera along the flight (three for a volley; 'classic' keeps `createProjectileModel`'s 3D
  arrow). Health bars (`HealthBarBatch`, muted gold to brick red) show for a moment after a hit ('hit', faded by
  `Renderer._barFade`), all the while a thing is hurt ('hurt'), or never ('off').
- Zoom and far-off detail (settings `zoomOut`, `lod`; `ZOOM`, `LOD` and `farness()` in graphicsSettings.js): the
  camera zooms in to `ZOOM.in` and out to the map's normal limit (`Renderer._normalMinZoom`) × the setting's
  factor (`_applyZoomRange`). Beyond the normal limit `Renderer.farness` rises 0 → 1: `TeamMarkerBatch`
  (batches.js) fades in rings in each side's colour under soldiers, cloud shadows fade out, and past 0.5 wildlife
  and ordinary soldiers' health bars are left out. `lod: 'full'` keeps farness at 0. Zoomed in, `groundDetail.js`
  multiplies a tiling texture of grass strokes into the painted ground and plateau tops (masked off water),
  fading in between `GROUND_DETAIL_ZOOM.from` and `.to`, so the ground's 32 px a tile doesn't look stretched.
  Setting `sprites` (Auto / Standard / HD, reload) picks the atlas in main.js via `pickSpriteSet(preference)`.
- Glow and colour (High, setting `glow`): `GlowBatch` (batches.js) draws additive halos at light sources (the
  spire's crystal, lit wall decorations via `DECOR_LIGHTS`, burning buildings), not depth-tested; the warm grade is
  a CSS filter on the canvas (`COLOUR_GRADE`), so it costs no render pass and leaves the HUD alone.
- Living buildings: pennant cloths are left out of battlefield sprites (`withoutPennantCloth` in modelKit.js)
  and drawn as `flag:<turn>:<frame>` sprites at the spots in `PENNANTS` (models.js) / `DECOR_PENNANTS`
  (wallDecor.js). The watchtower's lookouts are a turret baked with the rest of the tower as an invisible
  occluder (`userData.occluder`, see spriteBaker.js), so each frame holds only what shows under the roof.
  Chimney smoke (`CHIMNEYS`) and crystal sparks are particles.
- Seasons and weather: `weather.js` (pure, unit-tested) picks a map's season and each wave's weather and turns
  them into look amounts; the renderer eases between them. The sprite shader turns broadleaf foliage in autumn
  (scenery passes `SPRITE_KIND.foliage` in the damage slot; units and flags pass `SPRITE_KIND.unit` to stay
  clear of snow) and lays snow on top edges by sampling the atlas a few pixels above each pixel.
  `weatherLayers.js` draws the ground cover (snow, wet, leaves; masked off the water) and the falling rain or
  snow; the water shader adds rain rings; rain and winter light are CSS filters with the grade.
- Wildlife: `wildlife.js` (driven by the renderer, reads the world, never changes it) runs birds (one instanced
  batch of inked wing frames), the odd leaping fish (a small 3D mesh) and deer and rabbits (baked sprites from
  `animals.js`, 8 directions × graze / alert / two run frames), drawn through the renderer's sprite, shadow and
  particle batches. Animals startle from enemies nearby, buildings on their spot and `startle()` (shots, cannons).
- Combat effects: `particles.js` draws soft inked puffs (smoke, dust, flashes, arrow trails) and tumbling debris
  chunks as two InstancedMeshes, refilled each frame. The renderer spawns them from world events
  (`projectileFired`, `projectileImpact`, `buildingHit` with the blow's origin, `buildingDestroyed`, `enemyKilled`);
  off with the Effects setting.
- Cloud shadows: `Renderer._createClouds()` draws one ground plane after the sprites that multiplies a drifting,
  tileable cloud mask (`cloudTexture()` in textures.js) into the frame. Shown with the Effects setting.
- Tree sway: `SpriteLayer.add(..., sway)` shears a sprite's top sideways in the vertex shader on a gusting wave
  (no extra frames or draw calls). Per-kind amounts are `SCENERY_SWAY` in models.js, scaled by `TREE_SWAY` in
  Renderer.js; woods mix kinds via `treeKind()`. Also off when Effects is off.
- `terrainPainter.js`: paints each map's ground into one canvas texture (`paintTerrain`). A low-res colour pass
  blends the terrain with noise for natural edges (forest floor, gravel, banks, water), then it's scaled up and
  small details are stamped in. Resolution and detail follow the Scenery setting (`GROUND_PX`, `GROUND_DETAIL`).
  The renderer adds a tree sprite per forest tile, an outcrop per rock tile, a water shimmer (one shader mesh
  over wet tiles) and the build-mode tint, all built in `Renderer._buildTerrain()` when a world is attached.
- `batches.js`: `HealthBarBatch` (all health bars in two draw calls), `BlobShadowBatch` (unit shadows) and
  `TeamMarkerBatch` (far-out team rings, one draw call a side).
- `dynamicResolution.js`: the 'auto' render-scale controller (no three.js, unit-tested). `Game` feeds it the time
  between rendered frames and applies its result with `renderer.setRenderScale()`.
- `textures.js`: procedural canvas textures (sandstone, roof tiles, wood, half-timbering, grass, dirt). Each texture
  tiles once per world unit, and the geometry helpers in `modelKit.js` scale UVs to each primitive's real size. Geometries and materials are cached and shared.

The scene is centred on the grid: `scene = sim − (width/2, height/2)`. Use `renderer.toScene()` rather than doing
the maths by hand.

### `src/game/` and `src/ui/`

- `Game.js`: owns the World, Renderer, HUD and BuildController. Runs the `requestAnimationFrame` loop (dt clamped to
  0.1s; game speed runs extra sim steps rather than bigger ones) and handles keyboard shortcuts.
- `BuildController.js`: build mode, ghost preview, range ring, wall-line planning (mouse: built on release; touch:
  ✓/✕ with draggable ends), touch placement and edge scroll, sell mode, selection.
- `ui/press.js`: `onPress()` for HUD buttons. Touch presses fire on release instead of waiting for the browser's
  click, which Chrome can drop when a tap follows a canvas drag.
- `HUD.js`: holds the interface together: the Battle Chronicle and its herald, the selected building's card (`#info`;
  `body.has-selection`), Conquest's champion, and the overlays. `RealmHud.js`: the bands every mode is played with (top
  bar, trays, dock; `DOCK` and `GROUPS` say what each mode has).
- `Intro.js`: the briefing for each kind of battle (objective, how to play, hints), shown when one is begun from the
  main menu (until "Don't show this again", kept in this browser's storage) and from Help; it holds the game.
- `Minimap.js` (Conquest): the lane map in the battlefield's iso view (terrain painted once per map), both sides'
  buildings and soldiers, and the camera's view; press or drag to move the camera (`Renderer.focusOn`).
- `MainMenu.js` (main menu, Royal Codex, credits; holds the game via `Game.setHeld` while open) and
  `LoadingScreen.js` (boot and every new map: `Game.newMap()` makes the world first with `createWorld`, sketches it
  with `mapSketch.js`, then lets the renderer paint it). `main.js` shows the loading screen while the sprites load,
  then the menu; `?menu=0` skips the menu (the browser tests' `openGame` passes it).

`window.game` is exposed in the browser for debugging, e.g. `game.world.economy.earn(1000)`.

## How to extend

### Add a building

1. Add an entry to `BUILDINGS` in `config.js` (`buildable: true`, a `hotkey`, and optionally `attack`). Attacks are
   data: `kind: 'pulse'` hits everything in range (Magic Spire), `minRange` makes a siege weapon, `splash` gives
   area damage, and `slow: { factor, duration }` slows what it hits.
2. Add a model function to `BUILDING_MODELS` in `render/models.js`, built with `Parts`. Put a `userData.turret`
   group on it if it should aim.
3. For upgrades, add its five stages to `UPGRADES.stages` in `config.js` and a builder for stages 2 to 5 to
   `STAGED` in `render/stageModels.js` (then `npm run bake`).

The build bar button, hotkey, placement, targeting and health bar all follow automatically.

### Add an enemy

1. Add an entry to `ENEMIES` (`threat`, `weight`, `minWave` and `squad` control how it enters waves; `ranged`
   makes it shoot from range, `siege` marks a machine).
2. Add a model to `ENEMY_MODELS`: a men `rig()` (with an `attack` style), or a machine with its own
   `userData.pose(anim, frame)`. Add its health-bar width, blob shadow and stride in `Renderer.js`.

### Add a new kind of attack

Extend `_fire` / `_updateProjectile` in `World.js`, plus `createProjectileModel` and the impact effect in `Renderer.attach`.

### Realm, and spinning it out

Realm mode keeps everything of its own in `world.realm` (`heroes`, `lairs`, `bounties`, `fog`, `fallen`, `stats`)
and in `src/sim/realm/`. World calls in at six points, and nothing else in World knows about it:

- `setupRealm(world)` after the map and fort are made;
- `updateRealm(world, dt)` each tick, before the soldiers move (lairs grow and raid, flags are claimed, the fog lifts);
- `updateRealmUnit(world, t, dt)` for a troop with a `realm` role ('hero', 'guard', 'raider') instead of the troop AI;
- `realmHit(world, target, amount, source)` and `realmKill(world, victim, source)` from `_damageTroop` /
  `_damageEnemy` (who hurt what, for bounty shares; a hero's kill pays the hero, not the treasury);
- `canPlaceInRealm(world, type, x, z)` from `canPlace` (the fog, and the camps).

Commands go through World like any other: `recruit(guildId)`, `placeBounty(spec, gold)`, `fundBounty(id, gold)`,
`cancelBounty(id)`, `forge()`, and `offers(type)` says what the wheel shows. Heroes are troops (team 'red',
`realm: 'hero'`, `inside` > 0 while resting in their guild); outlaws are troops of team 'neutral' (`realm: 'guard'` or
'raider'); lairs are not buildings (they're in `world.realm.lairs`, off the grid). The renderer's part is
`render/realmLayer.js` (fog, camps, flags) and the HUD's `ui/RealmPanel.js` (the cards, labels over the battlefield,
edge arrows, the dawn page) and `ui/RealmHud.js` (a Realm's own bands: the top bar, herald line, dock and trays; it
takes the corners' place in a Realm, and HUD's #info card becomes a sheet over the dock). `previewBounty(spec, gold)`
says, before a flag is placed, who would take it on (read only). To spin Realm out into a game of its own, the pieces
to take are `src/sim/realm/`, those three files and the REALM / guild entries in `config.js`; the World hooks are the
seam to keep (or to grow a smaller World round).

Realm events: `heroRecruited`, `heroBark`, `heroTaxed`, `heroBought`, `heroLevelUp`, `realmHeroFell`, `lairFound`,
`lairGrew`, `lairHit`, `lairCleared`, `lairRazed`, `lairRose`, `raidSent`, `bountyPlaced`, `bountyFunded`,
`bountyRemoved`, `gearForged`.

## Planned extensions and where they plug in

- **Troops** are in (`sim/troops.js`, `world.troops`, A* in `sim/pathfind.js`); units carry a `team` ('red' the
  player, 'blue' the enemy), drawn as the same models in that team's livery (`createEnemyModel(type, elite, team)`;
  sprite keys `e:red:…`).
- **Conquest** (`World({ mode: 'conquest' })`): buildings carry a `team` too, each team has an Economy
  (`economyOf(team)`), `place(type, x, z, { team })` builds for either side (the AI uses it), and towers, splash and
  pulses hit `foesOf(team)`. Lane soldiers are `world.troops` with a `lane` and `wp` (next waypoint). Blue buildings
  are drawn from `…:blue` sprites where they exist (`teamKey`; models built `withTeam('blue', …)`), else the red
  ones. Survival's enemy army is still its own list (`world.enemies`, the flow field); merging it with troops into
  one unit list with shared combat and movement would tidy this up.
- **Heroes** are troops with a level, XP and abilities. Abilities should be data in `config.js` with handlers in
  `sim/abilities.js`, triggered by World commands (`world.castAbility(heroId, abilityId, target)`).
- **Economy**: `Economy` grows into multiple resources (`{ gold, wood, stone, food }`) with `cost` objects in place of
  numbers. Production buildings tick in `World.update`. `canAfford` / `spend` already centralise every purchase.
- **Saving**: entities are plain data plus `type`, so a save is `{ buildings, wave, economy, rng state }`; re-attach `def`s
  from `config.js` on load.

See [ROADMAP.md](ROADMAP.md) for ordering.

## Testing

`npm test` runs Vitest against the simulation only:

- `flowfield.test.js`: routing around walls, breaching enclosures, corner-cutting
- `waves.test.js`: wave growth, boss waves, the spawn queue
- `world.test.js`: placement rules, selling, the auto-start timer, end-to-end "undefended falls" / "defended
  survives wave 1" / "enemies breach a full enclosure"
- `realm.test.js`: Realm setup (lairs, fog, what's offered), hiring, tax, gear, kill gold, bounties (split, explore,
  refusals), lairs (burning, refilling, growing, raids that Barracks soldiers fight), and twenty seeded minutes of a
  simple player with no hero stuck for long, the same each run

Keep new gameplay logic in `sim/` so it can be tested the same way.

`npm run test:e2e` runs the vital `@smoke`-tagged browser tests and `npm run test:e2e:full` the whole
Playwright suite, against the production build (`vite preview`), with WebGL on
SwiftShader so they work without a GPU (including on CI):

- `e2e/desktop.spec.js` (1280×800): HUD loads with no errors, hotkey + click placement, wall lines (cost tag, L-shape, snap to tower,
  right-click cancel),
  invalid-placement message, select + sell, right-click cancel, wave start, GPU context loss pause/recovery,
  on-screen error overlay
- `e2e/mobile.spec.js` (Pixel 7 profile): lighter graphics and HUD fit, touch placement (drag without moving the map,
  ✓ builds, re-drag keeps the finger offset, ✕ cancels, invalid ✓), edge-scroll while dragging, wall lines with ✓ and
  snapping a dragged end onto a tower,
  one-finger pan and tap-to-select
- `e2e/realm.spec.js` (full suite only): the Realm menu plaque, its top bar and dock, the guilds in the build tray,
  hiring from a guild's card, a hero's card, placing and topping up an explore flag, the bounty tray's coins and
  preview, the Heroes, Spells and Realm trays, the hero strip, the dial by day and night, edge arrows and the bell;
  `e2e/mobile.spec.js` covers a Realm's touch flows (the build tray's ✓, a bounty marked then put up with ✓, a card's
  sheet dragged up and away, the herald)

Tests drive the game through real input and read state through `window.game`, e.g. `game.renderer.toScreen()` to
find where a tile is on screen. Shared helpers, including CDP-based touch drags, are in `e2e/helpers.js`. On push,
CI runs only the unit tests. The browser tests are slow, so they run on demand: locally, or via the manual
"Browser tests (manual)" workflow, which uploads the Playwright report with screenshots and traces when a test fails.

## Sky Isles (`sky.html`)

A floating town, a cast of ten heroes, and a ship. It's a separate page, so nothing in the other modes depends on it, and it doesn't use three.js.
Its modules load without a bundler (no `import.meta.glob`, no CSS imports).

| File | Responsibility |
| ---- | -------------- |
| `src/sim/sky/SkyWorld.js` | State, commands, phases (`day`, `evening`, `prep`, `raid`), fighting, growing, events. No DOM. Two scenes: `home`, and `isle` while an expedition (`exp`) is out; home holds its breath meanwhile |
| `cast.js`, `tales.js` | **Who everyone is, in words**: heroes, banter, fireside; friendships' scenes, choices, visitors, captains, letters, treasures. No numbers |
| `minds.js`, `abilities.js` | How heroes think (`score()`: distance, marks, the standing order, each one's `NATURE`) and their tricks (`want` / `can` / `go`), helpers and duets |
| `skills.js`, `stats.js` | The skill paths, and what everything a hero has adds up to: `gives()` sums skills, gear, keepsake, pet, meal, shops and landmarks (remembered for a moment; `forget()` after a change) |
| `town.js` | Shops: parts, keepers, tills, visitors, orders, the merchant, wages and gear, renown, and the evening's errands about town |
| `raids.js`, `friends.js`, `games.js`, `deeds.js`, `events.js` | Raids from first sighting to last raft; closeness and scenes; what evening games give (playing them is the page's business); deeds; choices on the way |
| `expedition.js` | Lays an isle out as islets joined by bridges, walks the party over it, and says what's found; drifting isles and today's isle |
| `story.js` | How the game opens up: `STEPS`, one goal at a time, and `OPENS`, the step each part of the game appears at |
| `away.js` | The real clock: errands, letters, shops selling and training while you're away; saving (`toSave` / `fromSave`, at home by day or evening; version 1 saves are carried over) |
| `ship.js`, `foes.js`, `move.js` | The ship's states (berth → boarding → leaving → arriving → landed → gather → departing → homeward → unloading); raiders and camps; walking |
| `src/sky/main.js` | The loop, input, and the save in `localStorage` (`?save=0` turns it off, `?first=gwen` skips the bar). Held while a dialog or a page is open |
| `src/sky/art.js` | The baked pictures: `want(group)` loads a group's sheets, `picture()` cuts one out for a card, `season()` |
| `src/sky/SkyView.js` | Draws either scene on a 2D canvas, far to near. Picks what a tap means |
| `src/sky/SkyHud.js` | The bands, the queue of dialogs, news, and what every button does (`data-act`, all in `_act`) |
| `sheets.js`, `pages.js`, `bits.js` | The words and buttons of each sheet and full page, as HTML from the world; the small pieces they share |
| `games.js`, `sound.js` | The evening games on a canvas of their own (`Stage`); music and noises made with Web Audio |
| `scripts/sky-art/` | `people.js` (heroes), `sprites.js`, `town.js`, `shops.js` (every other picture), `bake.mjs` (renders them into `public/sky/`, with `sky.json`) |

Pictures belong to groups: `core` loads before the game starts, the rest (each land, each shop's inside, the book, gear) when first wanted. A sprite that hasn't come in yet is simply left out.

To add a hero: numbers in `SKY.heroes`, words in `cast.js`, paths in `skills.js`, a treasure and letters in `tales.js`, a model in `people.js`, a trick in `abilities.js` (or reuse one), and
a step in `story.js` or an isle's `hero` for how they join. To add a shop part or building: `SKY.shops` / `SKY.buildings`, words in `town.js`, pictures in `scripts/sky-art/`. `test/sky.test.js` checks that nothing is missing.

### The sculpted pictures (`scripts/sky-art/traced/`)

Gwen and the interface are made of soft shapes melted together (`sdf.js`) and thin sheets of cloth (`sheet.js`), then lit by a small path tracer (`trace.c`, built with gcc) and finished in `finish.py`. `gwen.js` is posed by its `STANCE` table; `trace.mjs` draws every pose and `heroes.mjs` adds the sheets to the atlas (`npm run sky-art` does so too). `ui.js` holds the clay icons (`ICONS`). All of it is drawn beforehand, so it costs a phone nothing.

### The painted interface (`scripts/sky-art/painted/`, `src/skin.css`)

`docs/reference/sky-ui/` has the four painted screens it follows and `docs/reference/sky-heroes/` the ten heroes. `cut.py` lifts icons, isles, leather tiles and the pedestal scene out of the screens; `paint.py` makes the materials, clouds, skies and the chart's paper; `heroes.py` packs the heroes and their faces. `paint(id)` in `src/sky/art.js` finds a painted picture, and `icon(id)` prefers a painted icon to a clay one. `SkyHud._where` sets the classes that choose between the two looks: `airy` at home with nothing open, `page-dock` when a page leaves the dock showing, and `page-chart`.

**Painted buildings and foes.** Every building, and every foe but the corsair, is a picture, kept on white in `docs/reference/sky-renders/`.
`scripts/sky-art/painted/renders.py` cuts them out, takes buildings off the stands they're painted on (`feet.py`: a ground line for each picture, a worn yard and a shadow under it), makes their dusk look (windows stay lit) and packs `renders-<group>` sheets;
`addRenders` in `scripts/sky-art/traced/heroes.mjs` puts those in `sky.json`, and the bake leaves out the models they replace. Many have a plain picture for level 1 and a grander one (`-2`) for 2 and 3, and one may have a third (`-3`); for the rest, one serves all three levels of a
building, a little bigger each time. `sky.json` also has `smoke`: where each chimney is, for the puffs `SkyView._smoke` draws. It also writes `src/sim/sky/feet.js`, the ground each building covers (don't edit that by hand).

**Goals.** `src/sim/sky/story.js` has the story's steps, the chapters they're in, and what opens when (`OPENS`). `src/sim/sky/goals.js` has the small tasks beside them (each with a `count(w)` that says when it's done),
the chapters' chests, and `HOW`: a card for everything there is to know, shown when it opens and kept under Goals > How to. Numbers are in `SKY.goals`. For a new feature: add a key to `OPENS`, a card to `HOW` (and its picture to `HOW_ART` in `sheets.js`), and perhaps a task.
Each step and task needs a way in `src/sky/guide.js` (`WAYS`): places for the arrow to point, the furthest along first, so that it leads from a plate to the very button. `hint(w)` decides when it turns up unasked (Menu > Hints turns that off).

**Testing from any point.** The cog > Testing goes back to the start of any chapter (`src/sim/sky/starts.js`, numbers in `SKY.testing`); your own game is put by in the browser until you ask for it back. Set `SKY.testing.on` to false for a release.

**Turn-based isles (a trial).** With `SKY.battle.on` (or `?turns=1`, or the cog > Testing > Isle fights), a whole isle is one turn-based battle (`isleReady`, then `isleBattle(w)`),
started from `main.js` once everybody's ashore and no card is waiting to be read; the world stands still meanwhile, and `settleBattle(w, b)` gives it back who was hurt, who fell and who was
beaten. `src/sim/sky/battle.js` has the rules. A battle is a row of `areas` (one for each camp, the lord's last), each on a board (`boards.js`); only the one they're in (`b.a`) is fought over, and
whoever's further on waits in `b.ahead`. `walk`, `useSkill`, `drink` and `endTurn` are the moves, and `think` makes one for a foe (or a hero left to it). When an area's cleared it's calm
(`b.calm`): `fetch` picks up what's lying about (islets off to the side: chests, shrines, a cage, a question in `b.asking` for `answer`), and `goOn` takes them over the bridge.
A board is made of `plates`, blocks of squares with their corners on the painting, so it can have steps and several levels; `layAreas` puts paintings one beyond another up the sky.
Everything that happens is written to `b.steps`, and `src/sky/battle.js` (its own canvas and controls, `#battle`) acts it out one by one: the rules are always ahead of the screen, so the screen
goes by `show`, not by the battle, for where anybody is. Numbers, skills, kits, area names and which machine stands in for which foe are in `SKY.battle`. Pictures:
`python3 scripts/sky-art/painted/steampunk.py` cuts them from `docs/reference/steampunk/`; the scrapper, skitter, sentry and Core are stand-ins modelled in `scripts/sky-art/brass/brass.c`.
The Boiler Hall was made in Higgsfield with the other two as references.
To add a battlefield: a painting there, its name in `fields()`, and its plates in `BOARDS` (`land`/`heroes` to start on, `foes`, `things`, `vents`, `core`, and `door`/`out` where bridges meet it).
Raids at home are still fought as they were.

**The engine.** `src/sim/sky/engine.js` has the seven pieces and their words. `w.fitted` and `w.heard` are kept; `engineNews` says which note is due and `SkyHud.update` shows it when nothing else is going on. The page is `enginePage`. `newLand` (`SKY.home.land`) adds plots 100 and up, a round to `townMap`, and a sprite in `_homeIsles`, which rises while `view.rising` is under 1. A piece without a `memory` can't be fitted yet.

**The Long Hunt.** `src/sim/sky/hunt.js`, numbers in `SKY.hunt`. `w.hunt` is what's kept: the party (heroes with `at: 'hunt'`), trouble, bosses beaten, their rate an hour, and since when they've been left alone.
Watched (`watchHunt` / `leaveHunt`), it's an expedition with `exp.hunt` and one islet as big as the lot, so the real-time fighting in `minds.js`, `foes.js` and `abilities.js` does the rest; foes have a `pack`, only
that pack wakes, and `fairGame` says who may be gone for. Nobody sails there: the ship stays at her berth. `updateHunt` sees to packs, resting, where they're bound and the boss; while `exp.entrance` is set the world
stands still. `w.hunt.got` is what this hunt's won, for the tray (`SkyHud._camp` lays it out, `_tally` keeps it up, `_fly` sends things to it). Chests to tap are `exp.finds` (`turnUp`, `openFind`), the only thing `pick` finds there. Left alone nothing's simulated: `waitingFor` pays by the clock, from the rate `measure` saw. The ground is `src/assets/ui/sky/wilds.webp`, quilted from painted grass and rock by
`python3 scripts/sky-art/painted/wilds.py`; what stands on it comes from `layScenery`. To look at it: the cog > Try the Long Hunt, and Testing > Skip eight hours.

**The hold.** Out on an isle, `earn` and `haul` fill `w.hold` (`src/sim/sky/hold.js`), and `unload` brings it ashore as the ship docks; `w.lastHaul` is kept to look back at. The page is `src/sky/hold.js`, over a picture put together by `scripts/sky-art/painted/hold.py`.

**Getting about town.** `src/sim/sky/paths.js` keeps a map of small squares: the home isle, moored isles, bridges (`SKY.home.bridges` says where each lands) and jetty, less buildings (`feet.js`), trees, landmarks and
whatever stands about (`decor.js`). `go(w, u, x, z, speed, dt)` walks round things; `openSpot` finds the nearest place to stand, `doorstep` a shop's door. The map is made again only when the town changes.
If you move a plot, tree or bridge in `SKY.home`, run `isles.py` (they're painted on) and the tests, which shuffle the town and try every door. In a raid, houses with somebody behind them fade (`SkyView._seeThrough`).

**Painted people and rooms.** `folk.py` (same folder) makes the heroes' poses by bending the pictures in `docs/reference/sky-heroes/` about their feet (`poses`): a lifted foot, a lean back, a lunge.
Gwen and Vexa have painted backs; the rest are seen from the front whichever way they go. It also cuts out visitors, pets and props, and the shops' insides: three rooms each (`room-<shop>-<n>`, picked by
how much has been built: `roomOf` in `pages.js`) and a picture of each part (`part-<shop>-<part>`). `sky.json` has `rooms`: where labels and people go in each room. Fine gear no longer changes a hero's look.

**Painted isles.** `isles.py` (same folder) does the ground. A painted isle has its ship or trees where heroes fight, so it keeps the painting's rock and turf lip, bent to the
round edge the game counts on, makes flat ground in the same colours with paths and plots where `SKY.home` has them, and stands the cut-out scenery round the back.
`isles_plan.py` has the cut-outs and where they stand. It writes `isles.json` (each sheet with its group) and the `chart-…` pictures. Home in autumn is made out of the summer one, and Crystal Isle's landmark is a painted cluster of crystal, till they have their own.

**Quiet isles.** `ways.py` (same folder) uses `way-<id>.webp` just as painted. It marks where the party steps ashore, the three things to gather and whoever lives there, in the picture's own dots, and writes them
in the game's units to `src/sim/sky/ways.js` (don't edit that by hand). The rules are in `src/sim/sky/wayside.js` (numbers and words in `SKY.wayside`): such an expedition has `exp.quiet`, one node, and `spots` instead of camps.
Each has a sheet of its own, loaded when it's sailed to.

**Ships and small things.** `folk.py` also cuts out the ships (our own ship's near side again as `ship-side`, drawn over the crew), the bear and sheep, things to gather (`node-…`), what stands about in town
(`src/sim/sky/decor.js` says where), bigger pieces for the evening games (`play-…`), the tavern, and small signs into `src/assets/ui/sky/` (`pot-`, `arm-`, `food-`, `game-`, `badge-`). Bridges are drawn plank by plank in `SkyView`, in painted wood.
Only the clouds and coins are still baked models.
