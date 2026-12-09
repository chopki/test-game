# Hold the Hall: how the interface works today

A guide to the screenshots in this folder, written for a redesign. It says what every screen and control is for,
how they connect, what the player does with them, and what isn't working. A brief for the redesign is at the end.

## The game in one paragraph

Hold the Hall is a cosy medieval tower-defence game for phones and browsers. The battlefield is a painted, hand-inked
3D map seen from above at an angle, with a Town Hall in the middle. The player builds walls and towers around the
Hall, and waves of the blue enemy army march in from the map's edges. If the Town Hall falls, the battle is lost.
There are three ways to play:

- **Endless Mode:** survive as many waves as you can.
- **Conquest:** two castles face each other across lanes. You also have a champion hero you order around, and flags
  to capture.
- **Realm:** a kingdom sim in the spirit of Majesty. You never control heroes directly. You build guilds, hire
  heroes, and post gold bounties to make them explore and fight. By day they roam the fog-covered wilds; at night the
  blue army attacks.

Realm is the future of the game, and the redesign matters most there.

## Reading the screenshots

Each file is named `NN-what-it-shows-phone.jpg` or `NN-what-it-shows-desktop.jpg`. The phone is a Pixel 7 held
upright (412 × 915 points). The desktop is a 1280 × 800 browser window. The numbers follow the order a player meets
things:

| Shots | What |
| --- | --- |
| 01–07 | Loading screen, main menu and everything reached from it |
| 10–17 | Endless Mode: the battle screen, building, a wave, losing |
| 20–22 | Conquest: the hero, abilities and minimap |
| 30–43 | Realm: guilds, heroes, bounties, cards, news, night and dawn |

