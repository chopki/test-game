import { BUILDINGS, ENEMIES, REALM, TIMING, TROOPS } from '../sim/config.js';
import { intentOf } from '../sim/realm/heroes.js';
import { squadFor } from '../sim/conquest.js';
import { summarizeWave } from '../sim/WaveManager.js';
import { frameToDataURL } from '../render/spriteBaker.js';
import { spriteKeys } from '../render/spriteCatalog.js';
import { GOAL_ICONS, HUD_ART, ICONS, SPELL_ART, heroPortrait } from './gameArt.js';
import { onPress } from './press.js';

/**
 * The interface in play, in every mode, after Gemini's "Option 2" mobile redesign (Drive: Game → Mobile UI Redesign – Assets & Plan):
 * three bands, read at the top, a clear map in the middle, act at the bottom. It takes the place of the corners, the
 * build wheel, the cogs and the hero rail in a Realm (Endless Mode and Conquest keep them), on phones and desktops
 * alike (a desktop centres the bottom band and keeps the chronicle and minimap on screen).
 *
 *  - The top bar, dark oak: the Town Hall's crest and health; the day dial, half a disc, whose hand sweeps the sun's side
 *    by day and the moon's by night, with the time to nightfall under it and where the wave comes from under that; the
 *    treasury and its income; speed and pause below its right end.
 *  - The herald line over the bottom band (the latest news; a tap unrolls the chronicle) and a bell counting trouble
 *    out of sight (a tap looks at it).
 *  - The dock: Build, Bounty, Spells, Heroes and Realm. Each opens a tray above it: build cards (with ✓ / ✕ for a
 *    placement on touch), the bounty's coins and who would take it on, the heroes by urgency (filtered by guild), the
 *    spells to come, and the realm's ledger (minimap on phones, speed, night now, chronicle, settings, help).
 *  - Cards (HUD's #info) become a sheet over the dock: drag its handle up for more, down to put it away.
 *
 * Like the rest of the HUD it only reads the world; commands go through World and BuildController.
 */

