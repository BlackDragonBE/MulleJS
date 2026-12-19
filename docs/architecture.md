# Architecture (`source/src/`)

Entry: `index.js` patches the Phaser atlas parser (supports a `meta.scale` for upscaled sprites), then creates `MulleGame` from `game.js`. `boot.js` and `load.js` set up and preload. `vite.config.mjs` resolves bare imports from `src/`, so imports look like `import MulleGame from 'game'`.

## Folders

| Folder | Content |
|---|---|
| `scenes/` | One file per game screen. Extend `base.js`. |
| `objects/` | Reusable game objects: `buildcar.js`, `carpart.js`, `drivecar.js`, `junkpile.js`, `mapobject.js`, `actor.js`, `audio.js`, `button.js`, `sprite.js`, `subtitle*.js`, `toolbox.js`, `mpcar.js`. `mapobjects/` holds world-map object types (for example `Gas.js`). |
| `struct/` | Data models: `cardata.js` (car stats and criteria), `partdata.js`, `savedata.js`, `map.js`, `world.js`, `junkpiles.js`. |
| `util/` | Helpers: `missions.js`, `medals.js`, `LoadSaveCar.js`, `partUtil.js`, `cursor.js`, animation helpers, `network.js`. |

## Scenes

`menu`, `titles`, `garage`, `yard`, `junk`, `world`, `album`, `diploma`, `carshow`, and destinations: `destination`, `mudcar`, `roaddog`, `roadthing`, `solhem`, `saftfabrik`, `sturestortand`, `viola`, `dorisdigital`, `figgeferrum`, `luddelabb`, `ocean`, `treecar`.

## Key links

- Driving on the world map: `scenes/world.js`, `objects/drivecar.js`, `struct/cardata.js`.
- Car building: `scenes/garage.js`, `objects/buildcar.js`, `objects/carpart.js`.
- Saves: `struct/savedata.js`, `util/LoadSaveCar.js`.
- Missions and medals: `util/missions.js`, `util/medals.js`.

Code style: the upstream project uses JavaScript Standard Style (no semicolons, 2 spaces).
