# Hold the Hall: notes for Claude

3D browser tower-defence / survival game (Three.js + Vite, plain JS ES modules).

- `npm test` runs the Vitest simulation tests. Browser tests (Playwright, desktop + Pixel 7 phone, against the
  production build) come in two sizes: `npm run test:e2e` runs the vital `@smoke` set (~3 min: loading, placing,
  walls, waves, crash recovery, frame-rate cap and draw-call budget, phone touch flow), and `npm run test:e2e:full`
  is the full regression suite. **Don't run browser tests by default**: many tweaks are small. Run `npm test` and
  `npm run build`, then ask the user whether to run the smoke set (or the full suite) before pushing. Run them
  without asking only when the user requests it. `npm run build` must stay green. CI only runs the unit tests on push.
- `World` defaults to an open map (`terrain: 'open'`); the game passes `terrain: 'generate'`. In e2e,
  `openGame(page)` loads `?map=open`; pass `{ map: 'terrain' }` for the generated map (fixed `TERRAIN_SEED`).
  The game starts with a partly built fort (`fort: true`); `openGame` leaves it out (`?fort=0`) unless `{ fort: true }`.
  Some maps have a coast (`?sea=0|1`); `openGame` turns it off (`sea=0`) unless the test passes `query: 'sea=1'`;
  likewise hills (`?hills=0|1`, plateaus with cliffs and ramps) are off unless `query: 'hills=1'`, and the main menu
  (`?menu=0`) unless `query: 'menu=1'`.
  The game's default map is Medium (52 tiles); `World` and `openGame` use the small 40-tile map (`size=small`) unless
  told otherwise (`World({ size })`, `query: 'size=large'`).
- Tag a new browser test `{ tag: '@smoke' }` only if it guards something vital; otherwise it's full-suite only. `npm run dev` starts
  the dev server.
- **Save browser checks as tests.** Don't verify UI or input changes with one-off scripts: add or extend a spec in
  `e2e/` (helpers in `e2e/helpers.js`) so it becomes part of the regression set. Gameplay rules go in `test/`.
- **`src/sim/` must never import three.js or touch the DOM.** All gameplay logic goes there, with tests in `test/`.
- All balance numbers live in `src/sim/config.js`. Don't hard-code stats elsewhere.
- The renderer reads world state each frame and must not mutate it. Input changes the world only via `World` methods
  (`place`, `sell`, `startWave`).
- Keep `docs/GAME_DESIGN.md` (stats tables) and `docs/ROADMAP.md` (checkboxes) in sync with gameplay changes.
- See `docs/ARCHITECTURE.md` for extension points (troops, heroes, economy).
- The battlefield is pre-baked sprites. **After changing any file in `SPRITE_SOURCES` (scripts/sprite-hash.mjs: models, textures, ink style, the catalogue, wall decor, animals…), run
  `npm run bake`** (incremental: only sprites whose models changed are re-rendered; ~8 min from an empty cache) and commit `public/sprites/` and `public/sprites-hd/` (the unit tests fail on a stale atlas). See ARCHITECTURE.md.
- Can't bake here (no npm, e.g. a phone session)? Push the work to an `art/...` branch: `.github/workflows/art-preview.yml`
  bakes on GitHub Actions (keeping the bake cache), runs the unit tests and commits the atlases plus review shots
  (`art-preview/`, from `scripts/art-preview.mjs`) back to the branch. Pull them, look, iterate; then open the PR from
  a branch without `art-preview/`.
- Art style target: `docs/reference/art-style.jpg`; UI style targets: `docs/reference/ui-style.jpg`, `ui-menu.jpg`
  (menu, loading screen), `ui-realm-phone.jpg` (**the layout to match in play**: joined-up oak bands) and `ui-hud-phone.jpg` (see the "Art direction" section in `docs/GAME_DESIGN.md`).
- Interface art (icons, spells, buttons, frames, badges, the day dial) is drawn in code in `scripts/ui-art/`, in the
  models' style and palette, and styled in `src/storybook.css` (loaded after `style.css`). After changing a drawing run
  `npm run ui-art` (or `npm run ui-art -- in-fight` for some) and commit `src/assets/ui/`. Frames are `border-image`
  nine-slices: keep the cut lines in the CSS equal to `SLICES` in `scripts/ui-art/hud.mjs`. Build cards use the baked
  sprites, so they need no pictures.
