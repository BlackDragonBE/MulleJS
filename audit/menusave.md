# Audit: START MENU / USER+SAVE DATA / ALBUM / DIPLOMA / MEDALS / FILE BROWSER

Scope: Lingo `10.DXR`, `LBSTART.DXR`, `UNLOAD.DXR`, `06.DXR`, `08.DXR`, `13.DXR`, `00.CXT` (Users/User/Car/MulleGlobals/Missions/Object/Destination/FDialog), `12.DXR`, plus medal awarders in `05.DXR`/`CDDATA.CXT`/`94.DXR`.
JS root = `MulleJS/source/src/`. All JS claims below come from reading the code; I did not run the game ([INFERENCE] where noted).
Lingo root = `C:/Users/black/AppData/Local/Temp/mw/audit/lingo/<MOVIE>/<movie>/casts/...` (files are flat, e.g. `ParentScript 23 - User.ls`).

---------------------------------------------------------------------------------------------------

## 0. What the original persists per user (User.toList, `00.CXT / ParentScript 23 - User / toList`)

```
[#userId, #car: [#parts, #name, #medals, #cacheList], #junk: [#Pile1..#Pile6,#shopFloor,#yard],
 #nrOfBuiltCars, #saves (12 album slots = full car lists), #completedMissions, #ownStuff (prop list),
 #myLastPile, #gifts, #toYardThroughDoor, #givenMissions, #figgeIsComing, #missionIsComing]
```
New user = `UserNewTemplateDB` (found in CDDATA.cst): `[#UserId:"", #Car:[#Parts:[1,82,133,152],#Name:"",#Medals:[],#CacheList:[:]], #Junk:[], #NrOfBuiltCars:0, #Saves:[], #CompletedMissions:[], #OwnStuff:[:], #myLastPile:1, #gifts:[], #toYardThroughDoor:TRUE, #givenMissions:[], #figgeIsComing:FALSE, #missionIsComing:FALSE]`, then `initJunk` loads `InitialJunkDB` (6 piles, 4-5 parts each; shopFloor/yard empty).
`drivingInfo` is NOT in toList (session only).

JS persists (`struct/savedata.js:200-212 toJSON`): UserId, Car{Parts,Name,Medals,CacheList}, Junk, NrOfBuiltCars, CompletedMissions, OwnStuff, givenMissions, myLastPile, savedCars. Stored in `localStorage['mulle_SaveData']` (whole UsersDB, rewritten on every `save()`).

---------------------------------------------------------------------------------------------------

## 1. FINDINGS (ordered by what a player hits)

### F1. BREAKS - Album crashes after a reload when any lower page is empty (sparse `savedCars` array)
* JS: `util/LoadSaveCar.js:35` (`savedCars[page] = {...}`), `:77 isSaved` (`page in savedCars`), `:51-58 loadCar`; `scenes/album.js:283 this.setPage(1)` -> `showSavedCar` -> `loadCar(1)`.
* Lingo: `00.CXT / User / saveCar`: `setAt(saves, which, duplicate(toList(car)))` - Lingo lists are dense; empty slots are `0`, and `06.DXR / Dir / findFirstFree` treats non-lists as free.
* Difference: `savedCars` is a JS array that is filled sparsely (e.g. only page 3). `JSON.stringify` turns the holes into `null`; after reload `1 in savedCars` is `true` for the nulls, so `isSaved(1)` is true, then `'parts' in null` throws `TypeError`. The album scene dies at the end of `create()` (no page buttons are built). [INFERENCE from JS semantics, not executed.] The scene lets you click page 3 first and paste there, so it is reachable.
* Fix: `isSaved = p => !!savedCars[p]` (typeof object), and normalise `savedCars` to `[]` of 13 `null`/objects on load; guard in `loadCar`.

### F2. WRONG (data loss) - Loading an album car silently deletes parts (`partId in parts` is an index test)
* JS: `scenes/album.js:133` `if (!(partId in parts))` where `parts` is an ARRAY.
* Lingo: `06.DXR / Dir / loadCar`: `trash(the car of the user)` (every non-chassis part of the CURRENT car goes to a random pile via `addJunkPart(#RandomPile)`), `fromList(car, theOption)`, then `repeat with partId in getParts(car): if partId > 1 then removeJunkPart(user, VOID, partId)`.
* Difference: `in` on an array tests indices. Current-car parts whose id is `< savedParts.length` (very common: JunkMan ids 13,14,17..28 and start-junk ids 2,6,12,23,29...) are judged "in the saved car" and are NOT returned to junk; they then vanish from the game (not on car, not in any pile). Ids `>= length` are always sent to junk (harmless, then removed again if really in the saved car).
* Also: returned parts always go to `Pile1` (`album.js:139`, no capacity check) instead of `getRandomPile` (max 50/pile, see `00.CXT / junkPileHandlers`).
* Fix: `if (!parts.includes(partId))` (or compare un-morphed masters), put into a random non-full pile.

