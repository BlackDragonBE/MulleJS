# miel2 audit: destination movies 70, 71, 76-88

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Scope: the Dir scripts, frame scripts, behaviors, score labels and animation charts of these movies, and the mission and destination scripts in 00.CXT. All findings come from reading the code and data. Nothing was run in a browser.

Paths: `00/` means `iso/lingo/miel2/00.CXT/00/casts/External/`.

## High

### 1. The boat returns to the quay start after every destination movie
- Original: `05.DXR/.../ParentScript 2 - Dir.ls:310-325` clears `drivingInfo` only for `04` and `03`. For a destination it saves position, map, fuel and durability. `:46` resumes from that. `:153-164` randomizes the pickup positions only when `drivingInfo` is 0.
- Port: `destination()` calls `leave()` (`src/games/miel2/world.js:129`), which sets `drivingInfo = 0` (`:177`). Only `suspend()` (diploma, show boat) keeps it (`:150`). `new SeaWorld` (`:42`) also draws new random destinations on each create.
- Player notices: after any destination the voyage starts again at the start square, with a full tank. Random pickups and dive spots move. The full tank from movie 79 does nothing (`missions.js:143` never sees `drivingInfo`).
- Fix: keep `drivingInfo` with `map` for destination movies, as `suspend()` does. Keep `rDests` outside the scene and draw them only when `drivingInfo` is 0.

### 2. The radio never gives a mission (and never reads the weather)
- Original: `00/ParentScript 47 - RadioHandler.ls:10` lists missions 20, 21, 18, 25, 22, 19, 2, 16, 3, 4 and 99. `:132-175` picks one and calls `addGivenMission`. `:66-131` reads the weather forecast. Movie 05 (`WeatherRenderer.ls:7`, `radioReport`) and movie 04 (`Dir.ls:85, 118`) listen.
- Port: `nextRadioMission` (`src/games/miel2/missions.js:12`) has no caller in `src/`. No `00d04x`/`00d05x`/`00d07x` forecast line except the fixed first-visit list (`quay.js:59`). `seaview.js:59` only changes wind and waves.
- Player notices: no radio calls. Missions 2, 3, 4, 16, 19 and 22 are never given (`quay.js:62` and `motion.js:394` only re-give completed ones). So the swim ring and doctor bag never appear at sea, the race never appears, and movie 77 never plays its Ring, Bag, DeliverMap or Dog branches. Map pieces 1 and 2, the blind dog, the part 975 in movie 86 and the dependent medals are unreachable.
- Fix: port RadioHandler (timer of 720 + random 2160 ticks, weather dialog, `dialogStartList` intro, `addGivenMission` when the scene accepts) and connect it to the world and the quay.

## Medium

### 3. Background sounds of the movies play once instead of looping
- Original: the sound channel repeats a looping member while its frames last.
- Port: the data marks these sprites `loop: true` (for example `81e001v0` 2.9 s, `88e001v0` 3.5 s, `87e003v1` 4.1 s, `79e002v0` 6.6 s). `playTimed` goes through `play(name, 'EFFECT')`, which passes `loop = false` (`scene.js:227`). Phaser lets this override the marker setting.
- Player notices: the ambience of almost every destination (70, 71, 78-81, 83-88) stops after a few seconds, while Mulle and the others still talk.
- Fix: in `startChannelSound` (`destinations.js:179-186`) honor the marker's loop flag. Keep a looping ambience out of `this.effects`, or `soundBusy()` stays true forever (movie 71 frame 75 and the watchdog use it). Fix finding 6 at the same time.

### 4. A click anywhere skips the whole destination movie
- Original: no Dir script of these movies makes a mouse object, and `cursor(200)` hides the cursor. No handler ends a movie on a click.
- Port: full-stage mouse object with a `Clickable` cursor (`destinations.js:75-81, 119`). The comment says the original allows this. I found no such code.
- Player notices: a child's click cuts the story. In movie 77 a click before the `trip` frame loses mission 5 (`visit.trip` never runs), and a click before a `bag` frame keeps the doctor bag.
- Fix: remove the click, or keep it as a documented adaptation and apply pending `trip`/`bag` effects in `leave()`.

### 5. Movie 70: the salvaged part flashes for one frame
- Original: frames 37-38 name `71d004v0`, which movie 70 does not have. `play` then uses `SoundNotFound` (0.47 s) (`00/ParentScript 143 - Sound.ls`, `on play`), so frame 37 (`givePart`) stays about half a second.
- Port: a missing sound is finished at once (`scene.js:89`). Frame 37 moves on after one tick. At frame 38 the same sprite's `go(frame + 1)` wins over `go("leave")`, so frames 39-70 play without the part. If movie 71 ran earlier in the session, its `71d004v0` (6.8 s) plays instead.
- Player notices: the gift part is hardly visible and the gift jingle `00e101v0` is cut off. Then about 2.7 s of dead picture follows.
- Fix: give the frame a visible hold, for example wait for `00e101v0` (sprite 9) on frames 37-38 and ignore `71d004v0`. To match the original timing only, play `SoundNotFound` for a missing name.

## Low

### 6. A score sound goes on after the playhead leaves its frames
- Original: a score sound stops when its frame span ends.
- Port: `startChannelSound` stops the old sound only when a new span starts (`destinations.js:179-182`).
- Player notices: for example the movie 83 ambience (frames 1-73) continues into the boat ride (frames 88-100) until it ends. Once finding 3 is fixed it would never stop.
- Fix: stop `channelSound` when the frame has no span.

## Checked and equal
- `missions.js` against all 14 `Dir.startMovie` handlers: conditions, order, rewards, medals, start labels.
- Frame script ops (hold, marker, go, give, bag, trip, cue, soundbusy, LeaveDest), `BehaviorScript` 5 of movie 80, 9 of movie 84, 19 of movie 86, `mulleLogBH` 91, `MyrLogBH`, `BatBH`.
- `spriteanim.js` against SpriteAnimBH; every chart and action named by the score exists.
- Sky, boat points, volumes of 76, 79 and 81, pastry and can sprites.
- All other sound names of these scores exist in the port audio. `79d001v0` and `84d002v0` are missing but sit in frames that no path reaches.

## Not covered
- Delivery at the quay (movie 04) beyond the radio, and the sailing behavior of `Destination.ls` beyond the enter and resume path.
