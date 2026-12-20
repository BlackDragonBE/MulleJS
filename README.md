# MulleJS

A browser port of the game *Mulle Meck Bygger Bilar*. This copy is the Dutch version, *Miel Monteur Bouwt Auto's*. It runs on [Phaser](https://phaser.io/) 4. The project is based on [Limero/mulle.js](https://github.com/Limero/mulle.js).

## What is different from the original

This port aims to match the original game. Where it differs, the changes are listed here.

### Engine and platform

- Runs in a browser on Phaser 4.3.0. The original is a Director game for Windows.
- Multiplayer code from the base project is removed.
- Saves go to browser storage, per address and port.

### Graphics

- Sprites are upscaled to 2x (`site/`). The original files stay in `site_original/`.
- Upscaling blurred some lettering. These were redrawn by script: the road signs on the map backgrounds, the "MIEL MONTEUR" mailbox label in the yard, and the button labels in the diploma, photo album and plugin scenes.

### Quality of life

- Volume control and mute (M key).
- Subtitle toggle. Voice clips that play without an actor (letters, hover voices, phone calls, dialogs) now have subtitles too.
- Save backup and restore (export and import).
- Car building: a part that cannot be removed shows a "not allowed" cursor. Clicking it blinks the parts that hold it in place.
- Extra plugin packs (`pakket1-10`): each yard visit has a 25% chance to mail one random part that you do not own yet.

### Original bugs not carried over

The audit found bugs in the original Lingo code. The port avoids them on purpose (see `audit/driving.md`):

- With an empty gas tank, the original gives the car full speed again after you resume driving. The port keeps the reduced engine.
- The original keeps its position history across map changes. A step back or a restore could teleport the car. The port clears the history.
- In the original, `Car.removePart` gives a part's covered snap points back without checking for other parts. If you remove a part that another part covers, the snap points get out of step with the car. The port blocks the removal while another part covers the snap point. It also lets only later parts count as covers, so two parts on one snap point do not lock each other. The "not allowed" cursor and the blinking parts belong to this change.

### Debug tools

Hidden from normal play. See [docs/build-and-run.md](docs/build-and-run.md).

- `window.dbg` console tools, a debug panel with live car stats, and a cheats panel (scene jump, any part, map jump).
- A Playwright test suite with visual, flow and world tests.

## Play

Play online: https://blackdragonbe.github.io/MulleJS/

To run it on your own machine:

### Windows

You need a modern browser. Nothing else to install: the server is a PowerShell script (`tools/serve.ps1`).

1. Run `play.cmd`. It serves `site/` on `http://127.0.0.1:37465/` and opens the browser.
2. Keep the port. The browser stores your saves per address and port.

### Linux and macOS

The game is a static web page, so any file server works. You need a modern browser and one of Python 3 or Node.js.

1. From the repo root, run `python3 -m http.server 37465 --bind 127.0.0.1 --directory site` (or `npx serve -l 37465 site`).
2. Open `http://127.0.0.1:37465/` in the browser.
3. Keep the port. The browser stores your saves per address and port.

### Phone and tablet

The game also works in a mobile browser. Serve `site/` on your network (use `--bind 0.0.0.0` instead of `127.0.0.1`) and open `http://<your-computer-ip>:37465/` on the device. Saves are stored per address, so use the same address each time.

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
