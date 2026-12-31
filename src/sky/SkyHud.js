import { SKY } from '../sim/config.js';
import { sendOnErrand } from '../sim/sky/away.js';
import { COMPANY, engineNews, toFit } from '../sim/sky/engine.js';
import { CAST } from '../sim/sky/cast.js';
import { claim, toClaim } from '../sim/sky/deeds.js';
import { choiceOf, optionsFor } from '../sim/sky/events.js';
import { sceneReady, seeScene } from '../sim/sky/friends.js';
import { GAMES, played } from '../sim/sky/games.js';
import { captainOf, daysOff, planOf, post, raidersLeft, setTrap, takeTrap, nearTrap } from '../sim/sky/raids.js';
import { canChoose, knowsTrick, levelCap, trickWait } from '../sim/sky/stats.js';
import { FRIENDS, VISITORS } from '../sim/sky/tales.js';
import { buyBox, buyCurio, buyFind, canFill, chipIn, collect, collectAll, fillOrder, improve, mind, specialise, swap, tier, tillReady, upgradable } from '../sim/sky/town.js';
import { onPress } from '../ui/press.js';
import { STOPS } from '../sim/sky/tour.js';
import { icon, paint, portrait, season, trick } from './art.js';
import { COIN, COLOUR, bar, btn, esc, face, glyph, gold, img, prize, row, span, thumb } from './bits.js';
import { PLAY, Stage } from './games.js';
import { newAt, chapter, progress, taskState, TASKS, waiting } from '../sim/sky/goals.js';
import { CHAPTERS, STEPS } from '../sim/sky/story.js';
import { hint, placeOf, whereTo } from './guide.js';
import { holdPage } from './hold.js';
import { skipEntrance, troubled, waitingFor } from '../sim/sky/hunt.js';
import { barPage, bookPage, enginePage, chartPage, chartTap, drawChart, drawShop, nextHero, nextShop, shopPage } from './pages.js';
import { PERKS, SHEETS, TRAY, howPic, huntNews, prepDock, xpPart } from './sheets.js';

/**
 * Sky Isles' interface. A thin band at the top (what you have, how well known you are), one row of plates at the bottom, and between them the
 * town. A plate opens a sheet (sheets.js), a shop, a hero, the chart or the tavern a page of its own (pages.js). It reads the world and changes
 * it only through its commands; buttons say what they do in `data-act` (see _act). Dialogs wait their turn in a queue.
 */
const HINTS = 'hold-the-hall:sky-hints';
const $ = (id) => document.getElementById(id);
/** The plates at the bottom, by day and of an evening: key, words, icon, and what must have opened first. */
const DOCK = [['build', 'Build', 'build', 'build'], ['shops', 'Shops', 'shops', 'shops'], ['heroes', 'Heroes', 'heroes', 'heroes'], ['orders', 'Orders', 'orders', 'orders'], ['chart', 'Chart', 'chart', 'chart']];
const PAGES = { bar: barPage, shop: shopPage, book: bookPage, chart: chartPage, hold: holdPage, engine: enginePage };

export class SkyHud {
  constructor(game) {
    this.game = game;
    this.art = game.art;
    this.season = season();
    this.sheet = null;
    this.selected = null; // the building (or won isle) whose sheet is up
    this.page = null; // { kind, id, … }
    this.tab = null;
    this.queue = [];
    this.helm = false;
    this._last = {};
    const root = $('hud');
    root.insertAdjacentHTML('afterbegin', `
      <header class="sk-top"><div class="sk-res" id="sk-top"></div><button type="button" class="sk-round" id="sk-cog" aria-label="Menu"><i class="ic gear"></i></button></header>
      <div class="sk-line"><button type="button" class="sk-toast" id="sk-toast" hidden aria-live="polite"><span id="sk-toast-pic"></span><span id="sk-toast-text"></span></button>
        <span class="sk-tools"><button type="button" class="sk-round" id="sk-speed" aria-label="Game speed" hidden>1×</button><button type="button" class="sk-round" id="sk-pause" aria-label="Pause" hidden></button></span></div>
      <button type="button" class="sk-journal" id="sk-journal" aria-label="Goals" hidden><img src="${paint('journal')}" alt="" draggable="false" /><q hidden></q></button>
      <button type="button" class="sk-journal sk-hold" id="sk-hold" aria-label="The ship’s hold" hidden><img src="${icon('chest')}" alt="" draggable="false" /><b></b></button>
      <button type="button" class="sk-tour" id="sk-tour" hidden>Tour</button>
      <button type="button" class="sk-trip" id="sk-trip" hidden><span><img src="${paint('chart-ship')}" alt="" draggable="false" /></span><b>Airship Expedition</b></button>
      <button type="button" class="sk-trip sk-hunt" id="sk-hunt" hidden><span><img src="${icon('arms')}" alt="" draggable="false" /></span><b>The Long Hunt</b><q hidden></q></button>
      <button type="button" class="sk-trip sk-cellar" id="sk-cellar" hidden><span><img src="${paint('badge-cog')}" alt="" draggable="false" /></span><b>The Cellar</b></button>
      <div class="sk-zoom" id="sk-zoom" hidden><button type="button" data-zoom="1.3" aria-label="Closer"><i class="ic plus"></i></button><button type="button" data-zoom="0.77" aria-label="Further off"><i class="ic minus"></i></button></div>
      <div class="sk-lord sk-trouble" id="sk-trouble" hidden><b></b><span class="sk-bar"><u></u></span></div>
      <button type="button" class="sk-enter" id="sk-enter" hidden aria-live="assertive"><small></small><b></b><span></span></button>
      <div class="sk-lord" id="sk-lord" hidden><b></b><span class="sk-bar"><u></u></span></div>
      <div class="sk-bottom" id="sk-bottom"><section class="sk-sheet" id="sk-sheet" hidden><button type="button" class="sk-grab" id="sk-grab" aria-label="Close"></button><div class="sk-body" id="sk-body"></div></section><nav class="sk-dock" id="sk-dock" aria-label="Commands"></nav></div>
      <section class="sk-page" id="sk-page" hidden></section>
      <div class="sk-point" id="sk-point" hidden aria-live="polite"><span></span><i></i></div>`);
    document.body.classList.add('bands');
    const act = (e) => this._act(e.target.closest?.('[data-act]'));
    for (const id of ['sk-body', 'sk-dock', 'sk-page', 'choice-body', 'game-ask-body', 'tour-body', 'fresh-body', 'testing-body']) onPress($(id), act);
    onPress($('sk-top'), () => (this.world.exp?.hunt ? 0 : this.world.scene === 'isle' ? this._hold() : this.world.phase !== 'raid' && this._goals(this.world.open('deeds') ? 'name' : 'goals')));
    onPress($('sk-toast'), () => this._toast());
    onPress($('sk-journal'), () => this._goals('goals'));
    onPress($('sk-hold'), () => this._hold());
    onPress($('sk-cellar'), () => this._open({ kind: 'engine' }));
    onPress($('sk-hunt'), () => this.toggle('hunt', true));
    onPress($('sk-enter'), () => skipEntrance(this.world));
    onPress($('sky-hunt'), () => ((this.queue = []), this.close(), game.tryHunt()));
    onPress($('sk-trip'), () => this._open({ kind: 'chart', id: (this.world.sight(this.world.ship.dest) ?? this.world.sights[0])?.id }));
    for (const b of $('sk-zoom').children) onPress(b, () => game.view.zoomAt(Number(b.dataset.zoom), game.view.w / 2, game.view.midY));
    onPress($('sk-cog'), () => this.open('menu-box'));
    onPress($('sk-pause'), () => game.togglePause());
    onPress($('sk-speed'), () => game.cycleSpeed());
    this._grab();
    for (const b of document.querySelectorAll('[data-close]')) onPress(b, () => (game.sound.hear('tap'), this.close()));
    for (const k of ['music', 'noise']) onPress($(`snd-${k}`), () => (game.sound.set(k, !game.sound.on[k]), this._sounds()));
    onPress($('sky-hints'), () => this._setHints(!this.hints));
    this._setHints(this._hintsKept());
    this._touched = 0;
    window.addEventListener('pointerdown', () => (this._touched = performance.now()), true);
    this._sounds();
    // Starting again takes two taps: it can't be undone.
    onPress($('start-again'), () => {
      const b = $('start-again');
      if (b.dataset.sure) return void (delete b.dataset.sure, (b.textContent = 'Start again'), (this.queue = []), this.close(), game.newGame());
      b.dataset.sure = '1';
      b.textContent = 'Lose this game?';
      setTimeout(() => (delete b.dataset.sure, (b.textContent = 'Start again')), 3500);
    });
    onPress($('sky-help'), () => this.open('intro'));
    onPress($('sky-tour'), () => this._tour());
    $('sky-testing').hidden = $('sky-battle').hidden = $('sky-hunt').hidden = !SKY.testing.on;
    onPress($('sky-battle'), () => ((this.queue = []), this.close(), game.trial()));
    onPress($('sky-testing'), () => this._testing());
    onPress($('sk-tour'), () => this._tour());
    this._chartDrag();
  }

  _sounds() {
    const { on } = this.game.sound;
    $('snd-music').textContent = `Music: ${on.music ? 'on' : 'off'}`;
    $('snd-noise').textContent = `Sounds: ${on.noise ? 'on' : 'off'}`;
  }

  /** Whether the arrow turns up by itself (kept for next time, where that's possible). */
  _hintsKept() {
    try { return localStorage.getItem(HINTS) !== 'off'; } catch { return true; }
  }

  _setHints(on) {
    this.hints = on;
    $('sky-hints').textContent = `Hints: ${on ? 'on' : 'off'}`;
    try { localStorage.setItem(HINTS, on ? 'on' : 'off'); } catch { /* (it'll be on again next time) */ }
  }

