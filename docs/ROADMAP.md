# Roadmap

Rough order, with each milestone playable on its own. Checkboxes track progress.

## v0.1: Foundations (done)

- [x] 3D scene, camera controls, procedural models
- [x] Tile grid with placement validation and ghost preview
- [x] Town Hall, Castle Walls (drag to plan a line, snaps to towers), Archer Tower, Cannon Tower
- [x] Flow-field pathing with breach cost: enemies walk around or smash through walls
- [x] Three enemy types plus elite boss waves, procedurally generated escalating waves from multiple sides
- [x] Gold from kills and wave bonuses, selling
- [x] HUD: resources, next-wave preview, build bar, selection info, toasts, game over, best-wave record
- [x] Headless, deterministic simulation with unit tests
- [x] Playable on phones: touch controls, responsive HUD, lighter graphics on touch devices
- [x] Published to GitHub Pages; errors and GPU resets are shown on screen
- [x] Graphics settings: Low/Medium/High presets with per-setting overrides, FPS cap and counter, auto step-down
      after a GPU crash
- [x] Touch placement with drag-to-position and ✓/✕ confirm; Playwright browser regression suite (manual in CI)
- [x] Art pass: procedural sandstone/clay/timber textures, new Town Hall and tower models, connecting walls,
      goblin/orc/troll enemies, varied scenery, merged meshes for performance
- [x] Magic Spire (area pulse + slow) and Catapult (long-range siege with minimum range); Orc Warrior enemy
- [x] Mobile art/performance pass 1: static shadow map + blob shadows (shadows on Low), automatic render scale,
      instanced walls/enemies/health bars

## Mobile look, pass 2 (done)

- [x] "Simple" lighting (Lambert materials) on Low and Medium, switchable live
- [x] Baked depth: vertex-colour shading darkening towards the ground, contact shading under buildings
- [x] Steeper, near top-down default camera like the reference (less sky and distant scenery to draw)
- [x] UI redesign after `docs/reference/ui-style.jpg`: framed health/gold plaques, wave sign, tower cards with
      rendered portraits, cog buttons, Battle Chronicle log, Engineer's Codex selection panel

## Painted look, phone-first (in progress)

Pre-rendered sprites on a fixed isometric camera (see ARCHITECTURE.md), working towards
`docs/reference/art-style.jpg` at phone-friendly frame rates.

- [x] Step 1: fixed iso camera, sprite baker + atlas, instanced sprite renderer, build-time `npm run bake`
- [x] Step 2: detailed models built from the reference drawings (Town Hall, towers, walls, scenery, enemies), assembled from the shared kit in `src/render/modelKit.js`
- [x] Step 3a: terrain rules in the sim: water, rock and forest block enemies and building, fords slow them,
      spawns only on reachable edge tiles, walls butt up against rock
- [x] Step 3b: seeded map generator (woods, outcrops and ridges, a stream with fords or a lake) with repair passes
      that guarantee connectivity, 2-tile-wide passages, a clear hall area and enough open land
- [x] Step 3c: painted ground per map (grass, forest floor, gravel, water and banks, no roads), terrain sprites,
      build-mode tint on unbuildable tiles, decorative woods outside the map
- [x] Step 3d: stamped ground detail (tufts, flowers, pebbles, leaves) and a water shimmer
- [x] Buildings remodelled as their Stage 1 designs from the reference (keep in a fenced yard, wooden
      watchtower, cannon on a low plinth, crystal mound, plain catapult, log palisade)
- [x] Hand-drawn look baked into every sprite (ink outlines and inner lines, banded warm shading, hatching)
      and drifting cloud shadows
- [x] Step 4: animated units (8 directions × 6 walk, 4 attack and 4 death frames, baked from posable rigs)
- [x] Towers built into walls: snapping (mid-run or corner) and dedicated in-wall models (log bastion + stubs)
- [x] Flowing water (streams flow off the map round their bends; ripples, foam streaks, shore foam), faster
      cloud shadows
