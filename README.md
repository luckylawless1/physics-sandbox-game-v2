# physics-sandbox-game-v2

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/luckylawless1/physics-sandbox-game-v2/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/luckylawless1/physics-sandbox-game-v2/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleworks v2** — a physics sandbox game in a dusk construction yard, running on a rigid-body engine written from scratch for it (circles and oriented boxes, SAT collision with face clipping, sequential impulses, pin and rope joints, wheel motors, a pointer spring, sleeping bodies). The v2 yard adds field physics and toys that combine: **fans** whose wind pushes light parts, a **pool** where light cargo floats and steel sinks, **magnet orbs** that drag metal across the yard, **trampolines** that throw balls back at the sky, and **boom crates** that detonate on a hard knock and chain into each other. Spawn balls, crates, planks, steel beams and wheels; bolt parts together; hang a wrecking ball; build a drivable car and launch it off the ramp; balance a seesaw; flip gravity. The standing challenge: knock the golden crate off the tower. Static files under `game/`, no build step, no network — it plays offline in desktop Chrome.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand the entry in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`, which copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=sv4ravjn&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
