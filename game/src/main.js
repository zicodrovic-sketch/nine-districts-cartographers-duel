// main.js — input and duel flow: title → table → rival's telegraphed turn →
// lane resolution → win/loss, plus campaign progression across 9 districts.
// Keyboard: 1-5 select a card, Q/W/E play it into a lane, Enter ends the
// turn, M mutes. Mouse: click a card, then click a lane.
import { namedCard } from './deck.js';
import {
  createDuelState, playCardToLane, resolveAllLanes, clearLanesForNextRound,
  duelOutcome, drawCards, DISTRICTS,
} from './state.js';
import { declareRivalIntent, planRivalTurn } from './ai.js';
import { renderTable, renderTitle, renderEndScreen, renderHelpOverlay } from './render.js';
import { floatDamageNumber, shakeStage, flashLane, rainMapPaperConfetti, freezeConfettiForScreenshot } from './anim.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fitStageToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStageToWindow);
fitStageToWindow();

const ui = {
  difficulty: 'surveyor',
  campaignDistrict: Math.min(8, Number(localStorage.getItem('nine-districts-progress') || 0)),
};
let state = null;
let lastPlayedUid = null;

const handlers = {
  get muted() { return isMuted(); },
  get lastPlayedUid() { return lastPlayedUid; },
  onStart: (mode) => startDuel(mode, mode === 'campaign' ? ui.campaignDistrict : Math.floor(Math.random() * 9)),
  onDifficulty: (d) => { ui.difficulty = d; showTitle(); },
  onCard: (uid) => selectCard(uid),
  onLane: (lane) => playSelectedIntoLane(lane),
  onEndTurn: () => endPlayerTurn(),
  onMulligan: () => mulliganOpeningHand(),
  onHelp: () => renderHelpOverlay(stage, handlers),
  onMute: () => { toggleMute(); redraw(); },
  onMenu: () => showTitle(),
  onRematch: () => startDuel(state.mode, state.district),
  onNextDistrict: () => startDuel('campaign', Math.min(8, state.district + 1)),
};

function redraw() {
  if (!state || state.screen === 'title') return showTitle();
  if (state.screen === 'win') return renderEndScreen(stage, state, true, handlers);
  if (state.screen === 'loss') return renderEndScreen(stage, state, false, handlers);
  renderTable(stage, state, handlers);
}

function showTitle() {
  state = null;
  renderTitle(stage, ui, handlers);
}

function startDuel(mode, district) {
  state = createDuelState({ mode, district, difficulty: ui.difficulty });
  declareRivalIntent(state);
  state.log = `${DISTRICTS[district].name} — the Rival stakes Lane ${['I', 'II', 'III'][state.intent.lane]}. Counter it, or steal the rest.`;
  sfx.deal();
  redraw();
}

function selectCard(uid) {
  if (!state || state.busy || state.screen !== 'table') return;
  const card = state.hand.player.find((c) => c.uid === uid);
  if (!card) return;
  if (card.cost > state.ink.player) {
    state.log = `${card.name} needs ${card.cost} ink — you have ${state.ink.player}.`;
    redraw();
    return;
  }
  state.selected = state.selected === uid ? null : uid;
  sfx.select();
  redraw();
}

function playSelectedIntoLane(lane) {
  if (!state || state.busy || state.screen !== 'table' || state.selected == null) return;
  const event = playCardToLane(state, 'player', state.selected, lane);
  if (!event) {
    state.log = 'That lane is full (4 cards) or the ink runs dry.';
    redraw();
    return;
  }
  lastPlayedUid = event.card.uid;
  state.selected = null;
  sfx.snap();
  if (event.notes.length) state.log = event.notes.join(' ');
  else state.log = `${event.card.name} claims Lane ${['I', 'II', 'III'][lane]}.`;
  redraw();
}

function mulliganOpeningHand() {
  if (!state || state.mulliganUsed || state.round > 1) return;
  state.deck.player.push(...state.hand.player);
  state.hand.player = [];
  state.deck.player.sort(() => Math.random() - 0.5);
  drawCards(state, 'player', 5);
  state.mulliganUsed = true;
  state.selected = null;
  state.log = 'Fresh ink, fresh hand. The Rival still shows its intent.';
  sfx.deal();
  redraw();
}