- [x] Grass after the reference: straw-olive, fine grain, faint tile grid, inked edges, sparse clumps
- [x] Stage 1 palisade touch-ups: light tan ragged logs, one rail on the far face, props, grassy foot
- [x] Settings: New map button (shows the map number)

### Visual backlog (ideas agreed for later)

- [ ] **Wall-walk from Stage 2 walls up**: walls stay one tile thick, with the palisade or parapet on the outer edge
      and a raised plank walkway on the side facing the Town Hall (somewhere for troops to stand in v0.4). Needs
      each wall tile to know its inside (from the Town Hall direction, including inside and outside corners),
      which roughly doubles the wall sprites
- [ ] Plank-style "Wooden Wall" from the reference's asset sheet (flat boards, square posts, mossy base) as an
      alternative or a Stage 2 look
- [x] In-wall tower models for T-junctions (three-armed); in-wall towers now bake one bastion per type plus shared
      arm sprites, which halved the HD atlas (19 → 10 pages)
- [x] Combat effects: arrow trails, cannon smoke and flash, impact clouds with earth or rock thrown up, dust and
      splinters where enemies strike, a dust cloud and debris when a building falls (`particles.js`)
- [x] **Damage states**: three stages by health (`damage.js`: above 2/3, 1/3–2/3, below 1/3) drawn by the sprite
      shader, so no extra atlas space: soot and scorching and inked cracks, then pieces knocked out (more towards
      the top: broken stakes, holed roofs) with inked edges; badly damaged buildings smoke and burn, walls smoke.
      Repairs (see Repair) will put them back
- [x] Tree sway: tree tops sway in gusts of wind (a vertex shear on the sprite; slim birches most, dead trees barely)
- [x] Mixed woods: birch, spruce, beech and dead trees join the oaks and pines; pine woods and broadleaf woods by
      region, birch groves, a ragged mix where they meet; stumps and birches among the scenery outside the map
