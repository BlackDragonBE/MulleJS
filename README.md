# MulleJS

A browser port of the game *Mulle Meck Bygger Bilar*. This copy is the Dutch version, *Miel Monteur Bouwt Auto's*. It runs on [Phaser](https://phaser.io/) 4. The project is based on [Limero/mulle.js](https://github.com/Limero/mulle.js).

## Play

Play online: https://blackdragonbe.github.io/MulleJS/

To run it on your own machine:

You need Windows and a modern browser. Nothing else to install: the server is a PowerShell script (`tools/serve.ps1`).

1. Run `play.cmd`. It serves `site/` on `http://127.0.0.1:37465/` and opens the browser.
2. Keep the port. The browser stores your saves per address and port.

Any static file server works. On other systems, serve the `site/` folder with one of your own, for example `npx serve site`.

## Develop

You need Node.js.

| Command | Action |
|---|---|
| `dev.cmd` | Live-reload dev server on port 8080 |
| `tools\rebuild.cmd` | Build `src/` into `site/bundle.js` |
| `tools\test.cmd` | Unit tests (Vitest) |
| `tools\e2e.cmd` | Rebuild, then run the Playwright tests |

Edit `src/`. Do not edit `site/bundle.js`. See [docs/](docs/overview.md) for the layout, the architecture, dev URL parameters and the debug tools. The `audit/` folder compares the port with the original Lingo code.

## Repository layout

- `src/`: game code
- `site/`: the served game, with upscaled sprites
- `site_original/`: original, non-upscaled files
- `pipeline/`: Python scripts that extract assets from the original game
- `tests/`, `tools/`, `docs/`, `audit/`

## Credits and license

The code is under GPL-3.0 (see `LICENSE`). It is based on [Limero/mulle.js](https://github.com/Limero/mulle.js) (GPL-3.0), which goes back to the original mulle.js by MrBrax. Thanks to them and to every contributor.

*Mulle Meck Bygger Bilar* and its assets belong to their rights holders. This project is a fan project. It is not affiliated with them. The game assets in `site/` come from the original game.
