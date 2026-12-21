# Plan: Miel Monteur - Recht door Zee! (miel2)

Branch `miel2`. Goal: run the boat game next to the car game, in the same bundle. Rules:
- miel1 must keep working. Its page, data and assets stay where they are.
- All miel2 files that the browser loads live in `site2/`. Open `site2/index.html` (serve `site2/` as its own web root, for example `python -m http.server 37470 --directory site2`).
- Code is shared: `src/` builds one bundle (`site/bundle.js`). `tools/stamp_bundle.ps1` copies it and `style.css` to `site2/`, because `site2/` is served alone. miel2-only code is in `src/games/miel2/`.
- Facts about the original game are in `iso/` (git-ignored): `iso/README.md`, `iso/notes/`, `iso/lingo/miel2/` (Lingo), `iso/data/miel2/`, `iso/build/miel2/assets/`.

## Status

|Step|What|State|
|---|---|---|
|1|Engine knows the game (profiles, save keys, `site2/` page)|done|
|2|Data and assets installed|done|
|3|Movies mapped to scenes|done (notes)|
|4|Score decoded (sprites, labels, behaviors, sounds, cues)|done|
|5|First scenes: start, login, yard, shelf, quay|done, with gaps (see Remaining, A1)|
|6|Boat builder|done|
|7|Sailing and the world|done|
|8|Destinations and missions|done; deep paths re-run (A2)|
|9|The other scenes (album, diploma, intro, farewell, show boat, radio, logo)|done|
|10|Polish (upscale, lettering, picker, e2e)|not started|

## Remaining work

Three groups. **A** and **B** are done. (Agent notes live in the A section, not in a separate scratchpad.) **C** needs outside tools or costs quota, so ask before starting.

### A. Can be done now

Status of every A task. "Open" items are in the right-hand column; the details follow below the table.

|Task|What|State|Open|
|---|---|---|---|
|A1|Character and sprite animation (Mulle, Buffa, radio, windmeter, Figge)|**done**|none|
|A2|Re-run destination deep paths|**done**: 64 paths in `tests/e2e/dest-paths.mjs`, all reach `leave`|none|
|A3|Destination movie scripts|**done**: 71, 79, 80, 83, 84, 86, scene setup, sound channel, sound volume|none|
|A4|Scenes: album, diploma, showboat, intro, farewell, lbstart, radio, camera, photo book, toolbox, help button, `PlayheadScene`|**done**|none|
|A5|Login polish|**done**: scroll bar, Mulle animation; no bitmap font exists in the data (serif text like miel1)|none|
|A6|Tests|**done**: unit (SpriteAnim, score parser) and e2e `tests/miel2`|help button and score sound starts have probes only|
|A7|Housekeeping|**done**: `partsview` kept as dev scene, `MielScene.shutdown` guard|none (committed, B3)|

**Gap fixes (all done):**
1. Doris gift box: the original has no animation (label `Gift` is the static card `03b002v0` held 3 s). Fixed: opening the gift ends the Mulle behaviors and the toolbox.
2. Toolbox of yard, shelf and quay: `toolbox.js` (port of `ToolBoxBH`; trash boat, diploma, quit, inventory), `Boat.trash()`. Not checked: the look of the boat after trash.
3. Movie 79 `MyrLogBH` (ant sprite 5), `volume of sound 1` (76: 150, 79: 90, 81: 55, of 255), 84 sprite 62 (an empty Dummy in the original too; comment only). Only 81 was probed for volume.
4. Help button of 05: `HelpBH` opens `showboat` for the current power type and the world resumes (`world.js` `suspend()`).
5. Sound start frames now come from `score.sounds`. `build_score.py` reads both sound channels (header offsets 72 and 96). Intro narration starts at frame 7. Showboat has no score sounds (Lingo `puppetSound`). `04e999v0` (quay frames 70-76, Sink) is named in the score but is not in the cast data, so it stays silent.

**Not gaps (decided, no work):** the shelf has no Mulle sprite in the original. The album has no delete in the original. Album slots live in `user.saves` inside `miel2_SaveData`; that works, so there is no separate key.

