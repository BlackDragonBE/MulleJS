# Architecture (`src/`)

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
- **Image decoding:** `engine/imagedecode.js` replaces the image step of the Phaser loader. It decodes with `createImageBitmap` off the main thread, so large atlases decode in parallel. After the GPU upload each texture gets a normal image element again.
- **Sound rate:** the audio context of the game runs at 22050 Hz (`game.js`), the rate of all sound files. Decoding then needs no resampling. A new sound with a higher rate would lose its high frequencies.
- **Asset packs and background loading:** a scene lists its atlas packs in `packs` (or `packList()`), and `MulleScene.preload` loads them. `next` lists the scene keys that are likely to follow. `engine/prefetch.js` loads their packs in the background, and loads the packs of the destination while a transition still shows.
- **Input:** Phaser 4 input events. Hit areas are frame-local (top-left origin), where CE hit areas were relative to the sprite origin, so code shifts them by `displayOriginX/Y`. `pointer.worldX/worldY` are only set while Phaser hit-tests an event. Code that polls the pointer in `update` must use `pointerWorld(scene)` from `engine/display.js`. `MulleButton` keeps the hit area of its default image.
- **Text:** `objects/subtitle.js` uses Phaser 4 text. A text object has one colour, so the highlighted `{word}` of the CE version is not drawn.
- **Masks:** the speedometer uses `filters.external.addMask`.
- **Audio:** `objects/audio.js` wraps one audio sprite per pack with `sound.addAudioSprite`. One sound object per marker.

## Tests

Vitest unit tests (`tests/unit`) cover pure logic. Playwright tests (`tests/e2e`) drive the built bundle in Chromium: visual screenshots, flows and a world golden master. See [build-and-run.md](build-and-run.md).

Entry: `index.js` creates `MulleGame`. `vite.config.mjs` resolves bare imports from `src/`, so imports look like `import MulleGame from 'game'`.

## Folders

| Folder | Content |
|---|---|
| `scenes/` | One file per game screen. Extend `MulleScene` from `base.js`. `game.mulle.goto(key, arg)` changes scene; `arg` arrives in `init(data)` as `data.arg`. `shutdown()` runs once, before the engine destroys the display objects. |
| `objects/` | Reusable game objects: `buildcar.js`, `carpart.js`, `drivecar.js`, `junkpile.js`, `mapobject.js`, `actor.js`, `audio.js`, `button.js`, `sprite.js`, `subtitle*.js`, `toolbox.js`. Display classes take `scene` as first argument. `mapobjects/` holds world-map object types (for example `Gas.js`). |
| `struct/` | Data models: `cardata.js` (car stats and criteria), `partdata.js`, `savedata.js`, `map.js`, `world.js`, `junkpiles.js`. |
| `util/` | Helpers: `missions.js`, `medals.js`, `LoadSaveCar.js`, `partUtil.js`, `cursor.js`, animation helpers. |

## Input (`src/input/`)

`index.js` holds `game.mulle.input`: the device in use, the pause menu, the confirm dialog and a frame loop of its own (the game loop stops while paused). `touch.js` and `gamepad.js` write the drive state of `drive.js`, which the driving code adds to the keyboard. `cursor.js` is the gamepad cursor; it calls private mouse methods of the Phaser InputManager, so keep those calls there. A scene may offer `driving`, `film`, `padBack()`, `padPage(direction)` and `padToolbox()`.

## Scenes

`menu`, `titles`, `garage`, `yard`, `junk`, `world`, `album`, `diploma`, `carshow`, and destinations: `destination`, `mudcar`, `roaddog`, `roadthing`, `solhem`, `saftfabrik`, `sturestortand`, `viola`, `dorisdigital`, `figgeferrum`, `luddelabb`, `ocean`, `treecar`.

## Key links

- Driving on the world map: `scenes/world.js`, `objects/drivecar.js`, `struct/cardata.js`.
- Car building: `scenes/garage.js`, `objects/buildcar.js`, `objects/carpart.js`.
- Saves: `struct/savedata.js`, `util/LoadSaveCar.js`.
- Missions and medals: `util/missions.js`, `util/medals.js`.

Code style: the upstream project uses JavaScript Standard Style (no semicolons, 2 spaces).
