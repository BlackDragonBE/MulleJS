# Build and run

## Scripts (repo root, Windows)

| Script | Action |
|---|---|
| `dev.cmd` | Installs build tools on first run, then runs `webpack serve` on port 8080. Serves `site/` as static files. Live reload on changes in `source/src`. Opens `/?dev=Dev`. |
| `rebuild.cmd` | Runs `webpack-cli -c webpack.prod.js --output-path ..\site`. Writes `site/bundle.js`. Hard refresh (Ctrl+F5) afterwards. |
| `play.cmd` | Runs `python -m http.server 37465` in `site/`. Fixed port, because saves are tied to the address. |

Both build scripts install tools with `npm i --no-save --ignore-scripts` if `node_modules` is missing.

## npm scripts (`source/package.json`)

`build` and `build-prod` call `build_scripts/build.py` (asset pipeline, needs Python and the original game files). `start` runs webpack-dev-server with `webpack.dev.js`. `server` runs `server/server.js`.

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

No test suite or lint script is defined in `package.json`. Verify by building (`rebuild.cmd`) and loading the game.
