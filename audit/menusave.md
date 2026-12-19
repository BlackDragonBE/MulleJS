# Deep audit: boot / menu / intro / album / diploma / quit / save / shared UI

## Top findings
1. **F01** In the menu, one click on a name logs in. The original needs a double-click (a single click only fills the name field).
2. **F02** Subtitles never appear for voices played through `mulle.playAudio`: album, toolbox, medals, driving and yard voices. The text exists in `all.json`, but only `actor.talk()` shows subtitles.
3. **F03/F04** Diploma: medals are stretched to 60×60 and sit 15 px too high, and so do the captions. The car is centred on its bounds and scaled, instead of drawn unscaled at the fixed point (285,478).
4. **F05** The album paste thumbnail is drawn at (0,400) instead of (42,416).
5. **F06** Farewell: the picture and credits sit 50–60 px too high, and one click skips all credits.
6. **F07** The album disk button has no hover voice (06d007v0 / 07d005v0 after 15 frames).
7. **F08–F15** Smaller issues: missing transition images, toolbox timing, cursors, hit rectangles, file browser position, page-turn sound.

---

### F01 · WRONG · Menu: single click on a name logs in
- **JS:** `source/src/scenes/menu.js:238`, in `releaseName`: a click without moving runs `this.nameInput.text(name)` then `this.login()`.
- **Lingo:** `10.DXR/.../BehaviorScript 63 - ScrollFieldBH.ls` `mouseUp`: `if the doubleClick then ... resultsFromScroller(gDir, #ChoseLine, ...) else ... set the text of member ... EnterField to getAt(textList, tempLine)`.
  - Login only happens on a double click, on Enter (`66 ScrollEnterDeleteBH.keyDown` → `tryToLeave`), or on clicking Mulle (`78 ClickMulle` → `tryToLeave`).
- **Player sees:** one click on a name skips straight into the intro. The original fills the field and waits.
- **Fix:** a single release on a name only fills the field. Log in only when a second release lands on the same name within the double-click interval (about 500 ms). Enter and clicking Mulle stay as they are.

### F02 · MISSING · Voices played with `playAudio` never get subtitles
- **JS:**
  - `objects/actor.js:271` is the only place that looks up subtitles (`talk`); the menu intro has its own tables.
  - `game.js` `playAudio` shows no subtitle.
  - Direct voice calls:
    - album: `album.js:130` (06d004v0), `:179` (06d002v0), `:270` (07d002v0), `:346` (06d001v0), plus 07d001v0 / 07d003v0 at the load-mode start (`create`).
    - toolbox: `garage.js:460` (`'09d00'+n+'v0'`), `world.js` (09d002–006).
    - medals: `util/medals.js` (05d006–010).
    - driving: `drivecar.js:111,112,115,335` (05d015–017, 05d002/003).
    - yard: `yard.js:130` (04d023v0); missions: `util/missions.js:62` (04d001v0).
- **Data:** every one of these ids is in `site/data/subtitles/dutch/all.json`, with times (checked).
- **Player sees:** no Dutch subtitle for album, toolbox, medal and driving voices.
- **Fix:** have voice playback (ids matching `/^\d\dd\d{3}v\d$/`) drive `subtitle.showTimed` from the sound's `currentTime`, the same way `actor.updateTimedSub` does, and clear it on stop. This also covers F07's hover voices.
- **Coverage:** in this slice every voice id in the sound packs has an `all.json` entry: 11d001–008, 06d001–004/007, 07d001–006, 09d001–006. The built-in Swedish/English tables in `subtitle.js` are never used with `MULLE_LANGUAGE='dutch'`.

### F03 · WRONG · Diploma medal icons are stretched and too high
- **JS:** `diploma.js:51` puts the icon at `(x, 654)` with anchor 0.5; `:53` sets `icon.width = icon.height = 60`; `:55` puts the caption at `(x, 694)`.
- **Lingo:** `08.DXR/.../BehaviorScript 7 - ScrollBH.ls`:
  - `init`: `medalsStartV = 200 - locV(sprite 63)`. Score: `08_DXR.json` ch64 = member 21 at (66,459), so the value is −259.
  - `show`: medal `locV = tempV - medalsStartV`, caption `locV = ... + 40`, caption `locH = medal locH - 43`.
  - At the first scroll position `tempV = 240 + 170 = 410`, so the medal centre is at y = 669 and the caption top at y = 709.
  - Members are not resized. 00n004v0 is 51×50 game px with its registration point at the centre.
