# Miel 1 audit: logo, menu, login, intro, album, diploma, farewell, cursors, transitions

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Static comparison of the original (`audit/lingo/`, `audit/scores/`, `iso/miel1/MOVIES/`) with `src/`. Nothing was run.

Frame-script members, behaviour parameters, the score tempo, transition and sound channels, cast loop flags and cast names were read from the raw movies. The score dumps do not decode these. "Tempo wait" below is the tempo channel (mode byte `f7`).

Severity: High 2, Medium 8, Low 5.

## High

### H1. Menu music and credits music play once instead of looping
- **Original:** the sound members `10e002v0` (10.DXR member 288) and `12e001v0` (12.DXR member 21) have the loop flag on. `10e002v0` is on sound channel 1 from score frame 3 of 10.DXR, which holds. `12e001v0` is on frames 1-15 of 12.DXR.
- **Port:** `site/assets/menu-audio.json` and `farewell-audio.json` mark both markers `loop: true`. `src/objects/audio.js:25-29` always passes `{ loop }` with default `false`. Phaser lets that override the marker value (`BaseSound.play` extends the marker config). `menu.js:130` and `titles.js:142` pass no loop argument.
- **Player notices:** the menu goes silent after 12 s. The credits go silent after 7.6 s.
- **Fix:** pass `loop = true` at both calls. Or let `MulleAudio.play` keep the marker's loop value when the caller passes none. In that case check other callers of looped markers: `94e001v0`, `90e001v0` and the driving sounds are also marked `loop`.

### H2. The disk-button voices are on the wrong album buttons
- **Original:** `LoadSaveCarBH` (06.DXR BehaviorScript 31) speaks `06d007v0` / `07d005v0` after 15 frames of hover. The score puts it on Lingo sprite 113 only. That sprite is the disk button (member 164 at 515,440 in save mode, member 161 at 514,441 in load mode). The photo and arrow button (sprite 74) has `PasteCarBH` / `LoadCarBH` and no voice.
- **Port:** `album.js:123` puts `06d007v0` on the paste picture. `album.js:402` puts `07d005v0` on the fetch button. `export_button` (`album.js:383`) and `importButton` (`album.js:404`) have no voice.
- **Player notices:** hovering the paste photo says "this saves cars to your hard disk". The disk buttons are silent.
- **Fix:** call `hoverVoice` on `export_button` and `importButton` instead.

## Medium

### M1. Intro story starts about 13 s late, and in the wrong order with the pictures
- **Original:** `10e006v0` starts on sound channel 2 at frame 79 (label `Verkstad`), when the garage animation starts. The song `10e005v0` (42 s) keeps playing under it. Frames 79-87 show the garage. Frame 88 shows the sunset with a 13 s tempo wait. Frame 89 (`BehaviorScript 10`) holds while the story is still playing.
- **Port:** `menu.js:288-299` starts `10e006v0` only when the whole song has ended, and shows the sunset for the whole story. `garageView` (`menu.js:389`) runs before that, and its last picture stays.
- **Player notices:** a frozen garage picture with music for several seconds. The story starts late and is never heard over the garage.
- **Fix:** start `10e006v0` when `junkView` hands over to `garageView` (about 28.8 s, cue "Dörr"). Keep the song playing. Switch to the sunset after the garage steps. Drive `STORY_SUBS` from the story's time and `songView` from the song's time.

### M2. Farewell credits change after 3 s instead of 7 s
- **Original:** 12.DXR tempo channel: frame 1 waits 1 s (picture only), frames 3, 5, ... 15 (one credit each) wait 7 s. Frames 54 and 55 wait 2 s and 1 s. `MovieScript 1` handles clicks.
- **Port:** `titles.js:141` uses 3000 ms per credit. `titles.js:152` jumps to the match after 21 s. `titles.js:174` leaves 500 ms after the last match frame.
- **Player notices:** the credits run at more than twice the speed. The whole part is 21 s instead of about 51 s.
- **Fix:** 1 s with no credit, then 7 s per credit, then the match. Remove the 21 s timer. Hold the last two match frames 2 s and 1 s.

### M3. Farewell sounds: no sound per credit, wrong sound for the match
- **Original:** the even frames 2-14 of 12.DXR run `BehaviorScript 4`: `puppetSound(2, "12e002v0")`. That is one sound before each of the 7 credits. The match sound is `12e003v0` (member 23, 2.6 s), on sound channel 1 from frame 19.
- **Port:** `titles.js:165` plays `12e002v0` once, for the match. `12e003v0` is in no asset pack (`farewell-audio.json` has only `12e001v0` and `12e002v0`).
- **Player notices:** silent credit changes. The match has the wrong sound.
- **Fix:** add `12e003v0` to the farewell audio. Play `12e002v0` at each credit change. Play `12e003v0` at match frame 3 (score frame 19).

### M4. Score transitions are missing (logo, farewell, album paste, car show)
- **Original:**
  - LBSTART frames 9 and 70: dissolve pixels, 3200 ms (members 107 and 98).
  - 12.DXR frames 2-15: wipe right, 500 ms (member 6).
  - 06.DXR `Dir.prepareEnterName`: `puppetTransition(1, 2, 5, 0)`, a wipe right of 500 ms.
  - 94.DXR frame 6 (label `Car`): wipe left, 800 ms (member 48).
- **Port:** no transition code in `titles.js`, `album.js` or `carshow.js`. Only the boat game has one (`src/games/miel2/scene.js:135-166`).
- **Player notices:** hard cuts where the original dissolves or wipes.
- **Fix:** move `puppetTransition` from the miel2 scene to a shared helper and use it at these four places.