Some screens are on desktop only (Endless Mode's chronicle, 16) or differ a lot between phone and desktop. Compare
the pairs.

## How the screens connect

1. **Loading screen (01):** a parchment page in an iron frame, with a sketch map drawn while the land is laid out, a
   tip, and a progress bar.
2. **Main menu (02):** a parchment page with the painted crest and plaque buttons:
   - **Continue**
   - **Endless Mode**, **Conquest** and **Realm** (each starts a new battle of that kind)
   - **The Royal Codex** (03: a book of every tower and enemy, with stats)
   - **Options** (04: graphics and map settings)
   - **Help** and **Credits**, two small cog buttons at the foot
3. **Choose your champion (06):** Conquest only, before the battle. One card per hero, with stats and two abilities.
4. **Battle briefing (07):** shown when a battle of a new kind starts. It gives the goal, how to play and hints, with
   a "Don't show this again" box.
5. **The battle screen:** shots 10–43. Everything below is about this.
6. **Game over (17):** a small parchment dialog with the result and Play again.

The battle screen can bring back the menu (from Options), the help sheet (the ? button) and the briefing (from
help).

## The battle screen

The map fills the whole screen. Everything else floats over it as HTML, in the four corners and along the edges.

### Top left: the Town Hall and gold

- **Town Hall roundel:** a portrait of the Town Hall in a red ring. The ring is its health and drains as it's
  damaged.
- **Gold pill:** your gold. Everything costs gold.

### Top right: time and waves

- **Wave dial:** a round dial showing the wave number. It fills as time runs out before the next wave.
  - In a Realm it reads **Day** (a sun) or **Night** (a moon).
  - Tapping it twice sends the next wave early.
- **Wave text:** small white words beside the dial. Before a wave, they say when it comes, what it is and which side
  it attacks from ("Next wave in 60s · Wave 1: 8 Swordsmen from the South"). During a wave, they say how many
  enemies are left.
- **Settings (⚙) and Help (?):** two round buttons under the dial.

### Bottom left: the cogs

A row of bronze cog buttons, each with an icon and a tiny label:

- **Send wave:** the same as tapping the dial twice. It only shows between waves.
- **Pause** and **Speed:** speed cycles through 1×, 2× and 3×.
- **Conquest only:** the **hero cog** (portrait and level; tap it, then tap the map to send the hero there) and two
  **ability cogs**, Q and E.

### Bottom right: the hammer and the build wheel

- **Hammer:** a red round button. Tapping it fans the **build wheel** out in a quarter circle above and to its
  left.
- **Medallions:** one per thing you can build, each with a picture and its price. Sell is a stack of coins.
  - In Endless Mode: Wall, Archer Tower, Cannon Tower, Magic Spire, Catapult and Barracks (11).
  - In a Realm: the three guilds, the Bounty flag and Sell (31).
  - When there are too many for one arc on a phone, they go into two.
- **On a desktop** the wheel is always open, and the number keys pick from it.
- **On a phone** it folds away as soon as you pick something, to leave the map clear for placing.

### Placing things

Pick something in the wheel, then:

- **Phone:**
  - Tap the map. A see-through "ghost" of the building appears there, with its footprint and range, and a pair of
    round buttons above it: a red **✕** to cancel and a green **✓** to build (12).
  - Drag to move it, then tap ✓.
  - **Walls:** drag out a line, which gets a label such as "6 walls · 60g", then tap ✓ (13).
- **Desktop:** the ghost follows the mouse, and a click builds. For walls, drag a line and let go.

The rules are checked live: the ghost turns red where you can't build.

### The card: what you've selected

Tap a building (or, in a Realm, a hero, camp, flag or enemy) and a **card** opens.

- **On a phone** it's a sheet across the bottom of the screen (14, 33–36, 39). It covers the cogs and the hammer
  until you close it with ×.
- **On a desktop** it's a smaller panel in the bottom-right corner.

A building's card has:

- its portrait and name
- **stage pips** (towers and walls upgrade through five stages, each with a new look)
- a line of description
- health
- stat bars for damage, range and fire rate, with the next stage's numbers in green
- buttons: **Upgrade** (with price), **Repair** (when damaged) and **Sell**
- for walls, "Upgrade the whole line"

### News

- **Desktop:** the **Battle Chronicle** is a parchment panel on the right (16). It holds the last few events, each
  sealed in wax by how much it matters: gold good news, a grey quill for neutral, amber for bad, red for danger.
  Tapping an entry moves the camera there.
- **Phone, Endless Mode and Conquest:** events come as **toasts**, short parchment notes that appear and fade
  (shown in 21: "Tap the map to send Sir Aldric there…").
- **Phone, Realm:** a **herald ribbon** near the bottom always shows the latest news (30, 40, 41). Tapping it
  unrolls the chronicle as a sheet (38).

### Overlays on the map

- **Health bars** over damaged things.
- **Range rings** while placing a tower.
- **Edge arrows:** a red arrow at the screen's edge pointing to trouble out of sight, such as raiders or a hero in
  danger (40). Tapping it looks there.

## Conquest additions (20–22)

- **Minimap:** a small map at top left. Tapping it moves the camera there; in hero mode, it sends the hero there.
- **Hero cog and abilities:** described under the cogs above. Ordering the hero shows a toast explaining how (21).
- **The wave text** gets much longer: squad makeup, flags held, enemy Town Hall health.
- **On a phone** the bottom row (hero, Q, E, Send wave, Pause, Speed, hammer) is too long for the screen: it runs
  off the right edge (21).

## Realm (30–43)

A Realm starts as a walled keep in a clearing; the rest of the map is under **fog**, drawn as blank parchment with
an inked coastline-like edge (30). The map is revealed as heroes explore.

### Building

The wheel offers:

- **Three guilds:** the Warriors' Hall (men-at-arms, red), the Rangers' Lodge (rangers, green) and the Rogues' Den
  (rogues, violet).
- **Bounty:** a gold flag.
- **Sell**

### Heroes

- **Hiring:** each guild hires up to four heroes. Its card has a **Hire** button with the price and lists the
  guild's heroes (35).
- **The hero rail:** every hero shows on a column of round portraits down the left edge (32), each ringed in its
  guild's colour with its level. A tap opens that hero's card. With 9 heroes the rail already fills half a phone
  screen.
- **On the map:** each hero has a small **sign over its head** showing what it's doing: a sword to fight, a compass
  to explore, a house to go home, a purse to shop, and so on.
  - Sometimes they **bark** a line in a little scroll ("Problem? I am on my way!", 42), lettered in their guild's
    own hand.
  - The important barks also go into the chronicle.
- **The hero card (33):**
  - portrait, name, level and class
  - their **trait** on a coloured ribbon ("Curious: loves to explore")
  - a line about their habits
  - health, purse, gear, foes felled, tax paid and XP to the next level
  - a **Look** button that moves the camera to them

### Bounties

Bounties are the main way to steer heroes. With Bounty picked in the wheel, you tap:

- an **outlaw camp** or enemy to put a price on attacking it
- **open ground** to have it explored

A flag appears on the map as a painted pennant with its gold on a tab, and a coloured pip for each hero who has
taken it on. The **flag card** (34) shows:

- who is on it
- who **turned it down and why** ("too dangerous", "too far", "not worth it"), with a hint on what would change
  their minds
- buttons to add +25 or +100 gold, or take it down

### The wilds

- **Outlaw camps** are found in the fog. A camp's card is a **WANTED** poster (39) with its guards, its next raid,
  its loot and a Bounty button.
- **Raids:** camps send raiders against your buildings (40).

### Day and night

- **Dusk:** the herald warns where the night's army is gathering (41).
- **Night:** the screen darkens and the blue army attacks the Town Hall, as in Endless Mode (42).
- **Dawn:** a **dawn report** shows for a few seconds (43): the crown's reward, taxes paid, who rose in level, who
  fell, and camps burnt.

### The Smithy

The Smithy forges better gear for heroes to buy. It isn't in the wheel yet; shot 36 shows its card.

## How you control it

| On a phone | On a desktop | Does |
| --- | --- | --- |
| Tap the hammer, then a medallion | Number keys 1–6, 7–9, B | Pick something to build or a bounty |
| Tap the map, drag, ✓ / ✕ | Click | Place it |
| Drag (walls) | Drag | Plan a wall line |
| Tap a building, hero, camp or flag | Click | Open its card |
| One finger drag (not building) | Right or middle drag, WASD | Move the camera |
| Pinch | Mouse wheel | Zoom |
| Dial twice / Send wave cog | Space | Send the next wave now |
| Cogs | P / F | Pause / speed |
| ✕ on the card | Esc or right click | Cancel or close |

## The look

- **Materials:**
  - dark wood
  - bronze and gold trim
  - aged parchment for every panel, card and dialog
  - dark iron on the loading screen
  - red wax and leather for primary buttons
  - It should feel like a ruler's desk.
- **Type:**
  - Cinzel and Cinzel Decorative for titles
  - IM Fell English for parchment text
  - the system sans-serif for small numbers
  - Heroes' barks are lettered by guild: blackletter for men-at-arms, italic for rangers, a scrawl for rogues.
- **Colours:**

  | Use | Colour |
  | --- | --- |
  | Parchment | #F2E4C4 |
  | Ink | #3A2717 |
  | Wood | #5E3C22 |
  | Bronze | #8A6A3A |
  | Gold | #C9962E |
  | Good | #4F8F3A |
  | Warning | #C47A1C |
  | Danger | #A83224 |
  | Men-at-arms | #A8301E |
  | Rangers | #4F7A3A |
  | Rogues | #4B3F63 |
  | The enemy | blue #3D5EA6 |

- **Art you can use in a redesign:** painted hero portraits, interface icons (bottom-bar buttons for Build, Bounty,
  Spells, Heroes and Realm; signs over heads; bounty pennants; wax seals; gold, heart, day dial and bell), spell
  icons, the crest, a Realm menu background, dawn and dusk banners, a parchment texture and the app icon. They're in
  the "Hold the Hall – Gemini" folder and match these screens' style.
- **Style references:** `art-style.jpg`, `ui-style.jpg`, `ui-hud-phone.jpg` and `ui-menu.jpg` in the Reference
  images folder.

## How it's built (what a redesign can and can't change easily)

- **Two layers:** the map is a 3D canvas, and every panel, button and card is ordinary HTML and CSS on top. Anything
  you can draw as a web page can be built.
- **Read-only interface:** the interface only shows the game's state and sends commands (build, upgrade, recruit,
  place a bounty). Moving things around the screen never changes the rules.
