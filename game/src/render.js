// render.js — DOM rendering of the survey table: title screen, the three
// district lanes with both hands and life totals, the rival's telegraphed
// intent, the rotating trump wind-rose, and the win / loss screens.
import { SUITS, SUIT_ORDER } from './deck.js';
import { DISTRICTS, lanePower, MAX_ROUNDS } from './state.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** One readable card: huge cost (top-left), huge power (bottom-right),
 *  a giant suit glyph in suit colour, name and effect text. */
export function cardElement(card, { size = 'hand', selected = false, affordable = true, fresh = false, trump = null } = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = `card ${size}${selected ? ' selected' : ''}${affordable ? '' : ' unaffordable'}${fresh ? ' fresh' : ''}${card.effect ? ' special' : ''}`;
  el.dataset.uid = card.uid;
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-bright', suit.bright);
  el.title = `${card.name} — ${card.text}`;
  const totalPower = card.power + (card.bonus || 0);
  el.innerHTML = `
    <div class="card-cost" title="Ink cost">${card.cost}</div>
    ${card.suit === trump ? '<div class="card-trump" title="Trump suit: +1">★</div>' : ''}
    <div class="card-glyph">${suit.glyph}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-suit">${suit.glyph} ${suit.name.toUpperCase()}</div>
    <div class="card-text">${esc(card.text)}</div>
    <div class="card-power" title="Power">${totalPower}${card.bonus ? `<span class="bonus">+${card.bonus}</span>` : ''}</div>`;
  return el;
}

function cardBackElement() {
  const el = document.createElement('div');
  el.className = 'card in-lane back';
  el.innerHTML = '<div class="back-compass">✦</div><div class="back-glyphs">◆ ▲<br>● ■</div>';
  return el;
}

function lifePanel(who, state) {
  const isPlayer = who === 'player';
  const shield = state.shield[who] > 0 ? `<span class="shield">🛡 ${state.shield[who]}</span>` : '';
  return `<div class="life-panel ${who}">
    <div class="life-name">${isPlayer ? '🧭 YOU · City Cartographer' : '🎩 THE RIVAL SURVEYOR'}</div>
    <div class="life-total"><span class="heart">♥</span> ${Math.max(0, state.life[who])} ${shield}</div>
  </div>`;
}

function trumpWindRose(state) {
  const cells = SUIT_ORDER.map((s) => {
    const suit = SUITS[s];
    const active = s === state.trump;
    return `<span class="rose-cell${active ? ' active' : ''}" style="--suit-bright:${suit.bright}" title="${suit.name}${active ? ' is trump (+1 each)' : ''}">${suit.glyph}</span>`;
  }).join('');
  const t = SUITS[state.trump];
  return `<div class="wind-rose"><div class="rose-label">TRUMP</div><div class="rose-cells">${cells}</div>
    <div class="rose-name" style="color:${t.bright}">${t.glyph} ${t.name} +1</div></div>`;
}

function districtMap(state) {
  const dots = DISTRICTS.map((d, i) => {
    const cls = i < state.district ? 'done' : i === state.district ? 'current' : '';
    return `<span class="district-dot ${cls}" title="${esc(d.name)}">${i + 1}</span>`;
  }).join('');
  return `<div class="district-map"><div class="rose-label">${state.mode === 'campaign' ? 'CAMPAIGN' : 'DISTRICTS'}</div><div class="district-dots">${dots}</div></div>`;
}

function comboTags(power) {
  const tags = [];
  if (power.pair) tags.push(`<span class="combo-tag pair">PAIR +${power.pair}</span>`);
  if (power.chain) tags.push(`<span class="combo-tag chain">SURVEY CHAIN +${power.chain}</span>`);
  if (power.trumpBonus) tags.push(`<span class="combo-tag trump">TRUMP +${power.trumpBonus}</span>`);
  if (power.deed) tags.push(`<span class="combo-tag deed">DEED +${power.deed}</span>`);
  return tags.join(' ');
}