**A1 notes.** `characters.js` (`MulleBH`, `BuffaBH`, `RadioBH`, `FiggeBH`) drives `SpriteAnim` rows of the score. `SpriteAnim` has `setNormal`, `setChart`, `setAnimAction`, `setAnimFirstFrame`, `setLoc`, `makeSpeech`, `onStopped`. `MielScene` has `startAnims`, `animOf`, `tickAnims`, `playTimed`, `setMemberAt`, `go`. `score_behaviors.py` stores every chart of a movie (TalkToMe). Buffa reacts to a click. The quay radio talks for Doris and the radio list (first line Mulle, rest radio). The windmeter turns by wind speed.

**A2 notes.** Run `MULLE2_PORT=<p> node tests/e2e/dest-paths.mjs [name...]` (`list` prints the names). Paths: 70, 71, 76, 77, 78, 80, 81, 83-88.

**A3 notes.** Each destination gets spriteList, sky and boat from its Dir script. `build_score.py` writes `sounds: [[from, to, name]]` into every score JSON. Frame script op `cue` (71). 80 slides, 84 boat size, 86 `deleteDog` and the bat (`bat.js`). `79d001v0` and `84d002v0` stay skipped (not in the cast data). `sendSprite(..., #Stopped)`: no destination row uses it, nothing to port.

**A4 notes.**
- Start flow: `lbstart` -> `start` -> `login`. A new player (no boat) goes login -> intro -> shipyard. Other players go to the quay. The quay sea click goes to `showboat` for power types never driven, then `world`.
- `PlayheadScene` (`scene.js`): `startPlayhead`, `go`, `enter`/`onEnter`, `frameOp`/`scriptOp`, `loop`, `leave`/`onLeave`. `destinations.js`, `intro`, `farewell`, `lbstart`, `showboat` use it.
- Album: 12 slots, load check, replace dialog. Diploma: print draws the paper into one image and calls `window.print()`. The sailing HUD toolbox opens the diploma and the world resumes from `user.drivingInfo`.

**A6 notes.** `tests/unit/spriteanim.test.js` (13 tests), `iso/tools/test_score_behaviors.py`, e2e `tests/miel2/miel2.spec.mjs` with `playwright.miel2.config.mjs` (`npx playwright test -c playwright.miel2.config.mjs`; run `tools\rebuild.cmd` first). The e2e overrides boat properties instead of building a real sailing boat by hand. Probe: `tests/e2e/probe2.mjs`. Dev server without a bundle build: `MULLE_SITE=site2 npx vite --port N`.

**Last full check (after the gap fixes):** `npx vitest run` 58 green; `python iso/tools/test_score_behaviors.py` ok; miel2 e2e 2 passed; miel1 `flow.spec.mjs` 8 passed.

### B. Decisions from the owner (all resolved)

|Point|Decision|State|
|---|---|---|
|B1 Plugin casts|Port, with the miel1 rule: one pending master part per yard visit, 10% chance, as a gift|**done**|
|B2 `StartCD`|Not ported (a browser has no CD)|closed|
|B3 Assets in git|Git LFS for `site2/assets/*.png` and `*.ogg`|**done**|
|B4 Visit length|Keep: a click skips the whole visit, no skip per line|closed|
|B5 Subtitles|Write them from the audio with Whisper|**done**|

**B1 notes.** The ten `pakketN.cst` files (zip "2. Recht Door Zee - Extra Pakketjes (Oom August)", in `iso/miel2/Plugins/`) hold 220 parts (ID 1045-1205): 28 master parts with pictures and 192 morphs. A morph is a version of a master that fits one place on the boat (`#Requires`/`#Covers` points); it has no picture and takes its properties from the master. Build steps (all under `iso/`, not in git):
1. `python iso/tools/extract_movies.py iso/miel2/Plugins iso/extracted/miel2`
2. `python iso/tools/build_assets.py partspack` (atlas `partspack`, 90 bitmaps)
3. `python iso/tools/build_packs.py` (merges the records into `parts.*.json` and `datacst.json`)
4. `python iso/tools/install_miel2.py`