  attach(world) {
    this.world = world;
    this.fresh = []; // steps of the story just done, to make something of once there's a quiet moment
    this.leading = null; // the goal the arrow is showing the way to
    this.chap = null;
    this._last = {};
    this.queue = [];
    if (this.dialog) this.close();
    $('sk-tour').hidden = !this.game.touring;
    this.stage?.stop();
    this.stage = null;
    this.closeSheet();
    this.page = world.heroes.length ? null : { kind: 'bar', id: 'gwen' };
    Object.assign(this.game.view, { placing: null, moving: null, aim: null, posting: null, trapping: null });
    $('sk-toast').hidden = true;
    this._cryUntil = 0;
    const ev = world.events, say = (...a) => this.news(...a);
    ev.on('poor', (c) => say(world.gold < c.gold ? `That costs ${c.gold} gold` : world.mats.timber < c.timber ? 'Not enough timber. Isles have more' : 'Not enough crystal. Isles have more', 'warn'));
    ev.on('built', ({ building: b, moved }) => say(moved ? `The ${b.def.name} has moved` : `${b.def.name} built${b.shop ? '. Tap it to look inside' : ''}`, 'good'));
    ev.on('grown', ({ building: b }) => say(`The ${b.def.name} has grown: level ${b.level}`, 'good'));
    ev.on('markGrown', ({ isle }) => say(`${isle.def.mark.name}: ${isle.def.mark.says[isle.level - 1]}`, 'good'));
    ev.on('hallRaised', ({ name }) => say(`Your Hall is now a ${name}!`, 'good'));
    ev.on('sailed', () => this.game.view.look('ship'));
    ev.on('arrived', ({ isle }) => { const f = SKY.weather[world.exp.weather]; say(isle.way ? `${isle.def.name}. Nobody to fight: tap what you’d like gathered first` : isle.def.fair ? 'A fair! Nobody’s fighting anybody. Tap a sign to look round' : f.text ? `${f.name}. ${f.text}` : `${isle.def.name}. Tap a sign to choose the way`, 'info'); });
    ev.on('watching', ({ boss, got }) => say(boss ? 'Careful: something’s about to wake up' : got ? `While you were gone: +${got.gold} gold, ${got.scrap} scrap, ${got.xp} xp each` : 'They’ll see to themselves. Tap any chests that turn up', boss ? 'danger' : got ? 'good' : 'info'));
    // On the hunt, whatever's won flies down to its place on the tray.
    ev.on('earned', ({ gold: g, x, z }) => world.exp?.hunt && this._fly(x, z, 'gold', g > 5 ? 4 : 1));
    ev.on('packDown', ({ pack: p, scrap }) => scrap && this._fly(p.x, p.z, 'scrap'));
    ev.on('opened', ({ find: f, got }) => { this._fly(f.x, f.z, 'chests'); for (const k of ['scrap', 'timber', 'crystal']) if (got[k]) this._fly(f.x, f.z, k); if (got.keepsake) this._fly(f.x, f.z, 'keepsakes'), say(`In the chest: ${SKY.keepsakes[got.keepsake].name}`, 'good'); });
    ev.on('bossDown', ({ foe, gold: g, scrap, xp, keepsake }) => say(`${foe.def.name}: “${foe.def.falls}” +${g} gold, ${scrap} scrap, ${xp} xp each${keepsake ? `, and a keepsake: ${SKY.keepsakes[keepsake].name}` : ''}`, 'good'));
    ev.on('woke', ({ hero }) => say(`${hero.name} is back on their feet`, 'good'));
    ev.on('scene', ({ scene }) => { this.closeSheet(); this.page = null; if (scene === 'isle' && !world.exp.hunt) this.art.want(world.exp.quiet ? `way-${world.exp.way}` : `land-${world.exp.land}`), this.art.want('far'); });
    ev.on('reached', ({ node: n }) => n.kind === 'lord' && this._lord() && say(`${this._lord().def.name}!`, 'danger'));
    ev.on('called', ({ foe }) => say(`${foe.def.name} calls for help`, 'danger'));
    ev.on('chest', ({ gold: g, keepsake, book, egg, timber, crystal }) => say([g ? `${g} gold` : '', keepsake ? `a keepsake: ${SKY.keepsakes[keepsake].name}` : '', book ? 'a book' : '', egg ? 'an egg!' : '', timber ? `${timber} timber` : '', crystal ? `${crystal} crystal` : ''].filter(Boolean).join(', and ').replace(/^./, (c) => c.toUpperCase()), 'good'));
    ev.on('befriended', (b) => (b.first ? this.show('note', () => this._befriended(b)) : say(`A present from an old friend: +${b.gold} gold`, 'good')));
    ev.on('shrine', () => say('Cool water: everyone is well again', 'good'));
    ev.on('isleWon', ({ isle, lord }) => say(lord ? `${lord.def.name} is beaten! ${isle.def.name} is won` : 'First prize! Everyone’s had a lovely day', 'good'));
    ev.on('rival', (r) => this.show('note', () => this._rival(r)));
    ev.on('royal', ({ state }) => this.show('note', () => this._royal(state)));
    ev.on('beaten', () => say('Too much for them. Everyone back to the ship!', 'danger'));
    ev.on('chained', ({ isle }) => say(`${isle.def.mark.name} is ours: ${isle.def.mark.what.toLowerCase()}, and room to build`, 'good'));
    ev.on('fell', ({ hero }) => say(`${hero.name} is down!`, 'danger'));
    ev.on('risen', ({ hero }) => say(`${hero.name} gets back up, in a shower of sparks!`, 'good'));
    ev.on('razed', ({ building: b }) => say(`They’ve got into the ${b.def.name}!`, 'danger'));
    ev.on('levelled', ({ hero: h, trick, point }) => (trick ? say(`${h.name} has learnt a trick: ${CAST[h.id].trick[0]}`, 'good') : point && world.scene === 'home' ? say(`${h.name} is level ${h.level}, with something new to learn`, 'good') : null));
    ev.on('errand', ({ hero }) => say(`${hero.name}: “${CAST[hero.id].away}”`, 'info'));
    ev.on('errandHome', (t) => say(`${t.text} +${t.gold} gold${t.keepsake ? `, and ${SKY.keepsakes[t.keepsake].name}` : ''}`, 'good'));
    ev.on('bought', ({ hero, name, by }) => say(by && by !== 'you' ? `${CAST[by].name} has bought ${hero.name} a ${name}. A present!` : `${hero.name} has a ${name}`, 'good'));
    ev.on('orderFilled', ({ order: o }) => say(`${o.who} is delighted: +${o.pay} gold`, 'good'));
    ev.on('found', ({ kind, got }) => say(kind === 'keepsake' ? `It’s ${SKY.keepsakes[got]?.name ?? 'something nice'}` : kind === 'recipe' ? `A recipe: ${SKY.meals.list[got]?.name}` : 'A good buy', 'good'));
    ev.on('cooked', ({ meal }) => say(`${meal.name}: ${meal.text}`, 'good'));
    ev.on('duet', ({ name }) => say(`${name}!`, 'good'));
    ev.on('step', (e) => { this._last.dock = null; this._goalNews(); this.fresh.push(e); this._freshAt = performance.now() + 1100; });
    ev.on('task', ({ task: t }) => say(`Goal done: ${t.name}. There’s a reward in Goals`, 'good'));
    ev.on('taskPaid', ({ got }) => this.game.sound.hear('coin') ?? say(`+${got.gold} gold`, 'good'));
    ev.on('chapterChest', (e) => this.show('note', () => this._chest(e)));
    ev.on('joined', ({ hero, line }) => this.show('meet', () => this._meet(hero.id, line)));
    ev.on('homecoming', (t) => this.show('tale', () => this._tale(t)));
    ev.on('treasure', ({ hero, treasure: t }) => this.show('note', () => this._note(`<div class="meet-top" style="--guild:${COLOUR[hero.id]}"><img class="meet-face" src="${portrait(hero.id)}" alt="" /><span class="big-gl">${glyph('star', 84)}</span></div><h2>${esc(t.name)}</h2><p>${esc(t.found)}</p><p><b>${esc(hero.name)}</b> is 12% stronger, 10% hardier, and quicker with their trick, for good.</p>`)));
    ev.on('choice', ({ node }) => this.show('choice', () => this._choice(node)));
    ev.on('evening', () => this._evening());
    ev.on('morning', (n) => this._morning(n));
    ev.on('merchant', () => say('The travelling merchant has moored', 'good'));
    ev.on('spotted', ({ raid }) => this.show('note', () => this._raidNote(raid, 'Seen on the chart')));
    ev.on('raidHere', ({ raid }) => this.show('note', () => this._raidNote(raid, 'They’re here')));
    ev.on('prepare', () => ((this.page = null), this.closeSheet(), (this.game.view.posting = world.heroes.find((h) => h.at === 'home')?.id ?? null), this._wide(0.92)));
    ev.on('raid', ({ count }) => say(`${count} raiders are coming from the ${world.raid.side}!`, 'danger'));
    ev.on('raidWon', ({ raid, gold: g, after }) => this._wide(1) ?? this.show('note', () => this._note(`<div class="sk-top3">${this._captainPic(raid)}<div><h2>You saw them off</h2><p>“${esc(planOf(raid).lose)}”</p></div></div><p><span class="sk-got">${COIN.gold}+${g}</span></p>${after ? `<p>${esc(after.after)}</p><p><b>${esc(after.gift)}.</b></p>` : '<p>They’ll be back. They always are.</p>'}`)));
    ev.on('raidLost', ({ gold: g }) => this._wide(1) ?? this.show('note', () => this._note(`<h2>They got in</h2><p>They helped themselves to ${g} gold, ate everything in the larder, and left. Nobody’s badly hurt, and nothing’s broken that can’t be mended by supper.</p><p>They’ll try it again. So will you.</p>`)));
    ev.on('box', (b) => this.show('note', () => this._note(`<div class="sk-top3">${face('pip', 74)}<div><h2>The box</h2><p>${esc(b.say)}</p></div></div><p>${prize(b)}</p>`)));
  }

  // ---------------------------------------------------------------- dialogs and news

  /** Open a dialog now (`fill` writes it first), or after the one that's open. */
  show(id, fill) {
    this.queue.push([id, fill]);
    if (!this.dialog) this._next();
  }

  _next() {
    const [id, fill] = this.queue.shift() ?? [];
    this._fill = ['note', 'meet', 'fresh'].includes(id) ? fill : null; // (written again when its pictures come in)
    if (!id) return;
    if (fill?.() === false) return this._next();
    this.open(id);
  }

  open(id) {
    for (const o of document.querySelectorAll('.overlay')) o.hidden = o.id !== id;
    this.dialog = id;
  }

  close() {
    const was = this.dialog;
    for (const o of document.querySelectorAll('.overlay')) o.hidden = true;
    this.dialog = null;
    this._next();
    if (was === 'tale') this.game.save();
  }