export function renderTable(stage, state, handlers) {
  const district = DISTRICTS[state.district];
  const intentSuit = state.intent ? SUITS[state.intent.suit] : null;
  const intentLane = state.intent ? DISTRICTS[state.district + state.intent.lane > 8 ? 8 : state.intent.lane] : null;
  stage.innerHTML = `
  <div class="table">
    <header class="top-bar">
      ${lifePanel('rival', state)}
      <div class="rival-hand" id="rival-hand"></div>
      <div class="top-center">
        <div class="round-label">ROUND ${state.round} / ${MAX_ROUNDS} · ${esc(district.name.split('·')[1].trim())}</div>
        ${state.intent ? `<div class="intent-banner">⚠ RIVAL INTENT: contests <b>Lane ${['I', 'II', 'III'][state.intent.lane]}</b>
          with <b style="color:${intentSuit.bright}">${intentSuit.glyph} ${intentSuit.name.toUpperCase()}</b> — counter it!</div>` : ''}
      </div>
      ${trumpWindRose(state)}
      ${districtMap(state)}
    </header>
    <main class="lanes" id="lanes"></main>
    <div class="log-line" id="log-line">${esc(state.log)}</div>
    <footer class="bottom-bar">
      ${lifePanel('player', state)}
      <div class="ink-panel">
        <div class="rose-label">INK</div>
        <div class="ink-pips">${'●'.repeat(state.ink.player)}<span class="ink-spent">${'●'.repeat(Math.max(0, Math.min(state.round + 1, 6) - state.ink.player))}</span></div>
        <div class="deck-count">Deck ${state.deck.player.length} · Rival deck ${state.deck.rival.length}</div>
      </div>
      <div class="player-hand" id="player-hand"></div>
      <div class="actions">
        <button class="btn end-turn" id="btn-end" ${state.busy ? 'disabled' : ''}>END TURN ⏎</button>
        <button class="btn small" id="btn-mulligan" ${state.mulliganUsed || state.round > 1 || state.busy ? 'disabled' : ''}>↺ Mulligan</button>
        <div class="action-row">
          <button class="btn small" id="btn-help">? Help</button>
          <button class="btn small" id="btn-mute">${handlers.muted ? '🔇 M' : '🔊 M'}</button>
          <button class="btn small" id="btn-menu">Menu</button>
        </div>
        <div class="keys-hint">1–5 card · Q/W/E lane · Enter end</div>
      </div>
    </footer>
    ${state.banner ? `<div class="banner">${esc(state.banner)}</div>` : ''}
    <div id="fx-layer"></div>
  </div>`;

  // Rival hand: face-down backs (count readable, contents hidden).
  const rivalHand = stage.querySelector('#rival-hand');
  state.hand.rival.forEach(() => rivalHand.appendChild(cardBackElement()));

  // Lanes.
  const lanesEl = stage.querySelector('#lanes');
  const laneNames = ['I · Old Quay', 'II · Glassworks', 'III · Bell Steps'];
  for (let l = 0; l < 3; l++) {
    const pp = lanePower(state, l, 'player');
    const rp = lanePower(state, l, 'rival');
    const lane = document.createElement('section');
    lane.className = `district-lane${state.intent && state.intent.lane === l ? ' intent-lane' : ''}`;
    lane.dataset.lane = l;
    const lead = pp.total > rp.total ? 'player' : rp.total > pp.total ? 'rival' : 'tied';
    lane.innerHTML = `
      <div class="lane-head">${laneNames[l]} ${state.intent && state.intent.lane === l ? '<span class="intent-flag">⚠ INTENT</span>' : ''}</div>
      <div class="lane-row rival-row"></div>
      <div class="lane-score">
        <span class="score rival-score ${lead === 'rival' ? 'leading' : ''}">${rp.total}</span>
        <span class="score-vs">${lead === 'tied' ? 'TIED' : lead === 'player' ? 'YOU LEAD +' + (pp.total - rp.total) : 'RIVAL +' + (rp.total - pp.total)}</span>
        <span class="score player-score ${lead === 'player' ? 'leading' : ''}">${pp.total}</span>
      </div>
      <div class="lane-combos"><span>${comboTags(rp)}</span><span>${comboTags(pp)}</span></div>
      <div class="lane-row player-row"></div>
      <div class="lane-key">${['Q', 'W', 'E'][l]}</div>`;
    const rivalRow = lane.querySelector('.rival-row');
    const playerRow = lane.querySelector('.player-row');
    state.lanes[l].rival.forEach((c) => rivalRow.appendChild(cardElement(c, { size: 'in-lane', trump: state.trump, fresh: c.uid === handlers.lastPlayedUid })));
    state.lanes[l].player.forEach((c) => playerRow.appendChild(cardElement(c, { size: 'in-lane', trump: state.trump, fresh: c.uid === handlers.lastPlayedUid })));
    if (!state.lanes[l].rival.length) rivalRow.innerHTML = '<div class="empty-slot">rival side empty</div>';
    if (!state.lanes[l].player.length) playerRow.innerHTML = '<div class="empty-slot">click a card, then this lane</div>';
    lane.addEventListener('click', () => handlers.onLane(l));
    lanesEl.appendChild(lane);
  }

  // Player hand.
  const handEl = stage.querySelector('#player-hand');
  state.hand.player.forEach((card, i) => {
    const el = cardElement(card, {
      size: 'hand',
      selected: state.selected === card.uid,
      affordable: card.cost <= state.ink.player && !state.busy,
      trump: state.trump,
    });
    el.style.setProperty('--tilt', `${(i - (state.hand.player.length - 1) / 2) * 2.2}deg`);
    el.innerHTML += `<div class="hand-key">${i + 1}</div>`;
    el.addEventListener('click', (ev) => { ev.stopPropagation(); handlers.onCard(card.uid); });
    handEl.appendChild(el);
  });
  if (!state.hand.player.length) handEl.innerHTML = '<div class="empty-hand">Hand empty — end the turn to draw.</div>';

  stage.querySelector('#btn-end').addEventListener('click', handlers.onEndTurn);
  stage.querySelector('#btn-mulligan').addEventListener('click', handlers.onMulligan);
  stage.querySelector('#btn-help').addEventListener('click', handlers.onHelp);
  stage.querySelector('#btn-mute').addEventListener('click', handlers.onMute);
  stage.querySelector('#btn-menu').addEventListener('click', handlers.onMenu);
}

