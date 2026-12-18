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

### F14. WRONG - Last visited junk pile is not tracked
* JS: `myLastPile` persisted but never read/written (`junk.js:270 this.setPile(1)`, `garage.js:155 Junk.Pile1[...]`, `album.js:139`).
* Lingo: `02.DXR / PileBH` sets `myLastPile` on every left/right; `03.DXR / BehaviorScript 5` enters junk at marker `"j"&myLastPile`; `03.DXR / DragPartBH` drops parts dragged to the junk door into `pile<myLastPile>` and, if full, says `#fullPile` (03d033v0) and keeps the part on the floor; `UNLOAD.DXR` and `08.DXR / GoBackBH` return to `"j"&myLastPile` of movie 02.
* Fix: persist `myLastPile`; start the junk scene on it.

### F15. WRONG - Toolbox only exists in garage and world; Diploma/Quit unreachable from yard and junk; world Diploma loses position
* JS: `MulleToolbox` only in `scenes/garage.js:362` and `scenes/world.js:281`.
* Lingo: the shared toolbox (`00.CXT / ToolBoxBH, FDialogBH`) is in 02, 03, 04 and 05: frames `go(1,"08")` / `go(1,"12")` in `02.DXR BS 6/9`, `04.DXR BS 6/32`, `03.DXR BS 15/18` (movie scores not decompiled: that the 02/04 toolbox exists is [UNVERIFIED], but those jump scripts exist only for it).
* World -> Diploma -> back: `05.DXR / Dir.prepareToLeave("08")` stores `drivingInfo=[map,direction,coordinate,fuel,keySteer]` and restores on re-entry. JS `world.js:320` just starts the diploma; `lastSession` is only saved on destination entry (`mapobject.js:202`), so on return the car is back at the start position with a fresh tank. 
* Return target: Lingo `GoBackBH`: `go(1, returnTo)` with `returnTo = WhereFrom` captured at diploma start (junk: `"j"&myLastPile`). JS `diploma.js:5-7,142` passes `this.key` - correct for garage/world, no yard/junk.
* Fix: call `saveSession()` before diploma/quit from world; add toolbox to yard/junk.

### F16. MINOR/WRONG - Trash button differs from original
* JS: `buildcar.js:281-300` + `garage.js:394-396`: all non-chassis parts to `Pile1`; car becomes `[1]`; no speech.
* Lingo `FDialogBH.mouseUp` case 1: `trash(car)` (random piles, un-morphs masters) THEN re-adds start parts depending on progress: `nrOfBuiltCars=0 -> [82,133,152]`, `=1 -> [82,152]`, `=2 -> [82]`, else none, removing them from junk; then Mulle says `AfterTrash3/2/1/0` = `03d028v0 / 03d029v0 / 03d030v0 / 03d031v0`.
* Fix: mirror the table and the speech.

### F17. MINOR - Car counting happens on garage->yard, not on drive start
* JS: `garage.js:256-265` increments `NrOfBuiltCars` when the car door is used and parts changed vs. the garage-entry snapshot.
* Lingo: `04.DXR / carClickBH.checkNrofBuiltCars` increments when you click the car in the yard and `enterParts` (parts at the last drive) differs; also `enterParts` persists within the session on the Car object.
* Effect: walking the car into the yard and back counts as a built car (earlier Figge/mission triggers).

### F18. WRONG - Start menu behaviour differences (`menu.js` vs `10.DXR`)
1. **No trash can / user delete** (`menu.js:16-19,41` the button is a no-op `toilet()`; the only delete is `index.html` "wipe save", which erases everything). Lingo: `TrashBH` (dragging a name onto it, sounds `11e001v0` on hover, `11e002v0` on drop, Mulle warns `11d007v0`) -> `ScrollFieldBH.deleteLine` -> `Dir.resultsFromScroller #DeletedLine` -> `Users.deleteUser` (erases the member).
2. **No 6-user cap**: Lingo `Users.maximumUsers = 6`; `ScrollFieldBH.AddLine` refuses when `nrOfLines = 6` and Mulle says `11d008v0` ("list full"); `login` returns `#error` -> alert. JS: unlimited; the list (`menu.js:83-107`, Text at y=60+25n) overflows the screen after ~14 names, no scrolling, unsorted (Lingo `sort(textList)`).
3. **Name-entry rules** (`10.DXR / Dir.tryToLeave`): trims leading/trailing spaces, strips RETURN, ignores empty names, width limit `charPosToLoc > maxWidth-20`, matching is case-insensitive (`offset`, `=`). JS (`menu.js:54-77`): no trim, no empty check (an empty/space name creates a blank profile), no length limit, case-sensitive (`Mulle`/`mulle` = 2 users), `__proto__/constructor` as name would hit Object properties.
4. **Click on a name**: Lingo single click copies it into the entry field, double click (`the doubleClick`) logs in, Enter with an existing name logs in (`ScrollFieldBH.mouseUp`). JS single click logs in immediately.
5. **Intro after login**: Lingo `go("IntroStart")` plays the Mulle/bicycle intro (cues `Mulle`, `Cykla`, sounds `10e005v0`/`10e006v0` are in menu-audio.json but never played by JS), waits for a click (`MovieScript 76`: `if OKToEnd then sound stop 1..3 ; go(1,"03")`), then loads the garage with transition image `03b007v0` (`00.CXT MovieScript 59`: `fromMovie = "10" -> 03b007v0`). JS jumps straight to the garage with `00b011v0` (the 04->03 door image) at `menu.js:71,100`.
6. **Idle chatter**: `MulleLogBH.randomMove` plays `11d002..11d006v0` randomly while waiting; JS only plays `10e001v0`, `10e002v0`, `11d001v0` (`menu.js:109-123`); the `11d002-008`, `11e001/2`, `10e005/6` samples are packed but unused.
7. **Garage greeting for a new car**: `03.DXR / dir.startMovie`: `justStarted and parts = [1,82,133,152] -> #yourTurn (03d028v0)`, else `random(6)=1 -> #InspireYou (03d052..56v0)`; JS garage has neither (grep: no `03d028/03d052`).