### F3. WRONG (data corruption) - Saved album cars are aliased to the live car
* JS: `util/LoadSaveCar.js:43-49 saveCurrentCar` stores `Car.Parts` and `Car.Medals` BY REFERENCE; `objects/buildcar.js:37 this.parts = this.game.mulle.user.Car.Parts` (live array) and `attach/detach` mutate it (`push`/`splice`); `scenes/album.js:148 Car.Medals = medals` hands the saved array to the car; `cardata.js addMedal` pushes into it.
* Lingo: `User.saveCar`: `setAt(saves, which, duplicate(toList(car)))` (deep copy) ; `loadCar`: `fromList(car, getAt(saves, which))` (re-adds parts one by one, medals array comes from the saved list but the list is only mutated through the car after `fromList` copies).
* Effect [INFERENCE]: paste car to page N, go back to the garage, move a part -> the stored page N car changes too (and is written to localStorage on the next save). Same for medals earned after loading a saved car (they get added to the album entry).
* Fix: copy on save (`[...parts]`, `[...medals]`, `{...cache}`) and copy on load.

### F4. WRONG - No overwrite confirmation, and first-free page rule missing in album "Save"
* JS: `scenes/album.js:114-122 pasteCar`, `:283 setPage(1)`.
* Lingo: `06.DXR / Dir / findFirstFree` + `startMovie` auto-select the first FREE slot (12 max, else slot 1); `ParentScript 19 ReplaceScript` shows "06b015v0" with sound 06d004v0 when the chosen slot is occupied (yes = `prepareEnterName`); `PasteCarBH.mouseUp`: `if slotOccupied then replaceAsk else prepareEnterName`.
* Difference: JS always starts on page 1 and a click on the paste frame overwrites an existing car with no question. The user's album is destroyed with one click.
* Fix: pre-select `firstFree`; add the replace dialog (members 06b015v0, yes/no rects `rect(469,433,524,464)` / `rect(530,432,585,463)`).

### F5. WRONG - Car name in the album: not saved after pasting, stale text carried to unrelated cars
* JS: `scenes/album.js:119` `Car.Name = this.carName.value()` only at paste time; `showSavedCar` (`:155-170`) never clears the input for an empty page; the input has no change handler.
* Lingo: `Dir.prepareEnterName`: `set the text of member "SavedCarName" to EMPTY`, `setName(car, EMPTY)`, `saveCar(user, chosenSlot)`; editing is live: `Dir.checkText` (called from `idle` when a key was pressed) + `saveIfNecessary` -> `changeCarName(user, chosenSlot, newName)` and, if the slot is the current car's slot, `setName(the car of the user, newName)`. Width limit: `if tempLastLoc > 180 then delete last char`.
* Difference: typing a name AFTER pasting (the original flow: paste -> name field becomes editable and empty) is lost; the name you saw on the previously selected page is copied onto the pasted car; no 180px limit; no rename of an already saved car.
* Fix: persist on `input`/blur into `savedCars[page].name` (+`Car.Name` when page == pasted slot), clear field when selecting an empty page.

### F6. WRONG - Medal 5 uses the wrong picture (diploma + album)
* JS: `scenes/diploma.js:90` and `scenes/album.js:213` use `getDirectorImage(DirResource, 20 + medal)`.
* Lingo: `08.DXR / ScrollBH.init`: `["00n004v0","00n005v0","00n006v0","00n007v0","00n010v0","00n009v0"]` (also `06.DXR / ShowSavedCarBH.clicked` case 1..6 -> same list; `05.DXR / MedalBH`).
* Atlas dirNums (diploma-sprites-0.json / album-sprites-0.json): 00n004v0=21, 005=22, 006=23, 007=24, **00n010v0=27**, 00n009v0=26, 00n008v0=25. JS gives medal 5 -> 25 (00n008v0 = unused/wrong). Medals 1-4,6 are right.
* Fix: map `{1:21,2:22,3:23,4:24,5:27,6:26}`.

### F7. MISSING - Speed medal (5) can never be earned; racing result handling absent
* JS: `objects/mapobjects/Racing.js:104-120` finish branch only prints and does `alert(finalTime)` (a blocking browser alert).
* Lingo: `CDDATA.CXT / ParentScript 526 - ObjectRacingScript` (lines ~124-135):
```
addCompletedMission(user, getAt(getSetWhenDone(child,#missions),1))   -- mission 8
set tempTime to 10 * counter / fps          -- tenths of a second
setCacheProp(car, #racing, tempTime)
if tempTime < 150 then ... addMedal(car, medalId)  -- medal 5, + Blink(05d006v0)
```
* Fix: award medal 5 when `finalTime < 15.0 s`, add mission 8, set cache `racing`, remove the `alert`. (Cross-area: AuditMapDest/AuditDriving.)