  /** For testing: back to the start, or to the start of a chapter. */
  _testing() {
    $('testing-body').innerHTML = `${this.game.putBy() ? btn('ownback', 'Put my own game back', { cls: 'wax wide' }) : ''}<div class="ts-list">${row({ pic: glyph('arms', 34), title: 'Raid the Airship Dock', sub: 'A turn-based battle, in the steampunk style', act: 'trial', cls: 'card' })}${row({ pic: glyph('targets', 34), title: `Isle fights: ${this.game.turns ? 'turn by turn' : 'as they were'}`, sub: 'Tap to change', act: 'turns' })}${row({ pic: glyph('arms', 34), title: 'Try the Long Hunt', sub: 'From chapter 4, with five heroes', act: 'tryhunt', cls: 'card' })}${this.world.hunt.party.length ? row({ pic: glyph('moon', 34), title: 'Skip eight hours', sub: 'As if you’d closed the game overnight', act: 'skiphours' }) : ''}${CHAPTERS.map((c, i) => row({ pic: `<b class="ts-n">${i + 1}</b>`, title: i ? esc(c.name) : 'The very beginning', sub: i ? `From: ${esc(STEPS.find((s) => s.id === c.steps[0]).goal)}` : 'Choosing who to start with', act: 'restart', id: i })).join('')}</div>`;
    this.open('testing');
  }

  /** Everywhere the tour stops, and the way back. */
  _tour() {
    const pic = { summer: 'chart-home', winter: 'chart-won-frost', evening: 'chart-won-library', raid: 'chart-ship' };
    const stop = (s) => `<button type="button" class="tour-stop ${this.game.touring?.id === s.id ? 'on' : ''}" data-act="tour" data-id="${s.id}"><img src="${paint(pic[s.id] ?? `chart-${s.id}`)}" alt="" draggable="false" /><span><b>${esc(s.name)}</b>${s.where ? `<small>${esc(s.where)}</small>` : ''}</span></button>`;
    $('tour-body').innerHTML = `<div class="tour-stops">${STOPS.filter((s) => s.kind !== 'way').map(stop).join('')}</div><h3 class="tour-more">The quiet isles</h3><div class="tour-stops">${STOPS.filter((s) => s.kind === 'way').map(stop).join('')}</div>${this.game.touring ? btn('endtour', 'Back to my own game', { cls: 'wide' }) : ''}`;
    this.open('tour');
  }

  /** At a stop on the tour. */
  toured(stop) {
    this.art.want('far');
    this.art.want('isles');
    if (stop.kind === 'way') this.art.want(stop.id), this.news(`${stop.name}. Tap what you’d like gathered first`, 'info');
    else if (stop.kind === 'lord') this.art.want(`land-${this.world.exp.land}`), this.news(`${stop.name}, on ${stop.where}. Tap a hero’s face to use their trick`, 'danger');
    else if (stop.kind === 'raid') (this.page = { kind: 'chart', id: 'raid' }), this.show('note', () => this._raidNote(this.world.raid, 'They’re here'));
    else this.news('Look round: tap anything. The Tour tab takes you somewhere else', 'info');
  }

  _note(html) {
    $('note-body').innerHTML = html;
  }

  /** Something about the engine: a piece that's come home, or a letter from the people who'd rather it hadn't. */
  _engineNote({ kind, piece: q }) {
    if (kind === 'got') return this._note(`<div class="sk-top3"><img src="${paint(q.pic)}" alt="" width="78" height="78" /><div><h2>Hold on</h2><p>${esc(q.was)}</p></div></div><p>The cellar’s humming louder.</p>${btn('engine', 'Take it down to the cellar', { cls: 'wax wide' })}`);
    const b = q.bill;
    this._note(`<div class="sk-bill"><small>${esc(COMPANY.name)}</small><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p>${b.lines.map(([t, n]) => `<div><span>${esc(t)}</span><span>${n}</span></div>`).join('')}<div class="sum"><b>To pay</b><b>${esc(b.total)}</b></div><p class="sign">${esc(COMPANY.who)}</p></div><p>${esc(b.after)}</p>`);
  }

  _captainPic(raid) {
    return thumb(this.art, raid.who === 'corsair' ? 'vexa-front-idle' : captainOf(raid).face, 84);
  }

  /** Mr Grimble has set up shop across the way; or packed it in again. */
  _rival({ state, need, gold: g, wins }) {
    const say = { here: ['Mr Grimble’s in town', `He’s put up a stall right opposite, with a sign that says “GRIMBLE’S: LIKE THEIRS BUT CHEAPER”.`, `Sell <b>${need} things</b> by morning and he’ll have to pay up. A hero behind the counter helps, and so does a good window.`],
      won: ['You outsold him', wins >= 3 ? '“I’m not even cross,” says Mr Grimble. “I’ve started buying MY lunch at yours.”' : '“It’s the PIES,” says Mr Grimble, packing up. “Nobody can compete with the pies.”', `<span class="sk-got">${COIN.gold}+${g}</span><span class="sk-got">${glyph('star', 18)}+${SKY.rival.fame} renown</span>`],
      lost: ['Mr Grimble sold more', 'He’s being unbearable about it. He’s bought a hat to be unbearable in.', 'No harm done. He’ll be back in a few days.'] }[state];
    this._note(`<div class="sk-top3">${thumb(this.art, 'trader-front', 84)}<div><h2>${say[0]}</h2></div></div><p>${say[1]}</p><p>${say[2]}</p>`);
  }

  /** The Sky King's one request. */
  _royal(state) {
    const o = this.world.orders.find((q) => q.royal);
    this._note(`<div class="sk-top3">${thumb(this.art, 'royal-front', 84)}<div><small>${state === 'asks' ? 'A letter with a very large seal' : 'By royal appointment'}</small><h2>The Sky King</h2></div></div>${state === 'asks'
      ? `<p>“We are having a birthday. We would rather not say which. Nobody up here can make anything we actually <i>like</i>.</p><p>“Please send <b>${o?.n ?? 6} of the best you’ve got</b>. There is no hurry. It is every year.”</p><p class="sk-note">It’s with your orders, for whenever you can.</p>`
      : `<p>“We ate, wore or otherwise used all of them at once. It was the best birthday since the one with the whale.”</p><p>He’s sent a medal each. Everyone has <b>+6% health and might</b>, walks a little faster, and won’t take it off to sleep.</p>`}`);
  }

  _raidNote(raid, title) {
    this.art.want('far');
    const c = captainOf(raid), n = daysOff(this.world);
    this._note(`<div class="sk-top3">${this._captainPic(raid)}<div><small>${title}</small><h2>${esc(c.name)}</h2><p><b>${esc(planOf(raid).title)}</b></p></div></div><p>${esc(planOf(raid).text)}</p><p>${n ? `${n} ${n === 1 ? 'day' : 'days'} off. Face them when you like, from the chart: going out to meet them early earns more.` : 'Get everyone into their places, and let them come.'} If they win they take some gold, and that’s all.</p>`);
  }

  /** What's in a chapter's chest. */
  _chest({ chapter: c, got }) {
    const thing = { keepsake: (k) => `a keepsake: <b>${esc(SKY.keepsakes[k].name)}</b>`, recipe: (k) => `a recipe: <b>${esc(SKY.meals.list[k].name)}</b>`, book: () => '<b>a book</b>' };
    this._note(`<div class="sk-top3">${thumb(this.art, 'chest-open', 96)}<div><small>Everything done</small><h2>${esc(c.name)}</h2></div></div><p>${prize(got)}${got.fame ? `<span class="sk-got">${glyph('star', 18)}+${got.fame} renown</span>` : ''}</p>
      ${got.found.map((f) => `<p>And ${thing[f.kind](f.k)}.</p>`).join('')}${got.perk ? `<p><b>For good:</b> ${esc(PERKS[Object.keys(got.perk)[0]].toLowerCase())}.</p>` : ''}`);
  }

  /** A goal of the story's done: what it paid, what's new and how it works, and what's next. */
  _freshCard() {
    const w = this.world, list = this.fresh.length ? (this._freshList = this.fresh.splice(0)) : this._freshList, sum = { gold: 0, timber: 0, crystal: 0 }, next = w.goal;
    for (const { got } of list) for (const k in sum) sum[k] += got[k] ?? 0;
    const fresh = list.map((e) => newAt(e.step)), how = fresh.flatMap((f) => f.how), built = fresh.flatMap((f) => f.buildings), now = chapter(w);
    const turned = next && progress(w, now).steps[0].id === next.id && now > 0 ? now : null;
    $('fresh-body').innerHTML = `<h2>${turned ? `Chapter ${turned + 1}` : next ? 'Well done!' : 'That’s the story told'}</h2>${turned ? `<p class="fr-chap">${esc(progress(w, now).name)}</p>` : ''}
      <div class="fr-done">${list.map((e) => `<p><i class="gl-tick on"></i>${esc(e.done.goal)}</p>`).join('')}<p>${prize(sum)}</p></div>
      ${how.length || built.length ? `<h3>New</h3><div class="fr-new">${how.map((h) => `<div class="fr-how">${howPic(h.id, 44)}<p><b>${esc(h.name)}</b>${esc(h.text)}</p></div>`).join('')}
        ${built.length ? `<div class="fr-build"><b>You can now build</b>${built.map((t) => `<span>${thumb(this.art, t, 50)}<small>${esc(SKY.buildings[t].name)}</small></span>`).join('')}</div>` : ''}</div>` : ''}
      ${next ? `<div class="fr-next"><small>Next</small><b>${esc(next.goal)}</b><p>${esc(next.why)}</p>${btn('lead', 'Show me', { id: next.id, cls: 'wax wide' })}</div>` : '<p>There are always more isles drifting by, and deeds to be done.</p>'}`;
  }

  /** Someone new: who they are and what they do. */
  _meet(id, line = 'join') {
    const c = CAST[id], again = ['boards', 'passed'].includes(line);
    this.art.want('book');
    $('meet-body').innerHTML = `
      <div class="meet-top" style="--guild:${COLOUR[id]}"><img class="meet-figure solo" src="${this.art.picture(`big-${id}`, 420, 560)}" alt="" /></div>
      <h2>${esc(c.name)} <small>${esc(c.epithet)}</small></h2>
      ${line === 'boards' ? '<p><b>Wants to come along</b></p>' : ''}
      <p class="meet-says">“${esc(c[line] ?? c.join)}”</p>
      ${again && line === 'passed' ? '' : `<p>${esc(c.bio)}</p>`}
      <ul class="meet-list"><li><b>${esc(c.trait[0])}.</b> ${esc(c.trait[1])}</li><li><b>${esc(c.trick[0])}</b> (from level ${SKY.growth.ability}). ${esc(c.trick[1])}</li></ul>`;
  }