async function endPlayerTurn() {
  if (!state || state.busy || state.screen !== 'table') return;
  state.busy = true;
  state.selected = null;
  state.log = 'The Rival Surveyor plays exactly what it promised…';
  redraw();
  await sleep(650);

  // Rival plays its telegraphed plan, card by card, face-up.
  for (const play of planRivalTurn(state)) {
    const event = playCardToLane(state, 'rival', play.uid, play.lane);
    if (!event) continue;
    lastPlayedUid = event.card.uid;
    sfx.flip();
    state.log = `Rival plays ${event.card.name} into Lane ${['I', 'II', 'III'][play.lane]}.${event.notes.length ? ' ' + event.notes.join(' ') : ''}`;
    redraw();
    await sleep(720);
  }
  lastPlayedUid = null;
  await sleep(350);

  // Resolve the three lanes with clash flashes and floating damage.
  const { results, playerLanes, rivalLanes, redrawn } = resolveAllLanes(state);
  sfx.clash();
  redraw();
  const laneEls = stage.querySelectorAll('.district-lane');
  let heavyHit = 0;
  for (const r of results) {
    flashLane(laneEls[r.lane], r.margin > 0 ? 'player' : r.margin < 0 ? 'rival' : 'tied');
    if (r.damage > 0 && laneEls[r.lane]) {
      const rect = laneEls[r.lane].getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const scale = stageRect.width / 1280;
      floatDamageNumber(stage,
        (rect.left - stageRect.left) / scale + rect.width / scale / 2 - 30,
        (rect.top - stageRect.top) / scale + (r.target === 'rival' ? 30 : rect.height / scale - 80),
        `−${r.damage} ♥`, r.target === 'rival' ? 'good' : 'hurt');
      heavyHit = Math.max(heavyHit, r.damage);
    }
  }
  if (heavyHit >= 6) { shakeStage(stage, Math.min(2, heavyHit / 5)); sfx.hurt(); }
  if (playerLanes >= 2) sfx.combo();

  if (redrawn === 'player') {
    state.banner = '✦ DISTRICT REDRAWN ✦';
    rainMapPaperConfetti(stage, 55);
  } else if (redrawn === 'rival') {
    state.banner = 'THE RIVAL REDRAWS IT';
  }
  state.log = `Lanes ${playerLanes}–${rivalLanes}. ` + results.map((r) =>
    `Lane ${['I', 'II', 'III'][r.lane]} ${r.player.total} vs ${r.rival.total}`).join(' · ');
  redraw();
  // Re-apply flashes after redraw replaced the DOM.
  const freshLaneEls = stage.querySelectorAll('.district-lane');
  results.forEach((r) => flashLane(freshLaneEls[r.lane], r.margin > 0 ? 'player' : r.margin < 0 ? 'rival' : 'tied'));
  await sleep(1750);
  state.banner = null;

  const outcome = duelOutcome(state);
  if (outcome) return finishDuel(outcome === 'win');

  clearLanesForNextRound(state);
  declareRivalIntent(state);
  state.busy = false;
  state.log = `Round ${state.round}: trump rotates, ink rises. Rival intent: Lane ${['I', 'II', 'III'][state.intent.lane]}.`;
  sfx.deal();
  redraw();
}

function finishDuel(won) {
  state.screen = won ? 'win' : 'loss';
  state.busy = false;
  if (won && state.mode === 'campaign') {
    ui.campaignDistrict = Math.max(ui.campaignDistrict, Math.min(8, state.district + 1));
    localStorage.setItem('nine-districts-progress', String(ui.campaignDistrict));
  }
  redraw();
  if (won) { sfx.win(); rainMapPaperConfetti(stage, 110); } else sfx.loss();
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'm') { toggleMute(); redraw(); return; }
  if (!state || state.screen !== 'table' || state.busy) return;
  if (key >= '1' && key <= '5') {
    const card = state.hand.player[Number(key) - 1];
    if (card) selectCard(card.uid);
  } else if (key === 'q') playSelectedIntoLane(0);
  else if (key === 'w') playSelectedIntoLane(1);
  else if (key === 'e') playSelectedIntoLane(2);
  else if (key === 'enter') endPlayerTurn();
});