- [x] WebP atlas pages (6.1 MB of PNG → 1.5 MB) and an HD sprite set for desktops (2.5 MB), sharp when zoomed in
- [x] ~~AVIF atlas pages~~: tried and dropped. Re-encoding the pages saved 21–26% only at quality 75, which loses
      colour accuracy (~38 dB against today's pages) and, with lossy alpha, flips ~0.1% of edge pixels across the
      sprites' alpha cut-off; at a quality that matches today's look it's no smaller than WebP. It would also need a
      WebP fallback (iOS before 16.4) and a separate encoder in the bake (Chromium's canvas can't write AVIF)
- [x] Ground marks: worn earth round towers, scorch marks and craters where cannonballs and boulders land (fading
      after 45 s), plank footbridges across the fords (`groundMarks.js`, `bridges.js`; decoration only)
- [x] Footbridges only where a path leads on from both banks (the generator clears one through the woods)
- [x] Rivers more often (about 62% of maps, from 42%) and Settings → Rivers → Always for a stream on every new map
- [x] **Coast**: on about 35% of maps the sea lies along one edge behind a sandy beach, deepening out to an ocean
      on the horizon, with surf rolling in; no enemies come from the sea (Settings → Coast). Later: raiders
      landing from ships
- [x] **Bigger maps**: Settings → Map size: Small 40, Medium 52 (now the default), Large 64 tiles across; the camera
      zooms out further on bigger maps
- [x] **Zoom and detail**: Settings → Zoom out (Normal, Far (default), Farthest) and closer zoom in; Detail when far:
      zoomed far out, soldiers get rings in their side's colour, and wildlife, cloud shadows and soldiers' health
      bars are left out (or Always full). Close up, fine grass detail fades in over the painted ground; Settings →
      Sprite detail (Auto, Standard, HD) lets a phone load the HD sprites for sharper close-ups. Sharper soldiers
      (80 px a tile in HD, from 56) and heroes (112 in HD, 72 standard, from 43)
- [x] **Sharper edges, less GPU memory** (stage 1 of `docs/research/11-high-res-graphics.md`): on High (MSAA),
      sprites use alpha-to-coverage, so silhouettes and ink lines are anti-aliased instead of cut hard; the UI-icon
      atlas pages never go to the GPU (the HUD reads them from their images; ~5 MiB standard, ~50 MiB HD); anisotropic filtering only where
      it helps (2× on the ground, none on sprites); at the screen's own density the canvas matches the device
      pixels exactly (no whole-frame resample at fractional pixel ratios, where the browser reports them).
      Next: edge bleed and padding in the atlas, per-terrain ground detail, 2× MSAA on Medium, then KTX2
- [x] **Hills**: on about 60% of maps, raised plateaus behind cliffs, climbed by ramps (slower going); towers on
      high ground reach further, and arrows shot uphill come slower (Settings → Hills). Cliff faces are baked
      sprites: rocky earth banks with boulders under a grass lip, and sloping sides beside the ramps
- [x] Warm colour grade and a soft glow on crystals, torches, braziers, lanterns and fires: Settings → Glow and
      colour, on with High (the grade is a CSS filter on the canvas, the halos one additive instanced draw)
- [x] **Varied wall tiles**: previously every wall tile of the same shape was the identical sprite, so long straight runs
      repeat every tile. Bake 3–4 variants per wall shape (different stake heights, lean and shades, grass tufts
      present or not and in different places) and pick one per tile from its position, so runs look hand-built
- [x] **Wall decorations**: about 1 in 6 straight wall tiles carries a prop, picked from its position: pennant pole,
      hanging banner, torch, brazier, shields, spears, ladder, supplies, firewood, alarm bell, lantern, bow and
      quiver, a crow, water buckets (`wallDecor.js`, baked for both wall directions)
- [x] **Living buildings**: pennants wave (the cloth is a 6-frame sprite of its own on the Town Hall, the gatehouse
      and pennant poles), the watchtower's lookouts turn to face their targets and scan the horizon when idle, the
      Town Hall has a smoking chimney, and crystals give off sparks. (Hanging banners still hang still.)
- [x] **Weather and seasons**: each map has a season (summer, autumn, winter) and weather that can change as each
      wave starts (clear or rain; clear or snowfall in winter). Autumn turns broadleaf woods orange, rust and gold
      and scatters leaves; winter lays patchy snow and settles it on every roof and treetop; rain falls in streaks,
      rings the water and darkens the ground and light. Looks only (`weather.js`, `weatherLayers.js`, sprite
      shader); Settings → Weather turns it off; `?season=` / `?weather=` force it. Ideas left: bare trees in winter,
      frozen lakes, puddles
- [x] **Wildlife**: inked flocks of birds cross the map (with shadows) and scatter when cannons fire or shots land
      near them; fish leap from streams and lakes with a splash; deer and rabbits graze at the woods' edge, away
      from the hall, and bolt into the trees when enemies come near, shots land close or something is built on
      their spot, coming back in quiet times (`wildlife.js`, `animals.js`; decoration only)
- [x] **Corner HUD** (concepts C and D): hall ring and gold, wave dial, time cogs, a build wheel from the hammer, and
      a bottom card for the selected building
- [x] **Main menu and loading screen** (after `docs/reference/ui-menu.jpg`): parchment menu over the live map,
      the Royal Codex, an iron-framed loading screen with an ink sketch of the battleground and tactics tips; the
      HUD restyled in parchment and iron (phone title band, after `docs/reference/ui-hud-phone.jpg`). Later: the
      campaign, sound (and its mute button)
- [ ] **Models from our drawings (image-to-3D trial)**: send crops of `docs/reference/art-style.jpg` (Town Hall,
      catapult, watchtower, trees) to an image-to-3D service (open models such as Hunyuan3D-2 or TRELLIS, or Tripo /
      Meshy with an API key), restyle the returned `.glb` with our materials and bake it with our ink style, and add
      it as a column in the import-vs-procedural comparison. Needs the go-ahead to upload the art to a third party.
      (So far: Kenney CC0 imports, restyled, matched our palette on trees but lost to procedural on buildings and rocks)
      Tried: Hunyuan3D-2 from single crops (good outlines, guessed hidden sides, no texture from the free demo; the
      drawing projected on worked from the game's angle but not in walls, seasons or fixed-facing pieces), and an
      uploaded textured tower model (the closest; needs model-file support in the baker). A procedural stone tower
      built to its measured proportions got close (`createStoneTower`), and its ideas went into the model kit
- [x] **Worn detail on every model**: bevelled edges on all boxes, worn and uneven stone courses, rounded merlons,
      doors in arches of voussoirs; a worn-stone kit (painted rough stonework, quoins, deep windows, sloped doors,
      buttresses) and a procedural stone archer tower ready for the upgrade stages; on the wooden models, painted log grain, knots and bark,
      pale cut tips, rope-lashed palisades, knotted weathered planks and an iron-strapped, rope-lashed watchtower
- [x] **Art pass after the guide**: the Town Hall's stages 2 to 5 follow the reference's row (a timber-framed hall
      under a red gable roof in a crenellated yard, a castle of red roofs with a twin-towered gate, a stone castle
      round a keep with a slate-roofed turret, a grey citadel of slate spires and bartizans); free-standing stage 2
      archer and cannon towers are squat stone towers; dry-stone walls carry a timber wall walk, battlements run
      unbroken along straight walls with arrow slits (and machicolations at 5); blockier, crisper tree crowns with a
      leaf texture and square-tiered conifers; chiselled, split boulders; chunkier, brighter men with matt steel that
      read at 45–60 px; bronze cannons. Baked on CI from an `art/...` branch (`.github/workflows/art-preview.yml`)
- [x] **Storybook models** (`cosyModels.js`): the Town Hall and archer towers remodelled at all five stages, the magic
      spire, stone walls with turreted corners at stage 5, rounded trees and rocks; a brighter palette, studio light
      and ground, with lighter ink
- [x] **Storybook models, the rest** (`cosyBuildings.js`, `cosyUnits.js`): cannon tower and catapult at all five stages,
      gatehouse, barracks (three stages), flag fort, Realm's guilds, smithy and outlaw camp, every soldier, hero and
      siege engine, the footbridge, dead trees and stumps; sprites packed by wall stage and soldier type, so a battle
      needs fewer atlas pages

## v0.2: Defence depth

- [x] Build towers into wall lines (replacing the wall tiles they cover), with joint pieces tying the wall in
- [x] **Upgrades, 5 stages each** (per the art reference): Town Hall, walls and every tower, capped at one stage
      above the Town Hall; the Engineer's Codex shows the next stage's gains, with Upgrade (U), Repair (between
      waves) and Upgrade the whole line for walls (`sim/upgrades.js`, `UPGRADES` in config.js)
- [x] A model for each stage (`stageModels.js`): walls wooden palisade → planked palisade on a stone footing →
      dry stone with a timber wall walk → crenellated battlements → grey citadel wall with corner towers; the watchtower on a
      plinth, then the stone tower, roofed, then royal; the cannon on gabions, a round battery, a bombard tower, a
      great bastion; the crystal mound in a rune circle, then a mage tower crowned with a gold ring; the catapult
      on a timber deck, then stone platforms; the Town Hall growing into a walled castle (since the art pass: a
      timber hall in a stone yard, a castle of red roofs, a keep castle, a citadel of spires). Later: towers built into
      a wall at stage 3+ have no bastion of their own
- [x] **Starting fort**: the game opens with a partly built palisade round the Town Hall, a log gatehouse (twin
      open-topped towers and a walkway over a wide gateway) and an archer tower built into the wall
- [ ] Gatehouse as a buildable wall piece (today only the starting fort has one), and gates troops can use
- [x] **Repair**: pay to restore HP between waves
- [ ] **Gates**: walls your future troops can pass through but enemies can't
- [ ] More towers: ballista (pierce)
- [x] **Enemy redo**: a human army in squads (swordsmen, pikemen, archers, knights), battering rams and siege
      catapults with escorts. Archers and catapults stop and shoot from range (archers at towers, catapults at
      the wall in their way); siege engines hit buildings far harder than men. Everyone marches slower
- [ ] Balance pass against human play

## v0.3: Economy

- [ ] Multiple resources: gold, wood, stone (`cost` becomes an object)
- [ ] Production buildings: farm/mine/lumber camp generating resources per wave or over time, and themselves targets
      to protect
- [ ] Houses → population cap, which troops will consume
- [ ] Upkeep, so a bigger town costs more to run
- [ ] Town Hall upgrades unlocking new building tiers

## v0.4: Troops

- [x] Barracks building that trains troops (Men-at-arms, Bowmen), in red livery (the enemy wears blue)
- [x] Troops guard the Barracks' post on their own: out to fight enemies near it, back when they're gone
- [x] Enemies that fight troops they meet; enemy archers shoot them
- [ ] Rally points: click to set where troops gather
- [x] Barracks upgrades (bigger garrison, knights; in Conquest, bigger and tougher squads each wave)
- [ ] Shared `combat` and `movement` modules for both sides (see [ARCHITECTURE.md](ARCHITECTURE.md#planned-extensions-and-where-they-plug-in))
- [ ] Simple formation / spacing so groups don't stack

## v0.4b: Conquest (castle vs castle)

A second mode beside Survival: a long, mirrored map with a castle at each end and three lanes between them. The
opponent is an AI for now; building and waves are real time; troops run themselves. Red is the player, blue the AI,
shown by livery hints (the same army on both sides, not two factions).

- [x] Lane map generator: mirrored long map (48×104), three lanes through the woods, a stream with fords across
      the middle (`sim/lanes.js`)
- [x] Lane pathing: waypoints per lane, A* per soldier with enemy walls weighed by their health (breakable)
- [x] Troops march lanes: every Barracks sends a squad down its lane each wave, both sides; squads fight what they meet
- [x] Enemy castle: a mirrored blue fort (Barracks and two towers a lane); destroy its Town Hall to win
- [x] Blue buildings: blue banners, pennants and lookouts on the enemy's buildings
- [x] AI opponent (in `sim/conquest.js`): earns gold like the player and spends it through the same World commands
- [x] Conquest on the main menu, a win screen
- [x] Real-time repairs (not within 5 s of a hit)
- [x] Minimap (press or drag to look there)
- [x] Hills and ramps on the lane map (mirrored plateaus on the west and middle lanes)
- [x] The AI upgrades its Town Hall and towers (blue stage sprites) and walls a pressed lane, leaving a gap
- [x] Siege squads (knights, rams, siege catapults) in later waves, for both sides
- [x] Heroes, one each side: orders, XP and levels, war cry, respawn; the AI steers its own
- [x] More lane variety: three layouts (The Three Roads, The Crossing, The Winding Way), square-cut plateaus
- [x] Neutral bandit camps in the woods (gold and hero XP; they fill again)
- [x] Three heroes to choose from (Knight, Ranger, Warden), two abilities each
- [ ] Hero items or talents; a hero shop at the Town Hall
- [ ] Neutral camp variety (wolves, a boss camp)
- [x] Territory from the Town Hall (growing with its stage), in place of "within 7 tiles of any building"
- [x] Three capturable flags in the middle of the map; a Flag Fort on a held flag gives territory, gold and room
      for another Barracks (capped at 3 plus one a fort), and locks the flag while it stands
- [x] Tidier plateaus (short ramps mid-side, never round a corner; a wider clearing round the cliffs)
- [x] AI against AI in tests (`world.aiTeams`): a long game where no soldier stands stuck and the battle ends

## v0.5a: Realm (heroes on their own, after Majesty)

A third mode (research in `docs/research/`): heroes act on their own and the player steers them with gold. It lives
in `src/sim/realm/` so it can be spun out into a game of its own.

- [x] Guilds (Warriors' Hall, Rangers' Lodge, Rogues' Den) hire heroes with names, traits and levels
- [x] Hero AI: courage checks, a class plan (defend, hunt, raid, patrol, explore, home), resting and healing at home
- [x] Carried gold: kill gold and loot to the hero, tax at home, gear bought at the Smithy (sales tax)
- [x] Bounty flags: attack (shared by damage) and explore (first to reach it); takers and refusals on the card
- [x] Outlaw camps: guards that refill, growth, raids on the town, loot; a new camp rises after one burns
- [x] Fog of war in chunks; no building in unseen land
- [x] Day/night: Survival's waves by night
- [x] Hero, camp and flag cards; barks and flag labels over the battlefield; Realm on the minimap
- [x] Realm look, stage 0 (see [research/10-ui-and-art-direction.md](research/10-ui-and-art-direction.md): "a living
      chart"): unseen land as blank vellum with an ink-bleed edge; barks as scrolls in the guild's colours, a few at a
      time (danger first), never over the speaker; bounties as wax seals stamped with their gold, a pip per taker;
      chronicle entries sealed by severity (gold, grey, amber, red), merged when repeated, a tap looks there; on
      phones, a herald ribbon with the latest news in place of toasts (a tap unrolls the chronicle); brighter
      bounty marks on the minimap
- [x] A Realm builds only its guilds for now (`REALM.buildable`, per game in `world.realm.buildable`, so more can be
      unlocked later); heroes explore of their own accord instead of milling about the town
- [x] A detailed parchment for unseen land (`render/parchment.js`): fibres, laid lines, foxing, a graticule, hatched
      and browned towards the known land
- [x] Realm look, stage 1: rings under heroes in their guild's colour, a sign over each head for what it's up to, a
      hero rail (portraits with health and level; a tap opens the card), a sun-and-moon day dial, the herald crying
      dusk, edge arrows towards raiders and fleeing heroes out of sight, flag cards that say what would change a
      refusing hero's mind
- [x] Realm look, stage 1 finished: the rings show health (the lost part darkened), heroes drawn 12% larger, a blue
      pennant by day at the map's edge where the night's army will come from, and the cards as documents (a hero's
      commission with its trait in plain words and when it runs, a camp's "wanted" notice, a bounty under its seal).
      (A Decree button splitting the wheel is no longer needed: the Realm wheel holds just the guilds and the flag.)
- [x] Realm look, stage 2: night grade (a CSS grade and vignette) with lantern light round the Hall, camps and heroes,
      the parchment an indigo ink wash at night, the dawn page, each guild's own lettering for its words (Settings →
      Hero lettering → Plain), a rumour mark on the parchment where a camp rose out of sight
- [x] Realm interface after Gemini's mobile redesign ("Option 2", Drive: Game → Mobile UI Redesign – Assets & Plan;
      `ui/RealmHud.js`): a parchment top bar (the Hall's crest and health, a day dial whose brass hand sweeps the sun
      by day and the moon by night, a pill with the time to nightfall and a wedge pointing where the army comes from,
      gold and income, pause and speed); the herald line and a bell for trouble out of sight; a five-slot dock (Build,
      Bounty, Spells, Heroes, Realm) with a tray for each: painted build cards with category badges and ✓ / ✕ in the
      tray, the bounty's coins (`REALM.bounty.stakes`) and who would take it on before it's up (`previewBounty`; on
      touch a tap marks it, ✓ puts it up), the heroes by urgency with guild filters (in place of the hero rail), the
      spells to come, the realm's ledger (the minimap on phones, speed, night now, chronicle, settings, help); cards
      as sheets over the dock (drag up for more, down to put away); the first steps nudged. Endless Mode and Conquest
      followed later (below)
- [x] Storybook interface art, drawn in code to match the models (`scripts/ui-art/`, `src/storybook.css`): every icon,
      button, frame, badge and dial redrawn; carved frames that fit any panel; build cards from the baked sprites; used
      in every mode, the menu, dialogs and loading screen (Conquest's buttons on a phone now clear the hammer)
- [x] The Realm's bands joined up after the user's mockup (`docs/reference/ui-realm-phone.jpg`): oak top bar with a
      half-disc dial, framed tray with tabs on its edge, dock plates across the full width
- [x] The same bands for Endless Mode and Conquest, in place of the corners, build wheel and cogs: Build (with two
      tabs), Sell, Wave, News and Hall on the dock; Conquest's champion and abilities over the bands
- [ ] Spells (the dock's Spells tray shows them greyed until then)
- [ ] Realm look, stage 2 still to do: more cartographer's marks in the fog (roads running on past the known edge,
      hill symbols), shape-coded pennants (with stage 3's bake), a sepia "stale" fog for land no longer watched (needs
      the sim to keep when each chunk was last seen)
- [ ] Realm look, stage 3 (needs a bake): hero class silhouettes and guild tabards, distinct outlaws
- [ ] More hero classes (a healer, a wizard) and temples that unlock them
- [ ] Hero spells and items; a marketplace and inns (more ways to tax)
- [ ] Monster lairs beyond outlaws (wolves, a dragon), and their own bounty rules
- [ ] Control-model toggles B and C from the research (a "rally" order, a direct-control hero)
- [ ] Spin out into its own game: its own map generator, menu and save

## v0.5: Heroes

- [ ] One hero you control directly (click to move/attack)
- [ ] XP and levels from kills, stat growth
- [ ] 2–3 active abilities per hero (e.g. Rally Cry, Shield Bash, Arrow Volley) with cooldowns and a hotbar
- [ ] Hero respawns at the Town Hall after a delay when killed
- [ ] Multiple heroes to choose from at game start

## Later / ideas

- Save/load and continue run
- Map variety: more terrain (cliffs and raised ground, bridges), map size options, typing in a seed in the menu
- Day/night cycle tied to the build/wave phases
- Sound and music
- Performance: instanced meshes for walls and enemies once counts get large
- Meta-progression between runs (unlocks)

## Sky Isles

- [x] First playable version: home isle, ship and crew, isles to win, target marks, two spells
- [x] A cast of ten heroes with their own models, natures, tricks and lines; the first is your choice, in the tavern
- [x] A slow opening: one goal at a time
- [x] Expeditions as places of their own; drifting isles, today's isle, weather, choices on the way, three new story isles
- [x] Trips, evenings and mornings in place of day and night; raids you see coming, with captains who return
- [x] Shops built up part by part, wages and gear, tills, renown, visitors, orders, the merchant
- [x] Skill paths, friendships with scenes and tricks for two, treasures, books, pets
- [x] Won isles as part of town; buildings and landmarks with three levels
- [x] Eight evening games
- [x] Saving, errands, letters, and shops that sell while you're away
- [x] Sound (made in the browser)
- [x] Decide whether it takes Realm's place: it leads the menu, and Realm stays below it
- [x] Eleven quiet isles to gather on, with six wild creatures and five regular visitors to meet
- [x] Seven later buildings, goblin watchtowers, lamps and other things about town
- [x] Painted ships, bridges, tavern and evening games
- [x] A bigger home isle, buildings without stands, and people who walk round things
- [x] Goals: six chapters with small tasks, rewards and chests, cards for what's new, an arrow that shows the way, and a page on how it all works
- [x] A trial of turn-based battles, in the steampunk style (the cog > Testing)
- [x] A whole isle as one turn-based encounter: areas up the sky, bridges between, things to find on the way, the lord at the end
- [ ] If they stay: the rest of the heroes, foes and lords in that style, more battlefields, raids at home, an unlock step and a how-to card
- [x] The story of the broken city, begun: the cellar, the engine room, two pieces, new land, and the Company's first letters
- [ ] The other five pieces, home painted at its bigger sizes, and the Company turning up
- [x] The Long Hunt, a rough version: one ring, packs that come back, one boss, pay for time away; and a level cap that lords raise
- [x] The Long Hunt, hands off: a tray that counts up what's won, a card for each hero, and chests to tap
- [ ] If it's fun: outer rings, more bosses, the Clockwork Tower, a use for scrap, the Training Yard and second crew joined up with it
- [x] The ship's hold, to see what's been won and everything put by
- [ ] Tune it with real players: how long a day feels, how hard the last isles are
- [ ] Painted portraits for Vexa and Nib (Nib uses his model)
- [ ] Autumn and winter decorations for the shops
