import { SKY } from '../config.js';

/**
 * The engine under the tavern, and what became of the city it held up (design/story.md in the project). Each lord of the story has a piece of it.
 * Win the isle and the piece comes home; fit it (`w.fitPiece`) and a bit of the story's told. `w.fitted` is what's been fitted, `w.heard` the
 * notes that have been read (`got:<isle>` when a piece comes home, `bill:<isle>` from the Company once it's fitted).
 *
 * `was` is what its owner took it for. A `memory` is who says what (whoever hasn't joined yet keeps quiet); pieces without one aren't written yet.
 */
export const PIECES = [
  { id: 'goblin', name: 'The Great Cog', pic: 'badge-wheel', was: 'King Grubnose’s crown has teeth on it. It looks a lot like something that came off something else.',
    memory: { title: 'It was never the pipes', plate: ['Sky City Works', 'Main engine', 'Please do not touch'], says: [
      ['osric', 'I’ve been telling people it was the pipes. For eleven years.'], ['pip', 'So there’s been an engine under the tavern. All this time.'], ['gwen', 'Seven gaps, and one cog. Six to go.'], ['osric', 'It’s stopped rattling. It sounds… pleased.']] },
    gives: 'It turns. Very slowly, but it turns.',
    bill: { title: 'An invoice', lines: [['Floating, one isle', '400'], ['Floating, without a licence', '600']], total: '1,000 gold', text: 'It has come to our notice that you are staying up. Kindly pay by return.', after: 'Osric used it to light the stove.' } },
  { id: 'crystal', name: 'The Spark', pic: 'bt-sk-beam', was: 'The golem’s heart hums the same note as your cellar. He’s swapped it for a nice new one, and says that it tickles less.',
    memory: { title: 'One city', old: true, says: [
      ['merrick', 'Good gracious. That’s one city. All the isles, joined up.'], ['osric', 'How long ago is this, Merrick?'], ['merrick', 'Oh, two hundred years. I was only a lad. Is that the kettle?'], ['pip', 'There’s no kettle down here.'], ['merrick', 'I’ll go and see to it all the same.']] },
    gives: 'New land has come up out of the clouds beside your isle, with room for two more buildings.',
    bill: { title: 'Second notice', lines: [['Floating, one isle', '400'], ['Floating, a further piece of isle', '400'], ['Not having paid', '2,200']], total: '3,000 gold', text: 'We note that there is now more of you. A form is enclosed.', after: 'Nib filled in the form. He’s drawn a horse.' } },
  { id: 'frost', name: 'The Cooling Coil', was: 'It’s why the yeti’s bed was so wonderfully cold.' },
  { id: 'dragon', name: 'The Firebox', was: 'The dragon’s been sleeping on it. It’s the warm spot.' },
  { id: 'library', name: 'The Plans', was: 'Volume one. Volume two is out on loan.' },
  { id: 'wreck', name: 'The Flywheel', was: 'It’s why she couldn’t stop going round.' },
  { id: 'crown', name: 'The Keel', was: 'It’s what keeps things the right way up. He’d put it in the wrong way up.' },
];
export const COMPANY = { name: 'The Aerial Reclamation Company', who: 'O. Vane' };

const piece = (id) => PIECES.find((p) => p.id === id);
/** 'missing', 'here' (home, but not fitted) or 'fitted'. */
export const pieceState = (w, id) => (w.fitted.includes(id) ? 'fitted' : w.isle(id).state === 'home' ? 'here' : 'missing');
/** The pieces that could be fitted just now. */
export const toFit = (w) => PIECES.filter((p) => p.memory && pieceState(w, p.id) === 'here');

export function fitPiece(w, id) {
  const p = piece(id);
  if (!p?.memory || w.scene !== 'home' || pieceState(w, id) !== 'here') return false;
  w.fitted.push(id);
  w.events.emit('fitted', { piece: p });
  return true;
}

/** The next thing to tell the player, if there's anything: { kind: 'got' or 'bill', piece, key }. */
export function engineNews(w) {
  for (const p of PIECES) {
    if (!p.memory) continue;
    const s = pieceState(w, p.id), kind = s === 'here' ? 'got' : s === 'fitted' ? 'bill' : null, key = `${kind}:${p.id}`;
    if (kind && !w.heard.includes(key)) return { kind, piece: p, key };
  }
  return null;
}

/** The land that comes up beside home with the Spark, or null: { at, r, bridge, plots }. (A stand-in till home's painted at its bigger size.) */
export const newLand = (w) => (w.fitted.includes('crystal') ? SKY.home.land : null);