### F8. WRONG - Medal fanfare/blink missing or wrong sound
* Lingo `05.DXR / BehaviorScript 51 - MedalBH`: on `Blink(id)` plays chime `00e021v0`, blinks `medalList[id]` in the corner, then speaks `soundList = [05d008v0 (1 hill), 05d009v0 (2 far away), 05d007v0 (3 mud), none (4 show), 05d006v0 (5 race), 05d010v0 (6 bridge)]`.
* JS: medal 1 (`mapobjects/Hill.js:18-24`) `//TODO: Play sound`, silent; medal 2 (`FarAway.js:14`) plays **05d010v0** (that is the bridge-medal voice; should be 05d009v0); medal 3 (`objects/drivecar.js:500-504`) adds an unrelated sprite `DirResource,71` ("TODO: Add blink") and no sound; medal 6 (`WBridge.js:39`) 05d010v0 OK but no chime/blink; medal 4 (`scenes/carshow.js:100`) silent (correct: no voice) but no blink.
* Also medal 1 is awarded in the original by `CarDriving.ls:600-608` (steep slope `inclination > 2` with Strength > BigHill: `playSound #MedalMud` + `Blink 1`) AND by the Hill object; JS only does the Hill object.
* Fix: central `awardMedal(id)` = chime + blink + voice table above.

### F9. WRONG - Medals/name/cache are not tied to the car build (original wipes them on every part change)
* JS: `objects/buildcar.js:281-300 trash()` is the only place that clears `Medals`/`Name`; `attach()`/`detach()` (`:213-267`) never do; `trash` also forgets `CacheList`.
* Lingo: `03.DXR / PartsCommon.grabbedPart` (`fromWhere = #car`) and `letGoOfPart` (`where = #car`) both call `clearCar(the car of the user)`: `cacheList = [:]`, `name = newCarName (text of member "00t002v0")`, `medals = []`. So a medal belongs to the exact car that earned it; swapping any part throws medals away.
* Difference: in the port you can earn a medal, swap parts, and keep it (diploma shows all six); cache props (e.g. `#Exhibition`, `#Dog`) survive part swaps; but they are wiped on every yard->world trip (F10).
* Fix: call `Car.clearCar()` (medals=[], cache={}, name=default) from attach/detach.

### F10. WRONG - `Car.resetCache()` on every drive start; cache props are per-car in the original
* JS: `scenes/yard.js:123 this.game.mulle.user.Car.resetCache()` (when clicking the road).
* Lingo: cache is only cleared by `clearCar` (see F9) and `deleteCacheProp` (Figge dog->tank, `92.DXR/ParentScript 9`). It persists across trips and across sessions (`#cacheList` is in toList).
* Effects: `#Dog` must be delivered in the same trip; "no-display" road objects (`#TreeInRoad`, `#RoadThing1..6`, `#GotDogOnce`, `#RescuedMudCar`, ids 8-10, 19-24 in objects.hash.json) respawn on every trip so rewards are farmable; car show (`#Exhibition`, object 4 `IfFound #NoEnter`) can be re-entered every time.
* Fix: delete the reset; implement `IfFound #NoEnter` + `CheckFor Medals/Missions/UserStuff` in `objects/mapobject.js:250-266 doCheck()` (currently only `CheckFor.Cache` + `#NoDisplay`). `Object.ls init` handles Cache, medals, UserStuff, missions, parts.
* Related: `#ExtraTank` (Figge reward, value 20) is read in `05.DXR / CarDriving.fillErUp`: fuel = (100 + extra)% of FuelVolume. JS `objects/drivecar.js:144-145` uses `fuelMax * 0.8` and never reads the cache, so the Figge reward has no effect and the tank starts at 80% instead of full. (Cross-area: AuditDriving.)

### F11. MISSING - Whole mission system (phone calls in garage, mail in yard); MissionsDB loaded but never used
* JS: `load.js:7` loads `MissionsDB`; no reader anywhere. `scenes/yard.js:44-53,108` has a placeholder (`user.mail === 1` -> `alert('Mission')`, set only by a cheat button, `:212-219`). `garage.js:264` sets `missionIsComing = true` and nothing reads it.
* Lingo: `00.CXT / Missions` (`checkMissions`, `performMission`, `kickTelephone` (ring `03e001v0`, shake `TeleSmall`, show `03b002v0`, play `getSound`), `kickMail` (note image `getimage`, sound), `hangUp`/`finishMail` add to `givenMissions`), called from `03.DXR / dir.startMovie` (telephone) and `04.DXR / startmovie` (mail). Rule: `nrOfBuiltCars mod 2 = 0 and > 0 and missionIsComing = 1`, next mission = first id in MissionsDB not in `givenMissions`. Data: 8 missions (1,4,5,6 Telephone; 2,3,7,8 Mail) with sounds `50d001v0, 50d016..50d022v0` and images `50b001..50b004v0`. `User.addCompletedMission` (called by destinations/racing) also adds to `givenMissions`, so a mission already solved is never given.
* JS never calls `addCompletedMission` either (`CompletedMissions`/`givenMissions` always `[]`).
* Assets: `50dxxx` audio and `50b00x` images are NOT in `site/assets/*-audio.json` / sprites (only `03e001v0` ring is in garage-audio.json) [grep verified] - they need packing first.
* Fix: implement Missions as a service (garage: phone; yard: mailbox `04.DXR #mailBox/#addresNote`), persist `givenMissions`/`missionIsComing`.

