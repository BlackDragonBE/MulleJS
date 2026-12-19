# Build and run

## Scripts (repo root, Windows)

| Script | Action |
|---|---|
| `dev.cmd` | Installs build tools on first run, then runs the Vite dev server on port 8080. Serves `site/` as static files and loads `source/src/index.js` as an ES module. Live reload on changes in `source/src`. Opens `/?dev=Dev`. |
| `rebuild.cmd` | Runs `vite build`. Writes `site/bundle.js` as one IIFE script and drops `console.debug` calls. Stamps the hash in `site/index.html`. Hard refresh (Ctrl+F5) afterwards. |
| `test.cmd` | Runs the Vitest unit tests in `source/tests/`. Pass Vitest arguments after it, for example `test.cmd -t junk`. |
| `play.cmd` | Runs `python -m http.server 37465` in `site/`. Fixed port, because saves are tied to the address. |

All three scripts install Vite and Vitest with `npm i --no-save --ignore-scripts` if `node_modules` is missing.

## npm scripts (`source/package.json`)

`build` and `build-prod` call `build_scripts/build.py` (asset pipeline, needs Python and the original game files). `start` runs the Vite dev server, `bundle` runs `vite build` (writes to `site/`), `test` runs Vitest. `build.py bundle-prod` builds into `source/dist`. `server` runs `server/server.js`.

## Dev URL parameters

Handled in `source/src/load.js` (near line 82).

- `?dev=Name` logs in as `Name`. Skips intro and name screen. Starts in the garage.
- `&scene=<name>` starts in another scene, for example `?dev=Name&scene=junk`. Scene names match files in `source/src/scenes/`.
- `&debug=1` installs `window.dbg` (`source/src/util/debug.js`). `dbg.help()` lists the tools. Main ones:
  - `await dbg.world({car:'weak'|'strong'|'fast', map:[x,y], pos:[x,y], built:4})`: fresh world scene, working car, no tutorial.
  - `await dbg.visit(id)`: teleport to a road approach of map object `id`, drive onto it, report the result, the object state and a trace.
  - `dbg.state()`, `dbg.log()`, `dbg.objects()`, `dbg.drive(x,y)`, `dbg.teleport()`, `dbg.near(id)`, `dbg.terrain(x,y)`.
  - `dbg.shortTalk(ms)` ends voice lines early. `dbg.cache(name)`, `dbg.gift(id)`, `dbg.giveJunk(id)`, `dbg.figge()`.
  - Use a separate port for tests (saves are stored per port).
- In `cmd` escape `&` as `^&`.

## Checks

Unit tests cover pure logic: `struct/cardata.js` and `struct/junkpiles.js` (run `test.cmd`). `tests/setup.js` stubs `Phaser.Point`. There is no lint script. For other changes, build (`rebuild.cmd`) and load the game.
