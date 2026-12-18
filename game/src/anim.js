// anim.js — feel: floating damage numbers, lane clash flashes, a light
// screen shake on heavy hits, and map-paper confetti when a district falls.

export function floatDamageNumber(stage, x, y, text, kind = 'hurt') {
  const el = document.createElement('div');
  el.className = `float-num ${kind}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

export function shakeStage(stage, strength = 1) {
  stage.classList.remove('shake');
  void stage.offsetWidth; // restart the animation
  stage.style.setProperty('--shake', `${4 * strength}px`);
  stage.classList.add('shake');
  setTimeout(() => stage.classList.remove('shake'), 450);
}

export function flashLane(laneEl, winner) {
  if (!laneEl) return;
  laneEl.classList.add(winner === 'player' ? 'lane-won' : winner === 'rival' ? 'lane-lost' : 'lane-tied');
  setTimeout(() => laneEl.classList.remove('lane-won', 'lane-lost', 'lane-tied'), 1400);
}

const CONFETTI_COLORS = ['#2dd4bf', '#fbbf24', '#60a5fa', '#a78bfa', '#f5ecd7'];

/** Map-paper confetti: little suit-glyph scraps raining over the table. */
export function rainMapPaperConfetti(stage, count = 90) {
  const glyphs = ['◆', '▲', '●', '■'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    el.textContent = glyphs[i % 4];
    el.style.left = `${Math.random() * 100}%`;
    el.style.color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    el.style.fontSize = `${12 + Math.random() * 18}px`;
    el.style.animationDelay = `${Math.random() * 0.7}s`;
    el.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    stage.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
}

/** Static confetti frozen mid-fall, for the staged win screenshot. */
export function freezeConfettiForScreenshot(stage, count = 70) {
  const glyphs = ['◆', '▲', '●', '■'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti frozen';
    el.textContent = glyphs[i % 4];
    el.style.left = `${(i * 37) % 100}%`;
    el.style.top = `${(i * 53) % 70}%`;
    el.style.color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    el.style.fontSize = `${14 + (i % 5) * 5}px`;
    el.style.transform = `rotate(${(i * 47) % 360}deg)`;
    stage.appendChild(el);
  }
}