### F19. MISSING - Boot flow: no LBSTART logo, no quit sequence
* Lingo `LBSTART.DXR`: logo jingle (sound member `LBVINJ`, 11.27 s, packed in `site/assets/lbstart-audio.json`, state never registered; `menu.js:17` has the call commented out), click -> `go("Leave")` -> movie 10.
* Quit: toolbox "quit" -> `go(1,"12")` -> `12.DXR`: plays `12e002v0` (goodbye), `BehaviorScript 2`: `killall()` (= `MulleGlobals.kill` -> `save`) `quit()`. JS `garage.js:405` / `world.js:317` go to `'menu'` (user stays logged in); acceptable adaptation but the farewell/credits are missing.

### F20. MISSING (stub) - Diploma printing
* JS: `scenes/diploma.js:40` print button = `console.log('print')`.
* Lingo `08.DXR / PrintBH.print`: PrintOMatic page with title, user name, `08t007v0` text, car name, car picture (frame 50,272 490x530), borders, up to six medals at `medalLeft 50 + 80*(n-1)`, `medalTop 620`. Fix idea: render the scroll_layer to a canvas and `window.print()`.

### F21. MINOR - Diploma layout/text
* `diploma.js:64` reads `strings['08.DXR'][69]` but `assets/diploma-strings.json` (both site and site_original) only has keys 81-86 -> the "for car" line (Lingo `member "08t007v0"`) renders empty. Add key 69 (translated 08t007v0).
* Medals are packed left in acquisition order (`diploma.js:87-107`); Lingo fixes slot `n` at `tempStartH 70 + 90*(n-1)` (medal id = slot) with label at `locH-43` (`ScrollBH.init`).
* Scroll amount: Lingo 3 steps of `(812-300)/3 = 170` px (`ScrollBH`), JS 3 steps of 200 px (`diploma.js:112-129`).
* Default car name: Lingo `Car.new/clearCar` uses text of member `00t002v0`, diploma shows `" "` only when empty; JS default `Name = ''` (`cardata.js:19`) so an untouched car shows nothing.

### F22. WRONG - Album import/export
* JS `scenes/album.js:200-205, 247`: Export = `console.warn('Export car not implemented')`. Import (`LoadSaveCar.importCar`, `MulleFileBrowser.js`) accepts any parts list with NO ownership validation and no cache list.
* Lingo `06.DXR / FileStuff.checkCar` + `13.DXR / MovieScript 3 loadCar`: every part must satisfy `findPart(user, partId)` (junk, car or gift) else sound `07d002v0` and the file is marked `?name`; ctrl+shift+F cheat lifts it. Save flow writes `string(toList(car))` incl. cacheList to `<name>.car`.
* `MulleFileBrowser.js:22-30`: clicking OK without a chosen file calls `reader.readAsText(undefined)` (TypeError); scroll buttons are `console.log` stubs (`:68-74`).
* Also on loading a saved car the JS keeps the OLD `CacheList` (original `Car.fromList` replaces `cacheList`, `name`, `medals`); album entries store no cacheList (`LoadSaveCar.js:35`).

### F23. MINOR - Misc save/boot
* `scenes/base.js:34-46`: any scene started via URL hash without a logged-in user silently logs in as the FIRST profile in `UsersDB` (`Object.keys(...)[0]`), and crashes if there is none. `load.js:97` honours `window.location.hash` after loading.
* `scenes/album.js:288 shutdown: this.cutscene = 83` has no effect (sets a property, not `mulle.activeCutscene`). Lingo returns album->garage with `00b020v0` (fromMovie `"06"`, none for load `"07"`).
* `struct/savedata.js:95-100` `OwnStuff` array vs prop list (see F13).
* Saving happens only in scene shutdown/transition handlers; medals earned in the world are only persisted by the next `save()` (yard shutdown etc.), original saves on login, album save-mode exit and `killall`.