### F12. WRONG - Save fields dropped on reload (`toJSON` omits them; `fromJSON` sets `undefined`)
* JS: `struct/savedata.js:200-212` omits `figgeIsComing`, `missionIsComing`, `toYardThroughDoor`, `gifts`, `Saves`; `:178-196` assigns `data.X` blindly -> `undefined`.
* Lingo: all in `User.toList`.
* Effect: after quit+reload the pending Figge visit (`figgeIsComing`, set `garage.js:263` when the car-count increments) is lost; `toYardThroughDoor` becomes `undefined`, so `yard.js:67` shows the "with car" layout; `gifts` can never be restored (gift package system is absent, `04.DXR/startmovie.checKPostal` + `noteBH` give postal parts to the yard). Old saves also lack `savedCars` (guarded only in LoadSaveCar). `NrOfBuiltCars` NaN guard in `garage.js:258` hints the same problem.
* Fix: add the fields to `toJSON`, defaults in `fromJSON` (`?? default`).

### F13. WRONG - Figge appears without the `#Visited92` condition and without available parts check
* JS: `scenes/garage.js:353` `NrOfBuiltCars % 3 === 0 && figgeIsComing` only.
* Lingo `03.DXR / dir.checkFigge`: `if getUserProp(user,#Visited92) <> #NoProp` (the player must have entered Figge Ferrum 92 once; `Destination.EnterInnerRadius` sets `Visited<DirResource>`) AND `count(getCurrentlyAvailable(#JunkMan)) > 0` AND `nrOfBuiltCars mod 3 = 0 and figgeIsComing = 1`; also suppressed when a telephone mission is playing (`EnterShopEvent`).
* The port never records `Visited<dir>` (OwnStuff only used for `'#FerryTicket'`, `solhem.js:29,94`); original `ownStuff` is a PROPERTY LIST (`getUserProp` returns `#NoProp`), the port uses an array of strings, so `UserStuff` checks (`objects 2,3`) work only for the ferry ticket.
* Fix: `Destination` entry -> `user.addStuff('#Visited'+dir)`; gate Figge on it.
# Deep audit: boot / menu / intro / album / diploma / quit / save / shared UI

### F14. WRONG - Last visited junk pile is not tracked
* JS: `myLastPile` persisted but never read/written (`junk.js:270 this.setPile(1)`, `garage.js:155 Junk.Pile1[...]`, `album.js:139`).
* Lingo: `02.DXR / PileBH` sets `myLastPile` on every left/right; `03.DXR / BehaviorScript 5` enters junk at marker `"j"&myLastPile`; `03.DXR / DragPartBH` drops parts dragged to the junk door into `pile<myLastPile>` and, if full, says `#fullPile` (03d033v0) and keeps the part on the floor; `UNLOAD.DXR` and `08.DXR / GoBackBH` return to `"j"&myLastPile` of movie 02.
* Fix: persist `myLastPile`; start the junk scene on it.
## Top findings
1. **F01** In the menu, one click on a name logs in. The original needs a double-click (a single click only fills the name field).
2. **F02** Subtitles never appear for voices played through `mulle.playAudio`: album, toolbox, medals, driving and yard voices. The text exists in `all.json`, but only `actor.talk()` shows subtitles.
3. **F03/F04** Diploma: medals are stretched to 60×60 and sit 15 px too high, and so do the captions. The car is centred on its bounds and scaled, instead of drawn unscaled at the fixed point (285,478).
4. **F05** The album paste thumbnail is drawn at (0,400) instead of (42,416).
5. **F06** Farewell: the picture and credits sit 50–60 px too high, and one click skips all credits.
6. **F07** The album disk button has no hover voice (06d007v0 / 07d005v0 after 15 frames).
7. **F08–F15** Smaller issues: missing transition images, toolbox timing, cursors, hit rectangles, file browser position, page-turn sound.

### F15. WRONG - Toolbox only exists in garage and world; Diploma/Quit unreachable from yard and junk; world Diploma loses position
* JS: `MulleToolbox` only in `scenes/garage.js:362` and `scenes/world.js:281`.
* Lingo: the shared toolbox (`00.CXT / ToolBoxBH, FDialogBH`) is in 02, 03, 04 and 05: frames `go(1,"08")` / `go(1,"12")` in `02.DXR BS 6/9`, `04.DXR BS 6/32`, `03.DXR BS 15/18` (movie scores not decompiled: that the 02/04 toolbox exists is [UNVERIFIED], but those jump scripts exist only for it).
* World -> Diploma -> back: `05.DXR / Dir.prepareToLeave("08")` stores `drivingInfo=[map,direction,coordinate,fuel,keySteer]` and restores on re-entry. JS `world.js:320` just starts the diploma; `lastSession` is only saved on destination entry (`mapobject.js:202`), so on return the car is back at the start position with a fresh tank. 
* Return target: Lingo `GoBackBH`: `go(1, returnTo)` with `returnTo = WhereFrom` captured at diploma start (junk: `"j"&myLastPile`). JS `diploma.js:5-7,142` passes `this.key` - correct for garage/world, no yard/junk.
* Fix: call `saveSession()` before diploma/quit from world; add toolbox to yard/junk.
---