  /** Somebody new, met on a quiet isle. */
  _befriended({ way, pet, who }) {
    const p = pet && SKY.pets[pet], h = pet && this.world.heroes.find((q) => q.pet === pet);
    this._note(pet ? `<div class="sk-top3">${thumb(this.art, `pet-${pet}`, 92)}<div><h2>${esc(p.name)}</h2><p>${h ? `It’s decided it lives with ${esc(h.name)} now.` : 'It’s coming home with you.'}</p></div></div><p><b>${esc(p.text)}.</b></p><p class="sk-note">You can change who it lives with on a hero’s Gear page.</p>`
      : `<div class="sk-top3">${thumb(this.art, `${VISITORS[who].looks}-front`, 92)}<div><h2>${esc(VISITORS[who].name)}</h2><p>“${esc(VISITORS[who].meet)}”</p></div></div><p>One more visitor for your shops, from now on, met on ${esc(SKY.wayside.list[way].name)}.</p>`);
  }

  /** How a trip went. */
  _tale({ isle, won, tally, star, minutes, last, wages, extra, hatched, score, prize: got, second }) {
    const line = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
    const did = star ? { osric: 'and says it was the soup', gwen: 'and has told everyone twice', pip: 'and denies everything', amity: 'to her own great surprise', merrick: 'mostly on purpose', bjorn: 'and hugged the losers', rowan: 'and barely looked up', caspian: 'and has added a verse', vexa: 'and would like that kept quiet', nib: 'and has asked if it’s real' }[star.id] : '';
    $('tale-body').innerHTML = `
      <h2>${last ? 'The skies are yours!' : isle.def.fair ? 'A day at the fair' : isle.way ? (won ? `A quiet day at ${esc(isle.def.name)}` : 'Home early') : won ? `${esc(isle.def.name)} won` : 'Home, in one piece'}</h2>
      ${star ? `<div class="tale-star">${face(star.id, 60)}<p><b>${esc(star.name)}</b> did the most, ${did}.</p></div>` : ''}
      <ul class="tale-list">${line('Gold', `+${Math.round(tally.gold + (extra ?? 0))}`)}${wages ? line('Of which, wages', `−${wages}`) : ''}${tally.timber ? line('Timber', `+${tally.timber}`) : ''}${tally.crystal ? line('Crystal', `+${tally.crystal}`) : ''}${isle.def.fair || isle.way ? '' : line('Foes beaten', tally.slain)}${line('Away for', span(minutes))}${tally.found.map((k) => line('Found', esc(k))).join('')}${score !== null ? line('Score', `${score}${score >= this.world.today.best ? ', your best' : ''}`) : ''}${got ? line('Prize', prize(got)) : ''}${hatched ? line('Hatched!', SKY.pets[hatched].name) : ''}</ul>
      ${second ? `<div class="tale-star">${face(second.crew[0], 50)}<p>Meanwhile ${second.crew.map((id) => esc(CAST[id].name)).join(', ').replace(/, ([^,]*)$/, ' and $1')} took the little ship out: <b>+${second.gold} gold, ${second.timber} timber, ${second.crystal} crystal</b>.</p></div>` : ''}
      ${won && !isle.drift && !isle.today && !isle.way ? `<p><b>${esc(isle.def.mark.name)}</b> is ours: ${esc(isle.def.mark.says[0].toLowerCase())}. There’s room on it for two more buildings.</p>` : ''}
      <p>${last ? 'The Upside-Down Isle is the right way up, and its king says that he can see your point. Isles keep drifting by, each tougher than the last, and there’s a town to be getting on with.' : isle.way ? 'There’ll be another within reach tomorrow.' : won ? (isle.drift ? 'It drifts on. Another will be along.' : isle.today ? 'There’ll be a different one tomorrow.' : '') : 'It was a near thing. Learn some skills, cook something, share out the keepsakes, and try again.'}</p>`;
  }

  /** What happened while the game was closed. */
  away({ minutes, gold: g, xp, tales, post: letters, full, hunt }) {
    this.show('away', () => {
      $('away-body').innerHTML = `
        <h2>While you were away</h2><p class="away-span">${span(minutes)}</p>
        <ul class="tale-list">${g ? `<li><span>In the shops’ tills${full ? ' (one’s full)' : ''}</span><b>+${g} gold</b></li>` : ''}${xp ? `<li><span>Learnt at the Training Yard, each</span><b>+${xp} xp</b></li>` : ''}</ul>
        ${hunt ? huntNews(this.world, hunt) : ''}
        ${tales.map((t) => `<div class="tale-star">${face(t.hero.id, 60)}<p>${esc(t.text)} <b>+${t.gold} gold${t.timber ? `, ${t.timber} timber` : ''}${t.crystal ? `, ${t.crystal} crystal` : ''}${t.keepsake ? `, ${esc(SKY.keepsakes[t.keepsake].name)}` : ''}</b></p></div>`).join('')}
        ${(letters ?? []).map((l) => `<div class="sk-letter"><small>A letter from ${esc(l.hero.name)}</small><p>${esc(l.text)}</p></div>`).join('')}
        ${tales.length || letters?.length || hunt || !this.world.open('errands') ? '' : '<p>Next time, send someone on an errand before you go. They’ll write, and come back with a story.</p>'}`;
    });
  }

  /** Something on the way that wants an answer; then, what came of it. */
  _choice(node, got = null) {
    const w = this.world, c = choiceOf(node.choice);
    this.choosing = node;
    $('choice-body').innerHTML = got
      ? `<h2>${esc(c.title)}</h2><p>${esc(got.say)}</p><p>${prize(got)}${got.keepsake ? `<span class="sk-got">${esc(SKY.keepsakes[got.keepsake].name)}</span>` : ''}${got.book ? '<span class="sk-got">A book</span>' : ''}${got.egg ? '<span class="sk-got">An egg</span>' : ''}${got.recipe ? `<span class="sk-got">${esc(SKY.meals.list[got.recipe].name)}</span>` : ''}</p>${btn('chosen', got.fight ? 'Here we go' : 'On we go', { cls: 'wax wide' })}`
      : `<div class="sk-top3">${thumb(this.art, c.who, 84)}<div><h2>${esc(c.title)}</h2></div></div><p>${esc(c.ask)}</p>${optionsFor(w, c.id).map((o) => btn('option', `${o.hero ? face(o.hero, 30) : ''}<span>${esc(o.text)}</span>`, { id: o.i, cls: 'wide left', off: !o.can })).join('')}`;
  }

  /** Two of them, having a word. */
  _scene(friends, step) {
    const [title, ...lines] = friends.scenes[step], [a, b] = friends.pair, last = step === 2;
    this._note(`<div class="sc-pair">${face(a, 76)}${face(b, 76)}</div><h2>${esc(title)}</h2>${lines.map(([who, t]) => `<p class="sc-line ${who === a ? 'l' : 'r'}"><b>${esc(CAST[who].name)}</b>${esc(t)}</p>`).join('')}<p class="sk-note">${last ? `They’ve a trick for two now. <b>${esc(friends.duet.name)}</b>: ${esc(friends.duet.text.charAt(0).toLowerCase() + friends.duet.text.slice(1))}.` : `Closer now: +${Math.round(SKY.bonds.might[step + 1] * 100)}% might side by side.`}</p>`);
  }

  _evening() {
    this.page = null;
    this.closeSheet();
    this.game.view.look('home');
    const w = this.world, s = sceneReady(w);
    this.news(w.evening.games.length ? 'The lamps are lit. Tap a red dice for a game' : w.heroes.some((h) => h.at === 'home') ? 'The lamps are lit. Everyone’s by the fire' : 'The lamps are lit. Everybody’s out hunting', 'good');
    if (!s) return;
    seeScene(w, s);
    this.show('note', () => this._scene(s.friends, s.step));
  }

  _morning(n) {
    this.closeSheet();
    this.news(n.rent ? `Day ${n.day}. Rents: +${n.rent} gold${n.timber ? `, ${n.timber} timber` : ''}${n.crystal ? `, ${n.crystal} crystal` : ''}${n.tonic ? `, ${n.tonic} tonic` : ''}` : 'Morning', 'good');
    if (n.net || n.netted) this.news(n.net ? `In the nets this morning: ${SKY.keepsakes[n.net].name}` : `In the nets this morning: 3 ${n.netted}`, 'good');
  }

  news(text, mood = 'info') {
    if (!text) return;
    this._cryUntil = performance.now() + 3600 + text.length * 25;
    this._toastText(text, mood, true);
  }

  /** `text` is news, or the goal: what to do, why, and a picture for it. */
  _toastText(text, mood, cry) {
    const el = $('sk-toast'), quest = Array.isArray(text), key = String(text);
    if (!cry && this._last.toast === key) return;
    this._last.toast = key;
    el.className = `sk-toast ${mood} ${quest ? 'quest' : ''}`;
    $('sk-toast-pic').innerHTML = img(quest ? text[2] : icon({ good: 'good', warn: 'warn', danger: 'danger' }[mood] ?? 'tell'), quest ? 44 : 34);
    $('sk-toast-text').innerHTML = quest ? `<b>Quest: ${esc(text[0])}.</b> ${esc(text[1])}` : esc(text);
    el.hidden = false;
    if (!cry) return;
    void el.offsetWidth;
    el.classList.add('cried');
  }

  _goalNews() {
    this._last.toast = null;
  }

  /** With no news to tell, it says what to aim for. */
  _goal(w) {
    if (w.exp?.hunt) return w.exp.finds.length ? 'A chest! Tap it before it goes' : w.exp.resting ? 'Catching their breath' : w.exp.boss ? 'All together now!' : w.fighting ? 'They’re in the thick of it' : 'Off to find some more';
    if (w.scene === 'isle') return w.exp.quiet ? (w.exp.won ? 'That’s the lot. Sail home when you’re ready' : 'Tap what you’d like gathered next') : w.exp.won ? 'Won! Sail home when you’re ready' : w.fighting ? 'Tap a foe to mark it. Tap a face to use their trick' : 'Tap a sign to lead the way';
    if (w.phase === 'raid') return `${raidersLeft(w)} still to beat. Tap a foe to mark it`;
    if (w.phase === 'prep') return 'Everyone to their places';
    if (w.phase === 'evening') return w.evening.games.length > w.evening.played.length ? 'Tap a red dice for a game' : 'A quiet evening';
    if (w.raid?.here) return `${captainOf(w.raid).name} is at the door`;
    const s = w.goal;
    return s ? [s.goal, s.why, SKY.isles.some((i) => i.id === s.id) ? paint(`chart-${s.id}`) : s.to === 'sail' ? paint('chart-ship') : icon({ hall: 'build', build: 'build', shops: 'shops', heroes: 'heroes', orders: 'orders' }[s.to] ?? 'chart')] : 'The skies are yours. See what drifts by';
  }

