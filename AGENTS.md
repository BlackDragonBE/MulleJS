# AGENTS.md

Index for agents working in this repo. Read the linked doc for the task. Details live in `docs/`.

Project: Mulle.js (based on https://github.com/Limero/mulle.js), a browser port of the game "Mulle Meck Bygger Bilar". This copy is the Dutch version, "Miel Monteur Bouwt Auto's", served from `site/`.

**Engine: Phaser 4.3.0** (npm `phaser`, bundled by Vite into `site/bundle.js`). The code was ported from Phaser CE 2.20 and no CE code remains. Do not use CE APIs (`Phaser.State`, `game.add.sprite`, `Phaser.Group`, `game.state`, `Phaser.Signal`, `anchor`). Phaser 4 uses scenes, `scene.add.existing`, containers and `.on/.emit` events. The architecture is in [docs/architecture.md](docs/architecture.md). The CE version is in git history before merge `f3a72d3`.

## Docs index

| Doc | Read it when |
|---|---|
| [docs/overview.md](docs/overview.md) | You need the repo layout and what each folder is. |
| [docs/build-and-run.md](docs/build-and-run.md) | You build, serve, or debug the game. Includes the `.cmd` scripts and dev URL parameters. |
| [docs/architecture.md](docs/architecture.md) | You change JS code in `src/`: scenes, objects, structs, utils. |
| [docs/data-and-assets.md](docs/data-and-assets.md) | You touch `site/data`, `site/assets`, or the Python extraction scripts. |
|[docs/differences.md](docs/differences.md)|You add or change something that differs from the original games.|
| [docs/audits.md](docs/audits.md) | You compare the JS port with the original Lingo code. Index of `audit/*.md`. |
| [docs/known-issues.md](docs/known-issues.md) | You look for known limits (sprite stretch rule, test timing). |

## Rules

- The original game ISO is not in the repo. Details in docs/data-and-assets.md.
- Edit `src/`, never `site/bundle.js`. Run `tools\rebuild.cmd` to regenerate the bundle. `dev.cmd`, `dev2.cmd`, `play.cmd` and `play2.cmd` are the only scripts in the root; the rest are in `tools/`.
- `pipeline/` is the Python asset extraction. Only touch it for asset work.
- `site/` is the served game. `site_original/` holds the original, non-upscaled files. Do not edit it. `site/` has the upscaled sprites.
- `audit/lingo/` holds extracted original Lingo scripts. Treat it as read-only.
- Keep the port numbers 37465 in `play.cmd` and 37470 in `play2.cmd`. The browser stores saves per address and port.
- Windows host. Use `.cmd` and PowerShell, not bash-only scripts, for user-facing tooling.
- You may build new debug tools whenever they seem useful. Examples: dev URL parameters, in-game overlays, log helpers, extraction or comparison scripts. Keep them out of the normal game flow. Document each new tool in `docs/build-and-run.md`.