### F16. MINOR/WRONG - Trash button differs from original
* JS: `buildcar.js:281-300` + `garage.js:394-396`: all non-chassis parts to `Pile1`; car becomes `[1]`; no speech.
* Lingo `FDialogBH.mouseUp` case 1: `trash(car)` (random piles, un-morphs masters) THEN re-adds start parts depending on progress: `nrOfBuiltCars=0 -> [82,133,152]`, `=1 -> [82,152]`, `=2 -> [82]`, else none, removing them from junk; then Mulle says `AfterTrash3/2/1/0` = `03d028v0 / 03d029v0 / 03d030v0 / 03d031v0`.
* Fix: mirror the table and the speech.
### F01 · WRONG · Menu: single click on a name logs in
- **JS:** `source/src/scenes/menu.js:238`, in `releaseName`: a click without moving runs `this.nameInput.text(name)` then `this.login()`.
- **Lingo:** `10.DXR/.../BehaviorScript 63 - ScrollFieldBH.ls` `mouseUp`: `if the doubleClick then ... resultsFromScroller(gDir, #ChoseLine, ...) else ... set the text of member ... EnterField to getAt(textList, tempLine)`.
  - Login only happens on a double click, on Enter (`66 ScrollEnterDeleteBH.keyDown` → `tryToLeave`), or on clicking Mulle (`78 ClickMulle` → `tryToLeave`).
- **Player sees:** one click on a name skips straight into the intro. The original fills the field and waits.
- **Fix:** a single release on a name only fills the field. Log in only when a second release lands on the same name within the double-click interval (about 500 ms). Enter and clicking Mulle stay as they are.

### F17. MINOR - Car counting happens on garage->yard, not on drive start
* JS: `garage.js:256-265` increments `NrOfBuiltCars` when the car door is used and parts changed vs. the garage-entry snapshot.
* Lingo: `04.DXR / carClickBH.checkNrofBuiltCars` increments when you click the car in the yard and `enterParts` (parts at the last drive) differs; also `enterParts` persists within the session on the Car object.
* Effect: walking the car into the yard and back counts as a built car (earlier Figge/mission triggers).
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

### F18. WRONG - Start menu behaviour differences (`menu.js` vs `10.DXR`)
1. **No trash can / user delete** (`menu.js:16-19,41` the button is a no-op `toilet()`; the only delete is `index.html` "wipe save", which erases everything). Lingo: `TrashBH` (dragging a name onto it, sounds `11e001v0` on hover, `11e002v0` on drop, Mulle warns `11d007v0`) -> `ScrollFieldBH.deleteLine` -> `Dir.resultsFromScroller #DeletedLine` -> `Users.deleteUser` (erases the member).
2. **No 6-user cap**: Lingo `Users.maximumUsers = 6`; `ScrollFieldBH.AddLine` refuses when `nrOfLines = 6` and Mulle says `11d008v0` ("list full"); `login` returns `#error` -> alert. JS: unlimited; the list (`menu.js:83-107`, Text at y=60+25n) overflows the screen after ~14 names, no scrolling, unsorted (Lingo `sort(textList)`).
3. **Name-entry rules** (`10.DXR / Dir.tryToLeave`): trims leading/trailing spaces, strips RETURN, ignores empty names, width limit `charPosToLoc > maxWidth-20`, matching is case-insensitive (`offset`, `=`). JS (`menu.js:54-77`): no trim, no empty check (an empty/space name creates a blank profile), no length limit, case-sensitive (`Mulle`/`mulle` = 2 users), `__proto__/constructor` as name would hit Object properties.
4. **Click on a name**: Lingo single click copies it into the entry field, double click (`the doubleClick`) logs in, Enter with an existing name logs in (`ScrollFieldBH.mouseUp`). JS single click logs in immediately.
5. **Intro after login**: Lingo `go("IntroStart")` plays the Mulle/bicycle intro (cues `Mulle`, `Cykla`, sounds `10e005v0`/`10e006v0` are in menu-audio.json but never played by JS), waits for a click (`MovieScript 76`: `if OKToEnd then sound stop 1..3 ; go(1,"03")`), then loads the garage with transition image `03b007v0` (`00.CXT MovieScript 59`: `fromMovie = "10" -> 03b007v0`). JS jumps straight to the garage with `00b011v0` (the 04->03 door image) at `menu.js:71,100`.
6. **Idle chatter**: `MulleLogBH.randomMove` plays `11d002..11d006v0` randomly while waiting; JS only plays `10e001v0`, `10e002v0`, `11d001v0` (`menu.js:109-123`); the `11d002-008`, `11e001/2`, `10e005/6` samples are packed but unused.
7. **Garage greeting for a new car**: `03.DXR / dir.startMovie`: `justStarted and parts = [1,82,133,152] -> #yourTurn (03d028v0)`, else `random(6)=1 -> #InspireYou (03d052..56v0)`; JS garage has neither (grep: no `03d028/03d052`).
### F03 · WRONG · Diploma medal icons are stretched and too high
- **JS:** `diploma.js:51` puts the icon at `(x, 654)` with anchor 0.5; `:53` sets `icon.width = icon.height = 60`; `:55` puts the caption at `(x, 694)`.
- **Lingo:** `08.DXR/.../BehaviorScript 7 - ScrollBH.ls`:
  - `init`: `medalsStartV = 200 - locV(sprite 63)`. Score: `08_DXR.json` ch64 = member 21 at (66,459), so the value is −259.
  - `show`: medal `locV = tempV - medalsStartV`, caption `locV = ... + 40`, caption `locH = medal locH - 43`.
  - At the first scroll position `tempV = 240 + 170 = 410`, so the medal centre is at y = 669 and the caption top at y = 709.
  - Members are not resized. 00n004v0 is 51×50 game px with its registration point at the centre.
