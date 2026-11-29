# Tumbleworks — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AndySnowy/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AndySnowy/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is a 2D physics sandbox you play in your browser. Build with beams,
steel, blocks, wheels, ropes and springs, then watch your structures hold — or
spectacularly fall apart. A custom verlet physics engine (written from scratch,
no libraries) gives every beam real strain: planks glow amber, then red, then
snap under overload, throwing dust and splinters everywhere.

Beyond free play there are three challenges: span the gap with a bridge and roll
a ball across it, stack a tower as tall as you can before it topples, and build
a wheeled machine that drives itself past the finish flag. Score, best height
and goal banners track your results.

## Run it

```sh
# Serve the game folder with any static server, then open it in a desktop browser.
python3 -m http.server 8080 --directory game
# open http://localhost:8080/
```

No build step, no network requests, no installs — the game is plain files under
`game/`. Node 22 runs `main.ts` to hand the entry in.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kf4hyvqc&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
