# miel2 audit: menus and frame movies (06, 08, 10, 11, 12, 13, 14, LBstart, StartCD, toolbox, cursors)

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Method: I compared the Lingo, the scores (`site2/data/score/`) and the raw score behaviours with `src/games/miel2/`. I did not run the game. All findings are static.

Counts: High 1, Medium 3, Low 7.

## High

### H1. Score frames show the wrong picture when two cast members share a name
- Original: the score points at a member by number. `site2/data/score/<movie>.json` `refs` holds `[file, name, num]`.
- Port: `src/games/miel2/scene.js` `showFrame` looks up `byFileName` when the ref has a name. `src/engine/atlas.js:43` keeps only the first frame per name (lowest atlas key).
- Verified cases:
  - Intro (12), frames 400-430, sprite 4: ref `Miel0011` #50, port shows #46. #50 is the mirrored picture. Miel looks the wrong way and repeats the picture of frames 280-310.
  - Farewell (13), frame 17, sprite 10: ref `08` #63 (a credits page), port shows #60, the copyright strip. One credits page never appears.
  - LBstart, frames 2-8, sprite 1: ref `FINAL-992` #101 (empty blue screen), port shows #100 (the finished logo with the "B"). The logo appears before its animation.
- Same clash, outside my scope, effect unverified in game: score refs in 05, 70, 71, 76, 77, 80, 86 and showboat.
- Already worked around: `diploma.js:56-61` uses `byFileNum`.
- Fix: in `showFrame`, try `byFileNum.get(file + '_' + num)` first and fall back to the name.

## Medium

### M1. A click on the big album photo does nothing
- Original: sprite 87 ("rectum", an invisible shape at 62,45, 476x350) has `PasteCarBH` in frames 1-7 and `LoadCarBH` in frames 13-19 (raw score behaviours of 06.DXR; `06/.../BehaviorScript 32`, `BehaviorScript 30`).
- Port: `album.js:81` makes only the small `PhotoBG` picture clickable for save. `album.js:87` makes only the arrow `[22, 354, 130, 451]` clickable for load.
- Player: clicking the photo or page neither pastes nor fetches the boat.
- Fix: add a second area `[62, 45, 538, 395]` for paste (save) and for `loadBoat` (load). Kill the paste area in `prepareEnterName`.

### M2. Login: the delete zone is in the wrong place
- Original: `TrashBH` sits on sprite 15, a shape at rect (144,76)-(310,268). Sprite 30 (19,147)-(179,480) is Mulle and has `ClickMulle`, not the trash (raw score behaviours of 11.DXR; score `11.json` sprites 15 and 30). Sprite 30 covers the overlapping corner [inference from channel order].
- Port: `login.js:20` `TRASH = [19, 147, 179, 480]`, which is the `ClickMulle` rect.
- Player: the warning "Wil je deze naam echt verwijderen?" and the deletion happen on Mulle's body. A drop above and to the right of his head does nothing.
- Fix: set `TRASH` to the sprite 15 rect.

### M3. Farewell: the last card (copyright) flashes for one tick
- Original: frames 59 and 60 each have their own `BehaviorScript 32` span, so each waits 1 s (`13/.../BehaviorScript 32.ls`).
- Port: `13.json` `frameScripts` merges them into one entry at 59. `farewell.js:35` restarts the timer only when `script[0] === frame`. Frame 60 therefore keeps the expired timer.
- Player: the copyright line under the credits is visible for about 0.08 s, then the game restarts.
- Fix: drop the `script[0] === frame` test. `onEnter` already runs once per frame, and all wait spans in 13 are one frame long.

## Low

### L1. Login: clicking Mulle's body does not log in
- Original: `ClickMulle` covers (19,147)-(179,480) (sprite 30; `11/.../BehaviorScript 12`).
- Port: `login.js` `create` uses `[30, 130, 130, 235]` (head only).
- Fix: use `[19, 147, 179, 480]`.