- **Player sees:** medals 20% too big and squashed; medals and captions 15 px too high.
- **Fix:** drop line 53. Put the icon at y = 669 (registration point = centre, so anchor 0.5 still works) and the caption top at y = 709. x stays `70 + 90*(id-1)`.

### F19. MISSING - Boot flow: no LBSTART logo, no quit sequence
* Lingo `LBSTART.DXR`: logo jingle (sound member `LBVINJ`, 11.27 s, packed in `site/assets/lbstart-audio.json`, state never registered; `menu.js:17` has the call commented out), click -> `go("Leave")` -> movie 10.
* Quit: toolbox "quit" -> `go(1,"12")` -> `12.DXR`: plays `12e002v0` (goodbye), `BehaviorScript 2`: `killall()` (= `MulleGlobals.kill` -> `save`) `quit()`. JS `garage.js:405` / `world.js:317` go to `'menu'` (user stays logged in); acceptable adaptation but the farewell/credits are missing.
### F04 · WRONG · Diploma car is bounds-centred and scaled
- **JS:** `diploma.js:39-46` creates `new MulleBuildCar(game, 0, 0)`, scales it to fit 508×336 and centres its bounds on (293,444).
- **Lingo:** in ScrollBH `init`, `carStartV = 240 - locV(sprite 11)` and `carStartH = locH(sprite 11)`. Score ch12 is member 239 at (285,308), so carStartV = −68.
  - `show` calls `drawCar(VOID, point(carStartH, tempV - carStartV))`, which puts the car origin at (285,478) at the first scroll position. DrawCar (`00.CXT BehaviorScript 49`) does not scale here.
- **Player sees:** the car sits about 40–50 px higher, its horizontal position shifts with its shape, and big cars shrink.
- **Fix:** `new MulleBuildCar(this.game, 285, 478, null, true)` in sheet coordinates, with no scaling and no bounds centring.

### F20. MISSING (stub) - Diploma printing
* JS: `scenes/diploma.js:40` print button = `console.log('print')`.
* Lingo `08.DXR / PrintBH.print`: PrintOMatic page with title, user name, `08t007v0` text, car name, car picture (frame 50,272 490x530), borders, up to six medals at `medalLeft 50 + 80*(n-1)`, `medalTop 620`. Fix idea: render the scroll_layer to a canvas and `window.print()`.
### F05 · WRONG · Album paste thumbnail position
- **JS:** `album.js:108` creates `new MulleBuildCar(game, 0, 400, ...)` and halves its width and height.
- **Lingo:** `06.DXR/.../ParentScript 4 - IntroScript.ls`: `sendSprite(SP, #drawCar, VOID, getAt(path, counter) + point(-25, 15), VOID, 0.5)` with path point (67,401), so the origin is (42,416) at 0.5 scale.
- **Player sees:** the small car is 42 px further left and 16 px higher, and half of the chassis (registration point x = 168) is off-screen.
- **Fix:** `new MulleBuildCar(this.game, 42, 416, null, true, false)` with `scale.set(0.5)`.

### F21. MINOR - Diploma layout/text
* `diploma.js:64` reads `strings['08.DXR'][69]` but `assets/diploma-strings.json` (both site and site_original) only has keys 81-86 -> the "for car" line (Lingo `member "08t007v0"`) renders empty. Add key 69 (translated 08t007v0).
* Medals are packed left in acquisition order (`diploma.js:87-107`); Lingo fixes slot `n` at `tempStartH 70 + 90*(n-1)` (medal id = slot) with label at `locH-43` (`ScrollBH.init`).
* Scroll amount: Lingo 3 steps of `(812-300)/3 = 170` px (`ScrollBH`), JS 3 steps of 200 px (`diploma.js:112-129`).
* Default car name: Lingo `Car.new/clearCar` uses text of member `00t002v0`, diploma shows `" "` only when empty; JS default `Name = ''` (`cardata.js:19`) so an untouched car shows nothing.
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

