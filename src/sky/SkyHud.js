import { SKY } from '../sim/config.js';
import { errandGives, errandRoom, errandsOut, minutesLeft, sendOnErrand } from '../sim/sky/away.js';
import { CAST, HERO_IDS } from '../sim/sky/cast.js';
import { armour, canChoose, every, knowsTrick, might, trickWait } from '../sim/sky/stats.js';
import { STEPS } from '../sim/sky/story.js';
import { onPress } from '../ui/press.js';
import { cardPicture, hud as art, icon, portrait, spell as spellArt } from './art.js';

/**
 * Sky Isles' interface: the same three bands as the other modes (the markup and classes of src/ui/RealmHud.js, so style.css and storybook.css
 * dress it), with trays of its own. What the story hasn't opened yet isn't shown. It reads the world and changes it only through SkyWorld's
 * commands. Dialogs (someone new, a trip's tale, what happened while you were away) wait their turn in a queue.
 */
const $ = (id) => document.getElementById(id);
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = (s) => `${Math.floor(Math.max(0, Math.ceil(s)) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
export const span = (m) => (m < 1 ? 'a moment' : m < 60 ? `${Math.ceil(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}` : `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`);
const KINDS = { healer: ['Healers', 'shaman-front'], beast: ['Big beasts', 'ogre-front'], flyer: ['Flyers', 'imp-front'], foot: ['Goblins', 'goblin-front'], building: ['Buildings', 'hut'] };
const RANK = ['1st', '2nd', '3rd', '4th', 'Last'];
const CATEGORY = { warriors: 'melee', rangers: 'ranged', wizards: 'stealth', market: 'economy', forge: 'economy', inn: 'economy', watch: 'defence' };
const COLOUR = { osric: '#c04a39', gwen: '#5b9140', pip: '#6c5a94', amity: '#d8b25c', merrick: '#c98a2c', bjorn: '#a5603a', rowan: '#64804a', caspian: '#3f6fae' };
const TRICK_ART = { osric: 'sp-call-to-arms', gwen: 'sp-rain-of-arrows', pip: 'sp-reveal', amity: 'sp-sanctuary', merrick: 'sp-lightning', bjorn: 'sp-rage', rowan: 'sp-resurrect', caspian: 'sp-royal-decree' };
/** The dock's plates in each scene; each shows once `open` (or always). */
const DOCK = [
  ['build', 'Build', 'ui-btn-build', 'home'], ['ship', 'Ship', 'ui-btn-ship', 'home', 'ship'], ['targets', 'Targets', 'ui-btn-targets', 'fight'], ['spells', 'Spells', 'ui-btn-spells', 'both', 'spells'],
  ['heroes', 'Heroes', 'ui-btn-heroes', 'both', 'heroes'], ['realm', 'Realm', 'ui-btn-realm', 'home', 'realm'], ['recall', 'Go home', 'in-home', 'isle'],
];
/** Which look of tray (in the shared styles) each tray takes. */
const LOOK = { build: 'build', targets: 'build', ship: 'heroes', heroes: 'heroes', spells: 'spells', realm: 'build' };
const GOALS = { idle: 'Taking the air', rest: 'Resting', fight: 'Fighting', mend: 'Mending someone', flee: 'Badly hurt: falling back', board: 'Going to the ship', aboard: 'Aboard the ship', fallen: 'Down, but not out', march: 'On the move' };
const SIDES = { west: 'the West', east: 'the East' };
const pct = (v) => `${Math.round(v * 100)}%`;

export class SkyHud {
  constructor(game) {
    this.game = game;
    this.tray = null;
    this.page = null; // a hero's sheet: null, 'errand' or 'keepsake'
    this.queue = [];
    this._last = {};
    this.pictures = Object.fromEntries([...Object.keys(SKY.buildings), ...Object.values(KINDS).map((k) => k[1]), ...SKY.isles.map((i) => `tow-${i.id}`), 'hall-1', 'hall-2', 'hall-3', ...SKY.drift.lands.map((l) => `bit-${l}-0`)].map((id) => [id, cardPicture(game.art, id)]));
    this.fullLength = Object.fromEntries(HERO_IDS.map((id) => [id, cardPicture(game.art, `${id}-front-cheer`, 240, 300)]));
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
      <div class="rb-wave" id="rb-wave" role="status"><span id="rb-phase" class="rb-day"></span><span class="rb-source"><span id="rb-from"></span></span></div>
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
      <div class="sky-party" id="sky-party" role="group" aria-label="Your party: tap a hero to use their trick"></div>
      <div class="sky-lord" id="sky-lord" hidden><b id="lord-name"></b><span class="sky-bar"><i id="lord-hp"></i></span></div>`;
    root.appendChild(bar);
    this.bottom = document.createElement('div');
    this.bottom.className = 'realm-bottom';
    this.bottom.innerHTML = `
      <div class="herald-row"><button type="button" id="herald" class="herald" hidden aria-live="polite"><span class="seal" aria-hidden="true"></span><span class="herald-text"></span></button></div>
      <section class="realm-tray" id="realm-tray" hidden><span class="tray-handle" aria-hidden="true"></span><div class="tray-layout"><div class="tray-body" id="tray-body"></div></div></section>
      <nav class="realm-dock" id="realm-dock" aria-label="Commands">${DOCK.map(([key, label, img]) => `<button class="dock-slot" type="button" id="dock-${key}" data-tray="${key}" aria-expanded="false" hidden><span class="dock-frame"><img src="${icon(img)}" alt="" draggable="false" /></span><span class="dock-label">${label}</span></button>`).join('')}</nav>`;
    root.appendChild(this.bottom);
    this.info = $('info');
    document.body.classList.add('bands');

    onPress($('rb-dial'), () => this._askNight());
    onPress($('rb-pause'), () => game.togglePause());
    onPress($('rb-speed'), () => game.cycleSpeed());
    onPress($('settings-btn'), () => this.open('menu-box'));
    onPress($('help-btn'), () => this.open('intro'));
    onPress($('herald'), () => this._herald());
    for (const b of this.bottom.querySelectorAll('.dock-slot')) onPress(b, () => (b.dataset.tray === 'recall' ? this._recall() : this.toggle(b.dataset.tray)));
    for (const el of [$('tray-body'), this.info]) onPress(el, (e) => this._act(e.target.closest?.('[data-act]')));
    onPress($('sky-party'), (e) => {
      const id = e.target.closest?.('[data-id]')?.dataset.id;
      if (id && !this.world.trick(id)) this.select(this.world.hero(id));
    });
    this._drag(this.bottom.querySelector('.tray-handle'), () => this.toggle(null));
    for (const b of document.querySelectorAll('[data-close]')) onPress(b, () => this.close());
    // Starting again takes two taps: it can't be undone.
    onPress($('start-again'), (e) => {
      const b = $('start-again');
      if (e && b.dataset.sure) return void (delete b.dataset.sure, (b.textContent = 'Start again'), (this.queue = []), this.close(), game.newGame());
      b.dataset.sure = '1';
      b.textContent = 'Lose this game?';
      setTimeout(() => (delete b.dataset.sure, (b.textContent = 'Start again')), 3500);
    });
    onPress($('last-dawn'), () => ((this.queue = []), this.close(), game.newGame(game.lastSave ?? null)));
  }

  attach(world) {
    this.world = world;
    this._last = {};
    this.queue = [];
    this.tray = null;
    this.select(null);
    this.game.view.placing = this.game.view.aim = null;
    $('herald').hidden = true;
    this._cryUntil = 0;
    const ev = world.events;
    const say = (...a) => this.news(...a);
    ev.on('poor', ({ cost }) => say(`That costs ${cost} gold`, 'warn'));
    ev.on('built', ({ building: b }) => say(`${b.def.name} built`, 'good'));
    ev.on('hallRaised', ({ name }) => say(`Your Hall is now a ${name}!`, 'good'));
    ev.on('boarding', () => say('All aboard!', 'info'));
    ev.on('sailed', () => this.game.view.look('ship'));
    ev.on('arrived', ({ isle }) => say(`${isle.def.name}. Tap a sign to choose the way`, 'info'));
    ev.on('reached', ({ node: n }) => n.kind === 'lord' && this._lord() && say(`${this._lord().def.name}!`, 'danger'));
    ev.on('called', ({ foe }) => say(`${foe.def.name} calls for help`, 'danger'));
    ev.on('chest', ({ gold, keepsake: k }) => say(k ? `${gold} gold, and a keepsake: ${SKY.keepsakes[k].name}!` : `${gold} gold in the chest`, 'good'));
    ev.on('shrine', () => say('Cool water: everyone is well again', 'good'));
    ev.on('isleWon', ({ isle, lord }) => say(`${lord.def.name} is beaten! ${isle.def.name} is won`, 'good'));
    ev.on('beaten', () => say('Too much for them. Everyone back to the ship!', 'danger'));
    ev.on('chained', ({ isle }) => say(isle.def.gift.text, 'good'));
    ev.on('nightfall', ({ from, count }) => (this.toggle(null), say(`${count} raiders are coming from ${SIDES[from]}!`, 'danger')));
    ev.on('dawn', ({ bonus }) => say(`Dawn. You held them off: +${bonus} gold`, 'good'));
    ev.on('fell', ({ hero }) => say(`${hero.name} is down!`, 'danger'));
    ev.on('risen', ({ hero }) => say(`${hero.name} gets back up, in a shower of sparks!`, 'good'));
    ev.on('razed', ({ building: b }) => say(`The ${b.def.name} has been knocked down`, 'danger'));
    ev.on('levelled', ({ hero: h, trick, talent }) => (trick ? say(`${h.name} has learnt a trick: ${CAST[h.id].trick[0]}`, 'good') : talent ? say(`${h.name} can choose a talent: tap Heroes`, 'good') : null));
    ev.on('errand', ({ hero, kind }) => say(`${hero.name}: “${CAST[hero.id].away}”`, 'info') ?? kind);
    ev.on('errandHome', (t) => say(`${t.text} +${t.gold} gold${t.keepsake ? `, and ${SKY.keepsakes[t.keepsake].name}` : ''}`, 'good'));
    ev.on('joined', ({ hero }) => this.show('meet', () => this._meet(hero.id)));
    ev.on('homecoming', (t) => this.show('tale', () => this._tale(t)));
    ev.on('step', () => (this._last.dock = null));
    ev.on('over', () => {
      $('over-stats').textContent = `You held for ${world.day} ${world.day === 1 ? 'day' : 'days'}, won ${world.gifts.length + world.drifts} isles and beat ${world.stats.slain} foes. Your heroes got everyone out: they’ll be back with you as they were, at the last dawn.`;
      setTimeout(() => this.show('over'), 1400);
    });
  }

  // ---------------------------------------------------------------- dialogs and news

  /** Open a dialog now (`fill` writes it first), or after the one that's open. */
  show(id, fill) {
    this.queue.push([id, fill]);
    if (!this.dialog) this._next();
  }

  _next() {
    const [id, fill] = this.queue.shift() ?? [];
    if (!id) return;
    fill?.();
    this.open(id);
  }

  open(id) {
    for (const o of document.querySelectorAll('.overlay')) o.hidden = o.id !== id;
    this.dialog = id;
  }

  close() {
    for (const o of document.querySelectorAll('.overlay')) o.hidden = true;
    this.dialog = null;
    this._next();
  }

  /** Someone new: who they are and what they do. */
  _meet(id) {
    const c = CAST[id];
    $('meet-body').innerHTML = `
      <div class="meet-top" style="--guild:${COLOUR[id]}"><img class="meet-face" src="${portrait(id)}" alt="" /><img class="meet-figure" src="${this.fullLength[id]}" alt="" /></div>
      <h2>${esc(c.name)} <small>${esc(c.epithet)}</small></h2>
      <p class="meet-says">“${esc(c.join)}”</p>
      <p>${esc(c.bio)}</p>
      <ul class="meet-list"><li><b>${esc(c.trait[0])}.</b> ${esc(c.trait[1])}</li><li><b>${esc(c.trick[0])}</b> (from level ${SKY.growth.ability}). ${esc(c.trick[1])}</li></ul>`;
  }

  /** How a trip went. */
  _tale({ isle, won, tally, star, minutes, last }) {
    const row = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
    const line = star ? { osric: 'and says it was the soup', gwen: 'and has told everyone twice', pip: 'and denies everything', amity: 'to her own great surprise', merrick: 'mostly on purpose', bjorn: 'and hugged the losers', rowan: 'and barely looked up', caspian: 'and has added a verse' }[star.id] : '';
    $('tale-body').innerHTML = `
      <h2>${last ? 'The skies are yours!' : won ? `${esc(isle.def.name)} won` : 'Home, in one piece'}</h2>
      ${star ? `<div class="tale-star" style="--guild:${COLOUR[star.id]}"><span class="chip-face sky-face"><img class="painted" src="${portrait(star.id)}" alt="" /></span><p><b>${esc(star.name)}</b> did the most, ${line}.</p></div>` : ''}
      <ul class="tale-list">${row('Gold', `+${Math.round(tally.gold)}`)}${row('Foes beaten', tally.slain)}${row('Learnt', `${Math.round(tally.xp)} xp`)}${row('Away for', span(minutes))}${tally.found.map((k) => row('Keepsake', esc(SKY.keepsakes[k].name))).join('')}${won && !isle.drift ? row('For good', esc(isle.def.gift.text)) : ''}</ul>
      <p>${last ? 'The dragon is beaten, and its gold is coming home. Drifting isles keep passing, each tougher than the last.' : won ? (isle.drift ? 'It drifts on. Another will be along.' : 'It’s on the chain, and it’s staying.') : 'It was a near thing. Level up, choose talents, share out keepsakes, and try again.'}</p>`;
  }

  /** What happened while the game was closed. */
  away({ minutes, gold, xp, tales, full }) {
    this.show('away', () => {
      $('away-body').innerHTML = `
        <h2>While you were away</h2>
        <p class="away-span">${span(minutes)}</p>
        <ul class="tale-list">${gold ? `<li><span>Put by in the coffer${full ? ' (it’s full)' : ''}</span><b>+${gold} gold</b></li>` : ''}${xp ? `<li><span>Learnt at the Training Yard, each</span><b>+${xp} xp</b></li>` : ''}</ul>
        ${tales.map((t) => `<div class="tale-star" style="--guild:${COLOUR[t.hero.id]}"><span class="chip-face sky-face"><img class="painted" src="${portrait(t.hero.id)}" alt="" /></span><p>${esc(t.text)} <b>+${t.gold} gold${t.keepsake ? `, ${esc(SKY.keepsakes[t.keepsake].name)}` : ''}</b></p></div>`).join('')}
        ${tales.length || !this.world.open('errands') ? '' : '<p>Next time, send someone on an errand before you go. They’ll come back with a story.</p>'}`;
    });
  }

  news(text, mood = 'info') {
    this._cryUntil = performance.now() + 4200 + text.length * 25;
    this._heraldText(text, mood, true);
  }

  _heraldText(text, mood, cry) {
    const el = $('herald');
    if (!cry && this._last.herald === text) return;
    this._last.herald = text;
    el.className = `herald ${mood}`;
    el.querySelector('.herald-text').textContent = text;
    el.hidden = false;
    if (!cry) return;
    void el.offsetWidth;
    el.classList.add('cried');
    clearTimeout(this._cry);
    this._cry = setTimeout(() => el.classList.remove('cried'), 3500);
  }

  /** With no news to tell, the herald says what to aim for. */
  _goal(w) {
    if (w.scene === 'isle') return w.exp.won ? 'Won! Sail home when you’re ready' : w.fighting ? 'Tap a foe to mark it. Tap a hero to use their trick' : 'Tap a sign to lead the way';
    if (w.phase === 'night') return 'Hold the Hall! Tap a foe to mark it';
    const s = STEPS[w.step];
    return s ? `${s.goal}. ${s.why}` : 'The skies are yours. See what drifts by';
  }

  /** A tap on the herald goes to wherever its goal is. */
  _herald() {
    const w = this.world;
    if (w.scene === 'isle') return this.game.view.look('party');
    const to = { inn: 'build', grove: 'build', goblin: 'ship', crystal: 'realm', frost: 'realm', dragon: 'realm', errand: 'heroes' }[STEPS[w.step]?.id];
    if (['keep', 'citadel'].includes(STEPS[w.step]?.id)) return this.select(w.hall);
    if (to && this.tray !== to) this.toggle(to);
  }

  _askNight() {
    const w = this.world;
    if (w.phase !== 'day' || !w.open('nights') || w.ship.state !== 'berth') return;
    if (performance.now() < (this._nightUntil ?? 0)) w.nightNow(), (this._nightUntil = 0);
    else this._nightUntil = performance.now() + 3000;
  }

  _recall() {
    const w = this.world;
    if (w.exp?.won || performance.now() < (this._recallUntil ?? 0)) return w.recall() && this.toggle(null);
    this._recallUntil = performance.now() + 3000;
    this.news('Give up here and go home? Tap again', 'warn');
  }

  // ---------------------------------------------------------------- trays and cards

  toggle(key) {
    const v = this.game.view, was = this.tray;
    this.select(null);
    v.placing = v.aim = null;
    this.tray = key && was !== key ? key : null;
    this._last.tray = null;
  }

  select(u) {
    this.game.view.selected = u?.id ?? null;
    this.selected = u;
    this.page = null;
    this._last.info = null;
    if (u) this.tray = null;
    this.info.hidden = !u;
    this.info.scrollTop = 0;
    this.info.classList.remove('expanded');
    document.body.classList.toggle('has-selection', Boolean(u));
  }

  _act(el) {
    if (!el || el.disabled) return;
    const { act, id } = el.dataset;
    const w = this.world, v = this.game.view, u = this.selected;
    const turn = (page) => ((this.page = page), (this.info.scrollTop = 0));
    ({
      place: () => (v.placing = v.placing === id ? null : id),
      crew: () => w.toggleCrew(id) || this.news(w.hero(id)?.errand ? `${w.hero(id).name} is out on an errand` : `The ship takes ${w.partySize}: raise your Hall for more`, 'warn'),
      sail: () => w.sail() && this.toggle(null),
      chart: () => ((this.tray = 'realm'), (this._last.tray = null)),
      isle: () => w.chooseIsle(id) && ((this.tray = 'ship'), (this._last.tray = null)),
      kind: () => w.strikeFirst(id),
      unmark: () => w.clearMarks(),
      auto: () => w.setAuto(!w.exp.auto),
      spell: () => ((v.aim = v.aim === id ? null : id), (v.aimAt = null)),
      hero: () => this.select(w.hero(id)),
      hall: () => w.upgradeHall(),
      sell: () => w.sell(u.id) && this.select(null),
      protect: () => w.protect(u.id),
      talent: () => w.chooseTalent(u.id, Number(id)),
      errands: () => turn('errand'),
      errand: () => sendOnErrand(w, u.id, id) && this.select(null),
      keepsakes: () => turn('keepsake'),
      carry: () => (w.carry(u.id, id || null), turn(null)),
      drill: () => w.drill(u.id),
      back: () => turn(null),
      close: () => this.select(null),
      look: () => ((v.follow = u.at === 'ship' ? 'ship' : [u.x, u.z]), this.select(null)),
    })[act]?.();
    this._last.tray = this._last.info = null;
    this.game.save();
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
    if (hit?.kind === 'foe') return void w.mark(hit.foe.id);
    if (hit?.kind === 'node') return void (hit.node !== w.exp.goal && w.goTo(hit.node));
    if (hit?.kind === 'hero') return w.scene === 'isle' && w.trick(hit.hero.id) ? undefined : this.select(hit.hero);
    if (hit?.kind === 'building') return this.select(hit.building);
    if (hit?.kind === 'ship' && w.open('ship') && w.phase === 'day') return this.tray === 'ship' ? undefined : this.toggle('ship');
    if (this.selected) this.select(null);
    else if (this.tray) this.toggle(null);
  }

  // ---------------------------------------------------------------- each frame

  update() {
    const w = this.world;
    this._bar(w);
    this._dock(w);
    this._party(w);
    this._trays(w);
    if (this.selected) this._card(w);
    if (performance.now() > this._cryUntil) this._heraldText(this._goal(w), 'info', false);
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
    const nights = w.open('nights'), night = w.phase === 'night', isle = w.scene === 'isle';
    const asking = performance.now() < (this._nightUntil ?? 0) && w.phase === 'day';
    $('rb-dial-hand').style.transform = `rotate(${(night ? 34 : nights ? -58 + 62 * (1 - w.phaseTimer / SKY.day) : -40).toFixed(1)}deg)`;
    this._set('rb-phase', this.game.paused ? 'Paused' : asking ? 'Tap again: night' : isle ? w.ship.isle.def.name : night ? `Night ${w.day} · ${w.raidersLeft} left` : w.phase === 'over' ? 'The Hall has fallen' : nights ? `Day ${w.day} · ${clock(w.phaseTimer)}` : 'A quiet day');
    const e = w.exp;
    this._set('rb-from', isle ? { arriving: 'Coming in to land', gather: 'Back to the ship', departing: 'Homeward' }[w.ship.state] ?? (e.won ? 'Won!' : `${e.nodes.filter((n) => n.done && n.kind !== 'landing').length} of ${e.nodes.length - 1} explored`) : night ? `Raiders from ${SIDES[w.nightFrom]}` : { boarding: 'All aboard!', leaving: 'Casting off', homeward: 'Coming home' }[w.ship.state] ?? (w.tooLate ? 'Raiders are coming' : ''));
    const mood = asking ? 'confirm' : night ? 'night' : nights && !isle && w.phaseTimer < SKY.dusk ? 'dusk' : 'day';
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
    const lord = this._lord();
    $('sky-lord').hidden = !lord;
    if (lord) this._set('lord-name', lord.def.name), ($('lord-hp').style.width = pct(lord.hp / lord.maxHp));
  }

  _lord() {
    return this.world.foes.find((f) => f.alive && f.def.lord && f.awake);
  }

  _shown(w, [key, , , where, need]) {
    const fight = w.scene === 'isle' || w.phase === 'night';
    if (where === 'isle') return w.scene === 'isle' && w.ship.state === 'landed';
    if (where === 'fight') return fight;
    if (where === 'home' && (w.scene === 'isle' || (key === 'ship' && fight))) return false;
    return need === 'spells' ? w.canCast() : !need || w.open(need);
  }

  _dock(w) {
    const v = this.game.view;
    const shown = DOCK.filter((d) => this._shown(w, d)).map((d) => d[0]);
    // (The chart opens from the Ship tray before it has a plate of its own.)
    if (this.tray && !shown.includes(this.tray) && !(this.tray === 'realm' && shown.includes('ship'))) this.tray = null;
    const id = STEPS[w.step]?.id, calm = !this.tray && !this.selected && w.phase === 'day' && w.scene === 'home' && w.ship.state === 'berth';
    const choose = w.heroes.some(canChoose);
    const nudge = w.exp?.won ? 'recall' : !calm ? null : id === 'inn' || (id === 'grove' && w.gold >= SKY.buildings.rangers.cost) ? 'build' : id === 'goblin' ? 'ship' : choose || id === 'errand' ? 'heroes' : null;
    const key = [this.tray, nudge, shown].join();
    if (this._last.dock === key) return;
    this._last.dock = key;
    $('realm-dock').style.gridTemplateColumns = `repeat(${shown.length}, minmax(0, 1fr))`;
    for (const b of this.bottom.querySelectorAll('.dock-slot')) {
      const k = b.dataset.tray, open = k === this.tray;
      b.hidden = !shown.includes(k);
      b.classList.toggle('active', open);
      b.classList.toggle('nudge', nudge === k);
      b.setAttribute('aria-expanded', String(open));
    }
    document.body.classList.toggle('tray-open', Boolean(this.tray));
    $('realm-tray').hidden = !this.tray;
    $('realm-tray').dataset.tray = LOOK[this.tray] ?? '';
    if (this.tray !== 'build') v.placing = null;
    if (this.tray !== 'spells') v.aim = null;
  }

  /** Out on an isle, or by night: the heroes there down the side, each with their trick. */
  _party(w) {
    const list = w.scene === 'isle' || w.phase === 'night' ? w.heroes.filter((h) => h.at === (w.scene === 'isle' ? 'isle' : 'home') || (w.scene === 'isle' && h.at === 'ship')) : [];
    const html = list.map((h) => {
      const know = knowsTrick(h), wait = know ? h.wait4 / trickWait(h) : 0, ready = know && w.trickReady(h);
      return `<button type="button" class="party-chip${h.alive ? '' : ' fallen'}${ready ? ' ready' : ''}" data-id="${h.id}" style="--guild:${COLOUR[h.id]};--hp:${(h.hp / h.maxHp).toFixed(2)};--wait:${wait.toFixed(2)}" aria-label="${esc(h.name)}${ready ? `: use ${esc(CAST[h.id].trick[0])}` : ''}"><img class="party-face" src="${portrait(h.id)}" alt="" draggable="false" />${know ? `<img class="party-trick" src="${spellArt(TRICK_ART[h.id])}" alt="" draggable="false" />` : ''}</button>`;
    }).join('');
    if (this._last.party === html) return;
    this._last.party = html;
    $('sky-party').innerHTML = html;
  }

  _trays(w) {
    if (!this.tray) return;
    const html = this[`_${this.tray}Tray`](w);
    if (this._last.tray === html) return;
    const body = $('tray-body'), strip = () => body.querySelector('.tray-cards, .hero-strip');
    const keep = strip()?.scrollLeft ?? 0, same = this._last.shown === this.tray;
    this._last.tray = html;
    this._last.shown = this.tray;
    body.innerHTML = html;
    if (strip() && same) strip().scrollLeft = keep;
  }

  _tab(text) {
    return `<div class="tray-tabs"><button type="button" class="tray-tab active" tabindex="-1">${text}</button></div>`;
  }

  _buildTray(w) {
    const v = this.game.view;
    const free = SKY.home.plots.some((_, i) => w.plotOpen(i));
    const shown = Object.entries(SKY.buildings).filter(([type]) => w.canBuild(type));
    const cards = shown.map(([type, d]) => `<button type="button" class="tray-card${v.placing === type ? ' active' : ''}${d.cost > w.gold ? ' poor' : ''}" data-act="place" data-id="${type}" aria-label="${esc(d.name)}, ${d.cost} gold">
        <img class="card-cat" src="${art(`ui-cat-${CATEGORY[type]}`)}" alt="" draggable="false" /><img class="card-pic" src="${this.pictures[type]}" alt="" draggable="false" />
        <span class="card-name">${esc(d.name)}</span><span class="card-cost"><i class="coin"></i>${d.cost}g</span></button>`);
    const hint = v.placing ? `${SKY.buildings[v.placing].blurb} Tap a green plot.` : !shown.length ? 'Nothing more to build for now. New ideas come as your story goes on.' : free ? 'Pick something to build.' : 'Every plot is taken. Tap a building to sell it.';
    return `${this._tab('Buildings')}<div class="tray-cards">${cards.join('')}</div><p class="tray-hint">${esc(hint)}</p>`;
  }

  _chip(w, h, on, act) {
    const out = h.errand, state = !h.alive ? ' fallen' : h.goal === 'flee' ? ' fleeing' : h.hp / h.maxHp < 0.35 ? ' hurt' : '';
    const badge = canChoose(h) ? '<span class="chip-new" aria-hidden="true">!</span>' : on ? `<img class="chip-goal" src="${art('ui-badge-accept')}" alt="" draggable="false" />` : out ? `<img class="chip-goal" src="${icon('in-explore')}" alt="" draggable="false" />` : '';
    return `<button type="button" class="hero-chip${state}${on === false || out ? ' out' : ''}" data-act="${act}" data-id="${h.id}" ${on === undefined ? '' : `aria-pressed="${on}"`} style="--guild:${COLOUR[h.id]};--hp:${(h.hp / h.maxHp).toFixed(1)}" aria-label="${esc(h.name)}, level ${h.level}${out ? ', on an errand' : ''}">
      <span class="chip-face"><img class="painted" src="${portrait(h.id)}" alt="" draggable="false" /></span><span class="chip-level">${h.level}</span>${badge}
      <span class="chip-name">${out ? span(minutesLeft(w, h)) : esc(h.name.replace('Ser ', ''))}</span></button>`;
  }

  _shipTray(w) {
    const s = w.ship, isle = w.sights.find((i) => i.id === s.dest), crew = w.crewReady();
    if (s.state !== 'berth') return '<div class="tray-title"><h4>The ship</h4><span>She’s busy just now.</span></div>';
    return `<div class="tray-title"><h4>Party ${s.crew.length}/${w.partySize}</h4><span>${w.tooLate ? 'Too late to sail: the raiders are nearly here.' : 'Tap who should go. The rest learn at home.'}</span></div>
      <div class="hero-strip">${w.heroes.map((h) => this._chip(w, h, s.crew.includes(h.id), 'crew')).join('')}</div>
      <div class="sky-buttons"><button type="button" class="sky-paper" data-act="chart">${isle ? `To ${esc(isle.def.name)} ${'☠'.repeat(isle.def.skulls)}` : 'Choose an isle'}</button>
      <button type="button" class="sky-wax" data-act="sail" ${isle && crew.length && !w.tooLate ? '' : 'disabled'}>Set sail</button></div>`;
  }

  _targetsTray(w) {
    const cards = w.order.map((k, i) => `<button type="button" class="tray-card${i === 0 ? ' active' : ''}" data-act="kind" data-id="${k}" aria-label="${KINDS[k][0]}: ${RANK[i]}. Tap to hit them first"><img class="card-pic" src="${this.pictures[KINDS[k][1]]}" alt="" draggable="false" /><span class="card-name">${KINDS[k][0]}</span><span class="card-cost">${RANK[i]}</span></button>`);
    const n = w.marks.length;
    return `${this._tab('Hit first')}<div class="tray-cards">${cards.join('')}</div>
      <p class="tray-hint">${n ? `${n} of ${SKY.targets.maxMarks} marks placed. <button type="button" class="sky-link" data-act="unmark">Clear marks</button>` : 'Tap a foe to mark it 1, 2 or 3.'}${w.exp ? ` <button type="button" class="sky-link" data-act="auto" aria-pressed="${w.exp.auto}">${w.exp.auto ? 'Stop exploring by themselves' : 'Let them explore by themselves'}</button>` : ''}</p>`;
  }

  _spellsTray(w) {
    const v = this.game.view;
    return `<div class="tray-title"><h4>Spells</h4><span>${v.aim ? SKY.spells[v.aim].blurb : 'Pick a spell, then tap where it should land.'}</span></div>
      <div class="spell-strip">${Object.entries(SKY.spells).map(([k, d]) => {
        const wait = Math.ceil(w.spells[k]);
        return `<button type="button" class="spell sky-spell${wait ? ' locked' : ''}${v.aim === k ? ' active' : ''}" data-act="spell" data-id="${k}" ${wait ? 'disabled' : ''}><img src="${spellArt(d.icon)}" alt="" draggable="false" /><small>${wait ? `${wait}s` : d.name}</small></button>`;
      }).join('')}</div>`;
  }

  _heroesTray(w) {
    const missing = HERO_IDS.filter((id) => !w.hero(id));
    const next = missing[0];
    const errands = w.open('errands');
    return `<div class="tray-title"><h4>Heroes ${w.heroes.length}/${HERO_IDS.length}</h4><span>${errands ? `Errands: ${errandsOut(w).length} of ${errandRoom(w)} out` : 'Tap one to get to know them.'}</span></div>
      <div class="hero-strip">${w.heroes.map((h) => this._chip(w, h, undefined, 'hero')).join('')}${missing.map((id) => `<span class="hero-chip sky-missing"><span class="chip-face"><img class="painted" src="${portrait(id)}" alt="" draggable="false" /></span><span class="chip-name">?</span></span>`).join('')}</div>
      ${next ? `<p class="tray-hint">${esc(CAST[next].how)}</p>` : ''}`;
  }

  _realmTray(w) {
    const cards = [];
    for (const i of w.isles) {
      const won = i.state === 'home', near = !won && w.open(i.id);
      cards.push(`<button type="button" class="tray-card sky-isle${near && w.ship.dest === i.id ? ' active' : ''}${won || near ? '' : ' sky-far'}" data-act="isle" data-id="${i.id}" ${near ? '' : 'disabled'}><img class="card-pic" src="${this.pictures[`tow-${i.id}`]}" alt="" draggable="false" /><span class="card-name">${esc(won ? i.def.gift.name : near ? i.def.name : 'Beyond the mist')}</span><span class="card-cost">${won ? 'Ours' : near ? '☠'.repeat(i.def.skulls) : '…'}</span></button>`);
    }
    if (w.open('drift')) {
      const d = w.drift();
      cards.unshift(`<button type="button" class="tray-card sky-isle${w.ship.dest === 'drift' ? ' active' : ''}" data-act="isle" data-id="drift"><img class="card-pic" src="${this.pictures[`bit-${d.def.land}-0`]}" alt="" draggable="false" /><span class="card-name">Drifting Isle</span><span class="card-cost">${'☠'.repeat(d.def.skulls)}</span></button>`);
    }
    const next = w.sights.find((i) => i.id === w.ship.dest) ?? w.sights[0];
    return `${this._tab('Sky chart')}<div class="tray-cards">${cards.join('')}</div>
      <p class="tray-hint">${!next ? 'Nothing in reach just now.' : next.drift ? `Somewhere new every time: gold, learning and a chance of keepsakes.` : `Win ${esc(next.def.name)}: ${esc(next.def.gift.text)}.`}</p>`;
  }

  // ---------------------------------------------------------------- the card of a hero or a building

  _card(w) {
    const u = this.selected, hero = Boolean(u.def.ability);
    if (hero ? w.hero(u.id) !== u : !u.alive) return this.select(null);
    const html = `<span class="sheet-handle" aria-hidden="true"></span><button type="button" class="info-close" data-act="close" aria-label="Close">✕</button>${hero ? this._heroCard(w, u) : this._buildingCard(w, u)}`;
    if (this._last.info === html) return;
    this._last.info = html;
    const top = this.info.scrollTop;
    this.info.innerHTML = html;
    this.info.scrollTop = top;
    this._drag(this.info.querySelector('.sheet-handle'), () => this.select(null));
  }

  _btn(act, label, { cls = '', off = false, id = '' } = {}) {
    return `<button type="button" class="${cls}" data-act="${act}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
  }

  _row(a, b) {
    return `<div class="sky-stat"><span>${a}</span><b>${b}</b></div>`;
  }

  _health(u) {
    return `<div class="sky-stat"><span>Health</span><span class="sky-bar"><i style="width:${pct(u.hp / u.maxHp)}"></i></span><b>${Math.ceil(u.hp)}/${u.maxHp}</b></div>`;
  }

  _buildingCard(w, b) {
    const hall = b.type === 'hall', up = SKY.hall[b.level], ready = up && w.open(`hall${b.level + 1}`);
    const actions = (hall && ready ? this._btn('hall', `Raise to a ${up.name} <i class="coin"></i>${up.cost}`, { cls: 'primary', off: w.gold < up.cost }) : '') + this._btn('protect', w.protectId === b.id ? 'Stop protecting' : 'Protect') + (hall ? '' : this._btn('sell', 'Sell'));
    return `<div class="sky-card"><img class="sky-pic" src="${this.pictures[hall ? `hall-${b.level}` : b.type]}" alt="" /><div class="sky-words"><h3>${esc(hall ? SKY.hall[b.level - 1].name : b.def.name)}</h3><p class="sky-sub">${hall ? 'The heart of your isle. If it falls, all is lost.' : esc(b.def.blurb)}</p>${this._health(b)}${hall ? this._row('Party', `${w.partySize} heroes`) : ''}${hall && ready ? this._row(`A ${up.name} takes`, `${up.party} heroes`) : ''}</div></div><div class="codex-actions">${actions}</div>`;
  }

  _heroCard(w, h) {
    const c = CAST[h.id], G = SKY.growth, home = h.at === 'home' && w.scene === 'home' && w.phase === 'day' && w.ship.state === 'berth' && h.alive;
    const next = G.xp[h.level - 1], prev = G.xp[h.level - 2] ?? 0;
    const head = `<div class="sky-card hero-head"><span class="chip-face sky-face" style="--guild:${COLOUR[h.id]}"><img class="painted" src="${portrait(h.id)}" alt="" /></span><div class="sky-words"><h3>${esc(c.name)} <small>${esc(c.epithet)}</small></h3><p class="sky-sub">Level ${h.level} ${c.role}. ${h.errand ? `${SKY.errands[h.errand.kind].name}: back in ${span(minutesLeft(w, h))}` : GOALS[h.goal]}${h.goal === 'fight' && h.target ? ` ${esc(h.target.def.name)}` : ''}.</p>${this._health(h)}${next ? `<div class="sky-stat"><span>Next level</span><span class="sky-bar learn"><i style="width:${pct((h.xp - prev) / (next - prev))}"></i></span></div>` : ''}</div></div>`;
    if (this.page === 'errand') return `${head}<h4 class="sky-head">Send ${esc(c.name)} on an errand</h4>${this._errands(w, h)}`;
    if (this.page === 'keepsake') return `${head}<h4 class="sky-head">A keepsake to carry</h4>${this._keepsakes(w, h)}`;
    const line = (img, title, text, dim) => `<div class="hero-line${dim ? ' dim' : ''}"><img src="${img}" alt="" /><p><b>${esc(title)}</b> ${esc(text)}</p></div>`;
    const talents = SKY.talents[h.id].map((_, i) => c.talents[i]);
    const friend = w.hero(c.friend), k = SKY.keepsakes[h.keepsake];
    return `${head}
      ${canChoose(h) ? `<h4 class="sky-head">Choose a talent</h4><div class="sky-buttons">${talents.map(([t, d], i) => `<button type="button" class="sky-paper" data-act="talent" data-id="${i}">${esc(t)}<small>${esc(d)}</small></button>`).join('')}</div>` : ''}
      <p class="hero-bio">${esc(c.bio)}</p>
      ${line(icon('ui-btn-heroes'), `${c.trait[0]}.`, c.trait[1])}
      ${line(spellArt(TRICK_ART[h.id]), `${c.trick[0]}.`, knowsTrick(h) ? `${c.trick[1]} Every ${Math.round(trickWait(h))} s.` : `${c.trick[1]} Learnt at level ${G.ability}.`, !knowsTrick(h))}
      ${h.talent !== null ? line(icon('seal-good'), `${talents[h.talent][0]}.`, `${talents[h.talent][1]}.`) : canChoose(h) ? '' : line(icon('seal-neutral'), 'A talent.', `They choose one of two at level ${G.talent}.`, true)}
      ${line(friend ? portrait(c.friend) : icon('res-heart'), friend ? `Friends with ${CAST[c.friend].name}.` : 'A friend.', friend ? `They hit ${pct(SKY.mind.bond)} harder side by side.` : 'Someone they’ve yet to meet.', !friend)}
      <div class="hero-nums">${this._row('Might', Math.round(might(w, h)))}${this._row('A blow every', `${every(h).toFixed(1)} s`)}${this._row('Shrugs off', pct(armour(w, h)))}</div>
      ${w.open('drift') || k || w.keepsakes.length ? `<button type="button" class="sky-paper sky-wide" data-act="keepsakes" ${w.scene === 'home' ? '' : 'disabled'}>${k ? `${esc(k.name)}<small>${esc(k.text)}</small>` : `Nothing to carry yet<small>${w.keepsakes.length ? 'Tap to choose a keepsake' : 'Keepsakes turn up in chests and on errands'}</small>`}</button>` : ''}
      <div class="codex-actions">${home && w.open('errands') ? this._btn('errands', 'Errand', { cls: 'primary' }) : ''}${home && w.building('warriors').length && next ? this._btn('drill', `Drill <i class="coin"></i>${w.drillCost(h)}`, { off: w.gold < w.drillCost(h) }) : ''}${['home', 'isle'].includes(h.at) ? this._btn('protect', w.protectId === h.id ? 'Stop protecting' : 'Protect') + this._btn('look', 'Find') : ''}</div>`;
  }

  _errands(w, h) {
    const full = errandsOut(w).length >= errandRoom(w);
    return `<p class="hero-bio">${full ? 'Everyone who can be spared is out already.' : 'Errands run on the real clock, whether the game is open or not.'}</p><div class="sky-list">${Object.entries(SKY.errands).map(([k, d]) => {
      const g = errandGives(w, h, k);
      return `<button type="button" class="sky-paper sky-wide" data-act="errand" data-id="${k}" ${full ? 'disabled' : ''}><span class="sky-split"><b>${esc(d.name)}${g.loved ? ' ♥' : ''}</b><b>${span(d.minutes)}</b></span><small>${g.gold} gold, ${g.xp} xp${g.keepsake ? `, ${g.keepsake >= 1 ? 'a keepsake if there’s one to find' : `${pct(g.keepsake)} chance of a keepsake`}` : ''}${g.loved ? '. A favourite: half as much again' : ''}</small></button>`;
    }).join('')}</div><div class="codex-actions">${this._btn('back', 'Back')}</div>`;
  }

  _keepsakes(w, h) {
    const list = w.keepsakes.map((k) => `<button type="button" class="sky-paper sky-wide" data-act="carry" data-id="${k}">${esc(SKY.keepsakes[k].name)}<small>${esc(SKY.keepsakes[k].text)}</small></button>`);
    return `<div class="sky-list">${list.join('') || '<p class="hero-bio">Nothing spare. Look in chests, on drifting isles, and send someone to hunt for relics.</p>'}</div><div class="codex-actions">${h.keepsake ? this._btn('carry', `Put back ${esc(SKY.keepsakes[h.keepsake].name)}`) : ''}${this._btn('back', 'Back')}</div>`;
  }

  /** Tell the view what the bands cover, so it centres on what's left. */
  _measure() {
    const now = performance.now();
    if (now - (this._measured ?? 0) < 120) return;
    this._measured = now;
    const el = this.selected ? this.info : this.bottom;
    this.game.view.want = { top: 62, bottom: Math.min(window.innerHeight - el.getBoundingClientRect().top, window.innerHeight * 0.6) };
  }

  /** A handle that puts its sheet away when dragged down or tapped; dragged up, it opens the sheet right out. */
  _drag(el, away) {
    let y = null;
    el.addEventListener('pointerdown', (e) => ((y = e.clientY), el.setPointerCapture(e.pointerId)));
    el.addEventListener('pointerup', (e) => {
      if (y === null) return;
      const d = e.clientY - y;
      y = null;
      if (d < -24) this.info.classList.add('expanded');
      else if (d > 24 || Math.abs(d) < 6) away();
    });
  }
}