- **Two layouts:** phone and desktop differ at a width of 900 points. Below it, the build wheel folds away, cards
  become bottom sheets, and news becomes toasts or the herald ribbon.
- **Placement:** a placement's ✓ and ✕ float on the map next to the thing being placed, and the selected card can
  only be closed with its ×.

## What isn't working

Seen in the screenshots, worst first:

1. **The phone's top bar is hard to read.** The wave text is tiny white type straight on the map (10, 20, 30). The
   time to nightfall, the next wave and its direction are three lines of 9-point text.
2. **Too many things compete for the corners.** Six cogs and the hammer don't fit across a phone in Conquest (21).
   Settings and Help sit under the dial, so the top right has five things in it.
3. **The build wheel covers the middle of the map.** It's a fan of medallions spreading over the very area you're
   about to build on (11, 31). On a phone its lowest medallion lands on the cogs and the herald ribbon. Its order
   doesn't group things, so walls, towers and guilds are mixed together.
4. **The card covers half a phone and hides the controls.** You can't pause, build or see the hero rail while it's
   open (33–36, 39), and there's no way to swipe it away.
5. **The hero rail doesn't scale.** It's already a full column at 9 heroes, with nothing to sort or filter by guild,
   health or what they're doing.
6. **News is in three different places** depending on mode and screen size: chronicle, toasts or herald. Toasts
   vanish before you read them. The dawn report covers the minimap and top-right buttons (43).