The original posts all 28 masters at once (`#Postal`). The web version follows miel1 instead: `postPackPart` in `src/games/miel2/yard.js` gives one pending master as a gift per yard visit with a 10% chance. The list is `ExternalPartsDB.Packs` in `datacst.json`; `Postal` stays empty. Checked in the browser: gift box, parcel note, part in the yard with a transparent picture. Fitting checked in the browser: all 28 masters offer morphs on every hull size (more points on Large, fewer on Small), and attaching 1056, 1078, 1115, 1127 and 1239 to a wood hull draws them on the boat in the quay. Part 1151 names the sound `00e004v1`, which is not in the audio data (`scene.play` skips a missing sound).

**B5 notes.** `tools/transcribe_miel2.py` (faster-whisper large-v3, CUDA, VAD on) wrote `site2/data/subtitles/dutch/all.json`: 679 clips, 1282 lines, with times per line. It covers the `NNdNNNvN` voice clips, the intro narration and the show boat narration. Whisper and Parakeet TDT 0.6B v3 were compared on 7 clips; Whisper made fewer errors. The install is in `T:/AI/whisper-stt` (see docs/build-and-run.md). `scene.js play()` subtitles every voice clip. Checked in the browser: movies 70, 71, 76-81, 83-88, the show boat and the intro all show lines. Every voice clip named in a destination score has a subtitle, except `79d001v0` and `84d002v0` (not in the cast data); 7 clips of 0.2-0.5 s are silent and have none. Names follow the Dutch Miel Monteur wiki (mielmonteur.fandom.com/nl: the game page, the walkthrough and the character pages): Rifka, Fabian Felting, Vicky Vitamien, Prinses Cologne, Bakker Birgit, Wrakbaai, Wolfeiland, Kerkeiland, Algeneiland, Klippenzee. The wiki spells Christina Columbus as "Colombus"; the subtitles keep "Columbus" (the owner's decision). Where the wiki has no entry, a second recognizer (Parakeet) and the other clips decided. All corrections are in `tools/transcribe_miel2_fixes.py`. Names that stay uncertain: `Visserijland` (81d002v0, 81d003v0; the wiki only says "een eiland ten oosten van de scheepswerf"), `misteiland` (the wiki has no name for the island of Sven Skipper), `Hé Mu` (77d003v0; both recognizers agree), `Archimedes Spinta` (20d003v0).

### C. Needs outside tools or quota (ask first)

- **Upscale the sprites**: **done**. `upscale_atlas.py` (ComfyUI, local) upscaled 50 atlases in `site2/assets` in place (`topography-*` is skipped: terrain pixel data). `site2/index.html` sets `MULLE_RESOLUTION = 2`. Backup of the old `site2/` is `site2_original/`. Checked: quay renders at 2x, no page errors. Not checked: every scene. Assets are now 455 MB (LFS).
- **Redraw smeared lettering**: **checked, nothing to do**. The miel2 atlases have no road signs. The button labels (SLUITEN, IMPORTEREN, EXPORTEREN, the printer paper in `m08`/`m06`) look the same as the 1x originals, including the dotted "i"; the upscale did not smear them. Seen in game on `?dev=Test&scene=album` and `scene=diploma`. Not checked: the album save dialogs and the diploma medal captions (Swedish text in the unused "Diplom" variant).
- **Game picker** at `site/` or a link between the two games. Small, but the design is the owner's choice.

## Done

### 1. Engine knows the game
- `src/games/index.js`: one profile per game (save keys, data files, preload packs, start scene). The page sets `window.MULLE_GAME`; the default is `miel1`.
- Paths in the code are relative (`assets/...`, `data/...`), so the page in `site2/` loads `site2/assets` and `site2/data` with no code change.
- Save keys: `mulle_SaveData` stays for miel1, miel2 uses `miel2_SaveData`. Settings (volume, subtitles) are shared. Back-up files carry a `game` field.
- `site2/index.html`, `cursors.css` (the 10 cursors of 00.CXT with their hot spots), `loading.png`.
- `tools/stamp_bundle.ps1` stamps both pages. `dev2.cmd` runs the Vite dev server for `site2/` on port 8081 (it sets `MULLE_SITE=site2`; live reload from `src/`). `dev.cmd` serves `site/`.

### 2. Data and assets installed
- `python iso/tools/install_miel2.py` copies `iso/data/miel2` and `iso/build/miel2/assets` to `site2/data` and `site2/assets` (77 MB) and writes the cursors and the loading image.
- `src/struct/partdata.js` reads both key styles (`partId`/`PartID`, `junkView`/`JunkView`, `new`/`New`, ...) and the new boat fields (`shelfView`, `sndDropOn`, `sndAttachOnBoat`, `clickArea`, `useViewInside`).
- `src/games/miel2/partsview.js` (scene `partsview`): all 194 parts with a picture, data of the selected part, description sound.

### 3. Movies mapped to scenes
- Notes: `iso/notes/miel2/scenes.md` (flow, scene keys, destination movies, missions) and `iso/notes/miel2/base-diff.md` (`00.CXT` against miel1, with the JS module to reuse or write).
- Scene keys: `start` (10), `login` (11), `intro` (12), `farewell` (13), `shipyard` (01), `shelf` (02), `yard` (03), `quay` (04), `world` (05), `album` (06), `diploma` (08), `blueprint` (15), `showboat`, `lbstart`, and `dest70`...`dest88`. Movie `14` (file dialog) and `StartCD` are not ported.
- Atlas groups keep the names `m<movie>` (one group per movie).
- The scores of all movies are dumped to `iso/extracted/miel2/scores/` with `tools/dump_scores.py`.

### 4. Score
- `python iso/tools/build_score.py` writes `site2/data/score/<movie>.json` for 30 movies: labels, frame scripts (frame, castLib, member, name, `op`), cast refs, placed sprites (intervals, position, size, ink), "scripted" sprites (member `Dummy`, set by Lingo), and `anim`. Format: header of the script. Lingo sprite number = score channel - 1 (checked on `01` and `04`).
- Behaviors: `iso/tools/score_behaviors.py` (layout in its header) stores in `anim` every `SpriteAnimBH` instance (sprite = primary channel - 5, interval, sound, animation, wait and do) and the `*AnimChart` frame lists they use. 991 instances in 30 movies, all on a sprite that exists in the score. `frameScripts[].op` is what a frame script does: `hold`, `next`, `marker`, `leave`, `give`, `soundbusy`, `trip`, `['go', label]`, `['bag', label]`. The tempo is not decoded; the movies run at 12 fps.
- Sound cues: the audio sprite data holds `cue: [[ms, "t" | "s"]]` per sound (no decoding needed).
- `iso/notes/miel2/score-check.md` checks every `spriteList` of the `Dir` scripts against the score. All entries exist, except `Cover` and `Loading` in `11` and `BoatStart` in `86` (the Lingo puppets them). `05` lists `medal` and `dialog` both as sprite 91.
- Ink: 1758 sprite intervals use ink 36 (transparent), 337 ink 0 (opaque), 143 ink 8 (matte). 142 members are drawn with ink 0 only, so `build_assets.py` keeps them opaque (`iso/data/miel2/score_opaque.json`). Three members mix inks and stay transparent.
- `Data.cst` (`DATA/` on the disc) holds the shipped databases: `User1DB`, `ExternalPartsDB`, `WoodHullsDB`, `MetalHullsDB`, `RuddersDB`, `PartsDB`. `python iso/tools/build_datacst.py` writes `site2/data/datacst.json`.
- Members in the score without atlas frame: text fields, film loops (`87`: fish, `81`: `burkloop`, `85`: `walkLoop`) and shapes. They need a scene-side solution.

### 5. First scenes
Scenes in `src/games/miel2/`: `start` (movie 10, progress meter while it preloads), `login` (11), `yard` (03), `shelf` (02), `quay` (04). The start scene is `start`. `?dev=Name` logs in and opens the quay; `?dev=Name&scene=partsview` opens the parts viewer.
- Engine pieces: `scene.js` (score-driven base scene: `showFrame`, `setMember`, `play`, `makeMulleTalk`, 12 Hz `loop`), `mouse.js`, `junk.js` + `junkview.js`, `user.js` (6 users in `miel2_SaveData`), `weather.js`, `place.js` (shared part of yard, shelf and quay).
- Part data: `MullePartData` has the master-inheriting getters `getJunkView`, `getShelfView`, `getSndDescription`, `getSndDropOn`.
- Debug tool: `python iso/tools/render_score.py <movie> <frame>` draws a frame of the score from the atlases (`iso/extracted/miel2/render/`).
- Gaps: no character animation yet (A1), login skips the intro film (A4), login text is Arial and has no scroll bar (A5), no subtitles (B5). All of these are fixed now.

### 6. Boat builder
- Login opens the shipyard (01) for a player without a boat. Open the blueprint book (15) to choose a hull and rudder. Choose wood or metal and click the ramp to launch.
- At the quay (04), drag parts onto the boat to preview and fit them. Click the hull to reach parts inside. Remove parts from the top down. Changing size returns equipment to the shelves.
- `boat.js` calculates snap points, load, stability and sailing properties. `boatview.js` draws the boat and handles drag targets. `tests/unit/boat.test.js` uses the shipped parts and hull lists.

### 7. Sailing (movie `05`)
- Fit a motor, sail or oars and click the water at the quay. Steer with the arrow keys or the mouse. Click the small chart for the map. Esc opens the toolbox (home, trash, diploma, quit).
- `BoatBase`, `SailBoatAncestor`, `MotorBoatAncestor`, `OarBoatAncestor`, `SteerPart`, `ManoeuverAbility`. Terrain check from `topography-sprites-*`. Wind and waves. Boat sprites `bls`...`sail`. Sea objects of `objects.hash.json`. The world is an 11 x 10 grid, start map (2, 6).
- The toolbox diploma and quit entries lead to scenes that do not exist yet (A4).

### 8. Destinations and missions
- Destination movies `70`, `71`, `76`-`88`. `missions.js` holds the mission table (checked against the Lingo of every destination movie), gifts, mail and medals.
- `destinations.js` runs the movie like Director: one frame per 12 Hz tick, frame scripts (`op`) hold or jump. `spriteanim.js` (port of `SpriteAnimBH`) plays the sound and animation of each sprite from the score parameters and moves the playhead when they end. The sound cues switch a talking sprite between talk and wait. `index.js` registers the `destNN` scenes.
- Checked in the browser after the rewrite: all 14 first-visit paths run to `leave` with the sounds of their own sprites, no page errors. Checked before the rewrite (logic only, see A2): the deep paths.

## Checks after each step
- `npx vitest run`
- `npx vite build`, then `powershell -File tools/stamp_bundle.ps1`
- miel1: `/?dev=Test` opens the garage, `/` opens the intro, no console errors.
- miel2: `/` on the `site2` server opens login, no failed requests except `favicon.ico`.
- Probes: `?dev=Test` opens the quay; `game.mulle.goto('dest77')` from the console starts a destination. A probe does not keep user state between runs unless the scene leaves.

## Known limits
- `site2/assets` has 77 MB of binary files. Git LFS stores the `.png` and `.ogg` files (`.gitattributes`), so they are committed (B3).
- Opaque or transparent is a per-sprite ink in Director. The build uses one choice per member: opaque if the score draws it with ink 0 only, or by size and map rules (`iso/notes/miel2/assets.md`).
- 18 miel2 sounds are checked by a signal test, not by their header (same note).
- `79d001v0` and `84d002v0` are named in the score but have no data in the cast.

## Facts for later work
- `Boat` shares `user.boat` through a getter. A test boat needs a hull part (hull 1 metal, or a wood hull) before `rebuild()` fills the properties. `properties` keys are lowercase.
- `addCompletedMission` clears the given state (as the original does).
- Part ids that the missions use: load capacity 1 (LC 100), doghouse 2, bench 19, luxury parts 110 (8), 111 (7), 116 (7) (sum 22 > 15 for prima).
- Audio: `load.audioSprite(key, json, audio)` keeps the JSON in `cache.json`; `scene.js create()` calls `mulle.addAudio('m' + movie)` when it is there. A sound is found by its Director name through `mulle.audioIndex`.
- Director `go()` ignores case. Label lookups in `destinations.js` do the same.