- **Sky Isles** (`sky.html`) is a page of its own, apart from the other modes: rules in `src/sim/sky/` (numbers in `SKY`
  in `src/sim/config.js`, words in `src/sim/sky/cast.js` and `tales.js`), a 2D-canvas view and its HUD in `src/sky/`, tests in `test/sky.test.js` and `e2e/sky.spec.js`.
  Its pictures are baked from `scripts/sky-art/` into `public/sky/`: after changing them (or the home isle's plots,
  or cosyKit/cosyModels) run `npm run sky-art` (~1 min) and commit. The bake only makes what hasn't been painted yet (the ships, clouds, sheep, bear, war hut…).
  Its interface follows the four painted screens in `docs/reference/sky-ui/` and is dressed by `src/skin.css` (after `src/sky.css`): `body.airy` is the pale floating look over your own town, everything else is framed in wood and leather.
  Turn-based battles (a trial, `SKY.battle.on`): rules in `src/sim/sky/battle.js` and `boards.js`, screen in `src/sky/battle.js`, steampunk pictures from `docs/reference/steampunk/` by `python3 scripts/sky-art/painted/steampunk.py`.
  The Long Hunt (idle hunting, a rough version): rules in `src/sim/sky/hunt.js`, numbers in `SKY.hunt`; try it from the cog.
  Its pictures are in `src/assets/ui/sky/`: `python3 scripts/sky-art/painted/cut.py [name…]` cuts icons and isles out of those screens, `paint.py` paints wood, leather, paper, skies and the chart, `heroes.py` packs the ten
  painted heroes from `docs/reference/sky-heroes/` (then `node scripts/sky-art/traced/heroes.mjs`), and the `.svg` frames are drawn by hand.
  Buildings and foes painted elsewhere (`docs/reference/sky-renders/building-<id>.webp`, `foe-<id>.webp`; `building-<id>-2.webp` takes over from level 2) replace the baked models: `python3 scripts/sky-art/painted/renders.py [new pictures…]` files and cuts them out (sizes in its tables; a picture on a stand needs a ground line in `feet.py`), then `npm run sky-art`.
  People, pets, props, shop rooms and trick badges: `python3 scripts/sky-art/painted/folk.py [new pictures…]` (`hero-…` for a painted back, `folk-…`, `set-…`, `rooms-…`, `parts-…`). It bends each hero's one picture into its walking, striking and cheering poses.
  Quiet isles (`way-<id>.webp`): `python3 scripts/sky-art/painted/ways.py [new pictures…]`, which also writes `src/sim/sky/ways.js` (where things are on each).
  Isles too (`isle-<id>.webp`, and `won-<id>.webp` once they're yours): `python3 scripts/sky-art/painted/isles.py [new pictures…]` takes each apart and rebuilds it with clear, flat ground (what goes where is in `isles_plan.py`; `+isle-home` previews one to `/tmp`), and makes the sky chart's pictures. The clay icons still in use come from `scripts/sky-art/traced/ui.mjs` into `src/assets/ui/soft/`.
  New features get an unlock step, a how-to card and a way for the arrow to point: see "Goals" in ARCHITECTURE.md.
  Keep its modules loadable without a bundler (no
  `import.meta.glob`, no CSS imports). See "Sky Isles" in ARCHITECTURE.md.
  **To look at anything late in the game, use the tour** (`src/sim/sky/tour.js`, menu > Take the tour, or `sky.tour('wreck')` in the console): grown-up towns, a raid, and a party at each lord's door. It never touches the save.
- Painted 2D art (hero portraits, crest, landscapes) and concept sheets for new models are made in Gemini
  from the prompt pack in `art/gemini/` (start at its README). Never reuse or rename an entry's ID: it's the image's
  file name. `scripts/import-gemini-art.py` turns them into `src/assets/ui/` files (looked up in `src/ui/gameArt.js`)
  and `docs/reference/concepts/` sheets, the references for new models.
