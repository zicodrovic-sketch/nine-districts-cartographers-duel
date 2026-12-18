// deck.js — the 54-card cartographer's deck: four shape-and-colour suits,
// ink costs 1-5, and six named survey instruments with one-shot effects.
// A suit is told apart by shape AND colour, never by text alone.

export const SUITS = {
  survey:    { id: 'survey',    name: 'Survey',    glyph: '◆', color: '#0d9488', bright: '#2dd4bf', ink: '#042f2e' },
  peak:      { id: 'peak',      name: 'Peak',      glyph: '▲', color: '#d97706', bright: '#fbbf24', ink: '#451a03' },
  wellspring:{ id: 'wellspring',name: 'Wellspring',glyph: '●', color: '#2563eb', bright: '#60a5fa', ink: '#172554' },
  archive:   { id: 'archive',   name: 'Archive',   glyph: '■', color: '#7c3aed', bright: '#a78bfa', ink: '#2e1065' },
};
export const SUIT_ORDER = ['survey', 'peak', 'wellspring', 'archive'];

// Plain cards carry a surveyor's mark per value so a hand reads at a glance.
const MARKS = { 1: 'Bench Mark', 2: 'Triangulation', 3: 'Contour Line', 4: 'Meridian Post', 5: 'Summit Cairn' };

// The six named instruments. `effect` is resolved in state.js on play.
export const SPECIALS = [
  { name: 'Fault Line',        suit: 'peak',       cost: 3, power: 3, effect: 'destroy', text: 'Crack the lane: destroy the weakest rival card here.' },
  { name: 'Census Taker',      suit: 'archive',    cost: 2, power: 2, effect: 'draw2',   text: 'Count every door: draw 2 cards.' },
  { name: 'Paper Moon Survey', suit: 'survey',     cost: 4, power: 2, effect: 'copy',    text: 'Trace the moon: gain power equal to your strongest other card here.' },
  { name: "Wellkeeper's Oath", suit: 'wellspring', cost: 3, power: 3, effect: 'shield',  text: 'Sworn at the well: gain 4 shield.' },
  { name: 'Brass Meridian',    suit: 'survey',     cost: 2, power: 2, effect: 'ink',     text: 'The needle settles: +2 ink this round, draw 1.' },
  { name: 'Ninth District Deed', suit: 'archive',  cost: 5, power: 5, effect: 'deed',    text: 'Signed in violet: your other lanes each gain +2 power.' },
];

let nextCardUid = 1;
function makeCard(fields) {
  return { uid: nextCardUid++, bonus: 0, ...fields };
}

/** Build one shuffled 54-card deck: 12 per suit (1,1,1,2,2,2,3,3,3,4,4,5) + 6 instruments. */
export function buildShuffledDeck(rng = Math.random) {
  const cards = [];
  for (const suit of SUIT_ORDER) {
    for (const value of [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5]) {
      cards.push(makeCard({
        name: `${SUITS[suit].name} ${MARKS[value]}`,
        suit, cost: value, power: value, effect: null,
        text: value >= 4 ? 'Heavy ink, heavy claim.' : 'A clean line on the map.',
      }));
    }
  }
  for (const s of SPECIALS) cards.push(makeCard({ ...s }));
  return shuffleDeck(cards, rng);
}

export function shuffleDeck(cards, rng = Math.random) {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deterministic card factory for the staged screenshot states (real cards, real render). */
export function namedCard(name, suit, cost, power, effect = null, text = '') {
  return makeCard({ name, suit, cost, power, effect, text });
}
