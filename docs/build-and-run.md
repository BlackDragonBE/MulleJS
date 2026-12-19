# Build and run

## Scripts (repo root, Windows)

| Script | Action |
|---|---|
| `dev.cmd` | Installs build tools on first run, then runs the Vite dev server on port 8080. Serves `site/` as static files and loads `source/src/index.js` as an ES module. Live reload on changes in `source/src`. Opens `/?dev=Dev`. |
| `rebuild.cmd` | Runs `vite build`. Writes `site/bundle.js` as one IIFE script and drops `console.debug` calls. Stamps the hash in `site/index.html`. Hard refresh (Ctrl+F5) afterwards. |
| `test.cmd` | Runs the Vitest unit tests in `source/tests/unit/`. Pass Vitest arguments after it, for example `test.cmd -t junk`. |
| `e2e.cmd` | Rebuilds, then runs the Playwright tests in `source/tests/e2e/`: visual screenshots (`visual.spec.mjs`), flows (`flow.spec.mjs`) and the world golden master (`world.spec.mjs`, tag `@slow`). Options: `e2e.cmd --grep-invert @slow`, `--headed`, `--ui`, `--update-snapshots`, `e2e.cmd report` (HTML report). Re-record the golden data with `set MULLE_RECORD=1 && e2e.cmd world.spec`. The tests use their own server on port 37466 and their own Chromium. |
| `play.cmd` | Runs `python -m http.server 37465` in `site/`. Fixed port, because saves are tied to the address. |

All three scripts install Vite and Vitest with `npm i --no-save --ignore-scripts` if `node_modules` is missing.

## npm scripts (`source/package.json`)

`build` and `build-prod` call `build_scripts/build.py` (asset pipeline, needs Python and the original game files). `start` runs the Vite dev server, `bundle` runs `vite build` (writes to `site/`), `test` runs Vitest. `build.py bundle-prod` builds into `source/dist`. 

## Dev URL parameters

Handled in `source/src/load.js` (near line 82).

- `?dev=Name` logs in as `Name`. Skips intro and name screen. Starts in the garage.
- `&scene=<name>` starts in another scene, for example `?dev=Name&scene=junk`. Scene names match files in `source/src/scenes/`.
- `&seed=<n>` seeds the random generator, so scenes repeat the same way. The tests use it.
- `window.dbg` (`source/src/util/debug.js`) is always installed. `dbg.help()` lists the tools. Main ones:
  - `await dbg.world({car:'weak'|'strong'|'fast', map:[x,y], pos:[x,y], built:4})`: fresh world scene, working car, no tutorial.
  - `await dbg.visit(id)`: teleport to a road approach of map object `id`, drive onto it, report the result, the object state and a trace.
  - `dbg.state()`, `dbg.log()`, `dbg.objects()`, `dbg.drive(x,y)`, `dbg.teleport()`, `dbg.near(id)`, `dbg.terrain(x,y)`.
  - `dbg.shortTalk(ms)` ends voice lines early. `dbg.cache(name)`, `dbg.gift(id)`, `dbg.giveJunk(id)`, `dbg.figge()`.
  - Test hooks: `dbg.scene()`, `await dbg.ready(key)`, `dbg.freeze()`/`unfreeze()`/`step()`, `dbg.snapshot()` (PNG data URL), `dbg.pointer()`, `dbg.fps()`, `dbg.junkParts()`.
  - Use a separate port for tests (saves are stored per port).
- In `cmd` escape `&` as `^&`.

## Debug panel

The `#debug` block under the game is always visible (`source/src/util/debugPanel.js`). It has: world overlay toggle, cheats toggle (shows the cheats panel at once), scene picker with `go`, `world weak/strong/fast`, short talk, speed (1x, 2x, 4x), freeze and step, `car stats` (live view of the current car: totals per property with bars and pass marks for the mud, pothole and hill criteria, the in-game value used while driving, the rule that combines the parts, which parts give each value, road legality, start problems, and a per-part table with column totals), `state` (shows the game state as JSON below the panel, click again to hide; also console table and clipboard), `screenshot` (PNG download), `wipe save`, and a status line with scene, pointer and fps. It only uses `window.dbg` and `game.mulle`.

The cheats panel (`source/src/util/cheatsPanel.js`, in `#cheats`) shows while the `cheats` toggle is on, or when `window.MULLE_CHEATS = true`. It follows the active scene and works at once, with no scene change. Tabs: `Go to` (scenes in groups, plus the road map with a weak, strong or fast test car), `Parts` (every part with its sprite, category filter, search, and an "only parts I do not have" filter; a click drops the part on the garage floor, or adds it to the yard in other scenes), `Garage` (call Figge; garage only) and `Road map` (map thumbnails, click to move the car there; world only).

`site/style.css` is compiled from `source/src/style.scss` and `rebuild.cmd` does not do it. After a style change run `cd source` then `npx sass --no-source-map src/style.scss ../site/style.css`.

## Checks

Unit tests cover pure logic: `struct/cardata.js` and `struct/junkpiles.js` (run `test.cmd`). Playwright tests (`e2e.cmd`) cover scenes, flows and the world map objects; they talk only to `window.dbg`, the DOM and canvas pixels. There is no lint script. For other changes, build (`rebuild.cmd`) and load the game.

## Parallel test runs

Several people or agents can build and test side by side without touching `site/bundle.js`:

```
set MULLE_OUT=.slices\a & npx vite build
set MULLE_OVERLAY=.slices\a & set MULLE_PORT=37470 & set MULLE_TAG=a & npx playwright test
```

`MULLE_OUT` writes the bundle to another folder. `MULLE_OVERLAY` makes the test server read files from that folder first. `MULLE_PORT` and `MULLE_TAG` give the run its own port and result folders. Run these from `source/`. The folder `.slices/` is git-ignored.

## Scene probe

`source/tests/e2e/probe.mjs` opens one scene in a headless browser, waits until it is ready, and prints console warnings, page errors and the result of one JS expression. Start the test server first (`node tests/e2e/serve.mjs`), then run `node tests/e2e/probe.mjs <scene> <readyKey> "<expression>"` from `source/`. Set `SHOT=file.png` to save a screenshot (add `EL=1` to capture only `#debug-car`) and `MULLE_PORT` for another port.
