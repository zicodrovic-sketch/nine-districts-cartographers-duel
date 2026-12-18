// state.js — duel state and rules: three district lanes, ink that grows
// 2→6, suit-pair and Survey Chain combos, a rotating trump suit, shields,
// and lane margins dealt as damage to the loser's life total.
import { buildShuffledDeck, SUIT_ORDER } from './deck.js';

export const DISTRICTS = [
  { name: 'I · Old Quay',     sub: 'salt & rope' },
  { name: 'II · Glassworks',  sub: 'furnace row' },
  { name: 'III · Bell Steps', sub: 'nine bells' },
  { name: 'IV · Cistern Court', sub: 'deep water' },
  { name: 'V · Mapmakers’ Row', sub: 'ink & vellum' },
  { name: 'VI · Signal Hill', sub: 'flag towers' },
  { name: 'VII · Night Market', sub: 'lantern stalls' },
  { name: 'VIII · Stone Archive', sub: 'violet vaults' },
  { name: 'IX · The Ninth District', sub: 'unmapped' },
];
export const MAX_ROUNDS = 8;

export function createDuelState({ mode = 'quick', district = 0, difficulty = 'surveyor' } = {}) {
  const state = {
    mode, district, difficulty,
    screen: 'table',           // title | table | win | loss
    round: 1,
    trump: SUIT_ORDER[district % 4],
    life: { player: 20, rival: 20 },
    shield: { player: 0, rival: 0 },
    ink: { player: 2, rival: 2 },
    deck: { player: buildShuffledDeck(), rival: buildShuffledDeck() },
    hand: { player: [], rival: [] },
    lanes: [0, 1, 2].map(() => ({ player: [], rival: [] })),
    laneBonus: { player: [0, 0, 0], rival: [0, 0, 0] },
    selected: null,            // uid of selected hand card
    intent: null,              // rival's telegraphed lane + suit
    log: 'The Rival Surveyor unrolls a rival map. Read the intent, then redraw the city.',
    banner: null,
    mulliganUsed: false,
    busy: false,
    stats: { lanesWon: 0, lanesLost: 0, bestCombo: 0, biggestHit: 0, cardsPlayed: 0, redraws: 0 },
  };
  drawCards(state, 'player', 5);
  drawCards(state, 'rival', 5);
  return state;
}

export function inkForRound(round) { return Math.min(round + 1, 6); }

export function drawCards(state, who, count) {
  for (let i = 0; i < count; i++) {
    if (state.deck[who].length === 0) return;
    if (state.hand[who].length >= 8) return;
    state.hand[who].push(state.deck[who].pop());
  }
}

/** Power of one side of a lane, with combo breakdown for display. */
export function lanePower(state, laneIndex, who) {
  const cards = state.lanes[laneIndex][who];
  let base = 0, pair = 0, chain = 0, trumpBonus = 0;
  const suitCounts = {};
  const values = new Set();
  for (const c of cards) {
    base += c.power + (c.bonus || 0);
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
    values.add(c.cost);
    if (c.suit === state.trump) trumpBonus += 1;
  }
  for (const n of Object.values(suitCounts)) if (n >= 2) pair += 2;
  if (values.has(1) && values.has(2) && values.has(3)) chain = 3;
  const deed = state.laneBonus[who][laneIndex];
  return { total: base + pair + chain + trumpBonus + deed, base, pair, chain, trumpBonus, deed };
}

export function comboScore(power) { return power.pair + power.chain + power.trumpBonus; }

/**
 * Play a card from a hand into a lane. Returns an event describing what
 * happened (for animation/audio), or null if the play is illegal.
 */