  /** A tap on it goes to wherever the goal is. */
  _toast() {
    const w = this.world;
    if (w.scene === 'isle') return this.game.view.look('party');
    if (!['day'].includes(w.phase)) return;
    if (!w.raid?.here && w.goal) this.leading = w.goal.id;
    const to = w.raid?.here ? 'sail' : w.goal?.to;
    if (to === 'hall') return this.look(w.hall);
    if (to === 'chart') return this._open({ kind: 'chart', id: w.goal.id === 'raid' && w.raid ? 'raid' : w.goal.id });
    if (to) this.toggle(to, true);
  }

  /** Goals, deeds, your name, and how things work. */
  _goals(tab) {
    this.toggle('goals', true);
    this.tab = tab;
    this.chap = null;
  }

  /** Below decks. */
  _hold() {
    if (this.world.phase === 'raid' || this.world.phase === 'prep') return;
    this.world.lookInHold();
    this._open({ kind: 'hold' });
  }

  /** Have the arrow show the way to a goal (or stop). */
  _lead(id) {
    const on = this.leading !== id;
    this.closeSheet();
    this.page = null;
    if (this.dialog === 'fresh') this.close();
    this.leading = on ? id : null;
    if (!on) return;
    if (this.world.scene === 'home') this.game.view.look('home');
    // Nothing to tap just now: say how it's done, at least.
    const t = Object.values(TASKS).flat().find((q) => q.id === id);
    if (t && !whereTo(this, this.world, id)) (this.leading = null), this.news(t.how, 'info');
  }

  // ---------------------------------------------------------------- sheets and pages

  toggle(key, on = false) {
    // (From a page: what's asked for takes its place; the plate that's lit puts it away.)
    const was = this.page?.kind;
    if (was) this.page = null;
    if (key === 'chart') return was === 'chart' ? undefined : this._open({ kind: 'chart', id: this.leading ? placeOf(this.leading) : undefined });
    if (key === 'orders' && this.sheet !== 'orders') this.tab = null;
    if (this.sheet === key && !on) return this.closeSheet();
    const v = this.game.view;
    v.placing = v.moving = v.aim = null;
    this.selected = null;
    v.selected = null;
    this.sheet = key;
    this._last.sheet = null;
    $('sk-body').scrollTop = 0;
  }

  /** Home, seen from this far off: further to see raiders coming, or the plots on the other isles. */
  _wide(zoom) {
    this.game.view.look('home');
    this.game.view.zoom = zoom;
  }

  /** Look at a building, or a won isle. */
  look(b) {
    const v = this.game.view;
    if (!b) return;
    if (b.shop) return this._open({ kind: 'shop', id: b.type });
    this.toggle('place', true);
    this.selected = b;
    v.selected = b.def.mark ? `isle:${b.id}` : b.id;
    if (b.def.mark) v.look([b.x, b.z]);
  }

  closeSheet() {
    const v = this.game.view;
    if (v?.placing || v?.moving) this._wide(1);
    this.sheet = null;
    this.selected = null;
    this.tab = null;
    this.sure = null;
    if (v) v.placing = v.moving = v.aim = v.selected = null;
    this._last.sheet = null;
  }

  _open(page) {
    this.closeSheet();
    this.page = page;
    this._cryUntil = 0; // (old news would sit over its title)
    this._last.page = null;
    this._pageScroll = 0;
    if (page.kind === 'shop') this.art.want(`shop-${page.id}`);
    if (page.kind === 'chart') this.art.want('isles');
    this.game.sound.hear('page');
  }

  _act(el) {
    if (!el || el.disabled) return;
    const { act, id = '' } = el.dataset, w = this.world, v = this.game.view, p = this.page, [a, b] = id.split('/');
    this.game.sound.hear('tap');
    const sheet = (k) => this.toggle(k, true);
    ({
      // the bottom row
      dock: () => (id === 'sail' && w.phase === 'evening' ? this.toggle('evening') : this.toggle(id)),
      open: () => sheet(id),
      collect: () => collectAll(w) && this.news('Tills emptied', 'good'),
      place: () => ((v.placing = id), this._wide(this.world.isles.some((q) => q.state === 'home') ? 0.5 : 0.78)),
      unplace: () => (v.placing = v.moving = null),
      move: () => ((v.moving = w.buildings.find((q) => String(q.id) === id)), (this.sheet = 'build'), this._wide(this.world.isles.some((q) => q.state === 'home') ? 0.5 : 0.78)),
      sell: () => (this.sure === Number(id) ? w.sell(Number(id)) && this.closeSheet() : (this.sure = Number(id))),
      grow: () => w.grow(Number(id)),
      growmark: () => w.growMark(id),
      moor: () => w.moor(a, SKY.home.towSlots.indexOf(w.isle(b).slot)),
      hall: () => w.upgradeHall(),
      bench: () => w.addBench() && this.news('Budge up! Another bench at the long table', 'good'),
      look: () => ((this.page = null), this.look(w.buildings.find((q) => String(q.id) === id))),
      mark: () => ((this.page = null), v.look([w.isle(id).x, w.isle(id).z]), this.look(w.isle(id))),
      shop: () => (w.building(id)[0] ? this._open({ kind: 'shop', id }) : sheet('build')),
      hero: () => this._open({ kind: 'book', id }),
      tab: () => (p && p.kind !== 'chart' ? ((p.tab = id), (this._pageScroll = 0), (p.errands = false)) : (this.tab = id)),
      claim: () => claim(w, id),
      claimtask: () => w.claimTask(id),
      chest: () => w.claimChest(id),
      lead: () => this._lead(id),
      chap: () => (this.chap = id === '' ? null : Number(id)),
      hold: () => this._hold(),
      give: () => { const h = w.heroes.find((q) => q.at === 'home' && !q.keepsake) ?? w.heroes.find((q) => q.at === 'home'); if (h) this._open({ kind: 'book', id: h.id, tab: 'gear' }); },
      fill: () => fillOrder(w, Number(id)),
      buyfind: () => buyFind(w, Number(id)),
      find: () => ((this.page = null), v.look([w.hero(id).x, w.hero(id).z])),
      box: () => buyBox(w),
      swap: () => swap(w, id),
      read: () => w.readBook(id) && this.news(`${w.hero(id).name} has read it twice. A skill point to spend`, 'good'),
      figure: () => w.setFigurehead(id),
      another: () => w.callAnother(),
      drill: () => w.drill(id),
      // setting off, and the end of the day
      hunter: () => this._hunter(id),
      huntall: () => w.sendHunting(w.heroes.filter((h) => h.at === 'home').sort((p, q) => q.level - p.level).map((h) => h.id)) && this.news('Off they go. They’ll keep at it while you’re away', 'good'),
      huntback: () => w.callHunters() && this.news('Everyone’s home', 'good'),
      huntget: () => { const got = w.collectHunt(); if (got) this.news(`+${got.gold} gold, ${got.scrap} scrap, ${got.xp} xp each`, 'good'); },
      watch: () => w.watchHunt(),
      leavehunt: () => w.leaveHunt(),
      tryhunt: () => ((this.queue = []), this.close(), this.game.tryHunt()),
      skiphours: () => ((this.queue = []), this.close(), this.game.skipHours(8)),
      crew: () => w.toggleCrew(id) || this.news(`The ship takes ${w.partySize}: raise your Hall for more`, 'warn'),
      helm: () => (this.helm = !this.helm),
      chart: () => this._open({ kind: 'chart' }),
      sail: () => w.sail() && this.closeSheet(),
      day: () => w.callItADay() || this.news(w.step < 2 ? 'There’s a trip to make first' : 'Not just now', 'warn'),
      morning: () => { for (const g of w.evening.games) played(w, g.id, null); w.nextDay(); },
      game: () => this._askGame(id),
      play: () => this._play(id),
      skip: () => (played(w, id, null), this.close()),
      // pages
      closepage: () => (this.page = null),
      engine: () => { if (this.dialog) this.close(); this._open({ kind: 'engine' }); },
      piece: () => (p.piece = a),
      fit: () => w.fitPiece(a) && ((p.piece = a), (this._pageScroll = 0), this.game.save()),
      outside: () => { this.page = null; const { at: [x, z] } = SKY.home.land; v.rising = 0; v.look([x, z]); },
      tour: () => (this.close(), this.game.tour(id)),
      endtour: () => (this.close(), this.game.endTour()),
      opentour: () => this._tour(),
      restart: () => ((this.queue = []), this.close(), this.game.restart(Number(id))),
      trial: () => ((this.queue = []), this.close(), this.game.trial()),
      turns: () => (this.game.setTurns(!this.game.turns), this._testing()),
      ownback: () => ((this.queue = []), this.close(), this.game.ownBack()),
      nextpage: () => this._open({ ...p, id: p.kind === 'book' ? nextHero(w, p.id) : nextShop(w, p.id), node: null, errands: false }),
      pick: () => (p.id = id),
      'begin-with': () => { this.page = null; this.game.begin(id); },
      part: () => ((p.part = id), (p.tab = 'part')),
      improve: () => improve(w, Number(a), b),
      till: () => { const n = collect(w, Number(id)); if (n) this.news(`+${n} gold`, 'good'); },
      keeper: () => mind(w, Number(a), b || null) || this.news('They’re not home', 'warn'),
      spec: () => specialise(w, Number(a), b),
      chip: () => chipIn(w, id),
      cook: () => w.cook(id),
      curio: () => buyCurio(w, Number(id)),
      polish: () => w.polish(id),
      brew: () => w.brew(id),
      node: () => (p.node = p.node === id ? null : id),
      learn: () => w.learnSkill(a, Number(b)),
      unlearn: () => w.unlearn(id),
      carry: () => w.carry(a, b || null),
      pet: () => w.givePet(a, b || null),
      errands: () => (p.errands = true),
      noerrand: () => (p.errands = false),
      errand: () => sendOnErrand(w, p.id, id) && (this.page = null),
      scene: () => { const f = FRIENDS.find((q) => q.pair.join('+') === a); this.show('note', () => this._scene(f, Number(b))); },
      course: () => w.chooseIsle(id) && ((this.page = null), sheet('sail')),
      prepare: () => w.prepareRaid(),
      // before and in a fight
      post: () => ((v.posting = v.posting === id ? null : id), (v.trapping = null)),
      trap: () => ((v.trapping = v.trapping === id ? null : id), (v.posting = null)),
      begin: () => w.beginRaid() && ((v.posting = v.trapping = null), this.art.want('far')),
      trick: () => w.trick(id) || this.game.view.look([w.hero(id).x, w.hero(id).z]),
      kind: () => w.strikeFirst(id),
      unmark: () => w.clearMarks(),
      auto: () => w.setAuto(!w.exp.auto),
      spell: () => ((v.aim = v.aim === id ? null : id), (v.aimAt = null)),
      drink: () => w.drink(id) || this.news('Nothing to use it on', 'warn'),
      recall: () => this._recall(),
      option: () => { const n = this.choosing, got = w.choose(n.i, Number(id)); if (got) this._choice(n, got); },
      chosen: () => this.close(),
    })[act]?.();
    if (act !== 'move' && act !== 'sell') this.sure = null;
    this._last.sheet = this._last.page = this._last.dock = null;
    this.game.save();
  }

