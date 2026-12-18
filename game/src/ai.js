// ai.js — The Rival Surveyor: an opponent you can READ. Before you play,
// it telegraphs the lane it will contest and its favoured suit (its intent),
// then genuinely plays that plan — so counterplay is a decision, not a guess.
import { lanePower } from './state.js';

const DIFFICULTY = {
  apprentice: { mistakes: 0.45, greed: 0.4 },
  surveyor:   { mistakes: 0.18, greed: 0.75 },
  master:     { mistakes: 0.04, greed: 1.0 },
};

/** Pick the intent from the rival's actual hand: its strongest suit, aimed
 *  at the lane where that suit swings the margin most. Honest by design. */
export function declareRivalIntent(state) {
  const hand = state.hand.rival;
  const suitPower = {};
  for (const c of hand) suitPower[c.suit] = (suitPower[c.suit] || 0) + c.power;
  let suit = state.trump, best = -1;
  for (const [s, p] of Object.entries(suitPower)) if (p > best) { best = p; suit = s; }
  // Aim at the lane the player currently leads by least (easiest to flip),
  // preferring lanes where the favoured suit is not yet paired.
  let lane = 0, bestScore = -Infinity;
  for (let l = 0; l < 3; l++) {
    const lead = lanePower(state, l, 'player').total - lanePower(state, l, 'rival').total;
    const score = -Math.abs(lead) + (state.lanes[l].rival.length === 0 ? 1.5 : 0);
    if (score > bestScore) { bestScore = score; lane = l; }
  }
  state.intent = { lane, suit };
  return state.intent;
}

function scorePlay(state, card, lane) {
  let score = card.power * 2;
  if (lane === state.intent.lane) score += 5;               // honour the telegraph
  if (card.suit === state.intent.suit) score += 3;
  if (card.suit === state.trump) score += 2;
  const mates = state.lanes[lane].rival;
  if (mates.some((c) => c.suit === card.suit)) score += 3;  // suit pair +2
  const values = new Set(mates.map((c) => c.cost));
  values.add(card.cost);
  if (values.has(1) && values.has(2) && values.has(3)) score += 4; // Survey Chain
  if (card.effect === 'destroy' && state.lanes[lane].player.length) score += 4;
  if (card.effect === 'shield' && state.life.rival <= 8) score += 4;
  if (card.effect === 'draw2' || card.effect === 'ink') score += 2;
  // Flipping a lane the player leads is worth more than padding a won lane.
  const margin = lanePower(state, lane, 'rival').total - lanePower(state, lane, 'player').total;
  if (margin < 0 && margin + card.power >= 0) score += 4;
  if (margin > 6) score -= 3;
  return score;
}

/** Plan the rival's whole turn as an ordered list of {uid, lane} plays. */
export function planRivalTurn(state) {
  const diff = DIFFICULTY[state.difficulty] || DIFFICULTY.surveyor;
  const plays = [];
  let ink = state.ink.rival;
  const hand = [...state.hand.rival];
  // Simulate lane occupancy so the plan respects the 4-card lane cap.
  const occupancy = state.lanes.map((l) => l.rival.length);
  for (let step = 0; step < 6; step++) {
    let best = null;
    for (const card of hand) {
      if (card.cost > ink) continue;
      for (let lane = 0; lane < 3; lane++) {
        if (occupancy[lane] >= 4) continue;
        let score = scorePlay(state, card, lane) * diff.greed;
        if (Math.random() < diff.mistakes) score += Math.random() * 9 - 3;
        if (!best || score > best.score) best = { card, lane, score };
      }
    }
    if (!best || best.score < 2) break;
    plays.push({ uid: best.card.uid, lane: best.lane });
    ink -= best.card.cost;
    if (best.card.effect === 'ink') ink += 2;
    occupancy[best.lane]++;
    hand.splice(hand.indexOf(best.card), 1);
  }
  return plays;
}