7. **There's no clear "what should I do next".** A Realm opens on a fogged map with one toast. Nothing points at the
   first guild to build or explains bounties until you open their cards, and picking Bounty changes nothing on
   screen (37): no hint says where to tap or what it costs.
8. **The signs over heads and the cogs' labels are too small** to read on a phone, and the signs still mix painted
   icons with emoji.
9. **Desktop wastes space:** small cards and buttons on a big screen, with the chronicle as a narrow column.

## Where we want to go (the brief)

Redesign the battle screen for a **phone held upright first**, then show how it scales up to a desktop. Keep the
game's look (parchment, bronze, wood, wax and ink), but make it calm, readable and easy to use with one thumb.
Realm is the most important mode; Endless Mode and Conquest should fit the same system.

The plan so far, which you're free to improve on:

- **Three bands:** read at the top, a clear map in the middle, act at the bottom.
  - **Top bar (about 56 points):** gold and income, a day dial with the time to nightfall, the Town Hall's health,
    an alert bell with a count, and pause/speed. Settings and help move into a menu.
  - **One line under it for the herald:** the latest news, which a tap unrolls into the chronicle.
  - **Five buttons along the bottom**, each with an icon and a word, about 64 points tall: **Build, Bounty, Spells,
    Heroes, Realm**. They replace the hammer, wheel, cogs and rail.
  - **Above them, one strip for whatever is open:** the build tray (cards in a row you can swipe), a bounty's amount
    chips with "2 heroes would take this", a spell's target, or the hero strip.
- **Cards become sheets:** a half-height sheet you can swipe up for more and down to close, which leaves the bottom
  buttons visible.
- **The ✓ / ✕ for placing:** these move into the strip, so they're always in the same place.
- **Readability:** body text at least 13 points, and buttons at least 44 points.

### Please make

Mockups as images, in the house style, with the IDs below as file names.

**Phone, 9:19.5 portrait, Realm unless it says otherwise:**

- **rd-01-battle-screen:** the main battle screen by day, with heroes, a flag and a camp in view.
- **rd-02-build-open:** the Build tray open, with a building being placed and its ✓ / ✕.
- **rd-03-bounty-open:** placing a bounty: amount chips and the "who would take this" preview.
- **rd-04-hero-sheet:** a hero's sheet, half-height.
- **rd-05-heroes-list:** all heroes, sortable, perhaps grouped by guild.
- **rd-06-chronicle:** the chronicle unrolled from the herald line.
- **rd-07-night:** a night attack, with the alert and the town under siege.
- **rd-08-dawn-report:** the dawn report done properly.
- **rd-09-first-minute:** a new player's first moment, with the herald pointing at the first thing to build.
- **rd-10-endless:** Endless Mode in the same system.
- **rd-11-conquest:** Conquest in the same system, with the hero and abilities.

**Desktop, 16:10:**

- **rd-12-desktop-realm:** the main Realm screen.
- **rd-13-desktop-card:** the same screen with a building's card open.

**Also useful:**

- **rd-14-components:** a sheet of the parts on their own: top bar, bottom buttons, tray card, sheet, toast and
  herald line, chips, ✓ / ✕, and the sign over a hero's head.

Use the painted art in "Hold the Hall – Gemini" wherever it fits, and show real-looking numbers and names, as in the
screenshots. Don't change the battlefield art itself: only the interface over it.