  /** On the hunt's sheet, a tap on a face sends them out, or calls them home. */
  _hunter(id) {
    const w = this.world, h = w.hero(id);
    if (h.at === 'hunt') return void (w.callHunters(id) && this.news(`${h.name} is home`, 'info'));
    if (w.hunt.party.length >= SKY.hunt.party) return this.news(`There’s room for ${SKY.hunt.party} at the camp`, 'warn');
    if (!w.sendHunting([id])) this.news('Not just now', 'warn');
  }

  _recall() {
    const w = this.world;
    if (w.exp?.won || performance.now() < (this._recallUntil ?? 0)) return w.recall() && this.closeSheet();
    this._recallUntil = performance.now() + 3000;
    this.news('Give up here and go home? Tap again', 'warn');
  }

  // ---------------------------------------------------------------- games

  _askGame(id) {
    const w = this.world, G = GAMES[id], g = w.evening?.games.find((q) => q.id === id), best = w.best[id];
    if (!g || w.evening.played.includes(id)) return;
    this.closeSheet();
    this.art.want('book');
    this.show('game-ask', () => {
      $('game-ask-body').innerHTML = `<div class="tale-star">${face(g.host, 74)}<div><h2>${esc(G.name)}</h2><p>${esc(G.how)}</p></div></div><p class="sk-note">${esc(G.gives)}.${best ? ` Your best: ${Math.round(best * 100)}%.` : ''} It takes less than a minute.</p><div class="sk-two">${btn('skip', 'Sit this one out', { id })}${btn('play', 'Play', { id, cls: 'wax' })}</div>`;
    });
  }

  /** Put a game on the screen; `done` gets the score. */
  _play(id, done = null) {
    const w = this.world, G = GAMES[id], g = w.evening?.games.find((q) => q.id === id), host = g?.host ?? 'osric';
    this.open('game');
    $('game-name').textContent = G.name;
    $('game-over').hidden = true;
    this.stage?.stop();
    this.stage = new Stage($('game-stage'), {
      art: this.art, sound: this.game.sound, host,
      end: (score, extra) => {
        const got = done ? done(score) : played(w, id, score, extra);
        this.game.sound.hear(score > 0.6 ? 'joy' : score > 0.25 ? 'up' : 'sad');
        const words = done ? (score > 0.8 ? 'A fine landing: the party’s stronger for the whole trip' : score > 0.4 ? 'A fair landing. It helps a bit' : 'Everyone’s a bit green') : [got?.gold ? `+${got.gold} gold` : '', got?.xp ? `Everyone at home: +${got.xp} xp` : '', got?.potions ? `${got.potions} ${got.potions === 1 ? 'potion' : 'potions'}` : '', got?.stock ? 'The next meal will do more good' : '', got?.bond ? 'He gets on better with everyone' : '', got?.renown ? `+${got.renown} renown` : '', got?.recipe ? `And a recipe: ${SKY.meals.list[got.recipe].name}` : ''].filter(Boolean).join('. ');
        $('game-line').textContent = extra.line ?? '';
        $('game-got').textContent = words;
        $('game-over').hidden = false;
        this.game.save();
      },
    });
    PLAY[id](this.stage);
  }

  // ---------------------------------------------------------------- a tap on the sky

  tap(px, py) {
    const w = this.world, v = this.game.view;
    if (v.aim) return void (w.cast(v.aim, ...v.toGround(px, py)) && (v.aim = null));
    if (v.placing || v.moving) {
      const i = v.pickPlot(w, px, py);
      if (i < 0) return;
      if (v.moving ? w.move(v.moving.id, i) : w.build(v.placing, i)) this.closeSheet(), this.game.save();
      return;
    }
    if (w.phase === 'prep') {
      const [x, z] = v.toGround(px, py), t = nearTrap(w, x, z), h = v.pick(w, px, py)?.hero;
      if (v.trapping) return void (setTrap(w, v.trapping, x, z) && ((v.trapping = null), this.game.sound.hear('thud')));
      if (t) return void takeTrap(w, t.id);
      // (The first tap chooses them; another's for a look at them.)
      if (h) return void (h.id !== v.posting ? (v.posting = h.id) : this._open({ kind: 'book', id: h.id }));
      if (v.posting) post(w, v.posting, x, z), this.game.sound.hear('tap');
      return;
    }
    const hit = v.pick(w, px, py);
    if (hit?.kind === 'foe') return void w.mark(hit.foe.id);
    if (hit?.kind === 'find') return void w.openFind(hit.find.id);
    if (hit?.kind === 'dice') return this._askGame(hit.game);
    // Wherever they are, a tap on a hero opens their page. (Tricks are on the faces along the bottom.)
    if (hit?.kind === 'hero') return this.game.sound.hear('page'), this._open({ kind: 'book', id: hit.hero.id });
    if (w.exp?.hunt) return;
    if (hit?.kind === 'spot') return void w.gather(hit.spot);
    if (hit?.kind === 'board') return void this.toggle('orders');
    if (hit?.kind === 'node') return void (hit.node !== w.exp.goal && w.goTo(hit.node));
    if (w.scene === 'home' && w.phase !== 'raid') {
      if (hit?.kind === 'merchant') return this.look(w.building('market')[0]);
      if (hit?.kind === 'building') {
        const b = hit.building;
        // A full till is emptied as you go by.
        if (tillReady(w, b)) return void (collect(w, b.id), this.game.save());
        return this.look(b);
      }
      if (hit?.kind === 'mark') return this.look(hit.isle);
      if (hit?.kind === 'ship' && w.phase === 'day') return this.toggle('sail');
    }
    if (this.sheet) this.closeSheet();
  }

  // ---------------------------------------------------------------- each frame

  update() {
    const w = this.world;
    if (this.art.loads !== this._last.loads && this.dialog) this._fill?.();
    if (this.art.loads !== this._last.loads) (this._last.loads = this.art.loads), (this._last.sheet = this._last.page = null);
    this._where(w);
    this._top(w);
    this._dock(w);
    this._sheet(w);
    this._page(w);
    if (performance.now() > this._cryUntil) this._toastText(this._goal(w), 'info', false);
    this._lordBar(w);
    this._huntBar(w);
    if (this.fresh.length && !this.dialog && !this.game.touring && performance.now() > this._freshAt && w.scene === 'home' && ['day', 'evening'].includes(w.phase) && ['berth', 'unloading'].includes(w.ship.state) && !this.game.view.placing) this.show('fresh', () => this._freshCard());
    // A piece of the engine's come home, or the Company's heard about it.
    if (!this.dialog && !this.page && !this.sheet && !this.fresh.length && !this.game.touring && w.scene === 'home' && w.phase === 'day' && w.ship.state === 'berth' && !this.game.view.placing && w.open('engine') && (this.game.view.rising ?? 1) >= 1) {
      const news = engineNews(w);
      if (news) w.heard.push(news.key), this.show('note', () => this._engineNote(news));
    }
    this._point(w);
    // The first flight a player takes the helm for: once she's off, it's their turn.
    if (this.helm && w.ship.state === 'leaving' && w.ship.t > 1.2 && !this.dialog) (this.helm = false), this._play('storm', (score) => (w.ship.landing = score));
    this._measure();
    this.game.sound.feel(this.page?.kind === 'bar' ? 'evening' : w.scene === 'isle' ? (w.fighting ? 'fight' : 'day') : w.phase === 'evening' ? 'evening' : w.phase === 'raid' ? 'fight' : 'day');
  }

  /** The arrow: to the goal that's been asked about, or, for a beginner who's stopped, to what there is to do. */
  _point(w) {
    const el = $('sk-point'), now = performance.now();
    if (this.leading && !(this.leading === w.goal?.id || Object.values(TASKS).some((l) => l.some((t) => t.id === this.leading && ['open', 'later'].includes(taskState(w, t)))))) this.leading = null;
    const id = this.dialog || this.page?.kind === 'bar' ? null : this.leading ?? (this.hints && !this.game.touring && now - this._touched > 4500 ? hint(w) : null);
    let p = id && whereTo(this, w, id);
    if (p?.going) p = null;
    if (el.hidden === Boolean(p)) el.hidden = !p;
    if (!p) return;
    if (this._last.say !== p.say) (this._last.say = p.say), (el.firstElementChild.textContent = p.say);
    el.classList.toggle('below', p.below);
    el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    // (The words keep to the screen, whatever the arrow points at.)
    const half = el.firstElementChild.offsetWidth / 2 + 8;
    el.style.setProperty('--nudge', `${Math.round(Math.max(half - p.x, 0) + Math.min(innerWidth - half - p.x, 0))}px`);
  }

