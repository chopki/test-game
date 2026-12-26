import { SKY } from '../sim/config.js';
import { sendOnErrand } from '../sim/sky/away.js';
import { CAST } from '../sim/sky/cast.js';
import { claim, toClaim } from '../sim/sky/deeds.js';
import { choiceOf, optionsFor } from '../sim/sky/events.js';
import { sceneReady, seeScene } from '../sim/sky/friends.js';
import { GAMES, played } from '../sim/sky/games.js';
import { captainOf, daysOff, planOf, post, raidersLeft, setTrap, takeTrap, nearTrap } from '../sim/sky/raids.js';
import { canChoose, knowsTrick, trickWait } from '../sim/sky/stats.js';
import { FRIENDS, VISITORS } from '../sim/sky/tales.js';
import { buyBox, buyCurio, buyFind, canFill, chipIn, collect, collectAll, fillOrder, improve, mind, specialise, swap, tier, tillReady, upgradable } from '../sim/sky/town.js';
import { onPress } from '../ui/press.js';
import { STOPS } from '../sim/sky/tour.js';
import { icon, paint, portrait, season, trick } from './art.js';
import { COIN, COLOUR, bar, btn, esc, face, glyph, gold, img, prize, span, thumb } from './bits.js';
import { PLAY, Stage } from './games.js';
import { barPage, bookPage, chartPage, chartTap, drawChart, drawShop, nextHero, nextShop, shopPage } from './pages.js';
import { SHEETS, prepDock } from './sheets.js';

/**
 * Sky Isles' interface. A thin band at the top (what you have, how well known you are), one row of plates at the bottom, and between them the
 * town. A plate opens a sheet (sheets.js), a shop, a hero, the chart or the tavern a page of its own (pages.js). It reads the world and changes
 * it only through its commands; buttons say what they do in `data-act` (see _act). Dialogs wait their turn in a queue.
 */
