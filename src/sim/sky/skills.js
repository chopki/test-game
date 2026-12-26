import { SKY } from '../config.js';

/**
 * What each hero can learn: three paths of three skills. The first on a path changes their numbers a little, the second how they behave, the
 * third their trick. A level is worth a point (up to level 10), and so is a book from the Library; finishing all three paths would take twelve, one more than
 * anybody ever gets.
 *
 * `gives` is added up with everything else a hero has (see gives() in stats.js). Numbers there are shares (0.15 is 15% more) unless they
 * say otherwise; the ones that change a trick are read in abilities.js, and the rest where they matter (stats.js, minds.js, SkyWorld.js).
 */
const path = (name, about, ...skills) => ({ name, about, skills: skills.map(([title, text, gives]) => ({ title, text, gives })) });

export const SKILLS = {
  osric: [
    path('Shield wall', 'Protects whoever stands behind him',
      ['Bigger pot lid', '8% less harm from every blow', { armour: 0.08 }],
      ['Behind me!', 'Friends close by take 15% less harm', { cover: 0.15 }],
      ['Everyone in', 'Dinner Bell shields the friends round him too', { bellGuard: 1 }]),
    path('Kitchen', 'Feeds the party as they fight',
      ['Second helpings', '+20% health', { hp: 0.2 }],
      ['Hot soup', 'Friends beside him slowly mend', { healFriends: 4 }],
      ['Dinner is served', 'Dinner Bell mends every friend in earshot by a quarter', { bellHeal: 0.25 }]),
    path('Old soldier', 'Hits back when he’s hit',
      ['Good arm', '+20% might', { might: 0.2 }],
      ['Ladle’s revenge', 'Whoever hits him up close gets half of it back', { thorns: 0.5 }],
      ['Last orders', 'Dinner Bell ends with an almighty clang that hurts', { bellBang: 2.6 }]),
  ],
  gwen: [
    path('Sharpshooter', 'One huge arrow',
      ['Steady', '+15% might', { might: 0.15 }],
      ['Long sight', 'Shoots from further off', { reach: 1.1 }],
      ['Just the one', 'Her trick adds one enormous arrow for the toughest foe', { oneArrow: 7 }]),
    path('Quickdraw', 'Many small ones',
      ['Quick fingers', 'Shoots 12% faster', { every: -0.12 }],
      ['And another', 'One shot in five brings a second', { again: 0.2 }],
      ['Nine at once', 'Four more arrows in her trick', { shots: 4 }]),
    path('Falconer', 'A hawk called Biscuit',
      ['Sharp eyes', '+10% speed, and learns 10% faster', { speed: 0.1, xp: 0.1 }],
      ['Biscuit scouts', 'You see every islet from the start, and chests hold more', { hawk: 1 }],
      ['Biscuit helps', 'Her trick stops the first foe in its tracks', { hawkHold: 3 }]),
  ],
  pip: [
    path('Pockets', 'More gold, by one means or another',
      ['Deep pockets', 'Finds half as much gold again', { purse: 0.5 }],
      ['Light fingers', 'Keepsakes turn up more often in chests', { finds: 0.35 }],
      ['Is this yours?', 'His trick on a lord steals timber or crystal as well', { steal: 2 }]),
    path('Knives', 'Big stabs from behind',
      ['Sharper knives', '+18% might', { might: 0.18 }],
      ['Never saw me', 'Hits 35% harder while his foe is busy with someone else', { behind: 0.35 }],
      ['Twist', 'His trick does half as much again', { trickTimes: 0.5 }]),
    path('Smoke', 'Hides friends who are badly hurt',
      ['Slippery', '+15% speed, and 5% less harm', { speed: 0.15, armour: 0.05 }],
      ['Over here!', 'When a friend’s badly hurt, foes lose sight of them', { smoke: 1 }],
      ['Smoke bomb', 'His trick leaves every foe nearby coughing', { smokeBomb: 2.2 }]),
  ],
  amity: [
    path('Mender', 'Stronger healing',
      ['Steady hands', 'Mends 25% more each time', { mends: 0.25 }],
      ['Long reach', 'Mends from further off, and faster', { mendFast: 0.25 }],
      ['Broad daylight', 'Her trick mends half as much again', { prayer: 0.5 }]),
    path('Daylight', 'Burns foes near her friends',
      ['Bright spark', '+35% might', { might: 0.35 }],
      ['Warm glow', 'Foes close to her slowly burn', { glow: 9 }],
      ['Sunrise', 'Her trick burns every foe it shines on', { prayerBurn: 5 }]),
    path('Patience', 'Brings back the fallen',
      ['Fresh air', '+20% health', { hp: 0.2 }],
      ['Watchful', 'The whole party takes 8% less harm', { guardAll: 0.08 }],
      ['Up you get', 'Once a trip, her trick gets a fallen friend back up', { revive: 0.5 }]),
  ],
  merrick: [
    path('Bang', 'Bigger blasts',
      ['More of it', '+15% might', { might: 0.15 }],
      ['Bigger something', 'His bolts burst wider', { splash: 0.5 }],
      ['Even bigger', 'Something Big hits far more of them', { trickWide: 0.5 }]),
    path('Sheep', 'The sheep are on your side',
      ['Sheep it is', 'Sheep twice as often', { oops: 0.25 }],
      ['Good flock', 'They stay sheep for four seconds longer', { sheepLast: 4 }],
      ['Bad flock', 'His sheep butt whoever’s next to them', { sheepFight: 26 }]),
    path('Wrong spell', 'More surprises, better odds',
      ['Notes to self', 'His trick comes back 12% sooner', { ability: 0.12 }],
      ['Happy accident', 'One bolt in six mends a friend as well', { accident: 0.17 }],
      ['What does this do?', 'His trick does something extra. Nobody knows what', { surprise: 1 }]),
  ],
  bjorn: [
    path('Fury', 'Stronger when he’s hurt',
      ['Now I’m cross', 'Hurts swing him harder still', { rage: 0.35 }],
      ['Good for the blood', 'Mends a little with every blow', { leech: 0.12 }],
      ['Bigger spin', 'Big Spin does 40% more', { trickTimes: 0.4 }]),
    path('Big friend', 'Throws things. Mostly foes',
      ['Porridge', '+15% health', { hp: 0.15 }],
      ['Shoulder', 'Every fifth blow knocks a foe silly', { stagger: 1.2 }],
      ['Off you go', 'Big Spin sends them all flying', { fling: 1.5 }]),
    path('Thick skin', 'Shrugs it off',
      ['Bearskin', '10% less harm from every blow', { armour: 0.1 }],
      ['Walk it off', 'Slowly mends, even mid-fight', { regen: 4 }],
      ['That didn’t count', 'Gets back up, once each trip', { rise: 0.5 }]),
  ],
  rowan: [
    path('Roots', 'Hold more foes, for longer',
      ['Deep roots', 'They hold a second and a half longer', { lasts: 1.5 }],
      ['Wide roots', 'They spread further', { trickWide: 0.35 }],
      ['Tight roots', 'Whatever they hold is hurt all the while', { squeeze: 11 }]),
    path('Beasts', 'Calls a bear. He’s called Gerald',
      ['Claws', '+18% might', { might: 0.18 }],
      ['Bees', 'Her thorns slow foes for longer, and sting', { bees: 6 }],
      ['Gerald', 'Her trick calls a bear, for a while', { bear: 9 }]),
    path('Garden', 'Healing flowers where she stands',
      ['Bark', '+15% health', { hp: 0.15 }],
      ['Herb border', 'Friends beside her slowly mend', { healFriends: 4 }],
      ['In bloom', 'Her trick mends the friends round her', { bloom: 45 }]),
  ],
  caspian: [
    path('Glory', 'Beats lords',
      ['Verse forty-one', 'Hits lords and captains 25% harder', { glory: 0.25 }],
      ['Stand and face me', 'What he charges stays dazed for longer', { daze: 1.3 }],
      ['For the ballad', 'His charge does half as much again', { trickTimes: 0.5 }]),
    path('Polish', 'Heavier armour',
      ['Polished plate', '8% less harm from every blow', { armour: 0.08 }],
      ['Buffed', '+15% health', { hp: 0.15 }],
      ['Too shiny to hit', 'After a charge he shrugs off nearly everything for a while', { gleam: 4.5 }]),
    path('Ballad', 'Everyone fights better when he shows off',
      ['Good posture', '+12% might', { might: 0.12 }],
      ['Stirring verse', 'Friends nearby hit 10% harder', { rally: 0.1 }],
      ['Chorus!', 'His trick has the whole party striking faster', { chorus: 0.3 }]),
  ],
  vexa: [
    path('Gunnery', 'More bang from the ship',
      ['Dry powder', '+15% might', { might: 0.15 }],
      ['Wide shot', 'Her ship’s shots burst wider', { trickWide: 0.35 }],
      ['Full broadside', 'Three more shots from the ship', { shots: 3 }]),
    path('Duellist', 'One at a time, please',
      ['Fancy footwork', '+12% speed, and strikes 8% faster', { speed: 0.12, every: -0.08 }],
      ['Riposte', 'Whoever hits her up close gets some of it back', { thorns: 0.4 }],
      ['Lucky hat', 'One blow in six lands twice as hard', { crit: 0.17 }]),
    path('Plunder', 'Old habits',
      ['Finder’s fee', 'Finds 40% more gold', { purse: 0.4 }],
      ['Knows a shortcut', 'Learns 15% faster', { xp: 0.15 }],
      ['Shares alike', 'Every shot that lands from the ship earns a little gold', { bootyShot: 3 }]),
  ],
  nib: [
    path('Page', 'Carries things for people',
      ['Eager', '+15% speed, and learns 10% faster', { speed: 0.15, xp: 0.1 }],
      ['Bandages', 'Friends beside him slowly mend', { healFriends: 3.5 }],
      ['Any more for any more?', 'For Glory mends everyone too', { squireHeal: 0.2 }]),
    path('Squire', 'Holds a very large shield',
      ['Borrowed helmet', '9% less harm from every blow', { armour: 0.09 }],
      ['In the way', 'Friends close by take 12% less harm', { cover: 0.12 }],
      ['Loud', 'For Glory makes every foe come for him instead', { squireTaunt: 4 }]),
    path('Knight', 'One day. Definitely',
      ['Practice', '+25% might', { might: 0.25 }],
      ['Bites', 'Mends a little with every blow', { leech: 0.12 }],
      ['Sir Nib', 'For Glory lasts half as long again', { trickLong: 0.5 }]),
  ],
};

/** Points a hero has altogether: one a level from 2 to 10, and one for each book they've read. */
export const pointsOf = (h) => Math.min(h.level, SKY.growth.points) - 1 + (h.books ?? 0);
export const spent = (h) => h.skills.reduce((n, k) => n + SKY.skillCost.slice(0, k).reduce((a, b) => a + b, 0), 0);
export const pointsLeft = (h) => pointsOf(h) - spent(h);

/** The next skill on path `i` could be learnt now. */
export const canLearn = (h, i) => h.skills[i] < 3 && pointsLeft(h) >= SKY.skillCost[h.skills[i]];

/** Is there a point worth spending? */
export const canChoose = (h) => h.skills.some((_, i) => canLearn(h, i));

/** The gifts of every skill they've learnt. */
export const skillGives = (h) => SKILLS[h.id].flatMap((p, i) => p.skills.slice(0, h.skills[i]).map((s) => s.gives));
