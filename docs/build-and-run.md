# Build and run

## Scripts (Windows)

`dev.cmd`, `dev2.cmd`, `play.cmd` and `play2.cmd` are in the repo root. The others are in `tools/`.

| Script | Action |
|---|---|
| `dev.cmd` | Installs build tools on first run, then runs the Vite dev server on port 8080. Serves `site/` as static files and loads `src/index.js` as an ES module. Live reload on changes in `src`. Opens `/?dev=Dev`. |
| `dev2.cmd` | Same as `dev.cmd` for the boat game (miel2): sets `MULLE_SITE=site2`, runs the Vite dev server for `site2/` on port 8081 and opens `/?dev=Dev`. |
| `tools\rebuild.cmd` | Runs `vite build`. Writes `site/bundle.js` as one IIFE script and drops `console.debug` calls. Then runs `tools\stamp_bundle.ps1`, which copies the bundle and `style.css` to `site2/` (it is served alone) and stamps the hash in `site/index.html` and `site2/index.html`. Hard refresh (Ctrl+F5) afterwards. |
| `tools\test.cmd` | Runs the Vitest unit tests in `tests/unit/`. Pass Vitest arguments after it, for example `test.cmd -t junk`. |
| `tools\e2e.cmd` | Rebuilds, then runs the Playwright tests in `tests/e2e/`: visual screenshots of every scene and of the garage with five different cars (`visual.spec.mjs`, settings in `scenes.mjs`), flows (`flow.spec.mjs`) and the world golden master (`world.spec.mjs`, tag `@slow`). Options: `e2e.cmd --grep-invert @slow`, `--headed`, `--ui`, `--update-snapshots`, `e2e.cmd report` (HTML report). Re-record the golden data with `set MULLE_RECORD=1 && e2e.cmd world.spec`. The tests use their own server on port 37466 and their own Chromium. |
| `play.cmd` | Opens the browser and runs `tools\serve.ps1` on `127.0.0.1:37465`. `serve.ps1` is a small static file server on the .NET `HttpListener` class, so it needs no install. It serves `site/` (miel1) with 8 worker threads and prints a message if the port is busy. Fixed port, because saves are tied to the address. |
| `tools\phone.cmd` | Serves both games on the local network and prints the addresses (miel1 on port 37465, miel2 on 37470). Needs Node.js. Allow Node.js in the Windows firewall for private networks. Saves of a network address are separate from the saves of `127.0.0.1`. |
| `play2.cmd` | Same as `play.cmd` for the boat game (miel2): runs `tools\serve.ps1 -Port 37470 -Root site2` and opens the browser on `127.0.0.1:37470`. |

`dev.cmd`, `rebuild.cmd` and `test.cmd` install Vite and Vitest with `npm i --no-save --ignore-scripts` if `node_modules` is missing. `e2e.cmd` installs Playwright and Chromium.

## Run on Linux and macOS

The `.cmd` scripts are Windows only. The game itself is static, so no script is needed. From the repo root, serve `site/` on the fixed port:

```
python3 -m http.server 37465 --bind 127.0.0.1 --directory site
```

`npx serve -l 37465 site` also works. Open `http://127.0.0.1:37465/`. Keep the port, because saves are stored per address and port.

To open the game on a phone or tablet, use `--bind 0.0.0.0` and open `http://<your-computer-ip>:37465/` on the device. Use the same address every time to keep the saves.

For development, run `npx vite` (the `start` npm script) instead of `dev.cmd`; for miel2 run `MULLE_SITE=site2 npx vite --port 8081` instead of `dev2.cmd`. To build, run `npx vite build` instead of `tools\rebuild.cmd`. `npm test` and `npx playwright test` replace `test.cmd` and `e2e.cmd`. `tools\rebuild.cmd` also runs `tools\stamp_bundle.ps1` after the build, which copies the bundle to `site2/` and stamps the bundle hash in both `index.html` files. That step is PowerShell only and is not part of `npx vite build`, so on Linux and macOS copy `site/bundle.js` and `site/style.css` to `site2/` yourself and hard refresh the page (Ctrl+Shift+R) after a build. The `.cmd` files also install the build tools on first run; run `npm i --no-save --ignore-scripts` yourself first.