### L2. Login: one click on a name logs in
- Original: one click copies the name into the entry plate. A double click logs in. Enter or a click on Mulle then logs in (`11/.../BehaviorScript 9`, `on mouseUp`).
- Port: `login.js` `pointerUp`: `if (!d.moved) return this.login(...)`.
- Player: no chance to check the name before the game starts. This may be intended; no comment says so.
- Fix: single click fills `typed`, second click logs in.

### L3. Login: the system hand cursor appears over names and the scroll bar
- Original: the game cursor stays (standard; click cursor while pressed).
- Port: `login.js` `drawNames` and `makeScrollBar` use `setInteractive({ cursor: 'pointer' })`, which overrides the game cursor.
- Fix: drop the `cursor` option, or set the `C_Click` class.

### L4. Album refuses some saved boats that the original loads
- Original: `checkBoat` (blueprint and parts test, voice `07d002v0`) runs only for boats loaded from a file (`ParentScript 15 - FileStuff.ls`, `loadBoat`). `LoadCarBH` loads an album slot with no test (`ParentScript 2 - Dir.ls`, `on loadBoat`).
- Port: `album.js` `loadBoat` applies `canLoad` to slots.
- Player: may hear "Je hebt nog niet alle dingen..." for an album photo. The port may intend this (slots replace files).
- Fix: keep it as a documented choice, or remove the test.

### L5. Album: no page sound on leaving
- Original: `Dir.kill` plays `06e003v0` when the movie stops (GoBack and load).
- Port: `album.js` `leave` plays only `SndMouseClick`; `loadBoat` plays nothing. The sound is in `m06-audio`.
- Not verified: whether movie 04 cuts the sound off at once.
- Fix: play `06e003v0` on leave if the next scene does not stop it.

### L6. Director transitions are missing
- Original: transition members in LBstart frames 9 and 70, and in 13 frame 2. `06` `prepareEnterName` calls `puppetTransition(1, 2, 5, 0)` when the photo is taken.
- Port: no reference; `showFrame` swaps pictures at once. (The movie-change stills are a separate, handled topic.)
- Fix: add a short wipe or fade in those four places.

### L7. Farewell: a double click lets the speech run over the jingle
- Original: `79e002v0` (6.6 s) and `12e003v0` are on the same score sound channel, so the jingle replaces the speech.
- Port: `scene.js` `scoreSounds` never stops the earlier sound.
- Fix: in `farewell.js`, stop all effects before the `Eldmatch` sound.

Trivial: the diploma close button plays `SndMouseClick` (`diploma.js:123`); the original `GoBackBH` of 08 is silent.

## Checked and matching
- Toolbox: rects, slide, sounds, entries and inventory. The inventory items are silent on land in the original too (`inChest` blocks the roll-over timer). The `toolbox.js` comment "say what they are" is wrong.
- Cursors: `site2/ui/*.png` sizes match `00b001v0`-`00b010v0`, and the states map as in `CursorHandler`.
- Diploma layout, scroll steps, medals and return scene. Intro cue handling and skip. Login Mulle/Buffa behaviour and voices. LBstart jingle wait and click skip. Start meter and jingle.

## Movies and casts without a scene
| File | Role | Matters? |
| --- | --- | --- |
| 14.DXR | File chooser window for boat import/export (`.bat`), opened from the album | Only the feature of sharing boats as files. The port removes the button (`album.js:66`), with it the roll-over voices `06d007v0` / `07d005v0`. Deliberate. |
| STARTCD.DXR | CD and system check, installer | No. |
| BLS, BLW, BMS, BMW, BSS, BSW, SAIL.CXT | Sailing hull and sail frames | No. Not movies; `build_assets.py:40` exports them and `seaview.js` shows them. |
| CDDATA.CXT | Part data and pictures | No. Ported as data and atlases. |
| TEMPPLUG.CXT, Plugins/pakket*.cst | Plugin transfer and packs | No. Merged by `build_packs.py`; `yard.js` hands the parts out (deliberate). |

## Deliberate adaptations seen (not gaps)
- The intro plays only for a new player without a boat; the original plays it after every login (`login.js` `login`).
- Quit returns to the start scene. LBstart waits for a click to unlock audio.
- Diploma print uses the browser dialog. Login uses a serif font and its own scroll bar.
- F1 help file and keyboard quit shortcuts are absent.