  /** Which dress the screen is in: light and airy over your own town, or framed in wood once something's open (skin.css). */
  _where(w) {
    const home = w.scene === 'home' && ['day', 'evening'].includes(w.phase), p = this.page?.kind, airy = home && !this.sheet && !p;
    const key = `${home}${p}${airy}${w.phase}${w.ship.state}${w.tripsLeft > 0}${w.step}${w.scene}${w.stats.trips > 0}${w.fitted}${w.isles.filter((i) => i.state === 'home').length}`;
    if (this._last.where === key) return;
    this._last.where = key;
    const on = { airy, 'page-dock': home && p && !['bar', 'book', 'engine'].includes(p), // (a hero's page and the engine room have the whole screen)
      'page-chart': p === 'chart' };
    for (const k in on) document.body.classList.toggle(k, Boolean(on[k]));
    $('sk-journal').hidden = !airy || !w.heroes.length;
    $('sk-hold').hidden = !(airy && w.stats.trips > 0) && !(w.scene === 'isle' && !w.exp?.hunt && !p);
    $('sk-trip').hidden = !airy || !w.open('chart') || w.phase !== 'day' || w.ship.state !== 'berth' || w.tripsLeft < 1 || !w.sights.length;
    $('sk-hunt').hidden = !airy || !w.open('hunt') || w.ship.state !== 'berth' || Boolean(this.game.touring);
    $('sk-cellar').hidden = !airy || Boolean(this.game.touring) || !w.open('engine') || !toFit(w).length;
    $('sk-zoom').hidden = !airy;
  }

  _html2(el, key, text) {
    if (this._last[key] !== text) (this._last[key] = text), (el.textContent = text), (el.hidden = !text);
  }

  _html(id, key, html) {
    if (this._last[key] === html) return false;
    this._last[key] = html;
    $(id).innerHTML = html;
    return true;
  }

  _top(w) {
    const isle = w.scene === 'isle', fight = isle || w.phase === 'raid', t = this._tier && this._tierAt > performance.now() - 700 ? this._tier : ((this._tierAt = performance.now()), (this._tier = tier(w)));
    w.famed = t.i;
    // On the way it's what's in the hold that counts.
    const n = waiting(w) + toClaim(w).length;
    if (this._last.waiting !== n) (this._last.waiting = n), ($('sk-journal').lastElementChild.textContent = n || ''), ($('sk-journal').lastElementChild.hidden = !n);
    this._html2($('sk-hold').lastElementChild, 'holding', isle && w.hold.things.length ? `${w.hold.things.length}` : '');
    const res = (pic, n, name) => `<span class="res" title="${name}">${pic}<b>${n}</b></span>`;
    const e = w.exp, mats = w.mats.timber || w.mats.crystal || w.step > 1;
    const right = e?.hunt ? `<span class="res ren"><b>The Wilds</b><small>${e.tally.slain} beaten</small></span>` : isle ? `<span class="res ren"><b>${esc(e.isle.def.name)}</b><small>${{ arriving: 'Coming in to land', gather: 'Back to the ship', departing: 'Homeward' }[w.ship.state] ?? (e.quiet ? `${e.spots.filter((s) => s.done).length}/${e.spots.length} gathered` : e.won ? 'Won!' : `${e.nodes.filter((n) => n.done && n.kind !== 'landing').length}/${e.nodes.length - 1}`)}</small></span>`
      : w.phase === 'raid' ? `<span class="res ren hp"><b>${SKY.hall[w.hall.level - 1].name}</b>${bar(w.hall.hp / w.hall.maxHp)}</span>`
      : `<span class="res ren ${/ /.test(t.name) ? '' : 'one'}">${glyph('star', 20)}<b>${t.name}</b>${bar(t.part)}</span>`;
    this._html('sk-top', 'top', `${isle && !e.hunt ? res(glyph('chest', 21), Math.floor(w.hold.gold), 'Gold in the hold') : res(gold(21), Math.floor(w.gold), 'Gold')}${mats && !fight ? res(COIN.timber, w.mats.timber, 'Timber') + res(COIN.crystal, w.mats.crystal, 'Crystal') : ''}${right}`);
    for (const [id, on] of [['sk-speed', fight], ['sk-pause', fight]]) if ($(id).hidden === on) $(id).hidden = !on;
    const key = `${this.game.speed}${this.game.paused}`;
    if (this._last.time !== key) (this._last.time = key), ($('sk-speed').textContent = `${this.game.speed}×`), ($('sk-pause').innerHTML = `<i class="ic ${this.game.paused ? 'play' : 'pause'}"></i>`);
  }

  /** On the hunt: how near something big is to waking up, and its entrance when it does. At home: what's waiting at the camp. */
  _huntBar(w) {
    const e = w.exp?.hunt ? w.exp : null, el = $('sk-trouble'), show = Boolean(e) && !e.boss, n = e?.entrance, card = $('sk-enter');
    if (el.hidden === show) el.hidden = !show;
    if (show) {
      const full = troubled(w);
      if (this._last.trouble !== full) (this._last.trouble = full), (el.querySelector('b').textContent = full ? 'Something’s waking up…' : 'Trouble');
      el.querySelector('u').style.width = `${(100 * w.hunt.trouble) / SKY.hunt.trouble}%`;
    }
    if (card.hidden === Boolean(n)) {
      card.hidden = !n;
      if (n) (card.querySelector('small').textContent = w.hunt.bosses ? 'Back again, and crosser' : 'Something has woken up'), (card.querySelector('b').textContent = n.foe.def.name), (card.querySelector('span').textContent = `“${n.foe.def.says}”`);
      document.body.classList.toggle('entrance', Boolean(n));
    }
    if ($('sk-hunt').hidden) return;
    const got = waitingFor(w), sum = !w.hunt.party.length ? '' : troubled(w) ? '!' : got?.full ? 'Full' : got?.gold ? `+${got.gold}` : '';
    this._html2($('sk-hunt').lastElementChild, 'huntsum', sum);
  }

  _lord() {
    return this.world.foes.find((f) => f.alive && (f.def.lord || f.def.captain) && f.awake);
  }

  _lordBar(w) {
    const lord = this._lord(), el = $('sk-lord');
    if (el.hidden === Boolean(lord)) el.hidden = !lord;
    if (!lord) return;
    if (this._last.lord !== lord.def.name) (this._last.lord = lord.def.name), (el.querySelector('b').textContent = lord.def.name);
    el.querySelector('u').style.width = `${(100 * lord.hp) / lord.maxHp}%`;
    return w;
  }

  /** The badge on a plate: a number of things waiting, or !. */
  _badge(w, key) {
    if (key === 'build') return w.goal?.to === 'build' && Object.keys(SKY.buildings).some((t) => w.canBuild(t) && w.gold >= SKY.buildings[t].cost) ? '!' : '';
    if (key === 'shops') return w.buildings.some((b) => b.shop && upgradable(w, b)) || w.merchant?.items.some((i) => !i.sold) ? '!' : '';
    if (key === 'heroes') return w.heroes.filter(canChoose).length || '';
    if (key === 'orders') return w.orders.filter((o) => canFill(w, o)).length || '';
    return key === 'chart' && w.raid ? '!' : '';
  }

  _dock(w) {
    const el = $('sk-dock');
    const now = performance.now();
    if (this._last.dock && now - (this._dockAt ?? 0) < 180) return;
    this._dockAt = now;
    let html, cls = '';
    if (this.page?.kind === 'bar') html = '';
    else if (w.exp?.hunt) (html = this._camp(w)), (cls = 'fight camp');
    else if (w.scene === 'isle' || w.phase === 'raid') (html = this._party(w)), (cls = 'fight');
    else if (w.phase === 'prep') (html = prepDock(this, w)), (cls = 'prep');
    else {
      const busy = w.ship.state !== 'berth', night = w.phase === 'evening';
      const list = DOCK.filter((d) => w.open(d[3]) && !(night && d[0] === 'build'));
      const nudge = !this.sheet && !this.page && w.phase === 'day' && !busy ? w.goal?.to : null;
      const lit = this.sheet ?? { book: 'heroes', shop: 'shops', chart: 'chart' }[this.page?.kind];
      const slot = ([key, name, pic]) => { const n = this._badge(w, key); return `<button type="button" class="sl t-${key} ${lit === key ? 'on' : ''} ${nudge === key ? 'nudge' : ''}" data-act="dock" data-id="${key}" id="dock-${key}" aria-expanded="${lit === key}">${n ? `<q class="${n === '!' ? 'ex' : ''}">${n}</q>` : ''}<span class="dish"><img src="${icon(pic)}" alt="" draggable="false" /></span><b>${name}</b></button>`; };
      const pipsLeft = night ? '' : `<span class="trips">${Array.from({ length: Math.max(w.tripsMost, w.tripsLeft) }, (_, i) => `<i class="${i < w.tripsLeft ? 'on' : ''}"></i>`).join('')}</span>`;
      const go = busy ? `<span class="sl sail busy"><span class="dish"><img src="${icon('sail')}" alt="" /></span><b>${{ boarding: 'Aboard!', leaving: 'Away', homeward: 'Coming', unloading: 'Home' }[w.ship.state] ?? ''}</b></span>`
        : `<button type="button" class="sl sail ${night ? 'night' : ''} ${this.sheet === 'sail' || this.sheet === 'evening' ? 'on' : ''} ${nudge === 'sail' ? 'nudge' : ''}" data-act="dock" data-id="sail" id="dock-sail"><span class="dish"><img src="${icon(night ? 'moon' : w.raid?.here ? 'arms' : 'sail')}" alt="" draggable="false" />${pipsLeft}</span><b>${night ? 'Evening' : w.raid?.here ? 'To arms' : 'Sail'}</b></button>`;
      html = `<div class="slots" style="--n:${list.length + 1}">${list.map(slot).join('')}${go}</div>`;
    }
    if (this._html('sk-dock', 'dock', html)) (el.className = `sk-dock ${cls}`), (this._camped = {});
    if (w.exp?.hunt) this._tally(w);
  }

  /** On the hunt there's nothing to order about: what's been won so far, how everybody's coming on, and the way out. (Filled in, and kept up, by `_tally`.) */
  _camp(w) {
    const tile = ([key, pic, name]) => `<div class="hx" data-tile="${key}" title="${name}"><img src="${pic}" alt="${name}" draggable="false" /><b>0</b></div>`;
    const card = (id) => `<button type="button" class="hc" data-act="hero" data-id="${id}" data-card="${id}" style="--guild:${COLOUR[id]}" aria-label="${esc(CAST[id].name)}: have a look"><div class="pf"><span><img src="${portrait(id)}" alt="" draggable="false" /></span><q></q></div><b>${esc(CAST[id].name.replace('Ser ', ''))}</b><span class="sk-bar"><u></u></span><small></small></button>`;
    return `<div class="hunt-tray" role="group" aria-label="Won on this hunt">${TRAY.map(tile).join('')}</div><div class="hunt-cards">${w.hunt.party.map(card).join('')}</div><div class="tools"><button type="button" class="tl" data-act="leavehunt"><img src="${icon('home')}" alt="" draggable="false" />Leave them to it</button></div>`;
  }