- **Player sees:** medals 20% too big and squashed; medals and captions 15 px too high.
- **Fix:** drop line 53. Put the icon at y = 669 (registration point = centre, so anchor 0.5 still works) and the caption top at y = 709. x stays `70 + 90*(id-1)`.

### F04 · WRONG · Diploma car is bounds-centred and scaled
- **JS:** `diploma.js:39-46` creates `new MulleBuildCar(game, 0, 0)`, scales it to fit 508×336 and centres its bounds on (293,444).
- **Lingo:** in ScrollBH `init`, `carStartV = 240 - locV(sprite 11)` and `carStartH = locH(sprite 11)`. Score ch12 is member 239 at (285,308), so carStartV = −68.
  - `show` calls `drawCar(VOID, point(carStartH, tempV - carStartV))`, which puts the car origin at (285,478) at the first scroll position. DrawCar (`00.CXT BehaviorScript 49`) does not scale here.
- **Player sees:** the car sits about 40–50 px higher, its horizontal position shifts with its shape, and big cars shrink.
- **Fix:** `new MulleBuildCar(this.game, 285, 478, null, true)` in sheet coordinates, with no scaling and no bounds centring.

### F05 · WRONG · Album paste thumbnail position
- **JS:** `album.js:108` creates `new MulleBuildCar(game, 0, 400, ...)` and halves its width and height.
- **Lingo:** `06.DXR/.../ParentScript 4 - IntroScript.ls`: `sendSprite(SP, #drawCar, VOID, getAt(path, counter) + point(-25, 15), VOID, 0.5)` with path point (67,401), so the origin is (42,416) at 0.5 scale.
- **Player sees:** the small car is 42 px further left and 16 px higher, and half of the chassis (registration point x = 168) is off-screen.
- **Fix:** `new MulleBuildCar(this.game, 42, 416, null, true, false)` with `scale.set(0.5)`.

### F06 · WRONG · Farewell layout and click behaviour
- **JS:**
  - `titles.js:135` puts member 41 at (320,240).
  - `:136` puts every credit at (320,28) with `pivot.y = 0`, so its top is at y = 28.
  - `:144` makes any click jump to the match.
- **Score (`12_DXR.json`):**
  - ch3 member 41 at (321,290), registration point (317,212), so its top is at y = 78.
  - Credits on odd frames: 42 at (321,276), 43 (319,156), 44 (321,276), 45 (321,273), 46 (330,278), 47 (320,240), 48 (320,240). Their tops are at y = 88/54/48/43/50/68/54.
  - ch2 member 5 at (4,5), 634×92, frames 1–15. It isn't exported. `[UNVERIFIED]` what it shows.
- **Lingo:** `12.DXR/.../MovieScript 1.ls` `mouseUp`: `if the doubleClick then go("Eldmatch") else go(the frame + 1)`. A single click advances one credit; a double click goes to the match.
- **Player sees:** the picture is 50 px too high, the credits are misplaced (member 46 is also 10 px to the left), and one click skips everything.
- **Fix:**
  - Draw 41 at (321,290).
  - Place each credit at its score location with registration-point positioning, not the y = 28 pivot hack.
  - A single click shows the next credit; a double click starts the match.
  - Per-credit timing is `[UNVERIFIED]`: the even frames' frame-script byte points to member 4, which contradicts the dump, so the 3 s / 21 s timing can't be confirmed.

### F07 · MISSING · Album disk-button hover voice
- **JS:** `album.js:351` (export) and `:371` (import) have no hover handling.
- **Lingo:** `06.DXR/.../BehaviorScript 31 - LoadSaveCarBH.ls`: `mouseEnter` sets `rolling`. In `exitFrame`, when `rolling = 15` it runs `stopAllEffects` and plays 06d007v0 (save) or 07d005v0 (load). `mouseLeave` runs `stop(gSound, sndId)`.
- **Fix:** start a 1250 ms (15 frames) hover timer. When it fires, `sound.stopAll()` and play the voice; stop the voice when the pointer leaves.

