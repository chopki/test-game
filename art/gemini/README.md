# Gemini art pack

Prompts for the painted 2D art in Hold the Hall: hero portraits, UI icons, spell icons, concept sheets for new
buildings and lairs, and menu art. The battlefield itself stays 3D models baked to sprites (see
`docs/ARCHITECTURE.md`), so nothing here replaces those. The concept sheets are references to build the models from.

## For the person running it

1. In Gemini, attach this repo (or its `art/gemini` folder) and attach these four images, in case Gemini can't open
   images from the repo: `docs/reference/art-style.jpg`, `docs/reference/ui-style.jpg`,
   `docs/reference/ui-hud-phone.jpg`, `docs/reference/ui-menu.jpg`.
2. Send it this message:

   > Read `art/gemini/README.md` and `art/gemini/STYLE.md`, then make batch 01. Show me the first image before you
   > do the rest.

3. Save each image Gemini makes into the Google Drive folder **Hold the Hall – Gemini**, in a subfolder named after
   the batch (`01-hero-portraits`, …), under the file name Gemini gives you (`hp-ranger-2.png`). Keep the
   originals: don't crop or resize them.
4. Tell Claude the batch is in Drive. Claude cuts out the backgrounds, sizes the images for the game, commits them
   and sends back a list of IDs to redo, if any.

## For Gemini

You're making art for a cosy medieval tower-defence and kingdom game for phones. The images go into the game's
interface. Every image must look like it came from the same artist as the reference images.

### How to work

1. Read `STYLE.md` and look closely at the reference images. If you can't open the images in the repo, ask the
   person to attach them before you start.
2. Work through one batch file at a time, in the order its entries are listed.
3. For each entry, write the final prompt as three parts, in this order:
   - the **style block** the batch or entry names, copied whole from `STYLE.md` (batch 05 has none);
   - the entry's **Prompt**;
   - the **output rules** below.
4. Generate one image per entry. Check it against the checklist below and try again (up to twice) if it fails.
5. Make the batch's first entry, then stop and ask the person to approve it. Once they do, attach that image as an
   extra reference for the rest of the batch, with: "Match the line weight, palette, shading and finish of the
   attached image."
6. With each image, tell the person its file name: the entry's ID plus `.png`, such as `hp-ranger-2.png`.
7. At the end of a batch, list the IDs you made, the ones that still fall short and why, and anything in a prompt
   that was unclear.

### Output rules (add to every prompt)

- One subject per image, unless the entry asks for a sheet.
- No text, letters, numbers, runes, logos, signatures or watermarks, unless the entry asks for them.
- No frame, border or vignette, unless the entry asks for one.
- The background the style block or entry asks for. For cut-outs that's a flat, solid magenta (#FF00FF): no
  gradient, no texture, no shadow on it, and no magenta or pink anywhere in the subject.
- The aspect ratio given in the entry, at the highest resolution offered (2K or more).
- Light from the upper left.

### Checklist

- [ ] Looks like the reference images: warm dark-brown ink outlines, banded shading, light hatching in the shadows.
- [ ] Reads at phone size: shrink it to 64 px in your head, and the silhouette still says what it is.
- [ ] Guild and faith colours match `STYLE.md`. Our heroes never wear the enemy's blue.
- [ ] The background is exactly what the prompt asks for, and nothing is cut off at the edges unless the prompt
      says so.
- [ ] No stray text, extra limbs, merged objects or cut-off parts.
- [ ] Sits well beside the batch's approved first image.

## Batches

| File | What | Entries | Style block |
| --- | --- | --- | --- |
| [01-hero-portraits.md](batches/01-hero-portraits.md) | Portraits for the hero card and hero strip | 17 | PORTRAIT |
| [02-ui-icons.md](batches/02-ui-icons.md) | Bottom-bar buttons, intent glyphs, bounty pennants, chronicle seals, top-bar icons | 24 | ICON |
| [03-spell-icons.md](batches/03-spell-icons.md) | One emblem per spell | 10 | ICON |
| [04-concept-sheets.md](batches/04-concept-sheets.md) | References for new buildings, lairs and hero figures | 28 | SHEET or FIGURE, per entry |
| [05-menu-art.md](batches/05-menu-art.md) | Menu art, banners, crest, parchment, app icon | 6 | none: each prompt is complete |

The game's design (classes, buildings, spells) is in `docs/GAME_DESIGN.md`. The Realm plan behind the new classes,
buildings and spells is the doc "Realm: mobile UI, upgrades and fun".

## Importing the images

Download a batch from the Drive folder and run `python3 scripts/import-gemini-art.py <folder> [--skip id,…]` (needs
Pillow, NumPy and SciPy). It cuts out the magenta backgrounds, sizes and compresses each image by its ID and writes it
to `src/assets/ui/` (portraits, icons, spells, menu art, app icon) or, for concept sheets, `docs/reference/concepts/`.
`src/ui/gameArt.js` looks the game's images up by ID; Vite bundles only those the game uses. Use `--skip` for any
image that's waiting to be redone.

## Interface redesign

Gemini's answer, "Option 2" (Drive: Game → Mobile UI Redesign – Assets & Plan, with its asset plan doc), is built for
a Realm in `src/ui/RealmHud.js`. Its 41 pieces (`ui-top-*`, `ui-dock-*`, `ui-tray-*`, `ui-card-*`, `ui-cat-*`,
`ui-chip-*`, `ui-badge-*`, `ui-filter-*`, `ui-icon-*`, `ui-herald-*`, `ui-sheet-*` and six `ui-btn-*`) import like the
rest: the importer sizes each, keeps the 3- and 9-slice frames their shape, and centres the dial's pointer on its pivot.

`ui-redesign.md` explains how the current interface works and briefs Gemini on a redesign (mockups `rd-01` to
`rd-14`). The screenshots it refers to come from `scripts/ui-tour.mjs`: push to an `art/...` branch with `[ui]` in the
commit message and the art-preview workflow commits them to `art-preview/ui-tour/`.

## Editing the pack

- IDs are the file names the game uses, so never reuse or rename one. To replace an entry, add a new ID.
- Keep each prompt complete on its own: Gemini sees one entry at a time.
- A new batch gets the next number and a row in the table above.