export function playCardToLane(state, who, uid, laneIndex) {
  const hand = state.hand[who];
  const idx = hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return null;
  const card = hand[idx];
  if (card.cost > state.ink[who]) return null;
  if (state.lanes[laneIndex][who].length >= 4) return null;
  hand.splice(idx, 1);
  state.ink[who] -= card.cost;
  state.lanes[laneIndex][who].push(card);
  if (who === 'player') state.stats.cardsPlayed++;
  const foe = who === 'player' ? 'rival' : 'player';
  const notes = [];
  switch (card.effect) {
    case 'destroy': {
      const targets = state.lanes[laneIndex][foe];
      if (targets.length) {
        let weakest = 0;
        targets.forEach((c, i) => { if (c.power + c.bonus < targets[weakest].power + targets[weakest].bonus) weakest = i; });
        notes.push(`Fault Line cracks ${targets[weakest].name} apart!`);
        targets.splice(weakest, 1);
      }
      break;
    }
    case 'draw2': drawCards(state, who, 2); notes.push('Census Taker counts two new doors.'); break;
    case 'copy': {
      const others = state.lanes[laneIndex][who].filter((c) => c.uid !== card.uid);
      const best = others.reduce((m, c) => Math.max(m, c.power + c.bonus), 0);
      card.bonus += best;
      notes.push(`Paper Moon traces +${best} power.`);
      break;
    }
    case 'shield': state.shield[who] += 4; notes.push('A wellkeeper’s oath: +4 shield.'); break;
    case 'ink': state.ink[who] += 2; drawCards(state, who, 1); notes.push('Brass Meridian: +2 ink, draw 1.'); break;
    case 'deed':
      [0, 1, 2].forEach((l) => { if (l !== laneIndex) state.laneBonus[who][l] += 2; });
      notes.push('The Deed seals: other lanes +2.');
      break;
    default: break;
  }
  const p = lanePower(state, laneIndex, who);
  if (who === 'player') state.stats.bestCombo = Math.max(state.stats.bestCombo, comboScore(p));
  return { card, laneIndex, notes };
}

/** Resolve all three lanes: margin = damage, shield absorbs first. */
export function resolveAllLanes(state) {
  const results = [];
  let playerLanes = 0, rivalLanes = 0;
  for (let l = 0; l < 3; l++) {
    const pp = lanePower(state, l, 'player');
    const rp = lanePower(state, l, 'rival');
    const margin = pp.total - rp.total;
    let damage = 0, target = null;
    if (margin > 0) {
      playerLanes++; target = 'rival'; damage = margin;
      state.stats.lanesWon++;
      state.stats.biggestHit = Math.max(state.stats.biggestHit, margin);
    } else if (margin < 0) {
      rivalLanes++; target = 'player'; damage = -margin;
      state.stats.lanesLost++;
    }
    if (target && damage > 0) {
      const absorbed = Math.min(state.shield[target], damage);
      state.shield[target] -= absorbed;
      state.life[target] -= (damage - absorbed);
    }
    results.push({ lane: l, player: pp, rival: rp, margin, damage, target });
  }
  let redrawn = null;
  if (playerLanes >= 2) { redrawn = 'player'; state.stats.redraws++; }
  if (rivalLanes >= 2) redrawn = 'rival';
  return { results, playerLanes, rivalLanes, redrawn };
}

export function clearLanesForNextRound(state) {
  state.lanes = [0, 1, 2].map(() => ({ player: [], rival: [] }));
  state.laneBonus = { player: [0, 0, 0], rival: [0, 0, 0] };
  state.round++;
  state.trump = SUIT_ORDER[(SUIT_ORDER.indexOf(state.trump) + 1) % 4];
  state.ink.player = inkForRound(state.round);
  state.ink.rival = inkForRound(state.round);
  drawCards(state, 'player', 2);
  drawCards(state, 'rival', 2);
}

export function duelOutcome(state) {
  if (state.life.rival <= 0 && state.life.player > 0) return 'win';
  if (state.life.player <= 0) return 'loss';
  if (state.round > MAX_ROUNDS) {
    if (state.life.player > state.life.rival) return 'win';
    if (state.life.player < state.life.rival) return 'loss';
    return state.stats.lanesWon >= state.stats.lanesLost ? 'win' : 'loss';
  }
  return null;
}