### F08 · MINOR · Transition images
- **Rule (`00.CXT MovieScript 7`, `prepareMovie`):** `fromMovie "06"` → 00b020v0, `"08"` → 00b022v0, `"05"` → 00b008v0.
  - `06.DXR` `init` sets WhereFrom to "06" in both modes.
  - The 06 score shows 00b020v0 on the Leave frames 22–28 (ch115).
  - The 08 score shows 00b022v0 at frame 1 (ch121); the 05 score shows it on frames 24–29 (ch119).
- **JS gaps:**
  - `album.js:393` uses `null` in load mode; it should be '00b020v0' in both modes.
  - `diploma.js:71` sets none on the way back; it should be '00b022v0'.
  - `world.js:282` (toolbox Home → garage) sets none; it should be '00b008v0'.
  - `world.js:292` (toolbox Diploma) sets none; it should be '00b022v0'.
- **Note:** `base.js` only shows the image while assets load, so this matters on first loads.

### F09 · MINOR · Toolbox popup behaviour (garage, junk, yard; the same pattern is in world)
- **JS:** `garage.js:445` draws the popup at (320,200).
  - Hit rectangles at `:467-470`: (165,85,80,135), (265,87,80,137), (365,85,80,141), (460,170,68,155).
  - `:460` plays the voice immediately on hover; leaving an item doesn't stop it; there is no cursor change.
  - `toolbox.js:32` slides 40 px in 200 ms.
- **Lingo:** `00.CXT BehaviorScript 96 - FDialogBH.ls`:
  - Absolute rectangles `rect(161,129,247,263)`, `rect(279,136,340,263)`, `rect(371,135,443,263)`, `rect(465,204,521,310)`.
  - Entering a rectangle sets the `#c_click` cursor; the voice plays after `loopcount = 10` frames (833 ms); leaving stops it and restores `C_Standard`.
  - `BehaviorScript 98 - ToolBoxBH`: 4 steps × 11 px (44 px over 4 frames) and `trackRect(560,400,800,650)`.
  - `world.js` subtracts 40 from the original rectangles, which confirms the art is drawn 40 px higher than in the original.
- **Fix:**
  - Popup at (320,240) with the exact Lingo rectangles.
  - Voice after 833 ms, stopped on leave.
  - `C_Click` over the items.
  - Slide 44 px in 333 ms.

### F10 · MINOR · Album page-turn sound 06e003v0
- **JS:** `album.js:79` skips it on open, and nothing plays it on leaving.
- **Lingo:** in `ShowSavedCarBH.clicked`, `if SaveNr <> the chosenSlot` (chosenSlot is VOID at start), so the sound plays on open too. `Dir.kill` runs `play(gSound, "06e003v0", #EFFECT)` on leaving.
- **Fix:** play it on open and on close.

### F11 · MINOR · Replace dialog darkens the screen
- **JS:** `album.js:134` `cover.beginFill(0, 0.2)`.
- **Lingo:** `ParentScript 19 - ReplaceScript.ls` only sets 06b015v0 at (528,437) and the two rectangles; there is no cover.
- **Fix:** keep the input blocker but make it transparent (alpha 0).

### F12 · MINOR · Album page-tab hit areas
- **JS:** `album.js:62` uses a 40×40 box from the tab's top-left.
- **Lingo:** `ShowSavedCarBH.beginSprite` uses the sprite rect extended by 12 px on every side.
- **Fix:** rectangle `(x-12, y-12, w+24, h+24)` from the tab frame.

### F13 · MINOR · Menu and file-browser cursor
- **JS:** `menu.js:97,177,188` and `MulleFileBrowser.js:34` set `useHandCursor = true`, which shows the browser's hand pointer.
- **Lingo:** the frame script for frames 3–4 is member 24, which runs `sendSprite(115, #C_Standard)` on every frame.
- **Fix:** remove `useHandCursor` there.

### F14 · MINOR · Menu trash hover area
- **JS:** `menu.js:201` always uses the open-lid rectangle 489–611 × 301–452.
- **Lingo:** `TrashBH` reacts to `mouseEnter` on the current member. The closed member 169 has registration point (61,23) at (550,375), giving 489–588 × 352–452. The lid opens (member 170) only after entering.
- **Fix:** open the lid on the closed rectangle; keep it open while inside the open rectangle.