### F22. WRONG - Album import/export
* JS `scenes/album.js:200-205, 247`: Export = `console.warn('Export car not implemented')`. Import (`LoadSaveCar.importCar`, `MulleFileBrowser.js`) accepts any parts list with NO ownership validation and no cache list.
* Lingo `06.DXR / FileStuff.checkCar` + `13.DXR / MovieScript 3 loadCar`: every part must satisfy `findPart(user, partId)` (junk, car or gift) else sound `07d002v0` and the file is marked `?name`; ctrl+shift+F cheat lifts it. Save flow writes `string(toList(car))` incl. cacheList to `<name>.car`.
* `MulleFileBrowser.js:22-30`: clicking OK without a chosen file calls `reader.readAsText(undefined)` (TypeError); scroll buttons are `console.log` stubs (`:68-74`).
* Also on loading a saved car the JS keeps the OLD `CacheList` (original `Car.fromList` replaces `cacheList`, `name`, `medals`); album entries store no cacheList (`LoadSaveCar.js:35`).
### F07 · MISSING · Album disk-button hover voice
- **JS:** `album.js:351` (export) and `:371` (import) have no hover handling.
- **Lingo:** `06.DXR/.../BehaviorScript 31 - LoadSaveCarBH.ls`: `mouseEnter` sets `rolling`. In `exitFrame`, when `rolling = 15` it runs `stopAllEffects` and plays 06d007v0 (save) or 07d005v0 (load). `mouseLeave` runs `stop(gSound, sndId)`.
- **Fix:** start a 1250 ms (15 frames) hover timer. When it fires, `sound.stopAll()` and play the voice; stop the voice when the pointer leaves.

### F23. MINOR - Misc save/boot
* `scenes/base.js:34-46`: any scene started via URL hash without a logged-in user silently logs in as the FIRST profile in `UsersDB` (`Object.keys(...)[0]`), and crashes if there is none. `load.js:97` honours `window.location.hash` after loading.
* `scenes/album.js:288 shutdown: this.cutscene = 83` has no effect (sets a property, not `mulle.activeCutscene`). Lingo returns album->garage with `00b020v0` (fromMovie `"06"`, none for load `"07"`).
* `struct/savedata.js:95-100` `OwnStuff` array vs prop list (see F13).
* Saving happens only in scene shutdown/transition handlers; medals earned in the world are only persisted by the next `save()` (yard shutdown etc.), original saves on login, album save-mode exit and `killall`.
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

---------------------------------------------------------------------------------------------------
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

## 2. Who awards which medal (original) vs port
### F10 · MINOR · Album page-turn sound 06e003v0
- **JS:** `album.js:79` skips it on open, and nothing plays it on leaving.
- **Lingo:** in `ShowSavedCarBH.clicked`, `if SaveNr <> the chosenSlot` (chosenSlot is VOID at start), so the sound plays on open too. `Dir.kill` runs `play(gSound, "06e003v0", #EFFECT)` on leaving.
- **Fix:** play it on open and on close.

