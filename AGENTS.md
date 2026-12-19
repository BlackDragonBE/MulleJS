# AGENTS.md

Index for agents working in this repo. Read the linked doc for the task. Details live in `docs/`.

Project: Mulle.js, a browser port (Phaser CE) of the game "Mulle Meck Bygger Bilar". This copy is the Dutch version, "Miel Monteur Bouwt Auto's", served from `site/`.

## Docs index

| Doc | Read it when |
|---|---|
| [docs/overview.md](docs/overview.md) | You need the repo layout and what each folder is. |
| [docs/build-and-run.md](docs/build-and-run.md) | You build, serve, or debug the game. Includes the `.cmd` scripts and dev URL parameters. |
| [docs/architecture.md](docs/architecture.md) | You change JS code in `source/src/`: scenes, objects, structs, utils. |
| [docs/data-and-assets.md](docs/data-and-assets.md) | You touch `site/data`, `site/assets`, or the Python extraction scripts. |
| [docs/audits.md](docs/audits.md) | You compare the JS port with the original Lingo code. Index of `audit/*.md`. |

## Rules

- Original game ISO: `E:\Emulation\Emulators + Roms\Standalone Emulators\Windows Emulators\DOSBox_Win95\games\miel1.iso`. Details in docs/data-and-assets.md.
- Edit `source/src/`, never `site/bundle.js`. Run `rebuild.cmd` to regenerate the bundle.
- `site/` is the served game. `site_original/` holds the original, non-upscaled files. Do not edit it. `site/` has the upscaled sprites.
- `audit/lingo/` holds extracted original Lingo scripts. Treat it as read-only.
- Keep the port number 37465 in `play.cmd`. The browser stores saves per address and port.
- Windows host. Use `.cmd` and PowerShell, not bash-only scripts, for user-facing tooling.
- You may build new debug tools whenever they seem useful. Examples: dev URL parameters, in-game overlays, log helpers, extraction or comparison scripts. Keep them out of the normal game flow. Document each new tool in `docs/build-and-run.md`.
