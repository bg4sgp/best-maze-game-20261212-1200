# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/bg4sgp/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/bg4sgp/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern of the Sunken Vault** — an original maze game that plays offline in a desktop browser. You are the lantern keeper in a flooded vault of five drowned depths. Each depth is a fresh procedural maze: gather every sun-key hidden in its far corners, chart the map as you explore, dodge the ember sentries patrolling the corridors, and reach the golden gate — every run timed and step-counted against par.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — `game/` is plain static files. `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in (`game/`, `screenshots/`, `dossier.json`) to `out/`.

## How to play

- **WASD / arrow keys** — walk the corridors (hold to keep going)
- **Mouse click** — pathfind to that corridor and walk there
- **Shift** — hurry · **R** — restart the depth · **P** — pause · **N** — new seed · **M** — sound on/off
- **Enter** — descend from the title, or to the next depth after a win

The golden gate stays chained until every sun-key is gathered; its label counts the keys still missing. The vault map on the right fills in as your lantern charts new corridors, the compass needle points at the nearest objective, and an ember sentry's touch costs +10 seconds and knocks you back to the door. Depths grow from 13×13 to 27×27 with more keys, gems and sentries, each in its own palette. Wins are star-rated on time, steps and gems. All sound — vault drone, footsteps, key chimes, gate fanfare — is synthesized with WebAudio; there are no audio files.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged with `?shot=play|start|deep|end&seed=7` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=gxfzhvwe&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

Play the game, then try make.fun yourself: https://make.fun/r/gxfzhvwe
