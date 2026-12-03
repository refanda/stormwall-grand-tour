# stormwall-grand-tour

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/refanda/stormwall-grand-tour/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/refanda/stormwall-grand-tour/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**STORMWALL GRAND TOUR — 3 circuits, 7 named rivals, 9 garage refits, 12 feats:
outrun the monsoon wall down the Meridian Coast.**

A complete top-down championship racer in plain static files. Three legs, one storm:

1. **Azure Coast Run** — a wide dusk circuit above the Meridian Coast, all sweepers.
2. **Neon Rain City** — a tight night street circuit in monsoon rain: low grip,
   headlights, spray, puddle drag.
3. **Canyon Stormwall** — a narrow sunrise canyon with the storm wall on the horizon
   and the champion, VEX Marlowe, on pole. Beat him to take the tour.

Between legs the garage spends your winnings on 9 refits (Engine, Grip and Chassis,
three levels each). Twelve feats track the way you drive: drifts, overtakes, clean
laps, a storm survived. Points over the three legs crown the tour champion.

## Play

Open `game/index.html` in desktop Chrome (any static server, or `node serve.ts`
here, then http://localhost:8080). No network, no build step.

- **Steer:** ← → or A / D · **Throttle:** ↑ or W · **Brake / reverse:** ↓ or S
- **Handbrake drift:** Space · **Pause:** P or Esc · **Menus:** mouse or Enter
- Cross the sector gates in order, three laps a leg, and mind the grass: it bites.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` out and writes
  the dossier with `vendor/makefun-game.ts`.
- `game/` — the game itself: `index.html` plus ES modules under `game/src/`, one job
  each (circuits, physics, rivals, rendering, input, staged screenshot scenes).
- `screenshots/` — four renders of the game's own code, taken in a browser.

MIT licensed. Built for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).