### F15 · MINOR · File browser
- **JS:** `MulleFileBrowser.js:10` places it at (320,240), shows the full file name, and marks a file with "?" only after a failed open.
- **Lingo:** `06 Dir.openWindow` centres a 336×278 window at (300,220). `FileStuff.checkFolder` strips ".car" and prefixes "?" to cars whose parts you don't own.
- **Fix:** place it at (300,220) and show names without ".car". After picking files, pre-check them with `canImportParts` and add the "?" prefix.

### Unproven differences `[UNVERIFIED]`
- **U1 · Intro end:** the frame script for frame 89 (sunset) is BehaviorScript 10 (`go(the frame)`). The only exit found is the movie `mouseUp` (`MovieScript 76`). JS enters the garage 800 ms after 10e006v0 ends (`menu.js:286`). Frames 90–106 (garage with Mulle and the toolbox sliding out) look unreachable.
- **U2 · Logo skip:** LBSTART `go("Leave")` on mouseUp is probably on member 97 at frames 70–71. JS skips on any click after 300 ms (`titles.js:93`).
- **U3 · Click sound:** "SndMouseClick" plays on album back, diploma buttons and the file dialog in the original. JS has no click sound there, but the member isn't exported, so its existence can't be confirmed.
- **U4 · Paste target:** the album's large photo area (`#InsertCar`, ch69 member 29 at (62,45), 476×350) is probably also a paste/load click target. JS only uses the thumbnail.
- **U5 · Diploma text:** the "to" text is the JS fallback 'voor de auto'; the Dutch member text isn't exported.
- **Cross-slice:** junk pile switching through UNLOAD should show 02b024v0 / 02b023v0 (rule "UL"/"UR"); no JS code uses them.

### Checked and correct
- **Boot and logo:** the LBSTART logo frames match the score (channels 2–10); frame 71 holds until LBVINJ ends; then the menu.
- **Menu users:**
  - 6-user cap with 11d008v0 when full; case-insensitive name matching; sort ignores case.
  - Trims spaces and line breaks; name field width about 169–180 px; Enter and clicking Mulle log in.
  - Dragging a name to the trash: 11e001v0 plus 11d007v0 on enter, 11e002v0 on delete.
  - Idle moves: random(50), then a 1/8 chance of scratching, 3/8 blink, 4/8 talk (11d002–006, never the same line twice).
  - Greeting: 10e001v0, then the 10e002v0 loop plus 11d001v0. The intro plays for new and existing users.
  - Clicking anywhere skips the intro and enters the garage with 03b007v0.
- **Intro:** score frames 5–73 (title card, landscape, bike path, walk, ride, junk) are rebuilt correctly.
- **Album:**
  - First free page (save mode) or page 1 (load mode); page frames 48/60/72+n; medal slots at 570,65 with a step of 62.
  - Replace dialog rectangles and sounds; paste flow (06e001v0 + 06d002v0, the name is cleared and saved).
  - Name edits are saved to the page and to the car when it is the pasted page; the name is read-only in load mode.
  - The car loaded from a page is a copy; loading moves parts out of the junk and the old ones back.
  - Import accepts the Lingo `.car` format and checks you own every part (Ctrl+Shift+F skips the ownership check); 07d002v0 when a part is missing; export writes Lingo-readable text with `#` keys.
- **Transitions:** garage→junk/yard/album/diploma, junk→garage, yard→garage and menu→garage use the images the original shows.
- **Saving:** data is written to localStorage after every change; `pagehide` runs the current scene's shutdown (garage floor parts included) and then saves; deleting a user saves.
- **Diploma:** scroll step 170 over 3 positions; title, borders and signature in place; medal x positions; caption strings; returns to the previous scene.
- **Cursors:** all 8 cursor CSS classes exist and the cursor resets to standard on every scene start.
- **Not reported (intentional web adaptations):** "Klik om te starten" prompt, farewell→menu, browser download/upload for car files, print, the 18.DXR world chooser and plugins.

### Critical Files for Implementation
- `source/src/scenes/menu.js`: double-click login (F01), cursors (F13), trash area (F14).
- `source/src/objects/actor.js` and `source/src/game.js`: subtitles for voices played with `playAudio` (F02).
- `source/src/scenes/diploma.js`: medal and car layout (F03, F04), transition image (F08).
- `source/src/scenes/album.js`: thumbnail (F05), hover voice (F07), transition (F08), sounds and dialog (F10–F12).
- `source/src/scenes/titles.js` and `source/src/scenes/garage.js` (`installToolbox`): farewell (F06), toolbox (F09).