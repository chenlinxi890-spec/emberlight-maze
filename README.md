# emberlight-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/chenlinxi890-spec/emberlight-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/chenlinxi890-spec/emberlight-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Emberlight Maze** — five torch-lit vaults, one lantern. Explore procedurally
generated mazes in the dark: your lantern reveals the corridors, the vault map
fills in as you walk, and sun shards hidden at dead ends unseal the exit gate.
Shadow wardens patrol the halls and hunt by lantern-light, so sprint, plan your
route on the map, or click a corridor to walk the dotted path. Every vault is
timed and step-counted; clear all five for a full run across three difficulties.

Controls: WASD / arrow keys move, Shift sprints, mouse click walks to a corridor,
P pauses, R restarts the vault, M mutes, H shows help. Sound is synthesized with
WebAudio — no files, no network requests, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. Screenshot scenes are built in:
`?shot=title|play|map|clear&seed=7`.

Source layout: `game/src/maze.js` (generation + pathfinding), `world.js` (run
rules, wardens, particles), `render.js` (canvas, fog, minimap, screens),
`main.js` (loop and screens), `input.js`, `audio.js`, `shots.js`, `config.js`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