export function renderTitle(stage, ui, handlers) {
  const suits = SUIT_ORDER.map((s) => {
    const suit = SUITS[s];
    return `<span class="title-suit" style="color:${suit.bright}">${suit.glyph} ${suit.name}</span>`;
  }).join(' ');
  const dots = DISTRICTS.map((d, i) =>
    `<span class="district-dot big ${i < ui.campaignDistrict ? 'done' : i === ui.campaignDistrict ? 'current' : ''}" title="${esc(d.name)} — ${esc(d.sub)}">${i + 1}</span>`).join('');
  stage.innerHTML = `
  <div class="title-screen">
    <div class="title-compass">✦</div>
    <h1 class="game-title">NINE DISTRICTS</h1>
    <div class="game-subtitle">The Cartographer's Duel</div>
    <div class="title-tagline">54 Cards · 3 Lanes · 9 Districts — <b>Win a lane, redraw the city.</b></div>
    <div class="title-suits">${suits}</div>
    <div class="title-campaign">${dots}</div>
    <div class="title-buttons">
      <button class="btn big primary" id="btn-campaign">🗺 CAMPAIGN — District ${ui.campaignDistrict + 1}: ${esc(DISTRICTS[ui.campaignDistrict].name)}</button>
      <button class="btn big" id="btn-quick">⚔ QUICK DUEL</button>
    </div>
    <div class="difficulty-row">
      <span>Difficulty:</span>
      ${['apprentice', 'surveyor', 'master'].map((d) =>
        `<button class="btn small diff ${ui.difficulty === d ? 'chosen' : ''}" data-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}
      <button class="btn small" id="btn-help">? How to play</button>
      <button class="btn small" id="btn-mute">${handlers.muted ? '🔇' : '🔊'}</button>
    </div>
    <div class="title-rules">
      <span>⚠ The Rival <b>telegraphs its intent</b> — counter the lane it wants.</span>
      <span>◆◆ Suit pair <b>+2</b> · 1-2-3 Survey Chain <b>+3</b> · trump suit <b>+1</b> each.</span>
      <span>Lane margin = damage. Win 2+ lanes to <b>redraw the district</b>.</span>
    </div>
    <div id="fx-layer"></div>
  </div>`;
  stage.querySelector('#btn-campaign').addEventListener('click', () => handlers.onStart('campaign'));
  stage.querySelector('#btn-quick').addEventListener('click', () => handlers.onStart('quick'));
  stage.querySelectorAll('.diff').forEach((b) => b.addEventListener('click', () => handlers.onDifficulty(b.dataset.diff)));
  stage.querySelector('#btn-help').addEventListener('click', handlers.onHelp);
  stage.querySelector('#btn-mute').addEventListener('click', handlers.onMute);
}

export function renderEndScreen(stage, state, won, handlers) {
  const s = state.stats;
  const district = DISTRICTS[state.district];
  stage.innerHTML = `
  <div class="end-screen ${won ? 'won' : 'lost'}">
    <div class="end-compass">${won ? '✦' : '✧'}</div>
    <h1 class="end-title">${won ? 'DISTRICT REDRAWN!' : 'THE MAP IS TORN'}</h1>
    <div class="end-subtitle">${won
      ? `${esc(district.name)} now bears your lines. The Rival Surveyor folds his map.`
      : `The Rival Surveyor inks over ${esc(district.name)}. Your lines fade — for now.`}</div>
    <div class="end-lives"><span class="heart">♥</span> You ${Math.max(0, state.life.player)} — ${Math.max(0, state.life.rival)} Rival <span class="heart rival-heart">♥</span></div>
    <div class="end-stats">
      <div class="stat"><div class="stat-num">${s.lanesWon}</div><div class="stat-label">Lanes won</div></div>
      <div class="stat"><div class="stat-num">+${s.bestCombo}</div><div class="stat-label">Best combo</div></div>
      <div class="stat"><div class="stat-num">${s.biggestHit}</div><div class="stat-label">Biggest hit</div></div>
      <div class="stat"><div class="stat-num">${s.redraws}</div><div class="stat-label">Districts redrawn</div></div>
      <div class="stat"><div class="stat-num">${s.cardsPlayed}</div><div class="stat-label">Cards played</div></div>
      <div class="stat"><div class="stat-num">${state.round}</div><div class="stat-label">Rounds</div></div>
    </div>
    <div class="title-buttons">
      ${won && state.mode === 'campaign' && state.district < 8
        ? `<button class="btn big primary" id="btn-next">🗺 NEXT DISTRICT — ${esc(DISTRICTS[state.district + 1].name)}</button>` : ''}
      ${won && state.mode === 'campaign' && state.district >= 8
        ? '<div class="end-subtitle">🏆 All nine districts redrawn. The city is yours, Cartographer.</div>' : ''}
      <button class="btn big ${won && state.mode === 'campaign' ? '' : 'primary'}" id="btn-rematch">↺ REMATCH</button>
      <button class="btn big" id="btn-menu">TITLE</button>
    </div>
    <div id="fx-layer"></div>
  </div>`;
  const next = stage.querySelector('#btn-next');
  if (next) next.addEventListener('click', handlers.onNextDistrict);
  stage.querySelector('#btn-rematch').addEventListener('click', handlers.onRematch);
  stage.querySelector('#btn-menu').addEventListener('click', handlers.onMenu);
}

export function renderHelpOverlay(stage, handlers) {
  const overlay = document.createElement('div');
  overlay.className = 'help-overlay';
  overlay.innerHTML = `
  <div class="help-card">
    <h2>How to redraw a district</h2>
    <p><b>Goal:</b> drive the Rival Surveyor from ♥20 to ♥0 before round ${MAX_ROUNDS} ends (higher life wins).</p>
    <p><b>Each round</b> you get ink (2, growing to 6). Click a card in your hand, then a lane
       (or keys 1–5, then Q/W/E). Card cost = ink, card power claims the lane.</p>
    <p><b>⚠ Read the intent:</b> the Rival announces the lane and suit it will contest —
       and truly plays it. Stack that lane, or steal the other two.</p>
    <p><b>Combos:</b> two of a suit in one lane <b>+2</b> · costs 1-2-3 in one lane = Survey Chain <b>+3</b> ·
       the trump suit (wind-rose, rotates each round) <b>+1</b> per card.</p>
    <p><b>Resolution:</b> higher lane power wins the lane; the margin is damage to the loser's life
       (shield absorbs first). Win 2+ lanes and the district is <b>redrawn</b>.</p>
    <p><b>Instruments</b> (named cards) crack lanes, draw, copy power, shield, and seal deeds.
       Mulligan once at the start. M mutes.</p>
    <button class="btn big primary" id="btn-close-help">BACK TO THE MAP</button>
  </div>`;
  stage.appendChild(overlay);
  overlay.querySelector('#btn-close-help').addEventListener('click', () => { overlay.remove(); handlers.onCloseHelp?.(); });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
}