## npm scripts (`package.json`)

`extract` and `extract-prod` call `pipeline/build_scripts/build.py` (asset pipeline, needs Python and the original game files). `start` runs the Vite dev server, `bundle` runs `vite build` (writes to `site/`), `test` runs Vitest, `e2e` runs Playwright. 

## Dev URL parameters

Handled in `src/load.js` (near line 82).

- `?dev=Name` logs in as `Name`. Skips intro and name screen. Starts in the garage.
- `&scene=<name>` starts in another scene, for example `?dev=Name&scene=junk`. Scene names match files in `src/scenes/`.
- `&seed=<n>` seeds the random generator, so scenes repeat the same way. The tests use it.
- Without `dev`, the game shows the start screen before the large `carparts` pack is there; with `dev`, it loads everything first.
- The canvas can be read (`dbg.snapshot()`) only with `dev=`, `seed=` or `scene=` in the URL.
- `window.dbg` (`src/util/debug.js`) is always installed. `dbg.help()` lists the tools. Main ones:
  - `await dbg.world({car:'weak'|'strong'|'fast', map:[x,y], pos:[x,y], built:4})`: fresh world scene, working car, no tutorial.
  - `await dbg.visit(id)`: teleport to a road approach of map object `id`, drive onto it, report the result, the object state and a trace.
  - `dbg.state()`, `dbg.log()`, `dbg.objects()`, `dbg.drive(x,y)`, `dbg.teleport()`, `dbg.near(id)`, `dbg.terrain(x,y)`.
  - `dbg.shortTalk(ms)` ends voice lines early. `dbg.cache(name)`, `dbg.gift(id)`, `dbg.giveJunk(id)`, `dbg.figge()`.
  - Test hooks: `dbg.scene()`, `await dbg.ready(key)`, `await dbg.enter(key, frames)` (go to a scene, freeze before its first update, step `frames` times of 1/60 s: gives the same frame on every run), `dbg.freeze()`/`unfreeze()`/`step()`, `dbg.snapshot()` (PNG data URL), `dbg.pointer()`, `dbg.fps()`, `dbg.junkParts()`.
  - Use a separate port for tests (saves are stored per port).
- In `cmd` escape `&` as `^&`.

## Debug panel

The `#debug` block under the game is always visible (`src/util/debugPanel.js`). It has: world overlay toggle, cheats toggle (shows the cheats panel at once), scene picker with `go`, `world weak/strong/fast`, short talk, speed (1x, 2x, 4x), freeze and step, `car stats` (live view of the current car: totals per property with bars and pass marks for the mud, pothole and hill criteria, the in-game value used while driving, the rule that combines the parts, which parts give each value, road legality, start problems, and a per-part table with column totals), `state` (shows the game state as JSON below the panel, click again to hide; also console table and clipboard), `screenshot` (PNG download), `wipe save`, and a status line with scene, pointer and fps. It only uses `window.dbg` and `game.mulle`.

The cheats panel (`src/util/cheatsPanel.js`, in `#cheats`) shows while the `cheats` toggle is on, or when `window.MULLE_CHEATS = true`. It follows the active scene and works at once, with no scene change. Tabs: `Go to` (scenes in groups, plus the road map with a weak, strong or fast test car), `Parts` (every part with its sprite, category filter, search, and an "only parts I do not have" filter; a click drops the part on the garage floor, or adds it to the yard in other scenes), `Garage` (call Figge; garage only) and `Road map` (map thumbnails, click to move the car there; world only).

`site/style.css` is compiled from `src/style.scss` and `tools\rebuild.cmd` does not do it. After a style change run `npx sass --no-source-map src/style.scss site/style.css` from the repo root.

## Checks

Unit tests cover pure logic: `struct/cardata.js` and `struct/junkpiles.js` (run `test.cmd`). Playwright tests (`e2e.cmd`) cover scenes, flows and the world map objects; they talk only to `window.dbg`, the DOM and canvas pixels. `npm run lint` checks `src`, `tests` and the config files for mistakes with ESLint (no formatting rules). For other changes, build (`rebuild.cmd`) and load the game.

## Touch, gamepad and comfort