### M5. The click sound `SndMouseClick` is missing everywhere
- **Original:** `SndMouseClick` is member 20 of 00.CXT. It plays on album close (06 `GoBackBH`), the album disk button (`LoadSaveCarBH`), diploma close and print (08 `GoBackBH`, `PrintBH`), toolbox choices (00 `FDialogBH`, 05 `FDialogWorldBH`) and the file window buttons (13 `OKBH`, `CancelBH`).
- **Port:** no reference. The member is in no audio pack.
- **Player notices:** these buttons are silent.
- **Fix:** export the sound to `shared-audio` and play it in those handlers.

### M6. Buffa in the menu does not sleep or snore
- **Original:** 10.DXR frames 2-4, Lingo sprite 8 has `SpriteAnimBH` (`#object: #Buffa`, `customMovement: "sleep"`, `firstFrame: "11a002v0"`, repeating). `BuffaAnimChart` `Sleep` holds frame 6 for 12-18 frames, plays `00e037v0` or `00e038v0`, then runs `7,7,8,8,8,8,8,8,8,7,7`.
- **Port:** `menu.js:102` draws member 163 as a still picture. Members 156 and 161-163 are already in the menu atlas, and both sounds are in `shared-audio`.
- **Player notices:** the dog is frozen and silent.
- **Fix:** animate members 161-163 with the chart timing and play the breathing sounds. Stop when the intro starts.

### M7. The large album picture is not clickable
- **Original:** Lingo sprite 68 is a 476x350 shape at (62,45). It has `PasteCarBH` in save mode (frames 1-7) and `LoadCarBH` in load mode (frames 13-19).
- **Port:** `album.js` has no hit area there. Only the small picture or button at (67,401) pastes or loads.
- **Player notices:** clicking the car on the page does nothing.
- **Fix:** add a hit zone (62,45,476,350). Save mode: `pasteCar()` until a paste is done. Load mode: load the shown car when the page holds one.

### M8. The car on the album page is 38 px right and 20 px low
- **Original:** the `DrawCar` instance of the large car (sprite 2) has `offsetH: 282, offsetV: 220`. `ShowSavedCarBH` and `prepareEnterName` call `drawCar` without a point.
- **Port:** `album.js:106` creates the car at (320,240).
- **Player notices:** the car is off-centre in the picture frame.
- **Fix:** `new MulleBuildCar(this, 282, 220, parts, true, false)`.

## Low

### L1. The intro skips the closing garage shot with the toolbox
- **Original:** after the story, 10.DXR frames 90-106 play: background member 12, Mulle (00.CXT member 271), the toolbox (00.CXT member 97) sliding from x 621 to 670, with `00e040v0` at frame 98. Frame 106 goes to 03.
- **Port:** `menu.js:301` waits 800 ms on the sunset and enters the garage.
- **Player notices:** a short closing animation is missing.
- **Fix:** add this view before `enterGarage`. Member 12 must be added to the intro pack.

### L2. The part Mulle digs up does not fly
- **Original:** at frame 72, sprite 10 (member 208) has `SpriteAnimBH` with `movePathName: "Throw"`. `DIgAnimChart` `#Paths:[#Throw:[...]]` has 11 offsets from (-16,-20) to (-186,185).
- **Port:** `menu.js:383` shows member 208 at a fixed place during the pull.
- **Player notices:** the part hangs still instead of being thrown.
- **Fix:** move the sprite along the 11 offsets, one per step.

### L3. Album frame overlays are not drawn above the car
- **Original:** 06.DXR frames 2-19 have members 97-100 (`06b008v0` and following: top, left and right strips of the page) in channels above the car sprites.
- **Port:** `album.js:366-368` draws only member 93. The car is drawn over it.
- **Player notices:** a large car can overlap the page border or the medal column.
- **Fix:** draw members 97-100 above `background_layer`. Check that they are in the album atlas.

### L4. Album tabs and the yes/no dialog show the click cursor
- **Original:** page tabs are `ScreenObject` `#normal` and the dialog rectangles have no cursor (`ShowSavedCarBH`, `ReplaceScript`). Only sprites with `CursorBH` change the cursor.
- **Port:** every `MulleButton` sets `Click` (`src/objects/button.js`).
- **Player notices:** a different cursor over the tabs and the yes/no areas.
- **Fix:** set `button.cursor = null` for those buttons.

### L5. Farewell shows the first credit at once
- **Original:** frame 1 is the picture without a credit for 1 s, then the wipe brings the first one.
- **Port:** `titles.js:133` shows member 42 at once.
- **Player notices:** a small timing difference. It goes away with M2.

## Older findings (`audit/menusave.md`), re-checked

- **Fixed:** F01 (double-click login), F02 (subtitles for `playAudio`), F03, F04 (diploma layout), F05 (paste thumbnail), F08 (transition stills), F10-F15 (page-turn sound, replace dialog, tab hit areas, cursors, trash area, file window).
- **F09 (toolbox):** fixed, except the click sound (M5).
- **F06 (farewell):** layout and click behaviour are fixed. Timing and sounds are M2 and M3.
- **F07 (disk voice):** the voice was added to the wrong buttons (H2).
- **U1:** frames 90-106 are reachable (L1).
- **U2:** the logo click skip matches.
- **U3:** confirmed (M5). **U4:** confirmed (M7).

## Not a gap

- The junk pile transition stills `02b023v0` / `02b024v0` (through `UNLOAD`) only show when `loadIndicator` is set, which `02.DXR` `ParentScript 2 - Load` does on a slow machine.
