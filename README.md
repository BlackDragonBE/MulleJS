# MulleJS

Browser ports of two Dutch games from the Mulle Meck series by Levande Böcker. Both run on [Phaser](https://phaser.io/) 4 from one code base. The project is based on [Limero/mulle.js](https://github.com/Limero/mulle.js).

| Game | Original | Folder | Play online |
|---|---|---|---|
| Miel Monteur Bouwt Auto's (miel1) | *Mulle Meck Bygger Bilar* | `site/` | https://blackdragonbe.github.io/MulleJS/ |
| Miel Monteur - Recht door Zee! (miel2) | *Mulle Meck Bygger Båtar* | `site2/` | https://blackdragonbe.github.io/MulleJS/miel2/ |

## Screenshots

| miel1: the garage | miel1: on the road |
|---|---|
| ![Miel next to a car chassis in the garage](docs/images/miel1-garage.jpg) | ![The road map with the dashboard](docs/images/miel1-road.jpg) |
| **miel2: the shipyard** | **miel2: at sea** |
| ![Miel at the slipway in the shipyard](docs/images/miel2-shipyard.jpg) | ![A boat near the harbour with the dashboard](docs/images/miel2-sea.jpg) |

On a phone, the drive buttons sit beside the picture:

![The road map on a phone with steer, gas and reverse buttons](docs/images/phone.jpg)

## Features

- Runs in a browser on desktop, phone and tablet, with mouse, keyboard, touch or gamepad.
- Sprites upscaled to 2x.
- Volume control, subtitles, pause menu, and save backup and restore.
- Building shows why a part does not fit or cannot be removed.

[docs/differences.md](docs/differences.md) lists every difference from the original games.

## Controls

Mouse and keyboard work as in the originals. M mutes the sound. P opens the pause menu.

On a phone or tablet, drive buttons show while you drive or sail. Add the game to the home screen to play it full screen.

<details>
<summary>Gamepad (Xbox, PlayStation, Switch Pro or another standard pad)</summary>

| Control | Not driving | Driving |
|---|---|---|
| Left stick | Move the cursor | Steer |
| D-pad | Jump to the next thing, or to the places for a carried part | Steer |
| A | Click; pick up and let go | |
| B | Back, close, skip a film, put a carried part back | |
| X | Hear about the part | |
| Y | Toolbox | Toolbox |
| LB / RB | Page, pile or shelf | Slower / faster (boat) |
| RT / LT | Cursor faster / slower | Gas / reverse |
| Start | Pause menu | Pause menu |

</details>

## Run on your own machine

The [online versions](https://blackdragonbe.github.io/MulleJS/) need nothing but a browser. The browser stores your saves per address and port, so always use the same ones.

| | miel1 | miel2 |
|---|---|---|
| Windows | `play.cmd` (port 37465) | `play2.cmd` (port 37470) |
| Linux and macOS | `python3 -m http.server 37465 --bind 127.0.0.1 --directory site` | `python3 -m http.server 37470 --bind 127.0.0.1 --directory site2` |

The Windows scripts open the browser and need nothing to be installed. On Linux and macOS, open `http://127.0.0.1:<port>/` yourself.

To play on a phone or tablet in your network, run `tools\phone.cmd` (needs Node.js; allow it in the firewall for private networks). It serves both games and prints the addresses. On Linux and macOS, use `--bind 0.0.0.0` in the command above.

The miel2 images and sounds are stored in [Git LFS](https://git-lfs.com/). Run `git lfs pull` after you clone.

## Develop

You need Node.js.

| Command | Action |
|---|---|
| `dev.cmd` / `dev2.cmd` | Live-reload dev server for miel1 (port 8080) / miel2 (port 8081) |
| `tools\rebuild.cmd` | Build `src/` into `site/bundle.js` and copy it to `site2/` |
| `tools\test.cmd` | Unit tests (Vitest) |
| `tools\e2e.cmd` | Rebuild, then run the Playwright tests (miel1) |
| `npx playwright test -c playwright.miel2.config.mjs` | End-to-end tests for miel2 (rebuild first) |
| `npx playwright test -c playwright.phone.config.mjs` | Phone and gamepad tests for both games (rebuild first) |

Edit `src/`, not the `bundle.js` files. Every push to `main` deploys to GitHub Pages.

| Read | For |
|---|---|
| [docs/overview.md](docs/overview.md) | Repository layout |
| [docs/architecture.md](docs/architecture.md) | Code structure |
| [docs/build-and-run.md](docs/build-and-run.md) | Building, debug tools, dev URL parameters, deployment |
| [docs/data-and-assets.md](docs/data-and-assets.md) | Game data and asset extraction |
| [docs/audits.md](docs/audits.md) | Comparison of miel1 with the original Lingo code |

## Credits and license

The code is under GPL-3.0 (see `LICENSE`). It is based on [Limero/mulle.js](https://github.com/Limero/mulle.js) (GPL-3.0), which goes back to the original mulle.js by MrBrax. Thanks to them and to every contributor. The gamepad button icons are [Kenney Input Prompts](https://kenney.nl/assets/input-prompts) (CC0).

The games and their assets belong to their rights holders. This project is a fan project. It is not affiliated with them. The game assets in `site/` and `site2/` come from the original games.