- Touch: drive buttons show while driving or sailing. A part held by a finger is drawn above the finger. A tap does not move a part.
- Gamepad (standard mapping: Xbox, PlayStation, Switch Pro):

| Control | Not driving | Driving |
|---|---|---|
| Left stick | move the cursor | steer |
| D-pad | jump to the next thing, or to the places for a carried part | steer |
| A | click; pick up and let go | |
| B | back, close, skip a film, put a carried part back | |
| X | hear about the part | |
| Y | toolbox | toolbox |
| LB / RB | page, pile or shelf | slower / faster (boat) |
| RT / LT | cursor faster / slower | gas / reverse |
| Start | pause menu | pause menu |

  While the gamepad is the device in use, the page lists these controls beside the picture (`src/input/padhelp.js`), with Kenney Input Prompts icons (CC0, `src/input/icons/`) for Xbox, PlayStation or Switch after the id of the pad. Mouse, keyboard or touch input hides the list.
  A on a name field opens a letter board. A browser may keep the sound off until the first click; the page then says so. Test without a pad: `tests/phone/gamepad.spec.mjs` puts a fake one in `navigator.getGamepads`.
- Settings (pause menu and toolbar): "Klikken om te dragen" (click picks up, next click drops, same place puts back; off by default, always on with a gamepad) and "Trillen" (touch devices with vibration only).
- Deleting a player, car or boat asks first.
- Install: each game has a `manifest.webmanifest` (full screen, own id; only the online build has a service worker). An iPhone has no full screen button; the pause menu shows how to add the game to the home screen.

## Texture memory on phones

A phone (coarse pointer) keeps only the core atlases and those of the scene on screen, loads nothing ahead, and uses half-size atlases when the page sets `window.MULLE_HALF_ATLASES` (`src/engine/memory.js`). The Pages workflow makes the half-size files and sets the flag. URL parameters for tests: `?lowmem` (act as a phone on a desktop) and `?half` (ask for half-size atlases). To make the files locally run `python tools/to_half.py site site2` (needs Pillow; git ignores the files). `dbg.textureMB()` and the status line of the debug panel show the total.

## Phone tests

`npx playwright test -c playwright.phone.config.mjs` runs `tests/phone/` on an iPhone profile (touch, landscape) in Chromium, for both games. Run `tools\rebuild.cmd` first. The ports are 37472 and 37473 (`MULLE_PHONE_PORT` changes the first). The half-size memory tests are skipped without the files of `tools/to_half.py`.

## Parallel test runs

Several people or agents can build and test side by side without touching `site/bundle.js`:

```
set MULLE_OUT=.slices\a & npx vite build
set MULLE_OVERLAY=.slices\a & set MULLE_PORT=37470 & set MULLE_TAG=a & npx playwright test
```

`MULLE_OUT` writes the bundle to another folder. `MULLE_OVERLAY` makes the test server read files from that folder first. `MULLE_PORT` and `MULLE_TAG` give the run its own port and result folders. Run these from the repo root. The folder `.slices/` is git-ignored.

## Scene probe

`tests/e2e/probe.mjs` opens one scene in a headless browser, waits until it is ready, and prints console warnings, page errors and the result of one JS expression. Start the test server first (`node tests/e2e/serve.mjs`), then run `node tests/e2e/probe.mjs <scene> <readyKey> "<expression>"` from the repo root. Set `SHOT=file.png` to save a screenshot (add `EL=1` to capture only `#debug-car`) and `MULLE_PORT` for another port.

## Image format (WebP)

`python tools/to_webp.py site site2` converts the PNG atlases to lossless WebP and fixes the file names in the JSON files (details in docs/data-and-assets.md). `tools\serve.ps1` and `tests/e2e/serve.mjs` serve `.webp` as `image/webp`. `iso/tools/install_miel2.py` runs the converter for `site2/` by itself. After `pipeline/` rewrites the miel1 atlases, run `python tools/to_webp.py site`.

## Online build

`python tools/build_pages.py <out> [--fast]` puts together the web root that GitHub Pages serves: miel1 at the root and miel2 in `miel2/`. It copies `site/` and `site2/` and changes only the copy. Build the bundle first. It needs Python with Pillow, and ffmpeg (on the path, or `pip install imageio-ffmpeg`). `<out>` is deleted first. Steps:

