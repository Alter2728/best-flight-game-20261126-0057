# Skylark Isles

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Alter2728/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Alter2728/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Bounty page: https://make.fun/bounty/best-flight-game-20261126-0057

A complete flight game for the make.fun best-flight-game bounty. Fly the
little Skylark bush plane over a volcanic island: thread sky rings, manage
fuel and hull, and land back on the coastal strip.

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. The game runs fully offline in desktop Chrome.

Controls: mouse or arrow keys steer (pull back to climb), W/S throttle,
A/D rudder, Space brake, C camera (chase/cockpit), P pause, R restart.

Three sorties: Ring Run (8 rings + landing), Canyon Dash (6 low rings),
Island Mail (5 beacon rings + landing). Score comes from rings, centred
passes, landing quality and time remaining.

## Layout

- `game/` — the playable game (WebGL, no libraries, no network requests)
- `game/src/` — one file per job: config, math, terrain, aircraft, physics,
  missions, render3d, hud, input, audio, shots, main
- `screenshots/` — real renders of the game (see `shots.json`)
- `main.ts` — hands the entry in (copies game/ + screenshots/, writes dossier)
- `vendor/makefun-game.ts` — the kit library, unchanged