  /** The numbers on the tray and the cards: whatever's gone up gives a jump. */
  _tally(w) {
    const dock = $('sk-dock'), was = (this._camped ??= {}), G = w.hunt.got, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const jump = (el) => still || el.animate([{ scale: 1 }, { scale: 1.32 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
    for (const [key] of TRAY) {
      const n = key === 'keepsakes' ? G.keepsakes.length : Math.floor(G[key]);
      if (was[key] === n) continue;
      const el = dock.querySelector(`[data-tile=${key}]`);
      el.lastElementChild.textContent = n.toLocaleString('en-GB');
      el.classList.toggle('none', !n);
      if (was[key] !== undefined) jump(el);
      was[key] = n;
    }
    const cap = levelCap(w);
    for (const id of w.hunt.party) {
      const h = w.hero(id), el = dock.querySelector(`[data-card=${id}]`), full = h.level >= cap && h.xp >= (SKY.growth.xp[h.level - 1] ?? 0), won = G.xp[id] ?? 0, xp = won < 100 ? (Math.floor(won * 10) / 10).toFixed(1) : Math.floor(won), hp = (h.alive ? h.hp / h.maxHp : 0).toFixed(2), part = (100 * xpPart(h)).toFixed(1);
      if (!el) continue;
      if (was[`${id}hp`] !== hp) el.firstElementChild.style.setProperty('--hp', (was[`${id}hp`] = hp)), el.classList.toggle('down', !h.alive);
      if (was[`${id}part`] !== part) el.querySelector('.sk-bar u').style.width = `${(was[`${id}part`] = part)}%`;
      if (was[`${id}lv`] !== h.level) {
        el.querySelector('q').textContent = h.level;
        if (was[`${id}lv`] !== undefined) jump(el), el.classList.add('up'), setTimeout(() => el.classList.remove('up'), 2400);
        was[`${id}lv`] = h.level;
      }
      const note = full ? 'At the cap' : `+${xp} xp`;
      if (was[`${id}xp`] !== note) (el.lastElementChild.textContent = was[`${id}xp`] = note), el.classList.toggle('full', full);
    }
  }

  /** Something won, on its way from where it was won to its place on the tray. */
  _fly(x, z, key, n = 1) {
    const to = $('sk-dock').querySelector(`[data-tile=${key}] img`);
    if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelectorAll('.sk-fly').length > 14) return;
    const [px, py] = this.game.view.toScreen(x, z, 0.6), box = to.getBoundingClientRect(), tx = box.left + box.width / 2, ty = box.top + box.height / 2;
    for (let i = 0; i < n; i++) {
      const el = to.cloneNode();
      el.className = 'sk-fly';
      el.alt = '';
      $('hud').append(el);
      const side = (i - (n - 1) / 2) * 26, at = (q, r, s) => `translate(${q - 15}px, ${r - 15}px) scale(${s})`;
      el.animate([{ transform: at(px, py, 0.4) }, { transform: at(px + side, py - 46 - i * 5, 1.15), offset: 0.35 }, { transform: at(tx, ty, 0.7) }], { duration: 720, delay: i * 70, easing: 'ease-in-out', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
    }
  }

  /** Out on an isle, or in a raid: five big faces where your thumb is, each filling up as their trick comes back. */
  _party(w) {
    const isle = w.scene === 'isle', list = w.heroes.filter((h) => (isle ? ['isle', 'ship'].includes(h.at) : h.at === 'home'));
    const faces = list.map((h) => {
      const know = knowsTrick(h), wait = know ? h.wait4 / trickWait(w, h) : 0, ready = know && w.trickReady(h);
      return `<button type="button" class="pf ${h.alive ? '' : 'fallen'} ${ready ? 'ready' : ''}" data-act="trick" data-id="${h.id}" style="--guild:${COLOUR[h.id]};--hp:${(h.hp / h.maxHp).toFixed(2)};--wait:${wait.toFixed(2)}" aria-label="${esc(h.name)}${ready ? `: use ${esc(CAST[h.id].trick[0])}` : ''}"><span><img src="${portrait(h.id)}" alt="" draggable="false" /><u></u></span>${know ? `<img class="pt" src="${trick(h.id)}" alt="" draggable="false" />` : ''}</button>`;
    }).join('');
    const tool = (act, id, pic, name, on = false, n = '') => `<button type="button" class="tl ${on ? 'on' : ''}" data-act="${act}" data-id="${id}">${n ? `<q>${n}</q>` : ''}<img src="${icon(pic)}" alt="" draggable="false" />${name}</button>`;
    const potions = Object.values(w.potions).reduce((n, q) => n + q, 0);
    return `<div class="faces ${list.length > 5 ? 'many' : ''}">${faces}</div><div class="tools">${isle && w.exp.quiet ? '' : tool('dock', 'targets', 'targets', 'Targets', this.sheet === 'targets')}${w.canCast() || potions ? tool('dock', 'magic', 'magic', 'Magic', this.sheet === 'magic', potions || '') : ''}${isle && w.ship.state === 'landed' ? (w.exp.quiet ? '' : tool('auto', '', 'lead', w.exp.auto ? 'By themselves' : 'You lead', w.exp.auto)) + tool('recall', '', 'home', w.exp.won ? 'Sail home' : 'Go home', w.exp.won) : ''}</div>`;
  }

  _sheet(w) {
    const el = $('sk-sheet'), ok = this.sheet && !this.page && (['targets', 'magic'].includes(this.sheet) ? w.scene === 'isle' || w.phase === 'raid' : w.scene === 'home' && ['day', 'evening'].includes(w.phase) && !(this.sheet === 'sail' && (w.ship.state !== 'berth' || w.phase !== 'day')) && !(this.sheet === 'evening' && w.phase !== 'evening'));
    if (this.sheet && !ok && !this.page) this.closeSheet();
    if (el.hidden === Boolean(ok)) el.hidden = !ok;
    document.body.classList.toggle('sheet-open', Boolean(ok));
    if (!ok) return;
    const now = performance.now();
    if (this._last.sheet && now - (this._sheetAt ?? 0) < 250) return;
    this._sheetAt = now;
    const html = SHEETS[this.sheet](this, w);
    if (!html) return this.closeSheet();
    const chips = $('sk-body').querySelector('.sk-chips')?.scrollLeft ?? 0;
    if (this._html('sk-body', 'sheet', html)) { el.className = `sk-sheet s-${this.sheet} ${this.game.view.placing || this.game.view.moving ? 'low' : ''}`; const c = $('sk-body').querySelector('.sk-chips'); if (c) c.scrollLeft = chips; }
  }

  _page(w) {
    const el = $('sk-page'), p = this.page;
    if (el.hidden === Boolean(p)) el.hidden = !p;
    document.body.classList.toggle('page-open', Boolean(p));
    if (!p) return;
    const t = performance.now() / 1000;
    if (!this._last.page || t - (this._pageAt ?? 0) > 0.3) {
      this._pageAt = t;
      const html = PAGES[p.kind](this, w);
      if (html === null) return void (this.page = null);
      if (html !== this._last.page) {
        const keep = el.querySelector('.pg-scroll')?.scrollTop ?? 0, same = this._pageKind === `${p.kind}/${p.id}/${p.tab}`;
        this._last.page = html;
        // The canvas stays where it is: only what's round it changes.
        const old = el.querySelector('canvas');
        el.innerHTML = html;
        const fresh = el.querySelector('canvas');
        if (old && fresh && old.id === fresh.id) fresh.replaceWith(old);
        const s = el.querySelector('.pg-scroll');
        if (s && same) s.scrollTop = keep;
        this._pageKind = `${p.kind}/${p.id}/${p.tab}`;
      }
    }
    if (p.kind === 'shop') drawShop(this, w, t);
    else if (p.kind === 'chart') drawChart(this, w, t);
  }

  /** Drag the chart about; tap something on it to read about it. */
  _chartDrag() {
    const el = $('sk-page');
    let from = null, moved = 0;
    const map = (e) => (e.target.id === 'pg-map' ? e.target : null);
    el.addEventListener('pointerdown', (e) => { if (!map(e)) return; e.target.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; moved = 0; });
    el.addEventListener('pointermove', (e) => {
      if (!from || !this.page?.pan) return;
      const dx = e.clientX - from[0], dy = e.clientY - from[1], u = Math.min(el.clientWidth / 7.6, 60), clamp = (q, a, b) => Math.min(b, Math.max(a, q));
      moved += Math.hypot(dx, dy);
      from = [e.clientX, e.clientY];
      this.page.pan = [clamp(this.page.pan[0] - dx / u, -3, 3), clamp(this.page.pan[1] + dy / u, -0.5, 7.5)];
    });
    el.addEventListener('pointerup', (e) => {
      if (!from) return;
      from = null;
      const c = map(e);
      if (!c || moved > 9) return;
      const r = c.getBoundingClientRect(), id = chartTap(this, e.clientX - r.left, e.clientY - r.top);
      if (id) (this.page.id = id), (this._last.page = null), this.game.sound.hear('page');
    });
  }

  /** The handle: tap it or drag it down to put a sheet away. */
  _grab() {
    onPress($('sk-grab'), () => this.closeSheet());
    let y = null;
    $('sk-grab').addEventListener('pointerdown', (e) => (y = e.clientY));
    $('sk-grab').addEventListener('pointerup', (e) => { if (y !== null && e.clientY - y > 24) this.closeSheet(); y = null; });
  }

  /** Tell the view what the bands cover, so it centres on what's left. */
  _measure() {
    const now = performance.now();
    if (now - (this._measured ?? 0) < 120) return;
    this._measured = now;
    this.game.view.want = { top: 64, bottom: Math.min(window.innerHeight - $(window.innerWidth < 900 ? 'sk-bottom' : 'sk-dock').getBoundingClientRect().top, window.innerHeight * 0.66) }; // (sheets are at the side on a wide screen)
  }
}