// ---- staged screenshot states: real game state, rendered by the real code ----
function stageScreenshotState(kind) {
  if (kind === 'title') { ui.campaignDistrict = 4; return showTitle(); }
  state = createDuelState({ mode: 'campaign', district: 4, difficulty: 'surveyor' });
  if (kind === 'table') {
    state.round = 4;
    state.trump = 'peak';
    state.life = { player: 16, rival: 13 };
    state.shield = { player: 4, rival: 0 };
    state.ink = { player: 3, rival: 5 };
    state.lanes = [
      { rival: [namedCard('Peak Contour Line', 'peak', 3, 3), namedCard('Archive Triangulation', 'archive', 2, 2)],
        player: [namedCard('Survey Bench Mark', 'survey', 1, 1), namedCard('Survey Triangulation', 'survey', 2, 2), namedCard('Survey Contour Line', 'survey', 3, 3)] },
      { rival: [namedCard('Peak Meridian Post', 'peak', 4, 4), namedCard('Peak Triangulation', 'peak', 2, 2), namedCard('Wellspring Bench Mark', 'wellspring', 1, 1)],
        player: [namedCard('Paper Moon Survey', 'survey', 4, 2, 'copy', 'Trace the moon: gain power equal to your strongest other card here.'),
                 namedCard('Archive Meridian Post', 'archive', 4, 4)] },
      { rival: [namedCard('Wellspring Contour Line', 'wellspring', 3, 3)],
        player: [namedCard("Wellkeeper's Oath", 'wellspring', 3, 3, 'shield', 'Sworn at the well: gain 4 shield.'),
                 namedCard('Wellspring Triangulation', 'wellspring', 2, 2)] },
    ];
    state.lanes[1].player[0].bonus = 4;
    state.hand.player = [
      namedCard('Fault Line', 'peak', 3, 3, 'destroy', 'Crack the lane: destroy the weakest rival card here.'),
      namedCard('Census Taker', 'archive', 2, 2, 'draw2', 'Count every door: draw 2 cards.'),
      namedCard('Ninth District Deed', 'archive', 5, 5, 'deed', 'Signed in violet: your other lanes each gain +2 power.'),
      namedCard('Peak Summit Cairn', 'peak', 5, 5, null, 'Heavy ink, heavy claim.'),
      namedCard('Brass Meridian', 'survey', 2, 2, 'ink', 'The needle settles: +2 ink this round, draw 1.'),
    ];
    state.hand.rival = state.hand.rival.slice(0, 4);
    state.intent = { lane: 1, suit: 'peak' };
    state.selected = state.hand.player[0].uid;
    state.log = 'Lane I: Survey Chain +3 and a pair. The Rival wants Lane II with Peak — Fault Line is ready.';
    state.stats = { lanesWon: 5, lanesLost: 3, bestCombo: 6, biggestHit: 7, cardsPlayed: 11, redraws: 1 };
    return redraw();
  }
  if (kind === 'win' || kind === 'loss') {
    const won = kind === 'win';
    state.round = 6;
    state.life = won ? { player: 11, rival: 0 } : { player: 0, rival: 9 };
    state.stats = { lanesWon: won ? 11 : 5, lanesLost: won ? 5 : 11, bestCombo: 7, biggestHit: 9, cardsPlayed: 19, redraws: won ? 3 : 1 };
    state.screen = won ? 'win' : 'loss';
    redraw();
    if (won) freezeConfettiForScreenshot(stage);
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageScreenshotState(shot);
else showTitle();

// Exposed for automated playtests (read-only handle on the live state).
window.__nineDistricts = { get state() { return state; }, startDuel, endPlayerTurn };
