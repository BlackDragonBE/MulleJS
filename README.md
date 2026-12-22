# MulleJS

Browser ports of two Dutch games from the Mulle Meck series by Levande Böcker. Both run on [Phaser](https://phaser.io/) 4 from one code base. The project is based on [Limero/mulle.js](https://github.com/Limero/mulle.js).

|Game|Original|Folder|Play online|
|---|---|---|---|
|Miel Monteur Bouwt Auto's (miel1)|*Mulle Meck Bygger Bilar*|`site/`|https://blackdragonbe.github.io/MulleJS/|
|Miel Monteur - Recht door Zee! (miel2)|*Mulle Meck Bygger Båtar*|`site2/`|https://blackdragonbe.github.io/MulleJS/miel2/|

The two games keep separate saves, so they never overwrite each other. They share the settings (volume, subtitles).

## What is different from the original

This port aims to match the original games. Where it differs, the changes are listed here.

### Engine and platform

- Runs in a browser on Phaser 4.3.0. The originals are Director games for Windows.
- One bundle (`site/bundle.js`) runs both games. The page sets `window.MULLE_GAME`; the default is `miel1`. Code that only miel2 uses is in `src/games/miel2/`.
- Multiplayer code from the base project is removed.
- Saves go to browser storage, per address and port. miel1 uses `mulle_SaveData`, miel2 uses `miel2_SaveData`.

### Graphics

- Sprites are upscaled to 2x with ESRGAN (`site/` and `site2/`). The original files stay in `site_original/`. `site2_original/` holds the miel2 files before the upscale (do not edit it).
- miel1: upscaling blurred some lettering. These were redrawn by script: the road signs on the map backgrounds, the "MIEL MONTEUR" mailbox label in the yard, and the button labels in the diploma, photo album and plugin scenes. miel2 needed no redraw: its labels look the same as the originals.
- miel2: the terrain data (`topography-*`) is not upscaled, because the game reads it as pixel data.

### Quality of life

- Volume control and mute (M key).
- Subtitle toggle. Voice clips that play without an actor (letters, hover voices, phone calls, dialogs) now have subtitles too. The miel2 subtitles were written from the audio with Whisper, because the game data has none.
- Save backup and restore (export and import).
- Car and boat building (both games) show why a part cannot move. If you hold a part that does not fit, the parts in its way flash red. A part that cannot be removed shows a "not allowed" cursor. If you press and hold it, the parts that keep it in place flash red. The held part turns see-through, so you can see the parts behind it.
- Extra plugin packs (`pakket1-10`): each yard visit has a 10% chance to mail one part that you do not own yet. miel1 picks a random part. In miel2 the parts are the 28 master parts of the "Extra Pakketjes" and arrive as a gift. The original miel2 posts all of them at once.
- miel2: the CD check (`StartCD`) is not ported, because a browser has no CD.

### Original bugs not carried over

The audit found bugs in the original Lingo code of miel1. The port avoids them on purpose (see `audit/driving.md`):

- With an empty gas tank, the original gives the car full speed again after you resume driving. The port keeps the reduced engine.
- The original keeps its position history across map changes. A step back or a restore could teleport the car. The port clears the history.
- In the original, `Car.removePart` gives a part's covered snap points back without checking for other parts. If you remove a part that another part covers, the snap points get out of step with the car. The port blocks the removal while another part covers the snap point. It also lets only later parts count as covers, so two parts on one snap point do not lock each other. The "not allowed" cursor and the red flashing parts belong to this change.

### Debug tools

Hidden from normal play. See [docs/build-and-run.md](docs/build-and-run.md).

- `window.dbg` console tools, a debug panel with live car stats, and a cheats panel (scene jump, any part, map jump).
- A Playwright test suite with visual, flow and world tests for miel1, and an end-to-end suite for miel2.

## Play

To run the games on your own machine:

### Windows

You need a modern browser. Nothing else to install: the server is a PowerShell script (`tools/serve.ps1`).

1. Run `play.cmd`. It serves `site/` (miel1) on `http://127.0.0.1:37465/` and opens the browser.
2. Keep the port. The browser stores your saves per address and port.

For miel2, run `play2.cmd`. It serves `site2/` on `http://127.0.0.1:37470/` and opens the browser. Keep this port too.

### Linux and macOS

The games are static web pages, so any file server works. You need a modern browser and one of Python 3 or Node.js.

1. From the repo root, run `python3 -m http.server 37465 --bind 127.0.0.1 --directory site` (or `npx serve -l 37465 site`).
2. Open `http://127.0.0.1:37465/` in the browser.
3. Keep the port. The browser stores your saves per address and port.

For miel2, use `--directory site2` and another port, for example 37470.

### Phone and tablet

The games also work in a mobile browser. Serve the folder on your network (use `--bind 0.0.0.0` instead of `127.0.0.1`) and open `http://<your-computer-ip>:<port>/` on the device. Saves are stored per address, so use the same address each time.

### Git LFS

The miel2 images and sounds (`site2/assets/*.webp`, `*.png`, `*.ogg`) are stored in Git LFS. Install [Git LFS](https://git-lfs.com/) and run `git lfs pull` after you clone, or the miel2 assets are only small pointer files.

## Develop

You need Node.js.

| Command | Action |
|---|---|
| `dev.cmd` | Live-reload dev server for miel1 on port 8080 |
| `dev2.cmd` | Live-reload dev server for miel2 on port 8081 |
| `tools\rebuild.cmd` | Build `src/` into `site/bundle.js` and copy it to `site2/` |
| `tools\test.cmd` | Unit tests (Vitest) |
| `tools\e2e.cmd` | Rebuild, then run the Playwright tests (miel1) |
| `npx playwright test -c playwright.miel2.config.mjs` | End-to-end tests for miel2 (rebuild first) |

Edit `src/`. Do not edit `site/bundle.js` or `site2/bundle.js`. See [docs/](docs/overview.md) for the layout, the architecture, dev URL parameters and the debug tools. The `audit/` folder compares the miel1 port with the original Lingo code.

## Deploy

`.github/workflows/pages.yml` runs on every push to `main`. It runs the unit tests, builds the bundle, copies `site2/` to `site/miel2/` and publishes `site/` to GitHub Pages. miel1 is at the root and miel2 is at `/miel2/`. The workflow caches the Git LFS files, so a run does not use the LFS bandwidth quota every time.

## Repository layout

- `src/`: game code (`src/games/` has the per-game profiles, `src/games/miel2/` the miel2 scenes)
- `site/`: miel1, the served game, with upscaled sprites
- `site2/`: miel2, served as its own web root
- `site_original/`: original, non-upscaled miel1 files
- `pipeline/`: Python scripts that extract assets from the original miel1 game
- `tests/`, `tools/`, `docs/`, `audit/`

The extraction scripts and notes for miel2 live in `iso/`, which is git-ignored because it holds the original game data.

## Credits and license

The code is under GPL-3.0 (see `LICENSE`). It is based on [Limero/mulle.js](https://github.com/Limero/mulle.js) (GPL-3.0), which goes back to the original mulle.js by MrBrax. Thanks to them and to every contributor.

The games and their assets belong to their rights holders. This project is a fan project. It is not affiliated with them. The game assets in `site/` and `site2/` come from the original games.
