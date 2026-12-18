# NINE DISTRICTS: The Cartographer's Duel

**54 Cards · 3 Lanes · 9 Districts — Win a lane, redraw the city.**

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zicodrovic-sketch/nine-districts-cartographers-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zicodrovic-sketch/nine-districts-cartographers-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

You are the City Cartographer. Across the survey table sits the Rival
Surveyor, redrawing your districts in his own ink. Beat him lane by lane —
but he is honest about his plans, and that is your weapon.

## How to play

- **⚠ Read the intent.** Before you play, the Rival telegraphs the lane he
  will contest and his favoured suit — and he truly plays it. Stack that
  lane to counter him, or concede it and steal the other two.
- **Three lanes, 54 cards.** Four suits told apart by shape *and* colour:
  ◆ Survey (teal), ▲ Peak (amber), ● Wellspring (blue), ■ Archive (violet).
  Ink grows each round (2 → 6); a card's cost is its ink, its power claims
  the lane. Hand of 5, one opening mulligan.
- **Combos in every hand:** a suit pair in one lane **+2**, costs 1-2-3 in
  one lane form a **Survey Chain +3**, and the trump suit on the wind-rose
  (it rotates every round) gives **+1** per card.
- **Named instruments** crack lanes (Fault Line), count doors (Census
  Taker), trace the moon (Paper Moon Survey), swear shields
  (Wellkeeper's Oath), settle the needle (Brass Meridian) and seal the
  Ninth District Deed.
- **Resolution:** higher lane power wins the lane; the margin is damage to
  the loser's ♥20 life (shield absorbs first). Win 2+ lanes and the
  district is **redrawn**. Drive the Rival to ♥0 before round 8 ends.
- **Modes:** a 9-district campaign (progress saved), quick duel, three
  difficulties, tutorial overlay. Keyboard: 1–5 select a card, Q/W/E play
  it into a lane, Enter ends the turn, M mutes the synth audio.

## Run it

```sh
# any static server works; the game is fully offline, no network requests
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` to `/output` and writes
`dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/src/deck.js` — the 54-card deck: suits, costs, named instruments
- `game/src/state.js` — duel state and rules: lanes, combos, trump, damage
- `game/src/ai.js` — the Rival Surveyor: telegraphed intent + honest plan
- `game/src/render.js` — title, table, win/loss screens, help overlay
- `game/src/anim.js` — damage numbers, lane flashes, map-paper confetti
- `game/src/audio.js` — WebAudio synth: deal, flip, clash, win jingle
- `game/src/main.js` — input and duel flow, campaign progression
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit dossier library

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
