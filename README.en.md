# The Fifth Postulate

**Volume I · 复线**　|　First-person puzzle game in hyperbolic space　|　[简体中文](README.md)

![The title screen with a brass instrument and a hyperbolic disk](20261226-fifth-game/evidence/title.png)

A station ledger has collapsed two visits into one. Return to an abandoned research station, take fresh measurements and decide what belongs in the record. Try carrying a compass around a triangle. Does its needle still point the same way when you return?

The investigation spans eight chapters with eight optional side areas. The game and its technical handbooks are in Simplified Chinese.

## Play offline

1. Go to [play.html](20261226-fifth-game/play.html) and select **Download raw file**. Alternatively, [download the project ZIP](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/archive/refs/heads/main.zip), extract it and open the `20261226-fifth-game` folder.
2. Open `play.html` in desktop Edge or Chrome. The single file contains the full game. No server or package installation is needed.
3. Select **新游戏 → 进入现场**. Move with **WASD**, turn with the mouse or arrow keys and press **E** to interact. **G** guides you to an instrument, **J** opens the work order, and **H** gives progressive hints.

Saves live in your browser. Export them through **存档管理 → 整册迁移** before switching browsers or moving the game. The world handbook, test routes and atlas contain puzzle solutions and story spoilers.

## Explore the project

| Module | Offline entry point | What to look for |
| --- | --- | --- |
| [Game](20261226-fifth-game/README.md) | `play.html` | Movement, instruments, audio and saves |
| [Geometry](20261226-fifth-math/README.md) | `index.html` | Hyperbolic geometry, tilings, collision and numerical experiments |
| [Renderer](20261226-fifth-render/README.md) | `THE_FIFTH_POSTULATE.html` | Seven WebGL2 demonstrations and an asset viewer |
| [World](20261226-fifth-world/README.md) | `PLAY.html`, `ATLAS.html` | Puzzles, story, state transitions and a design atlas |

## Development

Run `node tools/check.mjs` from the repository root with **Node.js 24**. Use `node tools/check.mjs game` to check one module. Other choices are `math`, `render` and `world`. These checks use only Node built-ins.

For a local preview, run `node 20261226-fifth-game/tools/serve.cjs` and visit [the development server](http://127.0.0.1:8617/). The game loads [pinned snapshots](20261226-fifth-game/vendor/snapshots.json) of the other modules. Their source trees can evolve independently.

[Report an issue](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/issues) or [review a pull request](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/pulls). See [Contributing](CONTRIBUTING.md) for build instructions and how to share a reproducible example without personal data.
