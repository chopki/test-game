import { SKY } from '../sim/config.js';
import { aboard } from '../sim/sky/ship.js';
import { onPress } from '../ui/press.js';
import { cardPicture, hud as art, icon, portrait, spell as spellArt } from './art.js';

/**
 * Sky Isles' interface: the same three bands as the other modes (the markup and classes of src/ui/RealmHud.js, so
 * style.css and storybook.css dress it), with trays of its own: Build, Ship (Targets while there's a fight on), Spells, Heroes and Realm,
 * the chart of the isles. It reads the world and changes it only through SkyWorld's commands.
 */
const $ = (id) => document.getElementById(id);
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = (s) => `${Math.floor(Math.max(0, Math.ceil(s)) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
const KINDS = { healer: ['Healers', 'shaman-front'], beast: ['Big beasts', 'ogre-front'], flyer: ['Flyers', 'imp-front'], foot: ['Goblins', 'goblin-front'], building: ['Buildings', 'hut'] };
const RANK = ['1st', '2nd', '3rd', '4th', 'Last'];
const CATEGORY = { warriors: 'melee', rangers: 'ranged', wizards: 'stealth', market: 'economy', forge: 'economy', inn: 'economy', watch: 'defence' };
const GUILD_COLOUR = { warrior: '#c8472f', ranger: '#5f9440', wizard: '#8a5fd0' };
const DOCK = [['build', 'Build', 'ui-btn-build'], ['ship', 'Ship', 'ui-btn-ship'], ['spells', 'Spells', 'ui-btn-spells'], ['heroes', 'Heroes', 'ui-btn-heroes'], ['realm', 'Realm', 'ui-btn-realm']];
/** Which look of tray (in the shared styles) each tray takes. */
const LOOK = { build: 'build', targets: 'build', ship: 'heroes', heroes: 'heroes', spells: 'spells', realm: 'build' };
const GOALS = { idle: 'Taking the air', rest: 'Resting', fight: 'Fighting', flee: 'Badly hurt: falling back', board: 'Going to the ship', aboard: 'Aboard the ship', fallen: 'Fallen' };
const SIDES = { west: 'the West', east: 'the East' };

export class SkyHud {
  constructor(game) {
    this.game = game;
    this.tray = null;
    this._last = {};
    this.pictures = Object.fromEntries([...Object.keys(SKY.buildings), ...Object.values(KINDS).map((k) => k[1]), ...SKY.isles.map((i) => `tow-${i.id}`), 'hall-1', 'hall-2', 'hall-3'].map((id) => [id, cardPicture(game.art, id)]));
    const root = $('hud');
    const bar = document.createElement('header');
    bar.className = 'realm-bar';
    bar.innerHTML = `
      <span class="rb-planks" aria-hidden="true"></span>
      <div class="rb-hall" id="rb-hall" role="img" aria-label="Hall health">
        <img class="rb-crest" src="${art('ui-top-crest-shield')}" alt="" draggable="false" />
        <span class="rb-plate"><img class="rb-heart" src="${icon('res-heart')}" alt="" draggable="false" /><span id="rb-hp-text" class="rb-num"></span></span>
      </div>
      <button class="rb-dial" id="rb-dial" type="button" aria-label="Bring on the night early (tap twice)">
        <img class="rb-dial-face" src="${art('ui-top-day-dial')}" alt="" draggable="false" />
        <img class="rb-dial-hand" id="rb-dial-hand" src="${art('ui-top-dial-hand')}" alt="" draggable="false" />
      </button>
      <div class="rb-wave" id="rb-wave" role="status">
        <span id="rb-phase" class="rb-day"></span>
        <span class="rb-source"><span id="rb-from"></span></span>
      </div>
      <div class="rb-gold rb-plate" title="Treasury: gold, and what comes in each minute">
        <img class="rb-coin" src="${icon('res-gold')}" alt="" draggable="false" />
        <b class="rb-num"><span id="rb-gold">0</span>g</b><small id="rb-income"></small>
      </div>
      <div class="rb-menu">
        <button id="settings-btn" class="round-btn" type="button" aria-label="Menu"></button>
        <button id="help-btn" class="round-btn" type="button" aria-label="How to play"></button>
      </div>
      <div class="rb-time">
        <button class="rb-speed" id="rb-speed" type="button" aria-label="Game speed">1×</button>
        <button class="rb-pause" id="rb-pause" type="button" aria-label="Pause"><img id="rb-pause-img" src="${art('ui-btn-pause')}" alt="" draggable="false" /></button>
      </div>
      <div class="sky-views" role="group" aria-label="Look at">
        <button id="view-home" class="round-btn sky-view" type="button" aria-label="Look at home"><img src="${icon('ui-btn-realm')}" alt="" draggable="false" /></button>
        <button id="view-ship" class="round-btn sky-view" type="button" aria-label="Look at the ship"><img src="${icon('ui-btn-ship')}" alt="" draggable="false" /></button>
      </div>`;
    root.appendChild(bar);
    this.bottom = document.createElement('div');
    this.bottom.className = 'realm-bottom';
    this.bottom.innerHTML = `
      <div class="herald-row"><button type="button" id="herald" class="herald" hidden aria-label="Latest news: look there"><span class="seal" aria-hidden="true"></span><span class="herald-text"></span></button></div>
      <section class="realm-tray" id="realm-tray" hidden>
        <span class="tray-handle" aria-hidden="true"></span>
        <div class="tray-layout"><div class="tray-body" id="tray-body"></div></div>
      </section>
      <nav class="realm-dock" id="realm-dock" aria-label="Commands">${DOCK.map(
        ([key, label, img]) => `<button class="dock-slot" type="button" id="dock-${key}" data-tray="${key}" aria-expanded="false"><span class="dock-frame"><img src="${icon(img)}" alt="" draggable="false" /></span><span class="dock-label">${label}</span></button>`,
      ).join('')}</nav>`;
    root.appendChild(this.bottom);
    this.info = $('info');
    document.body.classList.add('bands');

    onPress($('rb-dial'), () => this._askNight());
    onPress($('rb-pause'), () => game.togglePause());
    onPress($('rb-speed'), () => game.cycleSpeed());
    onPress($('settings-btn'), () => this.open('menu-box'));
    onPress($('help-btn'), () => this.open('intro'));
    onPress($('view-home'), () => game.view.look('home'));
    onPress($('view-ship'), () => game.view.look('ship'));
    onPress($('herald'), () => this._newsAt && game.view.look(this._newsAt));
    for (const b of this.bottom.querySelectorAll('.dock-slot')) onPress(b, () => this.toggle(b.dataset.tray));
    onPress($('tray-body'), (e) => this._act(e.target.closest?.('[data-act]')));
    onPress(this.info, (e) => this._act(e.target.closest?.('[data-act]')));
    this._drag(this.bottom.querySelector('.tray-handle'), () => this.toggle(null));
    for (const b of document.querySelectorAll('[data-close]')) onPress(b, () => this.close());
    for (const b of document.querySelectorAll('[data-new]')) onPress(b, () => (this.close(), game.newGame()));
  }

  attach(world) {
    this.world = world;
    this._last = {};
    this.tray = null;
    this.game.view.selected = this.game.view.placing = this.game.view.aim = null;
    const ev = world.events;
    const at = (id) => (id === 'home' ? [0, 0] : [world.isle(id).x, world.isle(id).z]);
    const say = (...a) => this.news(...a);
    ev.on('poor', ({ cost }) => say(`That costs ${cost} gold`, 'warn'));
    ev.on('built', ({ building: b }) => say(`${b.def.name} built`, 'good', [b.x, b.z]));
    ev.on('hired', ({ hero: h }) => say(`${h.name} the ${h.def.name.toLowerCase()} has joined you`, 'good', [h.x, h.z]));
    ev.on('hallRaised', ({ name }) => say(`Your Hall is now a ${name}: room for more`, 'good', at('home')));
    ev.on('course', ({ isle }) => say(`Course set for ${isle.def.name}`, 'info', [isle.x, isle.z]));
    ev.on('boarding', () => say('The crew are going aboard', 'info', 'ship'));
    ev.on('sailed', ({ isle }) => (say(`Away to ${isle.def.name}!`, 'info', 'ship'), this.game.view.look('ship')));
    ev.on('arrived', ({ isle }) => say(`Landed on ${isle.def.name}. Tap a foe to mark it`, 'warn', at(isle.id)));
    ev.on('cleared', ({ isle, loot }) => say(`${isle.def.name} is ours! ${loot} gold found`, 'good', at(isle.id)));
    ev.on('towing', ({ isle }) => say(`${isle.def.name} is under tow`, 'good', 'ship'));
    ev.on('chained', ({ isle }) => say(isle.def.gift.text, 'good', isle.slot));
    ev.on('beaten', ({ isle }) => say(`Driven off ${isle.def.name}. The ship is coming home`, 'danger', 'ship'));
    ev.on('recalled', () => say('The ship has been called home', 'info', 'ship'));
    ev.on('home', () => say('The ship is home', 'info', 'ship'));
    ev.on('nightfall', ({ from, count }) => say(`${count} raiders are coming from ${SIDES[from]}!`, 'danger', 'home'));
    ev.on('dawn', ({ bonus }) => say(`Dawn. You held them off: +${bonus} gold`, 'good', 'home'));
    ev.on('fell', ({ hero }) => say(`${hero.name} has fallen, and will be back at the Hall`, 'danger'));
    ev.on('returned', ({ hero }) => say(`${hero.name} is back on their feet`, 'good', [hero.x, hero.z]));
    ev.on('razed', ({ building: b }) => say(`The ${b.def.name} has been knocked down`, 'danger', [b.x, b.z]));
    ev.on('won', () => setTimeout(() => this.open('won'), 2600));
    ev.on('over', () => {
      $('over-stats').textContent = `You held for ${world.day} ${world.day === 1 ? 'day' : 'days'}, brought home ${world.gifts.length} isles and beat ${world.stats.slain} foes.`;
      setTimeout(() => this.open('over'), 1400);
    });
    say('Welcome home. Build your town, then send the ship out', 'info', 'home');
  }

  // ---------------------------------------------------------------- dialogs and news

  open(id) {
    this.close();
    $(id).hidden = false;
    this.dialog = id;
  }

  close() {
    for (const o of document.querySelectorAll('.overlay')) o.hidden = true;
    this.dialog = null;
  }

  news(text, mood = 'info', at = null) {
    const el = $('herald');
    el.className = `herald ${mood}`;
    el.querySelector('.herald-text').textContent = text;
    el.hidden = false;
    this._newsAt = at;
    void el.offsetWidth;
    el.classList.add('cried');
    clearTimeout(this._cry);
    this._cry = setTimeout(() => el.classList.remove('cried'), 3500);
  }

  _askNight() {
    if (this.world.phase !== 'day') return;
    if (performance.now() < (this._nightUntil ?? 0)) this.world.nightNow(), (this._nightUntil = 0);
    else this._nightUntil = performance.now() + 3000;
  }

  // ---------------------------------------------------------------- trays and cards

  get slot() {
    return this.world.fighting ? 'targets' : 'ship';
  }

  toggle(key) {
    const v = this.game.view;
    const was = this.tray;
    this.select(null);
    v.placing = v.aim = null;
    if (key === 'ship') key = this.slot;
    this.tray = key && was !== key ? key : null;
    this._last.tray = null;
  }

  select(u) {
    this.game.view.selected = u?.id ?? null;
    this.selected = u;
    this._last.info = null;
    if (u) this.tray = null;
    this.info.hidden = !u;
    document.body.classList.toggle('has-selection', Boolean(u));
  }

  _act(el) {
    if (!el || el.disabled) return;
    const { act, id } = el.dataset;
    const w = this.world, v = this.game.view, u = this.selected;
    const num = Number(id);
    ({
      place: () => (v.placing = v.placing === id ? null : id),
      crew: () => w.toggleCrew(num) || this.news(w.ship.state === 'berth' ? `The ship holds ${w.shipHolds}: raise your Hall for more` : 'The ship is away', 'warn'),
      sail: () => w.sail() && this.toggle(null),
      recall: () => w.recall(),
      chart: () => ((this.tray = 'realm'), (this._last.tray = null)),
      isle: () => w.chooseIsle(id) && ((this.tray = 'ship'), (this._last.tray = null)),
      kind: () => w.strikeFirst(id),
      unmark: () => w.clearMarks(),
      spell: () => ((v.aim = v.aim === id ? null : id), (v.aimAt = null)),
      hire: () => w.hire(id),
      hero: () => this.select(w.heroes.find((h) => h.id === num)),
      hall: () => w.upgradeHall(),
      sell: () => w.sell(u.id) && this.select(null),
      protect: () => w.protect(u.id),
      close: () => this.select(null),
      look: () => ((v.follow = u.at === 'ship' ? 'ship' : [u.x, u.z]), this.select(null)),
    })[act]?.();
    this._last.tray = this._last.info = null;
  }

  /** A tap on the sky. */
  tap(px, py) {
    const w = this.world, v = this.game.view;
    if (v.aim) {
      if (w.cast(v.aim, ...v.toGround(px, py))) v.aim = null;
      return;
    }
    if (v.placing) {
      const i = v.pickPlot(w, px, py);
      if (i >= 0 && w.build(v.placing, i)) v.placing = null;
      return;
    }
    const hit = v.pick(w, px, py);
    if (hit?.kind === 'foe' && (hit.foe.at === 'home' || hit.foe.at === w.ship.dest)) return void w.mark(hit.foe.id);
    if (hit?.kind === 'hero') return this.select(hit.hero);
    if (hit?.kind === 'building') return this.select(hit.building);
    if (hit?.kind === 'ship') return this.tray === this.slot ? undefined : this.toggle('ship');
    if ((hit?.kind === 'isle' || hit?.kind === 'foe') && w.ship.state === 'berth') {
      const isle = hit.isle ?? w.isle(hit.foe.at);
      if (w.chooseIsle(isle.id)) return this.tray === 'ship' ? undefined : this.toggle('ship');
    }
    if (this.selected) this.select(null);
    else if (this.tray) this.toggle(null);
  }

  // ---------------------------------------------------------------- each frame

  update() {
    const w = this.world;
    // The Ship plate turns to Targets while there's a fight, and an open tray turns with it.
    const slot = this.slot;
    if (this._last.slot !== slot) {
      this._last.slot = slot;
      const b = $('dock-ship');
      b.querySelector('img').src = icon(`ui-btn-${slot}`);
      b.querySelector('.dock-label').textContent = slot === 'ship' ? 'Ship' : 'Targets';
      if (this.tray === 'ship' && slot === 'targets') this.tray = 'targets';
      else if (this.tray === 'targets' && slot === 'ship') this.tray = null;
      this._last.tray = null;
    }
    this._bar(w);
    this._dock(w);
    this._trays(w);
    if (this.selected) this._card(w);
    this._measure();
  }

  _set(id, text) {
    if (this._last[id] === text) return;
    this._last[id] = text;
    $(id).textContent = text;
  }

  _bar(w) {
    const hp = Math.ceil((w.hall.hp / w.hall.maxHp) * 100);
    this._set('rb-hp-text', `${hp}%`);
    $('rb-hall').classList.toggle('low', hp < 35);
    this._set('rb-gold', String(Math.floor(w.gold)));
    this._set('rb-income', `(+${Math.round(w.income)}/min)`);
    this._set('rb-speed', `${this.game.speed}×`);
    const asking = performance.now() < (this._nightUntil ?? 0) && w.phase === 'day';
    const night = w.phase === 'night';
    const full = w.day === 1 ? SKY.firstDay : SKY.day;
    const angle = night ? 34 : w.phase === 'day' ? -58 + 62 * (1 - w.phaseTimer / full) : 0;
    $('rb-dial-hand').style.transform = `rotate(${angle.toFixed(1)}deg)`;
    this._set('rb-phase', this.game.paused ? 'Paused' : asking ? 'Tap again: night' : night ? `Night ${w.day} · ${w.raidersLeft} left` : w.phase === 'over' ? 'The Hall has fallen' : `Day ${w.day} · ${clock(w.phaseTimer)}`);
    const s = w.ship, isle = w.isle(s.dest)?.def.name;
    this._set('rb-from', { boarding: 'All aboard!', out: `Bound for ${isle}`, landed: `Landed: ${isle}`, gather: 'Back to the ship', home: s.towing ? 'Towing an isle' : 'Ship coming home' }[s.state] ?? (night ? `Raiders from ${SIDES[w.nightFrom]}` : ''));
    const mood = asking ? 'confirm' : night ? 'night' : w.phaseTimer < SKY.dusk ? 'dusk' : 'day';
    if (this._last.mood !== mood) {
      this._last.mood = mood;
      $('rb-wave').className = `rb-wave ${mood}`;
      $('rb-dial').className = `rb-dial ${mood}`;
    }
    if (this._last.paused !== this.game.paused) {
      this._last.paused = this.game.paused;
      $('rb-pause-img').src = art(this.game.paused ? 'ui-btn-play' : 'ui-btn-pause');
      $('rb-pause').setAttribute('aria-label', this.game.paused ? 'Play' : 'Pause');
    }
  }

  _dock(w) {
    const v = this.game.view;
    const first = !this.tray && !this.selected && w.phase !== 'over';
    const nudge = !first ? null : w.fighting && !w.marks.length && w.ship.state === 'landed' && !w.gifts.length ? 'ship' : w.day === 1 && w.buildings.length < 3 ? 'build' : w.ship.state === 'berth' && w.phase === 'day' && !w.gifts.length && !w.ship.dest ? 'ship' : null;
    const key = [this.tray, nudge].join();
    if (this._last.dock === key) return;
    this._last.dock = key;
    for (const b of this.bottom.querySelectorAll('.dock-slot')) {
      const mine = b.dataset.tray === 'ship' ? ['ship', 'targets'] : [b.dataset.tray];
      const open = mine.includes(this.tray);
      b.classList.toggle('active', open);
      b.classList.toggle('nudge', nudge === b.dataset.tray);
      b.setAttribute('aria-expanded', String(open));
    }
    document.body.classList.toggle('tray-open', Boolean(this.tray));
    $('realm-tray').hidden = !this.tray;
    $('realm-tray').dataset.tray = LOOK[this.tray] ?? '';
    if (this.tray !== 'build') v.placing = null;
    if (this.tray !== 'spells') v.aim = null;
  }

  _trays(w) {
    if (!this.tray) return;
    const html = this[`_${this.tray}Tray`](w);
    if (this._last.tray === html) return;
    const keep = $('tray-body').querySelector('.tray-cards, .hero-strip')?.scrollLeft ?? 0;
    const same = this._last.shown === this.tray;
    this._last.tray = html;
    this._last.shown = this.tray;
    $('tray-body').innerHTML = html;
    const strip = $('tray-body').querySelector('.tray-cards, .hero-strip');
    if (strip && same) strip.scrollLeft = keep;
  }

  _buildTray(w) {
    const v = this.game.view;
    const free = SKY.home.plots.some((_, i) => w.plotOpen(i));
    const cards = Object.entries(SKY.buildings).map(([type, d]) => {
      const locked = (d.hall ?? 1) > w.hallLevel;
      const poor = locked || d.cost > w.gold;
      return `<button type="button" class="tray-card${v.placing === type ? ' active' : ''}${poor ? ' poor' : ''}" data-act="place" data-id="${type}" ${locked ? 'disabled' : ''} aria-label="${esc(d.name)}, ${d.cost} gold">
        <img class="card-cat" src="${art(`ui-cat-${CATEGORY[type]}`)}" alt="" draggable="false" /><img class="card-pic" src="${this.pictures[type]}" alt="" draggable="false" />
        <span class="card-name">${esc(d.name)}</span><span class="card-cost">${locked ? `Needs a ${SKY.hall[d.hall - 1].name}` : `<i class="coin"></i>${d.cost}g`}</span></button>`;
    });
    const hint = v.placing ? `${SKY.buildings[v.placing].blurb} Tap a green plot.` : free ? 'Pick something to build.' : w.hallLevel < 3 ? 'Every plot is taken: raise your Hall for more.' : 'Every plot is taken. Tap a building to sell it.';
    return `<div class="tray-tabs"><button type="button" class="tray-tab active" tabindex="-1">Buildings</button></div><div class="tray-cards">${cards.join('')}</div><p class="tray-hint">${esc(hint)}</p>`;
  }

  _chip(h, on, act) {
    const state = !h.alive ? ' fallen' : h.goal === 'flee' ? ' fleeing' : h.hp / h.maxHp < 0.35 ? ' hurt' : '';
    const sign = !h.alive ? '' : h.goal === 'fight' ? 'in-fight' : h.goal === 'flee' ? 'in-flee' : h.at === 'ship' ? 'in-explore' : '';
    return `<button type="button" class="hero-chip${state}${on === false ? ' out' : ''}" data-act="${act}" data-id="${h.id}" ${on === undefined ? '' : `aria-pressed="${on}"`} style="--guild:${GUILD_COLOUR[h.cls]};--hp:${(h.hp / h.maxHp).toFixed(1)}" aria-label="${esc(h.name)}, level ${h.level} ${h.def.name}">
      <span class="chip-face"><img class="painted" src="${portrait(h)}" alt="" draggable="false" /></span><span class="chip-level">${h.level}</span>
      ${on ? `<img class="chip-goal" src="${art('ui-badge-accept')}" alt="" draggable="false" />` : sign ? `<img class="chip-goal" src="${icon(sign)}" alt="" draggable="false" />` : ''}
      <span class="chip-name">${h.alive ? esc(h.name) : `${Math.ceil(h.back)}s`}</span></button>`;
  }

  _shipTray(w) {
    const s = w.ship;
    const isle = w.isle(s.dest);
    if (s.state !== 'berth') {
      const line = { boarding: 'The crew are going aboard.', out: `On her way to ${isle?.def.name}.`, landed: `Ashore on ${isle?.def.name}.`, gather: 'Everyone back aboard!', home: s.towing ? 'Coming home with an isle in tow.' : 'On her way home.', 'landing-home': 'Home again: the crew are coming ashore.' }[s.state];
      const can = ['boarding', 'out', 'landed'].includes(s.state);
      return `<div class="tray-title"><h4>The ship</h4><span>${esc(line)}</span></div><div class="hero-strip">${aboard(w).map((h) => this._chip(h, undefined, 'hero')).join('') || '<p class="tray-hint">Nobody aboard just now.</p>'}</div>
        ${can ? '<div class="sky-buttons"><button type="button" class="sky-paper" data-act="recall">Call her home</button></div>' : ''}`;
    }
    const wild = w.isles.some((i) => i.state === 'wild');
    const crew = w.crewReady();
    return `<div class="tray-title"><h4>Crew ${s.crew.length}/${w.shipHolds}</h4><span>Tap who should go. The rest guard home.</span></div>
      <div class="hero-strip">${w.heroes.map((h) => this._chip(h, s.crew.includes(h.id), 'crew')).join('') || '<p class="tray-hint">Hire some heroes first.</p>'}</div>
      <div class="sky-buttons"><button type="button" class="sky-paper" data-act="chart" ${wild ? '' : 'disabled'}>${isle ? `To ${esc(isle.def.name)} ${'☠'.repeat(isle.def.skulls)}` : wild ? 'Choose an isle' : 'No isles left to visit'}</button>
      <button type="button" class="sky-wax" data-act="sail" ${isle && crew.length ? '' : 'disabled'}>Set sail</button></div>`;
  }

  _targetsTray(w) {
    const cards = w.order.map((k, i) => `<button type="button" class="tray-card${i === 0 ? ' active' : ''}" data-act="kind" data-id="${k}" aria-label="${KINDS[k][0]}: ${RANK[i]}. Tap to hit them first"><img class="card-pic" src="${this.pictures[KINDS[k][1]]}" alt="" draggable="false" /><span class="card-name">${KINDS[k][0]}</span><span class="card-cost">${RANK[i]}</span></button>`);
    const n = w.marks.length;
    const away = ['landed', 'out', 'boarding'].includes(w.ship.state);
    return `<div class="tray-tabs"><button type="button" class="tray-tab active" tabindex="-1">Hit first</button></div><div class="tray-cards">${cards.join('')}</div>
      <p class="tray-hint">${n ? `${n} of ${SKY.targets.maxMarks} marks placed.` : 'Tap a foe to mark it 1, 2 or 3.'}${n ? ' <button type="button" class="sky-link" data-act="unmark">Clear marks</button>' : ''}${away ? ' <button type="button" class="sky-link" data-act="recall">Call the ship home</button>' : ''}</p>`;
  }

  _spellsTray(w) {
    const v = this.game.view;
    const can = w.canCast();
    return `<div class="tray-title"><h4>Spells</h4><span>${can ? (v.aim ? `${SKY.spells[v.aim].blurb}` : 'Pick a spell, then tap where it should land.') : 'Build a Wizards’ Tower to cast spells (it needs a Keep).'}</span></div>
      <div class="spell-strip">${Object.entries(SKY.spells).map(([k, d]) => {
        const wait = Math.ceil(w.spells[k]);
        return `<button type="button" class="spell sky-spell${!can || wait ? ' locked' : ''}${v.aim === k ? ' active' : ''}" data-act="spell" data-id="${k}" ${!can || wait ? 'disabled' : ''}><img src="${spellArt(d.icon)}" alt="" draggable="false" /><small>${wait ? `${wait}s` : d.name}</small></button>`;
      }).join('')}</div>`;
  }

  _heroesTray(w) {
    const hire = Object.entries(SKY.heroes.classes).map(([cls, d]) => {
      const why = w.whyNoHire(cls);
      return `<button type="button" class="sky-paper sky-hire" data-act="hire" data-id="${cls}" ${why ? 'disabled' : ''} aria-label="Hire a ${d.name}, ${d.cost} gold">${d.name}<small>${why === 'no guild' ? 'No guild yet' : why === 'no beds' ? 'No beds free' : `<i class="coin"></i>${d.cost}g`}</small></button>`;
    });
    return `<div class="tray-title"><h4>Heroes ${w.heroes.length}/${w.beds}</h4><span>${w.heroes.length >= w.beds ? 'Inns and a bigger Hall give more beds.' : 'Tap one to see how they are.'}</span></div>
      <div class="hero-strip">${w.heroes.map((h) => this._chip(h, undefined, 'hero')).join('')}</div><div class="sky-buttons three">${hire.join('')}</div>`;
  }

  _realmTray(w) {
    const cards = w.isles.map((i) => {
      const done = i.state !== 'wild', chosen = w.ship.dest === i.id;
      return `<button type="button" class="tray-card sky-isle${chosen && !done ? ' active' : ''}" data-act="isle" data-id="${i.id}" ${done || w.ship.state !== 'berth' ? 'disabled' : ''}><img class="card-pic" src="${this.pictures[`tow-${i.id}`]}" alt="" draggable="false" />
        <span class="card-name">${esc(done ? i.def.gift.name : i.def.name)}</span><span class="card-cost">${done ? 'Ours' : '☠'.repeat(i.def.skulls)}</span></button>`;
    });
    const next = w.isles.find((i) => i.id === w.ship.dest && i.state === 'wild') ?? w.isles.find((i) => i.state === 'wild');
    return `<div class="tray-tabs"><button type="button" class="tray-tab active" tabindex="-1">Sky chart</button></div><div class="tray-cards">${cards.join('')}</div>
      <p class="tray-hint">${next ? `Win ${esc(next.def.name)}: ${next.def.loot} gold. ${esc(next.def.gift.text)}.` : 'Every isle is yours.'}</p>`;
  }

  /** The card of a hero or a building. */
  _card(w) {
    const u = this.selected;
    if (u.plot !== undefined ? !u.alive : !w.heroes.includes(u)) return this.select(null);
    const hp = `<div class="sky-stat"><span>Health</span><span class="sky-bar"><i style="width:${Math.round((u.hp / u.maxHp) * 100)}%"></i></span><b>${Math.ceil(u.hp)}/${u.maxHp}</b></div>`;
    const row = (a, b) => `<div class="sky-stat"><span>${a}</span><b>${b}</b></div>`;
    const btn = (act, label, { cls = '', off = false, id = '' } = {}) => `<button type="button" class="${cls}" data-act="${act}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
    const guard = btn('protect', w.protectId === u.id ? 'Stop protecting' : 'Protect');
    let title, face, body, actions;
    if (u.cls) {
      title = u.name;
      face = `<span class="chip-face sky-face" style="--guild:${GUILD_COLOUR[u.cls]}"><img class="painted" src="${portrait(u)}" alt="" /></span>`;
      const next = SKY.heroes.xp[u.level - 1];
      const prev = SKY.heroes.xp[u.level - 2] ?? 0;
      body = `<p class="sky-sub">Level ${u.level} ${u.def.name}. ${GOALS[u.goal]}${u.goal === 'fight' && u.target ? ` a ${u.target.def.name.toLowerCase()}` : ''}${u.alive ? '' : `: back in ${Math.ceil(u.back)}s`}.</p>${hp}${next ? row('Next level', `${Math.round(((u.xp - prev) / (next - prev)) * 100)}%`) : ''}`;
      const inCrew = w.ship.crew.includes(u.id);
      actions = guard + btn('crew', inCrew ? 'Leave the crew' : 'Join the crew', { id: u.id, off: w.ship.state !== 'berth' }) + btn('look', 'Find');
    } else {
      const hall = u.type === 'hall';
      title = hall ? SKY.hall[u.level - 1].name : u.def.name;
      face = `<img class="sky-pic" src="${this.pictures[hall ? `hall-${u.level}` : u.type]}" alt="" />`;
      const up = SKY.hall[u.level];
      body = `<p class="sky-sub">${hall ? 'The heart of your isle. If it falls, all is lost.' : esc(u.def.blurb)}</p>${hp}${hall ? row('Beds', w.beds) + row('Ship holds', w.shipHolds) : ''}`;
      actions = guard;
      if (hall && up) actions = btn('hall', `Raise to a ${up.name} <i class="coin"></i>${up.cost}`, { cls: 'primary', off: w.gold < up.cost }) + actions;
      if (u.def.guild) {
        const d = SKY.heroes.classes[u.def.guild], why = w.whyNoHire(u.def.guild);
        actions = btn('hire', why === 'no beds' ? 'No beds free' : `Hire a ${d.name} <i class="coin"></i>${d.cost}`, { cls: 'primary', id: u.def.guild, off: Boolean(why) }) + actions;
      }
      if (!hall) actions += btn('sell', 'Sell');
    }
    const html = `<span class="sheet-handle" aria-hidden="true"></span><button type="button" class="info-close" data-act="close" aria-label="Close">✕</button><div class="sky-card">${face}<div class="sky-words"><h3>${esc(title)}</h3>${body}</div></div><div class="codex-actions">${actions}</div>`;
    if (this._last.info === html) return;
    this._last.info = html;
    this.info.innerHTML = html;
    this._drag(this.info.querySelector('.sheet-handle'), () => this.select(null));
  }

  /** Tell the view what the bands cover, so it centres on what's left. */
  _measure() {
    const top = 62;
    const now = performance.now();
    if (now - (this._measured ?? 0) < 120) return;
    this._measured = now;
    const el = this.selected ? this.info : this.bottom;
    this.covered = window.innerHeight - el.getBoundingClientRect().top;
    this.game.view.want = { top, bottom: Math.min(this.covered, window.innerHeight * 0.6) };
  }

  /** A handle that puts its sheet away when dragged down or tapped. */
  _drag(el, away) {
    let y = null;
    el.addEventListener('pointerdown', (e) => ((y = e.clientY), el.setPointerCapture(e.pointerId)));
    el.addEventListener('pointerup', (e) => {
      if (y !== null && (e.clientY - y > 24 || Math.abs(e.clientY - y) < 6)) away();
      y = null;
    });
  }
}
