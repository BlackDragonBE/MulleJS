# Architecture (`source/src/`)

Engine: **Phaser 4.3.0**. The game was ported from Phaser CE 2.20. This page describes the Phaser 4 structure.

## How it is built on Phaser 4

```mermaid
flowchart TD
  index[index.js] --> game[MulleGame extends Phaser.Game]
  game --> boot[boot.js / load.js scenes]
  game --> mulle["game.mulle: shared state and services"]
  boot --> scenes[scenes/*: MulleScene extends Phaser.Scene]
  scenes --> objects[objects/*: Sprite, Container, Text subclasses]
  mulle --> struct[struct/*: save data, car, parts, maps]
  mulle --> audio[audio sprites]
  mulle --> director[Director member index]
```

- **Game:** `game.js` extends `Phaser.Game` (WebGL, `antialias: false`, `roundPixels: true`, scale mode FIT). The canvas is 640x480 times `R`. `R` is 2 when the upscaled sprites are installed. Each scene sets its main camera to zoom `R` and centre on 320,240, so all game code uses 640x480 coordinates.
- **Scenes:** every screen is a class that extends `MulleScene` (`scenes/base.js`), which extends `Phaser.Scene`. All scenes are registered in `game.js`. `game.mulle.goto(key, arg)` changes scene. The old `Phaser.State` API is not used. The base class runs `shutdown()` once, before the engine destroys the display objects (Phaser 4 destroys them before the SHUTDOWN event).
- **Shared state:** `game.mulle` holds the user (`user`), the active scene, audio, actors, the cursor, the Director index and the helpers `goto`, `playAudio`, `getPart` and `findFrameById`.
- **Display objects:** classes take `scene` as first argument and are added with `scene.add.existing`. `MulleSprite` extends `Phaser.GameObjects.Sprite`. `BuildCar` (`objects/buildcar.js`) is a `Phaser.GameObjects.Container`. There are no `Phaser.Group` objects.
- **Atlases and Director members:** the game assets come from the original Director movies. `engine/atlas.js` reads the atlas metadata. It handles upscaled atlases (`meta.scale`), sets each frame pivot to the Director registration point and indexes every frame in `game.mulle.director`. `MulleSprite.setDirectorMember(movie, number)` and `DirectorHelper` look sprites up through this index. Sprites therefore need no pivot code.
- **Input:** Phaser 4 input events. Hit areas are frame-local (top-left origin), where CE hit areas were relative to the sprite origin, so code shifts them by `displayOriginX/Y`. `pointer.worldX/worldY` are only set while Phaser hit-tests an event. Code that polls the pointer in `update` must use `pointerWorld(scene)` from `engine/display.js`. `MulleButton` keeps the hit area of its default image.
- **Text:** `objects/subtitle.js` uses Phaser 4 text. A text object has one colour, so the highlighted `{word}` of the CE version is not drawn.
- **Masks:** the speedometer uses `filters.external.addMask`.
- **Audio:** `objects/audio.js` wraps one audio sprite per pack with `sound.addAudioSprite`. One sound object per marker.

## Tests

Vitest unit tests (`source/tests/unit`) cover pure logic. Playwright tests (`source/tests/e2e`) drive the built bundle in Chromium: visual screenshots, flows and a world golden master. See [build-and-run.md](build-and-run.md).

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
