# Architecture (`source/src/`)

Entry: `index.js` creates `MulleGame` from `game.js` (a `Phaser.Game`, WebGL, `R` times 640x480 with the camera zoomed by `R`). `boot.js` and `load.js` are the first scenes. `engine/atlas.js` fixes atlas textures after load: it supports `meta.scale` for upscaled sprites and sets each frame pivot to its Director registration point. `engine/display.js` exports `R` and `toTop`. `vite.config.mjs` resolves bare imports from `src/`, so imports look like `import MulleGame from 'game'`.

## Folders

| Folder | Content |
|---|---|
| `scenes/` | One file per game screen. Extend `MulleScene` from `base.js`. `game.mulle.goto(key, arg)` changes scene; `arg` arrives in `init(data)` as `data.arg`. `shutdown()` runs once, before the engine destroys the display objects. |
| `objects/` | Reusable game objects: `buildcar.js`, `carpart.js`, `drivecar.js`, `junkpile.js`, `mapobject.js`, `actor.js`, `audio.js`, `button.js`, `sprite.js`, `subtitle*.js`, `toolbox.js`. Display classes take `scene` as first argument. `mapobjects/` holds world-map object types (for example `Gas.js`). |
| `struct/` | Data models: `cardata.js` (car stats and criteria), `partdata.js`, `savedata.js`, `map.js`, `world.js`, `junkpiles.js`. |
| `util/` | Helpers: `missions.js`, `medals.js`, `LoadSaveCar.js`, `partUtil.js`, `cursor.js`, animation helpers. |

## Scenes

`menu`, `titles`, `garage`, `yard`, `junk`, `world`, `album`, `diploma`, `carshow`, and destinations: `destination`, `mudcar`, `roaddog`, `roadthing`, `solhem`, `saftfabrik`, `sturestortand`, `viola`, `dorisdigital`, `figgeferrum`, `luddelabb`, `ocean`, `treecar`.

## Key links

- Driving on the world map: `scenes/world.js`, `objects/drivecar.js`, `struct/cardata.js`.
- Car building: `scenes/garage.js`, `objects/buildcar.js`, `objects/carpart.js`.
- Saves: `struct/savedata.js`, `util/LoadSaveCar.js`.
- Missions and medals: `util/missions.js`, `util/medals.js`.

Code style: the upstream project uses JavaScript Standard Style (no semicolons, 2 spaces).