const $ = (id) => document.getElementById(id);
/** The plates at the bottom, by day and of an evening: key, words, icon, and what must have opened first. */
const DOCK = [['build', 'Build', 'build', 'build'], ['shops', 'Shops', 'shops', 'shops'], ['heroes', 'Heroes', 'heroes', 'heroes'], ['orders', 'Orders', 'orders', 'deeds'], ['chart', 'Chart', 'chart', 'chart']];
const PAGES = { bar: barPage, shop: shopPage, book: bookPage, chart: chartPage };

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
      <button type="button" class="sk-journal" id="sk-journal" aria-label="Your deeds" hidden><img src="${paint('journal')}" alt="" draggable="false" /></button>
      <button type="button" class="sk-tour" id="sk-tour" hidden>Tour</button>
      <button type="button" class="sk-trip" id="sk-trip" hidden><span><img src="${paint('chart-ship')}" alt="" draggable="false" /></span><b>Airship Expedition</b></button>
      <div class="sk-zoom" id="sk-zoom" hidden><button type="button" data-zoom="1.3" aria-label="Closer"><i class="ic plus"></i></button><button type="button" data-zoom="0.77" aria-label="Further off"><i class="ic minus"></i></button></div>
      <div class="sk-lord" id="sk-lord" hidden><b></b><span class="sk-bar"><u></u></span></div>
      <div class="sk-bottom" id="sk-bottom"><section class="sk-sheet" id="sk-sheet" hidden><button type="button" class="sk-grab" id="sk-grab" aria-label="Close"></button><div class="sk-body" id="sk-body"></div></section><nav class="sk-dock" id="sk-dock" aria-label="Commands"></nav></div>
      <section class="sk-page" id="sk-page" hidden></section>`);
    document.body.classList.add('bands');
    const act = (e) => this._act(e.target.closest?.('[data-act]'));
    for (const id of ['sk-body', 'sk-dock', 'sk-page', 'choice-body', 'game-ask-body', 'tour-body']) onPress($(id), act);
    onPress($('sk-top'), () => this.world.open('deeds') && this.world.scene === 'home' && ((this.tab = 'name'), this.toggle('orders', true)));
    onPress($('sk-toast'), () => this._toast());
    onPress($('sk-journal'), () => ((this.tab = 'deeds'), this.toggle('orders', true), (this.tab = 'deeds')));
    onPress($('sk-trip'), () => this._open({ kind: 'chart', id: (this.world.sight(this.world.ship.dest) ?? this.world.sights[0])?.id }));
    for (const b of $('sk-zoom').children) onPress(b, () => game.view.zoomAt(Number(b.dataset.zoom), game.view.w / 2, game.view.midY));
    onPress($('sk-cog'), () => this.open('menu-box'));
    onPress($('sk-pause'), () => game.togglePause());
    onPress($('sk-speed'), () => game.cycleSpeed());
    this._grab();
    for (const b of document.querySelectorAll('[data-close]')) onPress(b, () => (game.sound.hear('tap'), this.close()));
    for (const k of ['music', 'noise']) onPress($(`snd-${k}`), () => (game.sound.set(k, !game.sound.on[k]), this._sounds()));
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
    onPress($('sk-tour'), () => this._tour());
    this._chartDrag();
  }

  _sounds() {
    const { on } = this.game.sound;
    $('snd-music').textContent = `Music: ${on.music ? 'on' : 'off'}`;
    $('snd-noise').textContent = `Sounds: ${on.noise ? 'on' : 'off'}`;
  }

  attach(world) {
    this.world = world;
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
    ev.on('scene', ({ scene }) => { this.closeSheet(); this.page = null; if (scene === 'isle') this.art.want(world.exp.quiet ? `way-${world.exp.way}` : `land-${world.exp.land}`), this.art.want('far'); });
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
    ev.on('step', ({ next }) => (this._last.dock = null) ?? (next && this._goalNews()));
    ev.on('joined', ({ hero, line }) => this.show('meet', () => this._meet(hero.id, line)));
    ev.on('homecoming', (t) => this.show('tale', () => this._tale(t)));
    ev.on('treasure', ({ hero, treasure: t }) => this.show('note', () => this._note(`<div class="meet-top" style="--guild:${COLOUR[hero.id]}"><img class="meet-face" src="${portrait(hero.id)}" alt="" /><span class="big-gl">${glyph('star', 84)}</span></div><h2>${esc(t.name)}</h2><p>${esc(t.found)}</p><p><b>${esc(hero.name)}</b> is 12% stronger, 10% hardier, and quicker with their trick, for good.</p>`)));
    ev.on('choice', ({ node }) => this.show('choice', () => this._choice(node)));
    ev.on('evening', () => this._evening());
    ev.on('morning', (n) => this._morning(n));
    ev.on('merchant', () => say('The travelling merchant has moored', 'good'));
    ev.on('spotted', ({ raid }) => this.show('note', () => this._raidNote(raid, 'Seen on the chart')));
    ev.on('raidHere', ({ raid }) => this.show('note', () => this._raidNote(raid, 'They’re here')));
    ev.on('prepare', () => ((this.page = null), this.closeSheet(), (this.game.view.posting = world.heroes.find((h) => h.at === 'home')?.id ?? null), this._wide(0.66)));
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
    this._fill = ['note', 'meet'].includes(id) ? fill : null; // (written again when its pictures come in)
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
  away({ minutes, gold: g, xp, tales, post: letters, full }) {
    this.show('away', () => {
      $('away-body').innerHTML = `
        <h2>While you were away</h2><p class="away-span">${span(minutes)}</p>
        <ul class="tale-list">${g ? `<li><span>In the shops’ tills${full ? ' (one’s full)' : ''}</span><b>+${g} gold</b></li>` : ''}${xp ? `<li><span>Learnt at the Training Yard, each</span><b>+${xp} xp</b></li>` : ''}</ul>
        ${tales.map((t) => `<div class="tale-star">${face(t.hero.id, 60)}<p>${esc(t.text)} <b>+${t.gold} gold${t.timber ? `, ${t.timber} timber` : ''}${t.crystal ? `, ${t.crystal} crystal` : ''}${t.keepsake ? `, ${esc(SKY.keepsakes[t.keepsake].name)}` : ''}</b></p></div>`).join('')}
        ${(letters ?? []).map((l) => `<div class="sk-letter"><small>A letter from ${esc(l.hero.name)}</small><p>${esc(l.text)}</p></div>`).join('')}
        ${tales.length || letters?.length || !this.world.open('errands') ? '' : '<p>Next time, send someone on an errand before you go. They’ll write, and come back with a story.</p>'}`;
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
    this.news(w.evening.games.length ? 'The lamps are lit. Tap a red dice for a game' : 'The lamps are lit. Everyone’s by the fire', 'good');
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
    const to = w.raid?.here ? 'sail' : w.goal?.to;
    if (to === 'hall') return this.look(w.hall);
    if (to === 'chart') return this._open({ kind: 'chart', id: w.goal.id === 'raid' && w.raid ? 'raid' : w.goal.id });
    if (to) this.toggle(to, true);
  }

  // ---------------------------------------------------------------- sheets and pages

  toggle(key, on = false) {
    // (From a page: what's asked for takes its place; the plate that's lit puts it away.)
    const was = this.page?.kind;
    if (was) this.page = null;
    if (key === 'chart') return was === 'chart' ? undefined : this._open({ kind: 'chart' });
    if (key === 'orders' && this.sheet !== 'orders') this.tab ??= this.world.open('orders') ? null : 'deeds';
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
      place: () => ((v.placing = id), this._wide(this.world.isles.some((q) => q.state === 'home') ? 0.62 : 0.86)),
      unplace: () => (v.placing = v.moving = null),
      move: () => ((v.moving = w.buildings.find((q) => String(q.id) === id)), (this.sheet = 'build'), this._wide(this.world.isles.some((q) => q.state === 'home') ? 0.62 : 0.86)),
      sell: () => (this.sure === Number(id) ? w.sell(Number(id)) && this.closeSheet() : (this.sure = Number(id))),
      grow: () => w.grow(Number(id)),
      growmark: () => w.growMark(id),
      moor: () => w.moor(a, SKY.home.towSlots.indexOf(w.isle(b).slot)),
      hall: () => w.upgradeHall(),
      bench: () => w.addBench() && this.news('Budge up! Another bench at the long table', 'good'),
      look: () => this.look(w.buildings.find((q) => String(q.id) === id)),
      mark: () => ((this.page = null), v.look([w.isle(id).x, w.isle(id).z]), this.look(w.isle(id))),
      shop: () => (w.building(id)[0] ? this._open({ kind: 'shop', id }) : sheet('build')),
      hero: () => this._open({ kind: 'book', id }),
      tab: () => (p && p.kind !== 'chart' ? ((p.tab = id), (this._pageScroll = 0), (p.errands = false)) : (this.tab = id)),
      claim: () => claim(w, id),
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
      tour: () => (this.close(), this.game.tour(id)),
      endtour: () => (this.close(), this.game.endTour()),
      opentour: () => this._tour(),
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
      if (h && h.id !== v.posting) return void (v.posting = h.id);
      if (v.posting) post(w, v.posting, x, z), this.game.sound.hear('tap');
      return;
    }
    const hit = v.pick(w, px, py);
    if (hit?.kind === 'foe') return void w.mark(hit.foe.id);
    if (hit?.kind === 'spot') return void w.gather(hit.spot);
    if (hit?.kind === 'board') return void this.toggle('orders');
    if (hit?.kind === 'node') return void (hit.node !== w.exp.goal && w.goTo(hit.node));
    if (hit?.kind === 'hero') {
      if (w.scene === 'isle' || w.phase === 'raid') return void w.trick(hit.hero.id);
      const g = w.evening?.games.find((q) => q.host === hit.hero.id && !w.evening.played.includes(q.id));
      return g ? this._askGame(g.id) : this._open({ kind: 'book', id: hit.hero.id });
    }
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
    // The first flight a player takes the helm for: once she's off, it's their turn.
    if (this.helm && w.ship.state === 'leaving' && w.ship.t > 1.2 && !this.dialog) (this.helm = false), this._play('storm', (score) => (w.ship.landing = score));
    this._measure();
    this.game.sound.feel(this.page?.kind === 'bar' ? 'evening' : w.scene === 'isle' ? (w.fighting ? 'fight' : 'day') : w.phase === 'evening' ? 'evening' : w.phase === 'raid' ? 'fight' : 'day');
  }

  /** Which dress the screen is in: light and airy over your own town, or framed in wood once something's open (skin.css). */
  _where(w) {
    const home = w.scene === 'home' && ['day', 'evening'].includes(w.phase), p = this.page?.kind, airy = home && !this.sheet && !p;
    const key = `${home}${p}${airy}${w.phase}${w.ship.state}${w.tripsLeft > 0}${w.step}`;
    if (this._last.where === key) return;
    this._last.where = key;
    const on = { airy, 'page-dock': home && p && p !== 'bar', 'page-chart': p === 'chart' };
    for (const k in on) document.body.classList.toggle(k, Boolean(on[k]));
    $('sk-journal').hidden = !airy || !w.open('deeds');
    $('sk-trip').hidden = !airy || !w.open('chart') || w.phase !== 'day' || w.ship.state !== 'berth' || w.tripsLeft < 1 || !w.sights.length;
    $('sk-zoom').hidden = !airy;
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
    const res = (pic, n, name) => `<span class="res" title="${name}">${pic}<b>${n}</b></span>`;
    const e = w.exp, mats = w.mats.timber || w.mats.crystal || w.step > 1;
    const right = isle ? `<span class="res ren"><b>${esc(e.isle.def.name)}</b><small>${{ arriving: 'Coming in to land', gather: 'Back to the ship', departing: 'Homeward' }[w.ship.state] ?? (e.quiet ? `${e.spots.filter((s) => s.done).length}/${e.spots.length} gathered` : e.won ? 'Won!' : `${e.nodes.filter((n) => n.done && n.kind !== 'landing').length}/${e.nodes.length - 1}`)}</small></span>`
      : w.phase === 'raid' ? `<span class="res ren hp"><b>${SKY.hall[w.hall.level - 1].name}</b>${bar(w.hall.hp / w.hall.maxHp)}</span>`
      : `<span class="res ren ${/ /.test(t.name) ? '' : 'one'}">${glyph('star', 20)}<b>${t.name}</b>${bar(t.part)}</span>`;
    this._html('sk-top', 'top', `${res(gold(21), Math.floor(w.gold), 'Gold')}${mats && !fight ? res(COIN.timber, w.mats.timber, 'Timber') + res(COIN.crystal, w.mats.crystal, 'Crystal') : ''}${right}`);
    for (const [id, on] of [['sk-speed', fight], ['sk-pause', fight]]) if ($(id).hidden === on) $(id).hidden = !on;
    const key = `${this.game.speed}${this.game.paused}`;
    if (this._last.time !== key) (this._last.time = key), ($('sk-speed').textContent = `${this.game.speed}×`), ($('sk-pause').innerHTML = `<i class="ic ${this.game.paused ? 'play' : 'pause'}"></i>`);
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
    if (key === 'orders') return w.orders.filter((o) => canFill(w, o)).length + toClaim(w).length || '';
    return key === 'chart' && w.raid ? '!' : '';
  }

  _dock(w) {
    const el = $('sk-dock');
    const now = performance.now();
    if (this._last.dock && now - (this._dockAt ?? 0) < 180) return;
    this._dockAt = now;
    let html, cls = '';
    if (this.page?.kind === 'bar') html = '';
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
    if (this._html('sk-dock', 'dock', html)) el.className = `sk-dock ${cls}`;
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