- It stamps the bundle and style hashes in both pages and sets `window.MULLE_SW`, `window.MULLE_OTHER_GAME` (the link to the other game) and, without `--fast`, `window.MULLE_HALF_ATLASES`.
- `tools/to_half.py`: half-size atlases for phones (not with `--fast`).
- `tools/to_mp3.py`: an MP3 copy of every Ogg sound, for Safari before 18.4.
- `tools/to_lossy_webp.py`: lossy WebP quality 92 with lossless alpha; `topography*.png` is not touched (not with `--fast`).
- `tools/make_sw.py`: per game `files.json` and `sw.js` (from `tools/sw.template.js`). The service worker keeps every file that the game loads. The "Offline spelen" button loads the rest (`src/util/offline.js`).

`npx playwright test -c playwright.pages.config.mjs` runs `tests/pages/` (offline play, MP3, links, update) on a `--fast` build in `tmp/pages`, port 37474.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` runs on every push to `main`, on pull requests and on manual dispatch. The `test` job runs lint, the unit tests, the flow tests, the miel2 tests, the phone tests (without memory) and the online build with its tests. The visual, `@slow` and memory tests do not run there. The `build` job (not for pull requests) runs `build_pages.py` and uploads the result. Deploy needs both jobs and happens only from `main`. Pages serves one site per repo, so miel1 is at `/` and miel2 at `/miel2/`.

## Boat game (miel2) checks

- `tests/e2e/probe2.mjs "<query>" "<js>" <ms>` opens `site2/index.html` (web root `site2/`, port `MULLE2_PORT`, default 37470), runs one JS expression and prints console errors, warnings and failed requests. Serve `site2/` first: `python -m http.server 37470 --directory site2`.
- `tests/e2e/dest-paths.mjs` runs the destination paths (`MULLE2_PORT=<p> node tests/e2e/dest-paths.mjs [name...]`, `list` prints the names). It records frames, sounds, inventory, missions and gifts.
- The sprites of `site2/assets` are 2x (`MULLE_RESOLUTION = 2` in `site2/index.html`). `python pipeline/build_scripts/upscale_atlas.py site2/assets <atlas names>` upscales atlases in place (needs ComfyUI on port 8188; about 0.35 s per frame; it skips atlases that are already scaled; do not upscale `topography-*`).
- `npx playwright test -c playwright.miel2.config.mjs` runs `tests/miel2/` against `site2/` (start flow, boat, sailing, one destination). Run `tools\rebuild.cmd` first so `site2/bundle.js` is current.
- `python iso/tools/test_score_behaviors.py` tests the Lingo parser of the score decoder.
- Subtitles of miel2 (`site2/data/subtitles/dutch/all.json`, 682 voice clips) come from speech to text, not from the game data. Run `T:/AI/whisper-stt/venv/Scripts/python tools/transcribe_miel2.py` (faster-whisper large-v3 on the GPU; about 10 minutes for all clips). The words with times are cached in `T:/AI/whisper-stt/miel2_raw.json`, so a new run only does new clips. `--rebuild` rebuilds the JSON from the cache without the GPU. Spelling corrections for game names go in `tools/transcribe_miel2_fixes.py`. `scene.js play()` subtitles every voice clip. The subtitle toggle is the shared setting.

## UI lab

`tools\ui-lab.html` is a standalone page (open it in a browser, no server needed) to tune the look of the page around the game. It loads the real `site/style.css` and shows a mock of `site/index.html`, so the preview is exact. About 80 controls (sliders, colour pickers, dropdowns) cover the backdrop, frame, screen effects, toolbar, buttons, fonts, dev drawer and layout. It also has presets, random colours and shapes, and window sizes. It stores your settings in the browser. `Copy theme block` exports the `:root { ... }` token block. Paste it over the `:root` at the top of `src/style.scss`, then run `npx sass --no-source-map src/style.scss site/style.css`. You can also paste a block into the export box and press `Apply pasted block`.

The dev tools (`#debug`, `#cheats`) sit in a `<details id="devtools">` drawer. The drawer is hidden. It shows and opens when the URL has `dev=`, `seed=` or `scene=`.