| id | Lingo picture | Meaning (Dutch text) | Original trigger | Port |
|----|---------------|---------------------|------------------|------|
| 1 | 00n004v0 | Helling-medaille | `CarDriving` steep slope (`inclination > 2`, Strength > BigHill) AND Hill object (#BigHill, `ObjectHillScript`) | Hill object only; silent |
| 2 | 00n005v0 | Lange-afstands | FarAway object (outer radius) `ObjectFarAwayScript`, then object hides (`IfFound #NoDisplay`, `CheckFor Medals [2]`) | awarded, wrong voice (05d010v0), object never hides |
| 3 | 00n006v0 | Modder-chauffeur | `CarDriving` entering mud (terrain 2) with grip >= MudGrip | awarded (`drivecar.js:500`), no voice/blink |
| 4 | 00n007v0 | Meest-blitse kar | Car show `94.DXR/Dir.init`: FunnyFactor > 8 | awarded (`carshow.js:100`); `#Exhibition` cache + mission 2 not set, can re-enter |
| 5 | 00n010v0 | Snelheidsmedaille | Racing: time < 15.0 s | NEVER (F7) |
| 6 | 00n009v0 | Lichtste auto | Weak bridge crossed (`ObjectWBridgeScript`) | awarded (`WBridge.js:37-40`) |
### F11 · MINOR · Replace dialog darkens the screen
- **JS:** `album.js:134` `cover.beginFill(0, 0.2)`.
- **Lingo:** `ParentScript 19 - ReplaceScript.ls` only sets 06b015v0 at (528,437) and the two rectangles; there is no cover.
- **Fix:** keep the input blocker but make it transparent (alpha 0).

Diploma rule (08): shows `getMedal(car, n)` for n = 1..6 + user name (`getUserId`), car name, car picture (drawn from `car`); print option.
### F12 · MINOR · Album page-tab hit areas
- **JS:** `album.js:62` uses a 40×40 box from the tab's top-left.
- **Lingo:** `ShowSavedCarBH.beginSprite` uses the sprite rect extended by 12 px on every side.
- **Fix:** rectangle `(x-12, y-12, w+24, h+24)` from the tab frame.

---------------------------------------------------------------------------------------------------
### F13 · MINOR · Menu and file-browser cursor
- **JS:** `menu.js:97,177,188` and `MulleFileBrowser.js:34` set `useHandCursor = true`, which shows the browser's hand pointer.
- **Lingo:** the frame script for frames 3–4 is member 24, which runs `sendSprite(115, #C_Standard)` on every frame.
- **Fix:** remove `useHandCursor` there.

## 3. Checked and found CORRECT / equivalent
### F14 · MINOR · Menu trash hover area
- **JS:** `menu.js:201` always uses the open-lid rectangle 489–611 × 301–452.
- **Lingo:** `TrashBH` reacts to `mouseEnter` on the current member. The closed member 169 has registration point (61,23) at (550,375), giving 489–588 × 352–452. The lid opens (member 170) only after entering.
- **Fix:** open the lid on the closed rectangle; keep it open while inside the open rectangle.

* New-user defaults: car `[1,82,133,152]`, `Medals/Name/Cache` empty, `gifts []`, `NrOfBuiltCars 0`, `myLastPile 1`, `toYardThroughDoor true`, shopFloor/yard empty, and the six initial piles in `savedata.js:25-61` match `InitialJunkDB` (CDDATA.cst text) number for number.
* `Car` persisted fields (Parts, Name, Medals, CacheList) match `Car.toList`; junk piles persist with positions; `NrOfBuiltCars`, `CompletedMissions`, `givenMissions`, `OwnStuff`, `myLastPile`, `savedCars` are written.
* Figge cadence `NrOfBuiltCars % 3 === 0 && figgeIsComing` and the 3-parts-to-yard gift (`LeaveStuff`) match `FiggeShopBH.leaveStuff` (modulo F13 gate).
* Album: 12 slots; slot sprites `page+48` (empty) / `page+60` (occupied) / `page+72` (selected) verified against atlas dirNums (e.g. dirNum 80='08', 69='09'); load mode is read-only for the name field; fetch button only on occupied pages; one paste per visit; album returns to the garage (`GoBackBH`/`BehaviorScript 5: go(1,"03")`).
* Medal image mapping for ids 1-4 and 6; Dutch medal captions (keys 81-86 = 08t001..08t006v0 order) correct.
* Diploma returns to the calling scene (garage, world) via `previousState`; shows user name, car name and a locked car; Lingo `Dir.new` also uses `getUserId`/`getName`.
* Login of an existing name loads that profile and goes to the garage; Mulle intro voice sequence `10e001v0 -> 10e002v0 + 11d001v0` with the head/mouth animation is present.
* Medal 6 awarding rule and voice (05d010v0) correct; medal 4 rule (funny > 8) correct; hill-object medal rule correct.
### F15 · MINOR · File browser
- **JS:** `MulleFileBrowser.js:10` places it at (320,240), shows the full file name, and marks a file with "?" only after a failed open.
- **Lingo:** `06 Dir.openWindow` centres a 336×278 window at (300,220). `FileStuff.checkFolder` strips ".car" and prefixes "?" to cars whose parts you don't own.
- **Fix:** place it at (300,220) and show names without ".car". After picking files, pre-check them with `canImportParts` and add the "?" prefix.

## 4. Stubs / TODO / console.warn in this area
### Unproven differences `[UNVERIFIED]`
- **U1 · Intro end:** the frame script for frame 89 (sunset) is BehaviorScript 10 (`go(the frame)`). The only exit found is the movie `mouseUp` (`MovieScript 76`). JS enters the garage 800 ms after 10e006v0 ends (`menu.js:286`). Frames 90–106 (garage with Mulle and the toolbox sliding out) look unreachable.
- **U2 · Logo skip:** LBSTART `go("Leave")` on mouseUp is probably on member 97 at frames 70–71. JS skips on any click after 300 ms (`titles.js:93`).
- **U3 · Click sound:** "SndMouseClick" plays on album back, diploma buttons and the file dialog in the original. JS has no click sound there, but the member isn't exported, so its existence can't be confirmed.
- **U4 · Paste target:** the album's large photo area (`#InsertCar`, ch69 member 29 at (62,45), 476×350) is probably also a paste/load click target. JS only uses the thumbnail.
- **U5 · Diploma text:** the "to" text is the JS fallback 'voor de auto'; the Dutch member text isn't exported.
- **Cross-slice:** junk pile switching through UNLOAD should show 02b024v0 / 02b023v0 (rule "UL"/"UR"); no JS code uses them.

* `scenes/menu.js:16-19` `toilet()` empty (commented `lbstart`).
* `scenes/diploma.js:40` print -> `console.log`.
* `scenes/album.js:247` `console.warn('Export car not implemented')`.
* `objects/MulleFileBrowser.js:68-74` `scrollUp/scrollDown` are `console.log`.
* `objects/mapobjects/Hill.js:23` `//TODO: Play sound`; `objects/drivecar.js:502` `//TODO: Add blink`; `WBridge.js:25` `// TODO: Check and add cutscene`.
* `scenes/yard.js:44-53,212-219` mail placeholder (`alert('Mission')`) and cheat button.
* `objects/junkpile.js` is dead code (old pile object, never instantiated; `Junk` is plain JSON).
* `states` has no `plugin`/`treecar`/`luddelabb`/`ocean`/`lbstart` (see `game.js:47-95`; `scenes` map lists them, `mapobject.js:210-215` alerts `unhandled scene`).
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