const $ = (id) => document.getElementById(id);
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SIDE_NAMES = { north: 'North', east: 'East', south: 'South', west: 'West' };
const joinSides = (sides) => sides.map((s) => SIDE_NAMES[s]).join(' & ');
const clock = (s) => {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** The dock's five plates in each mode: a Realm's, and those of Endless Mode and Conquest. */
const DOCK = {
  realm: [
    { key: 'build', label: 'Build', icon: ICONS['ui-btn-build'] },
    { key: 'bounty', label: 'Bounty', icon: ICONS['ui-btn-bounty'] },
    { key: 'spells', label: 'Spells', icon: ICONS['ui-btn-spells'] },
    { key: 'heroes', label: 'Heroes', icon: ICONS['ui-btn-heroes'] },
    { key: 'realm', label: 'Realm', icon: ICONS['ui-btn-realm'] },
  ],
  battle: [
    { key: 'build', label: 'Build', icon: ICONS['ui-btn-build'] },
    { key: 'sell', label: 'Sell', icon: ICONS['ui-btn-sell'] },
    { key: 'wave', label: 'Wave', icon: ICONS['ui-btn-wave'] },
    { key: 'news', label: 'News', icon: ICONS['ui-btn-spells'] },
    { key: 'hall', label: 'Hall', icon: ICONS['ui-btn-realm'] },
  ],
};
/** The build tray's folders: what keeps the realm, then what defends it (only what the mode offers is shown). */
const GROUPS = {
  realm: [
    { key: 'guilds', label: 'Guilds & Economy', types: ['warriorsHall', 'rangersLodge', 'roguesDen', 'smithy', 'barracks'] },
    { key: 'defences', label: 'Walls & Defences', types: ['wall', 'archerTower', 'cannonTower', 'magicSpire', 'catapult', 'flagFort'] },
  ],
  battle: [
    { key: 'towers', label: 'Towers', types: ['archerTower', 'cannonTower', 'magicSpire', 'catapult'] },
    { key: 'walls', label: 'Walls & Troops', types: ['wall', 'barracks', 'flagFort'] },
  ],
};
/** Each building's badge on its card. */
const CATEGORY = {
  warriorsHall: 'melee',
  barracks: 'melee',
  rangersLodge: 'ranged',
  archerTower: 'ranged',
  catapult: 'ranged',
  roguesDen: 'stealth',
  smithy: 'economy',
  wall: 'defence',
  cannonTower: 'defence',
  magicSpire: 'defence',
  flagFort: 'defence',
};
const FILTERS = [
  { cls: '', label: 'All heroes', icon: 'ui-filter-all' },
  { cls: 'manAtArms', icon: 'ui-filter-warriors' },
  { cls: 'ranger', icon: 'ui-filter-rangers' },
  { cls: 'rogue', icon: 'ui-filter-rogues' },
];
/** Which heroes come first in the strip: those in trouble, then those fighting, then the rest. */
const URGENCY = { flee: 0, fight: 2, defend: 2, bounty: 3, raid: 3, explore: 4, roam: 4, patrol: 4, shop: 5, home: 5, rest: 5 };
/** How to change a hero's mind (see RealmPanel's HINTS). */
const SWAY = { 'too dangerous': 'raise the gold', 'not worth it': 'raise the gold', 'too far': 'flag nearer their guild' };
const COARSE = window.matchMedia?.('(pointer: coarse)');
const PREVIEW_EVERY = 300; // ms between bounty previews while the target stays the same
const DIAL_SWEEP = 64; // degrees the day dial's hand leans either side of upright
const SWIPE = 56; // px a sheet's handle is dragged to put it away (down) or open it out (up)

export class RealmHud {
  constructor(game, hud) {
    this.game = game;
    this.hud = hud;
    this.tray = null; // which tray is open: a DOCK key, or null
    this.group = '';
    this.filter = '';
    this._last = {};
    this._portraits = {};
    this._income = []; // treasury income in the last minute: [{ t, gold }]
    this._preview = null;
    this._troubleAt = 0;
    const root = $('hud');

    // ---- the top bar
    this.bar = document.createElement('header');
    this.bar.className = 'realm-bar';
    this.bar.hidden = true;
    this.bar.innerHTML = `
      <span class="rb-planks" aria-hidden="true"></span>
      <div class="rb-hall" id="rb-hall" role="img" aria-label="Town Hall health">
        <img class="rb-crest" src="${HUD_ART['ui-top-crest-shield']}" alt="" draggable="false" />
        <span class="rb-plate"><img class="rb-heart" src="${ICONS['res-heart']}" alt="" draggable="false" /><span id="rb-hp-text" class="rb-num"></span></span>
      </div>
      <button class="rb-dial" id="rb-dial" type="button" aria-label="Send the next wave early">
        <img class="rb-dial-face" src="${HUD_ART['ui-top-day-dial']}" alt="" draggable="false" />
        <img class="rb-dial-hand" id="rb-dial-hand" src="${HUD_ART['ui-top-dial-hand']}" alt="" draggable="false" />
      </button>
      <div class="rb-wave" id="rb-wave" role="status">
        <span id="rb-phase" class="rb-day"></span>
        <span class="rb-source"><img class="rb-wedge" id="rb-wedge" src="${HUD_ART['ui-top-wave-wedge']}" alt="" draggable="false" /><span id="rb-from"></span></span>
      </div>
      <div class="rb-gold rb-plate" title="Treasury: gold, and what came in over the last minute">
        <img class="rb-coin" src="${ICONS['res-gold']}" alt="" draggable="false" />
        <b class="rb-num"><span id="rb-gold">0</span>g</b><small id="rb-income"></small>
      </div>
      <div class="rb-menu">
        <button id="settings-btn" class="round-btn" type="button" title="Settings" aria-label="Settings"></button>
        <button id="help-btn" class="round-btn" type="button" title="Help (H)" aria-label="Help"></button>
        <span id="fps" class="fps" hidden></span>
      </div>
      <div class="rb-time">
        <button class="rb-speed" id="rb-speed" type="button" title="Game speed (F)" aria-label="Game speed">1×</button>
        <button class="rb-pause" id="rb-pause" type="button" title="Pause (P)" aria-label="Pause"><img id="rb-pause-img" src="${HUD_ART['ui-btn-pause']}" alt="" draggable="false" /></button>
      </div>`;
    root.appendChild(this.bar);
    onPress($('rb-dial'), () => hud.requestEarlyWave());
    onPress($('rb-pause'), () => game.togglePause());
    onPress($('rb-speed'), () => game.cycleSpeed());

    // ---- the bottom band: herald line and bell, the tray, the dock
    this.bottom = document.createElement('div');
    this.bottom.className = 'realm-bottom';
    this.bottom.hidden = true;
    this.bottom.innerHTML = `
      <!-- Conquest: your champion (tap, then tap the map to send them) and their two abilities, just over the bands. -->
      <div class="champion" id="champion" hidden>
        <button id="hero-btn" class="cog hero-cog" type="button" title="Your hero: tap, then tap the map to send them there, or an enemy to attack it (G)" aria-label="Hero">
          <span class="cog-icon hero-face"><img id="hero-portrait" alt="" draggable="false" /></span><span class="hero-level" id="hero-level">1</span><span class="cog-label" id="hero-label">Hero</span>
        </button>
        <button id="ability-0" class="cog ability" type="button" aria-label="Hero ability (Q)"><span class="cog-icon">Q</span><span class="cog-label" id="ability-0-label"></span></button>
        <button id="ability-1" class="cog ability" type="button" aria-label="Hero ability (E)"><span class="cog-icon">E</span><span class="cog-label" id="ability-1-label"></span></button>
      </div>
      <div class="herald-row">
        <button class="rb-bell" id="rb-bell" type="button" hidden aria-label="Trouble out of sight: look there"><img src="${ICONS['res-bell']}" alt="" draggable="false" /><b id="rb-bell-count"></b></button>
      </div>
      <section class="realm-tray" id="realm-tray" hidden aria-live="polite">
        <span class="tray-handle" aria-hidden="true"></span>
        <div class="tray-layout">
          <div class="tray-aside" id="tray-aside"></div>
          <div class="tray-body" id="tray-body"></div>
          <div class="tray-confirm" id="tray-confirm"></div>
        </div>
      </section>
      <nav class="realm-dock" id="realm-dock" aria-label="Commands"></nav>`;
    root.appendChild(this.bottom);
    // The herald (made by the HUD) heads the bottom band.
    this.bottom.querySelector('.herald-row').prepend(hud.el.herald);
    onPress($('rb-bell'), () => this._lookAtTrouble());
    this.trayEl = $('realm-tray');
    this.body = $('tray-body');
    onPress(this.body, (e) => this._act(e.target.closest?.('[data-act]')));
    // A drag down on the tray's handle puts it away.
    this._swipe(this.trayEl.querySelector('.tray-handle'), (dy) => dy > SWIPE && this.closeTray());

    // ---- cards as sheets: a handle to drag (HUD puts a .sheet-handle at the top of each card)
    const info = hud.el.info;
    info.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('.sheet-handle')) return;
      this._sheetDrag = { id: e.pointerId, y: e.clientY };
      info.setPointerCapture(e.pointerId);
      info.classList.add('dragging');
    });
    info.addEventListener('pointermove', (e) => {
      const d = this._sheetDrag;
      if (!d || d.id !== e.pointerId) return;
      info.style.translate = `0 ${Math.max(0, e.clientY - d.y)}px`;
    });
    const drop = (e) => {
      const d = this._sheetDrag;
      if (!d || d.id !== e.pointerId) return;
      this._sheetDrag = null;
      info.classList.remove('dragging');
      info.style.translate = '';
      const dy = e.clientY - d.y;
      if (e.type === 'pointercancel') return;
      if (dy > SWIPE) this._closeSheet();
      else if (dy < -SWIPE / 2) info.classList.add('expanded');
      else if (Math.abs(dy) < 8) info.classList.toggle('expanded'); // a tap on the handle
    };
    info.addEventListener('pointerup', drop);
    info.addEventListener('pointercancel', drop);

    window.addEventListener('resize', () => this._placeMinimap());
  }

  attach(world) {
    this.world = world;
    this.mode = world.realm ? 'realm' : 'battle';
    this.bar.hidden = this.bottom.hidden = false;
    document.body.classList.add('bands');
    this.tray = null;
    this.group = GROUPS[this.mode][0].key;
    this.filter = '';
    this._last = {};
    this._income = [];
    this._preview = null;
    this._bountyEver = false;
    this._mostFoes = 1;
    this._layDock();
    $('champion').hidden = world.mode !== 'conquest';
    $('rb-dial').title = world.realm ? 'Bring on the night early (tap twice)' : 'Send the next wave early (tap twice)';
    $('rb-dial').setAttribute('aria-label', world.realm ? 'Bring on the night early' : 'Send the next wave early');
    $('tray-confirm').appendChild(this.hud.el.confirm); // the ✓ / ✕ for a placement
    this._placeMinimap();
    // Fetch the trays' pictures now, so a tray opened for the first time isn't drawn without them.
    if (!this._preloaded) {
      this._preloaded = [HUD_ART, ICONS, SPELL_ART].flatMap(Object.values).map((url) => Object.assign(new Image(), { src: url }));
    }
    world.events.on('goldChanged', ({ delta, reason }) => {
      if (delta > 0 && reason !== 'refund') this._income.push({ t: world.time, gold: delta });
    });
    world.events.on('bountyPlaced', () => (this._bountyEver = true));
  }

  /** The dock's plates for this mode. */
  _layDock() {
    const dock = $('realm-dock');
    if (dock.dataset.mode === this.mode) return;
    dock.dataset.mode = this.mode;
    dock.innerHTML = DOCK[this.mode]
      .map(
        (d) => `<button class="dock-slot" type="button" id="dock-${d.key}" data-tray="${d.key}" aria-label="${d.label}" aria-expanded="false">
          <span class="dock-frame"><img src="${d.icon}" alt="" draggable="false" /></span><span class="dock-label">${d.label}</span>
        </button>`,
      )
      .join('');
    for (const b of dock.querySelectorAll('.dock-slot')) onPress(b, () => this.toggleTray(b.dataset.tray));
  }

  // ---------------------------------------------------------------- trays

  /** Open the tray `key` (or put it away if it's open); a card that's open is put away. */
  toggleTray(key) {
    const build = this.game.build;
    const carded = build.selectedId !== null || build.realmPick;
    if (carded) this._closeSheet();
    const open = carded || this.tray !== key;
    if (build.mode && build.mode !== 'hero') build.setMode(null);
    this.tray = open ? key : null;
    if (open && (key === 'bounty' || key === 'sell')) build.setMode(key);
    this._last.tray = null;
    this._placeMinimap();
  }

  closeTray() {
    if (!this.tray) return;
    if (this.game.build.mode && this.game.build.mode !== 'hero') this.game.build.setMode(null);
    this.tray = null;
    this._last.tray = null;
    this._placeMinimap();
  }

  /** The build mode changed (keys, a placement done): the tray follows it. */
  sync() {
    const m = this.game.build.mode;
    if (m === 'bounty') this.tray = 'bounty';
    else if (m === 'sell' && this.mode === 'battle') this.tray = 'sell';
    else if (m === 'sell' || BUILDINGS[m]) {
      this.tray = 'build';
      const g = GROUPS[this.mode].find((x) => x.types.includes(m));
      if (g) this.group = g.key;
    } else if (this.tray === 'bounty' || this.tray === 'sell') this.tray = null; // (the flag's up: its card shows next)
    this._last.tray = null;
  }

  _closeSheet() {
    this.game.build.select(null);
    this.hud.el.info.classList.remove('expanded');
  }

  /** A press on something in the tray with a data-act. */
  _act(el) {
    if (!el || el.disabled) return;
    const { game } = this;
    const build = game.build;
    const w = this.world;
    switch (el.dataset.act) {
      case 'group':
        this.group = el.dataset.group;
        if (build.mode && build.mode !== 'bounty') build.setMode(null);
        break;
      case 'build': {
        const type = el.dataset.type;
        build.setMode(build.mode === type ? null : type);
        break;
      }
      case 'stake':
        build.bountyGold = Number(el.dataset.gold);
        break;
      case 'filter':
        this.filter = el.dataset.cls;
        break;
      case 'hero': {
        const h = w.realm.heroes.find((x) => x.id === Number(el.dataset.id));
        if (!h?.alive) break;
        this.lookAt(h.x, h.z);
        build.pick({ kind: 'hero', unit: h });
        break;
      }
      case 'speed':
        game.cycleSpeed();
        break;
      case 'night':
        this.hud.requestEarlyWave();
        break;
      case 'chronicle':
        this.hud.toggleChronicle(true);
        break;
      case 'hall':
        this.lookAt(w.townHall.cx, w.townHall.cz);
        build.select(w.townHall.id);
        break;
      case 'jump':
        this.hud.lookAt(Number(el.dataset.x), Number(el.dataset.z));
        break;
      default:
        return;
    }
    this._last.tray = null;
  }

  /** Call `done(dy)` when a drag that started on `el` ends (dy: how far down it went, in px). */
  _swipe(el, done) {
    let from = null;
    el.addEventListener('pointerdown', (e) => {
      from = { id: e.pointerId, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointerup', (e) => {
      if (from?.id === e.pointerId) done(e.clientY - from.y);
      from = null;
    });
    el.addEventListener('pointercancel', () => (from = null));
  }

  /** Whether to show the touch way of placing (✓ / ✕, "tap"): the last press on the map, else a phone's screen. */
  _touch() {
    const b = this.game.build;
    return b._usingTouch || (!b.pointer && Boolean(COARSE?.matches));
  }

  // ---------------------------------------------------------------- per frame

  update() {
    const w = this.world;
    if (!w) return;
    this._updateBar(w);
    this._updateDock(w);
    this._updateTray(w);
    this._updateBell(w);
  }

  _set(id, value, prop = 'textContent') {
    if (this._last[id] === value) return;
    this._last[id] = value;
    $(id)[prop] = value;
  }

  _updateBar(w) {
    const hall = w.townHall;
    const ratio = Math.max(0, hall.hp / hall.maxHp);
    if (this._last.hp !== ratio) {
      this._last.hp = ratio;
      $('rb-hall').classList.toggle('low', ratio < 0.3);
      $('rb-hall').setAttribute('aria-label', `Town Hall health: ${Math.ceil(hall.hp)} of ${hall.maxHp}`);
    }
    this._set('rb-hp-text', `${Math.ceil(ratio * 100)}%`);
    this._set('rb-gold', String(Math.floor(w.economy.gold)));
    // What came into the treasury in the last minute (taxes, the crown's reward at dawn, sales).
    while (this._income.length && this._income[0].t < w.time - 60) this._income.shift();
    const income = Math.round(this._income.reduce((s, x) => s + x.gold, 0)); // (Conquest's gold trickles in by fractions)
    this._set('rb-income', income > 0 ? `(+${income}/min)` : '');

    // The dial, half a disc: by day the hand sweeps the sun's side (the left, up to the top); by night, the moon's.
    let angle;
    let phase;
    let from = '';
    let sides = null;
    const confirming = w.phase === 'build' && performance.now() < this.hud._waveConfirmUntil;
    const conquest = w.mode === 'conquest';
    const [day, night] = w.realm ? ['Day', 'Night'] : ['Wave', 'Wave'];
    const news = conquest ? `Flags ${w.flags.filter((f) => f.owner === 'red').length}/${w.flags.length} · Foe ${Math.ceil((100 * w.enemyHall.hp) / w.enemyHall.maxHp)}%` : '';
    if (w.phase === 'build') {
      const first = w.waves.wave === 0;
      const total = w.realm ? (first ? REALM.firstDay : REALM.day) : first ? TIMING.firstBuildPhase : TIMING.buildPhase;
      angle = -DIAL_SWEEP + DIAL_SWEEP * Math.min(1, Math.max(0, 1 - w.phaseTimer / total));
      sides = conquest ? null : w.waves.next.sides;
      phase = confirming ? `Tap again: ${w.realm ? 'night' : 'send'}` : `${day} ${w.waves.wave + 1} · ${clock(w.phaseTimer)}`;
      from = confirming ? (w.realm ? 'Call the night now?' : 'Send the wave now?') : conquest ? news : `Wave from ${joinSides(sides)}`;
      this._mostFoes = 1;
    } else if (w.phase === 'wave') {
      const left = this._foes(w).length;
      this._mostFoes = Math.max(this._mostFoes, left);
      angle = DIAL_SWEEP * Math.min(1, Math.max(0, 1 - left / this._mostFoes));
      sides = conquest ? null : (w.waves.current?.sides ?? null);
      phase = `${night} ${w.waves.wave} · ${left} left`;
      from = conquest ? news : sides ? `Wave from ${joinSides(sides)}` : '';
    } else {
      angle = 0;
      phase = w.won ? 'Victory!' : 'The Hall has fallen';
    }
    if (this.game.paused && !confirming) phase = 'Paused';
    const turn = `rotate(${angle.toFixed(1)}deg)`;
    if (this._last.turn !== turn) {
      this._last.turn = turn;
      $('rb-dial-hand').style.transform = turn;
    }
    this._set('rb-phase', phase);
    this._set('rb-from', from);
    const mood = confirming ? 'confirm' : w.phase === 'wave' ? 'night' : w.phase === 'build' && w.phaseTimer <= (w.realm ? REALM.dusk : 10) ? 'dusk' : 'day';
    if (this._last.mood !== mood) {
      this._last.mood = mood;
      $('rb-wave').className = `rb-wave ${mood}`;
      $('rb-dial').className = `rb-dial ${mood}`;
    }
    $('rb-dial').disabled = w.phase !== 'build';
    // The wedge points (on screen) to where the army comes from.
    const dir = sides ? this._screenAngle(w, sides[0]) : null;
    const wedge = dir === null ? '' : `rotate(${Math.round(dir)}deg)`;
    if (this._last.wedge !== wedge) {
      this._last.wedge = wedge;
      $('rb-wedge').hidden = !wedge;
      $('rb-wedge').style.transform = wedge;
    }
  }

  /** The types of the foes still to be beaten this wave: those on the map, and those yet to come on. */
  _foes(w) {
    if (w.mode === 'conquest') return w.troops.filter((t) => t.alive && t.team === 'blue').map((t) => t.type);
    return [...w.enemies, ...w.waves.queue].map((e) => e.type);
  }

  /** Which way, on screen (degrees, 0 = right, clockwise), the map edge `side` lies from the Town Hall. */
  _screenAngle(w, side) {
    const r = this.game.renderer;
    const { width, height } = w.grid;
    const edge = { north: [width / 2, 0], south: [width / 2, height], west: [0, height / 2], east: [width, height / 2] }[side];
    const a = r.toScreen(w.townHall.cx, 0, w.townHall.cz);
    const b = edge && r.toScreen(edge[0], 0, edge[1]);
    if (!a || !b) return null;
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  }

  _updateDock(w) {
    const r = w.realm;
    const carded = document.body.classList.contains('has-selection');
    const guilds = !r || [...w.buildings.values()].some((b) => b.team === 'red' && b.def.guild);
    // First steps: the herald's first word points at Build; once there are heroes, at Bounty.
    const nudge = carded || this.tray ? null : !guilds ? 'build' : r?.heroes.length && !this._bountyEver && !r.bounties.length ? 'bounty' : null;
    const key = [this.tray, carded, nudge, this.game.build.mode === 'bounty'].join('|');
    if (this._last.dock === key) return;
    this._last.dock = key;
    for (const b of this.bottom.querySelectorAll('.dock-slot')) {
      const open = !carded && this.tray === b.dataset.tray;
      b.classList.toggle('active', open || (b.dataset.tray === 'bounty' && this.game.build.mode === 'bounty'));
      b.classList.toggle('nudge', nudge === b.dataset.tray);
      b.setAttribute('aria-expanded', String(open));
    }
    document.body.classList.toggle('tray-open', Boolean(this.tray));
    this.trayEl.dataset.tray = this.tray ?? '';
  }

  // ---------------------------------------------------------------- the trays' contents

  _updateTray(w) {
    this.trayEl.hidden = !this.tray;
    if (!this.tray || document.body.classList.contains('has-selection')) return;
    const view = { build: () => this._buildTray(w), bounty: () => this._bountyTray(w), spells: () => this._spellsTray(), heroes: () => this._heroesTray(w), realm: () => this._realmTray(w), sell: () => this._sellTray(), wave: () => this._waveTray(w), news: () => this._newsTray(), hall: () => this._hallTray(w) }[this.tray]();
    const key = `${this.tray}#${view.key}`;
    if (this._last.tray === key) return;
    this._last.tray = key;
    this.body.innerHTML = view.html;
  }

  _buildTray(w) {
    const build = this.game.build;
    const gold = w.economy.gold;
    const groups = GROUPS[this.mode].map((g) => ({ ...g, types: g.types.filter((t) => w.offers(t)) })).filter((g) => g.types.length);
    if (!groups.some((g) => g.key === this.group)) this.group = groups[0]?.key;
    const group = groups.find((g) => g.key === this.group) ?? { types: [] };
    const touch = this._touch();
    const pending = touch && build.pendingInfo();
    const m = build.mode;
    const def = BUILDINGS[m];
    const hint = !m
      ? 'Pick what to build.'
      : m === 'sell'
        ? 'Tap a building to sell it for part of its cost.'
        : !touch
          ? `${def.description} Click the map to build it; right-click to stop.`
          : pending
            ? 'Drag it to move it, then ✓ to build.'
            : `${def.description} Tap the map where it should stand.`;
    const key = [m, this.group, groups.map((g) => g.key).join(','), group.types.map((t) => BUILDINGS[t].cost <= gold).join(''), hint].join('|');
    const card = (type) => {
      const d = BUILDINGS[type];
      const art = this.hud._stageIcon(type, 1); // (its baked portrait, so a card shows the building as it stands)
      const cat = CATEGORY[type];
      return `<button type="button" class="tray-card${m === type ? ' active' : ''}${d.cost > gold ? ' poor' : ''}" data-act="build" data-type="${type}" aria-pressed="${m === type}" aria-label="${esc(d.name)}, ${d.cost} gold" title="${esc(d.name)}: ${esc(d.description)}">
        ${cat ? `<img class="card-cat" src="${HUD_ART[`ui-cat-${cat}`]}" alt="" draggable="false" />` : ''}
        ${d.hotkey ? `<span class="card-key">${d.hotkey}</span>` : ''}
        <img class="card-pic" src="${art}" alt="" draggable="false" />
        <span class="card-name">${esc(d.name)}</span>
        <span class="card-cost"><i class="coin"></i>${d.cost}g</span>
      </button>`;
    };
    const sell = `<button type="button" class="tray-card sell${m === 'sell' ? ' active' : ''}" data-act="build" data-type="sell" aria-pressed="${m === 'sell'}" aria-label="Sell" title="Sell a building for part of its cost">
        <span class="card-key">X</span>
        <img class="card-pic" src="${this.hud.icons.sell}" alt="" draggable="false" />
        <span class="card-name">Sell</span>
        <span class="card-cost">part back</span>
      </button>`;
    const html = `
      <div class="tray-tabs" role="tablist">${groups.map((g) => `<button type="button" role="tab" class="tray-tab${g.key === this.group ? ' active' : ''}" data-act="group" data-group="${g.key}" aria-selected="${g.key === this.group}">${g.label}</button>`).join('')}</div>
      <div class="tray-cards">${group.types.map(card).join('')}${w.realm ? sell : ''}</div>
      <p class="tray-hint${!m || pending ? ' quiet' : ''}">${esc(hint)}</p>`;
    return { key, html };
  }

  _bountyTray(w) {
    const build = this.game.build;
    const r = w.realm;
    const gold = w.economy.gold;
    const stake = build.bountyGold;
    const target = build.bountyTarget();
    let preview = '';
    let previewKey = '';
    const alive = r.heroes.filter((h) => h.alive);
    if (!alive.length) {
      preview = '<p class="bounty-none">No heroes yet: build a guild and hire one, and they will answer your bounties.</p>';
    } else if (!target) {
      preview = `<p class="bounty-none">${this._touch() ? 'Tap' : 'Point at'} an outlaw camp or foe to have it attacked, or open ground to have it explored.</p>`;
    } else if (target.flag) {
      preview = `<p class="bounty-none">A flag is already there: ${this._touch() ? 'tap' : 'click'} it to add ${REALM.bounty.step} gold.</p>`;
      previewKey = `flag${target.flag.id}`;
    } else {
      const s = target.spec;
      const tkey = `${s.kind}:${s.lair ?? s.unit?.id ?? `${target.tile.x},${target.tile.z}`}:${stake}`;
      const now = performance.now();
      if (!this._preview || this._preview.tkey !== tkey || now - this._preview.at > PREVIEW_EVERY) {
        this._preview = { tkey, at: now, ...w.previewBounty(s, stake) };
      }
      const { takers, refusals } = this._preview;
      const byWhy = new Map();
      for (const { hero, why } of refusals) byWhy.set(why, [...(byWhy.get(why) ?? []), hero.name]);
      const what = s.kind === 'explore' ? 'Explore this spot' : `Attack ${target.what}`;
      const nobody = !takers.length && byWhy.size ? [...byWhy.keys()].map((why) => SWAY[why]).filter(Boolean)[0] : null;
      preview = `
        <p class="bounty-what"><b>${esc(what)}</b> for <i class="coin"></i>${stake}</p>
        <p class="bounty-takers">
          <span class="tally yes"><img src="${HUD_ART['ui-badge-accept']}" alt="" /><b>${takers.length}</b> would go${takers.length ? `: ${esc(takers.map((h) => h.name).join(', '))}` : ''}</span>
          ${byWhy.size ? `<span class="tally no"><img src="${HUD_ART['ui-badge-decline']}" alt="" /><b>${refusals.length}</b> won't: ${[...byWhy].map(([why, who]) => `${esc(why)} (${esc(who.join(', '))})`).join('; ')}</span>` : ''}
        </p>
        ${nobody ? `<p class="bounty-sway">To tempt them: ${esc(nobody)}.</p>` : ''}`;
      previewKey = `${tkey}|${takers.map((h) => h.id).join(',')}|${refusals.map((x) => `${x.hero.id}${x.why}`).join(',')}`;
    }
    const stakes = REALM.bounty.stakes
      .map(
        (g) => `<button type="button" class="stake${g === stake ? ' active' : ''}${g > gold ? ' poor' : ''}" data-act="stake" data-gold="${g}" aria-pressed="${g === stake}" aria-label="Put up ${g} gold" ${g > gold ? 'title="Not enough gold"' : ''}><span>${g}</span></button>`,
      )
      .join('');
    const key = [stake, REALM.bounty.stakes.map((g) => g <= gold).join(''), alive.length, this._touch(), previewKey].join('|');
    const html = `
      <div class="tray-title"><h4>Post a bounty</h4><span>Heroes go where the gold is</span></div>
      <div class="stakes" role="group" aria-label="Gold to put up">${stakes}</div>
      <div class="bounty-preview">${preview}</div>`;
    return { key, html };
  }

  _heroesTray(w) {
    const r = w.realm;
    const alive = r.heroes.filter((h) => h.alive);
    const shown = alive
      .filter((h) => !this.filter || h.cls === this.filter)
      .map((h) => ({ h, u: h.inside > 0 ? 6 : h.goal?.kind === 'flee' ? 0 : h.hp / h.maxHp < 0.4 ? 1 : URGENCY[h.goal?.kind] ?? 5 }))
      .sort((a, b) => a.u - b.u || a.h.id - b.h.id)
      .map(({ h }) => h);
    const counts = Object.fromEntries(FILTERS.map((f) => [f.cls, f.cls ? alive.filter((h) => h.cls === f.cls).length : alive.length]));
    const filters = FILTERS.map((f) => {
      const label = f.cls ? REALM.classes[f.cls].plural : f.label;
      return `<button type="button" class="filter${this.filter === f.cls ? ' active' : ''}" data-act="filter" data-cls="${f.cls}" aria-pressed="${this.filter === f.cls}" aria-label="${label} (${counts[f.cls]})" title="${label}"><img src="${HUD_ART[f.icon]}" alt="" draggable="false" /><b>${counts[f.cls]}</b></button>`;
    }).join('');
    const chips = shown
      .map((h) => {
        const cls = REALM.classes[h.cls];
        const goal = h.inside > 0 ? 'home' : h.goal?.kind;
        const icon = GOAL_ICONS[goal];
        const hp = h.hp / h.maxHp;
        const state = h.goal?.kind === 'flee' ? ' fleeing' : hp < 0.4 ? ' hurt' : h.inside > 0 ? ' inside' : '';
        return `<button type="button" class="hero-chip${state}" data-act="hero" data-id="${h.id}" style="--guild:${cls.colour};--hp:${hp.toFixed(2)}" aria-label="${esc(h.name)}, level ${h.level} ${esc(cls.name)}: ${esc(intentOf(w, h))}" title="${esc(intentOf(w, h))}">
          <span class="chip-face"><img class="${heroPortrait(h) ? 'painted' : ''}" src="${this.hud.realm._heroPortrait(h)}" alt="" draggable="false" /></span>
          <span class="chip-level">${h.level}</span>
          ${icon ? `<img class="chip-goal" src="${icon}" alt="" draggable="false" />` : ''}
          <span class="chip-name">${esc(h.name)}</span>
        </button>`;
      })
      .join('');
    const key = [this.filter, ...shown.map((h) => `${h.id}:${h.level}:${h.inside > 0}:${h.goal?.kind}:${Math.round((h.hp / h.maxHp) * 10)}`), ...Object.values(counts)].join('|');
    const empty = alive.length ? `<p class="tray-hint">No ${esc(REALM.classes[this.filter]?.plural.toLowerCase() ?? 'heroes')} yet.</p>` : '<p class="tray-hint">No heroes yet. Build a guild, then hire them from its card.</p>';
    const html = `<div class="tray-filters" role="group" aria-label="Show">${filters}</div><div class="hero-strip">${chips || empty}</div>`;
    return { key, html };
  }

  _spellsTray() {
    const name = (id) => id.slice(3).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const html = `
      <div class="tray-title"><h4>Spells</h4><span>The court's mages are still at their books: spells come in a later update.</span></div>
      <div class="spell-strip">${Object.keys(SPELL_ART)
        .sort()
        .map((id) => `<span class="spell locked" title="${name(id)}: not yet"><img src="${SPELL_ART[id]}" alt="" draggable="false" /><small>${name(id)}</small></span>`)
        .join('')}</div>`;
    return { key: 'spells', html };
  }

  _realmTray(w) {
    const r = w.realm;
    const alive = r.heroes.filter((h) => h.alive).length;
    const asking = w.phase === 'build' && performance.now() < this.hud._waveConfirmUntil;
    const day = w.phase === 'wave' ? `Night ${w.waves.wave}` : `Day ${w.waves.wave + 1}`;
    const key = [day, alive, r.stats.heroesLost, r.stats.lairsRazed, r.stats.taxes, this.game.speed, w.phase, asking].join('|');
    const html = `
      <div class="tray-title"><h4>${day} of the realm</h4></div>
      <dl class="ledger">
        <dt>Heroes</dt><dd>${alive}${r.stats.heroesLost ? ` <small>(${r.stats.heroesLost} fallen)</small>` : ''}</dd>
        <dt>Camps burnt</dt><dd>${r.stats.lairsRazed}</dd>
        <dt>Taxes paid</dt><dd><i class="coin"></i>${r.stats.taxes}</dd>
      </dl>
      <div class="ledger-buttons">
        <button type="button" data-act="speed" aria-label="Game speed: ${this.game.speed}×">Speed ${this.game.speed}×</button>
        ${w.phase === 'build' ? `<button type="button" data-act="night" class="${asking ? 'asking' : ''}">${asking ? 'Tap again' : 'Night now'}</button>` : ''}
        <button type="button" data-act="chronicle">Chronicle</button>
      </div>`;
    return { key, html };
  }

  // ---- Endless Mode's and Conquest's own trays

  _sellTray() {
    const html = `<div class="tray-title"><h4>Sell</h4><span>${this._touch() ? 'Tap' : 'Click'} a building to get part of its cost back.</span></div>`;
    return { key: `sell${this._touch()}`, html };
  }

  /** A soldier's or engine's portrait from the baked sprites (cached). */
  _portrait(type) {
    return (this._portraits[type] ??= frameToDataURL(this.game.renderer.atlas, spriteKeys.enemy(type, Math.PI / 4)) ?? '');
  }

  /** Who is coming (or still standing) and a button to send the wave now. */
  _waveTray(w) {
    const conquest = w.mode === 'conquest';
    const between = w.phase === 'build';
    const asking = between && performance.now() < this.hud._waveConfirmUntil;
    const n = between ? w.waves.wave + 1 : w.waves.wave;
    const tally = (types) => Object.entries(types.reduce((c, t) => ({ ...c, [t]: (c[t] ?? 0) + 1 }), {}));
    const units = between && !conquest ? summarizeWave(w.waves.next).map((u) => [u.type, u.count]) : tally(between ? squadFor(n) : this._foes(w));
    const name = (type, count) => {
      const d = (conquest && TROOPS.types[type]) || ENEMIES[type];
      return count === 1 ? d.name : d.plural;
    };
    const says = conquest
      ? between
        ? 'marches from every Barracks, ours and theirs'
        : 'of the blue army still in the field'
      : between
        ? `from the ${joinSides(w.waves.next.sides)}`
        : 'still to beat';
    const key = [n, between, asking, says, ...units.flat()].join('|');
    const html = `
      <div class="tray-title"><h4>Wave ${n}</h4><span>${says}</span></div>
      <div class="wave-strip">${units
        .map(([type, count]) => `<span class="foe"><img src="${this._portrait(type)}" alt="" draggable="false" /><b>${count}</b><small>${esc(name(type, count))}</small></span>`)
        .join('')}</div>
      ${between ? `<div class="ledger-buttons one"><button type="button" data-act="night" class="${asking ? 'asking' : ''}">${asking ? `Tap again to send wave ${n}` : 'Send it now'}</button></div>` : ''}`;
    return { key, html };
  }

  /** The chronicle's latest entries; one about somewhere looks there. */
  _newsTray() {
    const items = [...this.hud.el.chronicle.children].slice(0, 4);
    const kind = (li) => ['good', 'warn', 'danger'].find((k) => li.classList.contains(k)) ?? 'info';
    const key = items.map((li) => `${li.dataset.message}×${li.dataset.count}`).join('|');
    const html = `<div class="tray-title"><h4>Battle chronicle</h4></div>
      <div class="news-list">${items
        .map((li) => {
          const text = `<i class="seal"></i><span>${esc(li.dataset.message)}${li.dataset.count > 1 ? ` ×${li.dataset.count}` : ''}</span>`;
          return li.dataset.x === undefined ? `<p class="herald ${kind(li)}">${text}</p>` : `<button type="button" class="herald ${kind(li)}" data-act="jump" data-x="${li.dataset.x}" data-z="${li.dataset.z}">${text}</button>`;
        })
        .join('') || '<p class="tray-hint">Nothing to tell yet.</p>'}</div>`;
    return { key, html };
  }

  /** How the battle stands. */
  _hallTray(w) {
    const hall = w.townHall;
    const towers = [...w.buildings.values()].filter((b) => b.team !== 'blue' && b.def.attack && b !== hall).length;
    const key = [Math.ceil(hall.hp), hall.maxHp, hall.stage, w.stats.wavesSurvived, w.stats.kills, towers, this.game.speed].join('|');
    const html = `
      <div class="tray-title"><h4>${esc(hall.def.name)}</h4><span>Stage ${hall.stage}</span></div>
      <dl class="ledger">
        <dt>Health</dt><dd>${Math.ceil(hall.hp)} / ${hall.maxHp}</dd>
        <dt>Waves survived</dt><dd>${w.stats.wavesSurvived}</dd>
        <dt>Foes felled</dt><dd>${w.stats.kills}</dd>
        <dt>Towers standing</dt><dd>${towers}</dd>
      </dl>
      <div class="ledger-buttons two">
        <button type="button" data-act="hall">See the Hall</button>
        <button type="button" data-act="speed" aria-label="Game speed: ${this.game.speed}×">Speed ${this.game.speed}×</button>
      </div>`;
    return { key, html };
  }

  // ---------------------------------------------------------------- ✓ / ✕, the bell, the minimap

  /** The tray's ✓ / ✕ (HUD's #confirm): for a building or a bounty waiting to be placed on touch. */
  updateConfirm() {
    const build = this.game.build;
    const el = this.hud.el.confirm;
    let state = null;
    if (this.tray === 'build') {
      const info = build.pendingInfo();
      if (info && !build.draggingPending) state = { ok: info.ok, label: info.ok ? info.label : info.reason };
      else if (this._touch() && BUILDINGS[build.mode]) state = { ok: false, label: `${BUILDINGS[build.mode].cost}g`, waiting: true };
    } else if (this.tray === 'bounty' && this._touch()) {
      const t = build.pendingBounty;
      const ok = Boolean(t) && this.world.economy.canAfford(build.bountyGold);
      state = { ok, label: !t ? `${build.bountyGold}g` : ok ? `${build.bountyGold}g` : 'Not enough gold', waiting: !t };
    }
    el.hidden = !state;
    if (!state) return;
    const key = [state.ok, state.label, state.waiting].join('|');
    if (this._last.confirm === key) return;
    this._last.confirm = key;
    this.hud.el.confirmYes.classList.toggle('invalid', !state.ok);
    this.hud.el.confirmYes.disabled = Boolean(state.waiting);
    this.hud.el.confirmLabel.textContent = state.label;
    this.hud.el.confirmLabel.classList.toggle('bad', !state.ok && !state.waiting); 
    // (A single building's price is on its card: only a wall's sum, or why it can't be, is shown.)
    this.hud.el.confirmLabel.classList.toggle('quiet', state.waiting || (state.ok && !state.label.includes('·')));
  }

  /** The bell over the bottom band: how much trouble there is out of sight (RealmPanel's edge arrows). */
  _updateBell(w) {
    const trouble = this.hud.realm.trouble ?? [];
    const n = trouble.length;
    if (this._last.bell === n) return;
    this._last.bell = n;
    $('rb-bell').hidden = !n;
    $('rb-bell-count').textContent = n > 9 ? '9+' : String(n);
    $('rb-bell').classList.toggle('danger', trouble.some((t) => t.kind === 'danger'));
  }

  /** The bell: look at the worst trouble out of sight (each press, the next). */
  _lookAtTrouble() {
    const trouble = this.hud.realm.trouble ?? [];
    if (!trouble.length) return;
    const t = trouble[this._troubleAt++ % trouble.length];
    this.lookAt(t.x, t.z);
  }

  /** The minimap: in the Realm tray on a phone, under the top bar on a wider screen. */
  _placeMinimap() {
    const map = this.hud.minimap;
    const realm = this.world?.realm;
    const into = realm && window.innerWidth < 900 ? $('tray-aside') : $('hud');
    const moved = map.el.parentElement !== into;
    if (moved) into.appendChild(map.el);
    map.el.classList.toggle('in-tray', into !== $('hud'));
    // Laid out again once it's shown at its new size (in the tray, it's only drawn while the Realm tray is open).
    const size = `${map.el.clientWidth}x${map.el.clientHeight}`;
    requestAnimationFrame(() => {
      if (moved || `${map.el.clientWidth}x${map.el.clientHeight}` !== size || into !== $('hud')) map.relayout();
    });
  }

  /**
   * Look at map point (x, z), seen in the middle of the clear part of the screen (between the top bar and the bottom
   * band or an open card), not the middle of the screen, which they may cover.
   */
  lookAt(x, z) {
    const r = this.game.renderer;
    r.focusOn(x, z);
    const rect = r.canvas.getBoundingClientRect();
    const { top, bottom } = this.playArea();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const d = cy - (top + bottom) / 2;
    if (Math.abs(d) < 12) return;
    r.camera.updateMatrixWorld();
    const a = r.pickGround(cx, cy);
    const b = r.pickGround(cx, cy + d);
    if (a && b) r.focusOn(x + b.x - a.x, z + b.z - a.z);
  }

  /** Where the map can be seen between the top bar and the bottom band (or an open card): { top, bottom } px. */
  playArea() {
    const top = Math.max(this.bar.getBoundingClientRect().bottom, $('rb-wave').getBoundingClientRect().bottom); // (the plaques hang below)
    const info = this.hud.el.info;
    const bottom = Math.min(this.bottom.getBoundingClientRect().top, info.hidden ? Infinity : info.getBoundingClientRect().top);
    return { top, bottom: Number.isFinite(bottom) ? bottom : window.innerHeight };
  }

  setPaused(paused) {
    $('rb-pause-img').src = HUD_ART[paused ? 'ui-btn-play' : 'ui-btn-pause'];
    $('rb-pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    $('rb-pause').title = paused ? 'Resume (P)' : 'Pause (P)';
    this._last.tray = null;
  }

  setSpeed(speed) {
    $('rb-speed').textContent = `${speed}×`;
    this._last.tray = null;
  }
}
