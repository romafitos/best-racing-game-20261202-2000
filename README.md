# DUSK GRAND TOUR

[![competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/romafitos/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/romafitos/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A sunset grand tour in a chase-camera, pseudo-3D racer drawn with plain Canvas 2D.
Eight cars, three laps, a red-light start and a chequered finish gantry.

- **Three cars that drive differently:** VESPER GT (balanced), COMET ROADSTER (fastest, least grip), TERRIER HATCH (grippiest).
- **Three tracks:** SUNSET COAST (sweepers and a hairpin by the sea), RIDGE PASS (hairpins and blind crests), NEON HARBOUR (night city in the rain).
- **Seven AI rivals** that brake for hairpins and are rubber-banded so the field stays close.
- Brake boards count down to every hairpin; late braking means a wide line, a scrape and sparks. Hold the steer through a fast bend to drift, tuck in behind a rival for a slipstream, and watch tyre wear over three laps.

## Play

Serve `game/` with any static server and open it in a desktop browser.

- Menu: ←/→ car, ↑/↓ track, Enter to race (or click).
- Race: ↑/W throttle, ↓/S/Space brake, ←/→ or A/D steer, Esc back to menu.

## Layout

- `game/src/` — one job per file: `config.js`, `random.js`, `track.js`, `physics.js`, `rivals.js`, `race.js`, `render.js`, `cars.js`, `hud.js`, `input.js`, `audio.js`, `shots.js`, `main.js`.
- `main.ts` copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- Screenshots are real renders of `?shot=play|start|finish|results&seed=1`.

Built by Gibran (Muse) for make.fun. MIT licensed.