---------------------------------------------------------------------------------------------------

## 2. Who awards which medal (original) vs port

| id | Lingo picture | Meaning (Dutch text) | Original trigger | Port |
|----|---------------|---------------------|------------------|------|
| 1 | 00n004v0 | Helling-medaille | `CarDriving` steep slope (`inclination > 2`, Strength > BigHill) AND Hill object (#BigHill, `ObjectHillScript`) | Hill object only; silent |
| 2 | 00n005v0 | Lange-afstands | FarAway object (outer radius) `ObjectFarAwayScript`, then object hides (`IfFound #NoDisplay`, `CheckFor Medals [2]`) | awarded, wrong voice (05d010v0), object never hides |
| 3 | 00n006v0 | Modder-chauffeur | `CarDriving` entering mud (terrain 2) with grip >= MudGrip | awarded (`drivecar.js:500`), no voice/blink |
| 4 | 00n007v0 | Meest-blitse kar | Car show `94.DXR/Dir.init`: FunnyFactor > 8 | awarded (`carshow.js:100`); `#Exhibition` cache + mission 2 not set, can re-enter |
| 5 | 00n010v0 | Snelheidsmedaille | Racing: time < 15.0 s | NEVER (F7) |
| 6 | 00n009v0 | Lichtste auto | Weak bridge crossed (`ObjectWBridgeScript`) | awarded (`WBridge.js:37-40`) |

Diploma rule (08): shows `getMedal(car, n)` for n = 1..6 + user name (`getUserId`), car name, car picture (drawn from `car`); print option.

---------------------------------------------------------------------------------------------------

## 3. Checked and found CORRECT / equivalent

* New-user defaults: car `[1,82,133,152]`, `Medals/Name/Cache` empty, `gifts []`, `NrOfBuiltCars 0`, `myLastPile 1`, `toYardThroughDoor true`, shopFloor/yard empty, and the six initial piles in `savedata.js:25-61` match `InitialJunkDB` (CDDATA.cst text) number for number.
* `Car` persisted fields (Parts, Name, Medals, CacheList) match `Car.toList`; junk piles persist with positions; `NrOfBuiltCars`, `CompletedMissions`, `givenMissions`, `OwnStuff`, `myLastPile`, `savedCars` are written.
* Figge cadence `NrOfBuiltCars % 3 === 0 && figgeIsComing` and the 3-parts-to-yard gift (`LeaveStuff`) match `FiggeShopBH.leaveStuff` (modulo F13 gate).
* Album: 12 slots; slot sprites `page+48` (empty) / `page+60` (occupied) / `page+72` (selected) verified against atlas dirNums (e.g. dirNum 80='08', 69='09'); load mode is read-only for the name field; fetch button only on occupied pages; one paste per visit; album returns to the garage (`GoBackBH`/`BehaviorScript 5: go(1,"03")`).
* Medal image mapping for ids 1-4 and 6; Dutch medal captions (keys 81-86 = 08t001..08t006v0 order) correct.
* Diploma returns to the calling scene (garage, world) via `previousState`; shows user name, car name and a locked car; Lingo `Dir.new` also uses `getUserId`/`getName`.
* Login of an existing name loads that profile and goes to the garage; Mulle intro voice sequence `10e001v0 -> 10e002v0 + 11d001v0` with the head/mouth animation is present.
* Medal 6 awarding rule and voice (05d010v0) correct; medal 4 rule (funny > 8) correct; hill-object medal rule correct.

## 4. Stubs / TODO / console.warn in this area

* `scenes/menu.js:16-19` `toilet()` empty (commented `lbstart`).
* `scenes/diploma.js:40` print -> `console.log`.
* `scenes/album.js:247` `console.warn('Export car not implemented')`.
* `objects/MulleFileBrowser.js:68-74` `scrollUp/scrollDown` are `console.log`.
* `objects/mapobjects/Hill.js:23` `//TODO: Play sound`; `objects/drivecar.js:502` `//TODO: Add blink`; `WBridge.js:25` `// TODO: Check and add cutscene`.
* `scenes/yard.js:44-53,212-219` mail placeholder (`alert('Mission')`) and cheat button.
* `objects/junkpile.js` is dead code (old pile object, never instantiated; `Junk` is plain JSON).
* `states` has no `plugin`/`treecar`/`luddelabb`/`ocean`/`lbstart` (see `game.js:47-95`; `scenes` map lists them, `mapobject.js:210-215` alerts `unhandled scene`).
