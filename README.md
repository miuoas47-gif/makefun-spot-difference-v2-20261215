# makefun-spot-difference-v2-20261215

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/miuoas47-gif/makefun-spot-difference-v2-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/miuoas47-gif/makefun-spot-difference-v2-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twin Tales** — a spot-the-difference game with five original, hand-painted
(in code) twin pictures: Harbor Dawn, Forest Cottage, Night Market, Coral
Reef and Snowy Mountain Train. Each scene hides 10–11 differences (53 in
all). Every scene is painted twice from a single code path with seeded
texture, so the only pixels that differ between the twins are the listed
differences — verified by an in-page pixel audit (`game/index.html?audit=1`).

Features:

- Click either panel; every find rings **both** twins with a numbered badge
- HUD with found/total, a "still hiding" counter, timer, best time, score,
  streak multiplier and mistake count; progress bar and reveal messages
  naming each difference you find
- 3 hints per scene (pulsing ring, −60 pts), pause that hides the panels,
  restart, scene select with star progress saved between visits
- Win card with stars, time bonus and confetti; next-scene flow
- Full keyboard play: arrows/WASD move a magnifier, Enter guesses, Tab
  switches picture, H hint, P pause, R restart, 1–5 scenes, M sound
- Synthesised WebAudio sound effects — no audio files, no libraries, no
  network requests; everything is vanilla JS/canvas under `game/`

## Run it

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080 — or simply open game/index.html
```

Hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Verification built in: `game/index.html?audit=1` pixel-audits every
difference; `game/index.html?test=1` click-simulates a full clear of all
five scenes. Screenshots in `screenshots/` are real headless-Chrome renders
of frozen mid-play poses (`?shot=1` … `?shot=4`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=6gvkzysc&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
