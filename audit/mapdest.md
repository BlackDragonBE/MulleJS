# Audit: world map objects, missions, destination scenes (original Lingo vs JS port)

Scope: `CDDATA.CXT` Object*Script parents, `00.CXT` Object/Destination/World/Map/Missions/User/Car, `05.DXR` Dir/DrivingHandlers/CarDriving, destination movies 82-94, vs
`source/src/objects/mapobject.js`, `objects/mapobjects/*.js`, `scenes/{world,mudcar,roaddog,roadthing,solhem,saftfabrik,sturestortand,viola,dorisdigital,figgeferrum,carshow}.js`, `struct/{world,map,savedata,cardata}.js`, `site/data/{objects,maps,missions,worlds}.hash.json`.

Paths: Lingo = `C:/Users/black/AppData/Local/Temp/mw/audit/lingo/<MOVIE>/...`. JS = `MulleJS/source/src/...`. Nothing was run; all findings come from reading the code. Things I could not confirm are marked `[UNVERIFIED]`.

## Destination map (identified from the scripts)

| Movie | JS scene | What it is | Lingo gating / reward (object id) |
|---|---|---|---|
| 82 | mudcar | Car stuck in mud (rdest 10) | `Strength > 4` -> `addJunkPart(#yard, part)` + cache `#MudCar`, `#RescuedMudCar`; else CantDoIt |
| 83 | **none** (`treecar` not registered) | Tree in road (rdest 8) | `Strength > 3` -> part + cache `#TreeInRoad` |
| 84 | roadthing | Road things 1-6 (dest 19-24) | always: part (fixed or `#Random`) + cache `#RoadThingN` |
| 85 | roaddog | Salka the dog (rdest 9) | cache `#Dog`, `#GotDogOnce` |
| 86 | solhem | Mia's cat / ladder (dest 2) | needs part 173 on the car -> user prop `#FerryTicket`, completes mission 5 |
| 87 | saftfabrik | Juice factory (dest 18) | needs part 172 on the car -> cache `#Lemonade`; "Done" if `#Lemonade` or mission 3 done |
| 88 | sturestortand | Sture Stortand (dest 5) | needs cache `#Lemonade` -> part 162 + mission 3; "Done" if mission 3 done or part 162 owned |
| 89 | viola | Viola (dest 12) | mission 7 always, part 172 if still available, else "Done" |
| 90 | dorisdigital | Doris Digital (dest 17) | mission 4 always, part 306 if available, else "Done" |
| 91 | **none** (`luddelabb` not registered) | Luddelabb (dest 11) | mission 6, part 99 |
| 92 | figgeferrum | Figge Ferrum (dest 14) | needs cache `#Dog` -> mission 1, delete `#Dog`, cache `#ExtraTank`=20, fuel Full |
| 93 | **none** (`ocean` not registered) | Ocean / part 54 (dest 16) | part 54 |
| 94 | carshow | Car show (dest 4) | rating from FunnyFactor; medal 4 if funny > 8; cache `#Exhibition`; mission 2 |

---

## FINDINGS (ordered by player impact)

### 1. BREAKS - Random destinations (`#rdest`: mud car 10, tree 8, dog 9) use the wrong map coordinate, so they almost never appear
- **JS**: `scenes/world.js:152` `if (!this.mapCoordinate.equals(currentRDest)) { ... return }` inside `changeMap`, but `this.mapCoordinate` is only updated at `world.js:182` (after the object loop). During the loop it still holds the **previous** map.
- **Lingo**: `05.DXR / ParentScript 2 - Dir / changeMap` sets `mapCoordinate` first, then `goThroughObjects`:
  ```
  set mapCoordinate to thePoint ...   (before goThroughObjects(me))
  if getType(tempObj) = #rdest then
    set tempInMap to getaProp(rDests, ObjectId)
    if tempInMap = mapCoordinate then set tempOK to 1
  ```
- **Difference**: an rdest object in map M is shown only if you ENTER M from the map whose coordinate equals the chosen rdest coordinate (i.e. normally from a map that does not contain it). Salka the dog (85 -> `#Dog` -> Figge Ferrum -> ExtraTank), the mud car (82) and the tree (83) are effectively unreachable. They only work on the very first map load (start map) or when two candidate maps happen to be adjacent (e.g. maps 4/10 for object 9, then it shows in the wrong one of the two).
- **Fix**: move `this.mapCoordinate = new Phaser.Point(newX, newY)` to before the object loop (or compare against `new Phaser.Point(newX,newY)`).

### 2. WRONG - rdests are re-rolled every time the world scene is created (also when returning from a destination)
- **JS**: `world.js:223-225` always calls `calcRandomDestinations(); randomizeDestinations()`, including when `lastSession` exists.
- **Lingo**: `05.DXR / Dir / loadWorld`: `if getDrivingInfo(the user) = 0 then randomizeDestinations(...)`. DrivingInfo is only cleared when going home (`prepareToLeave`: `if toDir = "04" or "03" then setDrivingInfo(user, 0)`), so the same placement is kept across destination visits.
- **Consequence**: after a failed visit (e.g. mud car with weak car) the object jumps to another map. Together with #1 the user sees objects vanish after returning.
- **Fix**: only randomize when `!this.game.mulle.lastSession`; keep `rDests` in `lastSession`.

### 3. BREAKS/MISSING - three destinations have no scene at all (parts and missions unobtainable)
- **JS**: `game.js:104-132` maps `83: 'treecar'`, `91: 'luddelabb'`, `93: 'ocean'` but `game.js:135-157` registers no such states (`treecar` is commented out). `objects/mapobject.js:217/231` then does `alert('unhandled scene "treecar"')` (blocking browser alert) and leaves the engine audio stopped: `car.enabled = true` only. Assets `roadtree*` and `luddelabb*` exist in `site/assets` but no scene code.
- **Lingo**: `83.DXR/Dir` (`Strength > 3` -> `addJunkPart(#yard, partToGive)`, cache `#TreeInRoad`), `91.DXR/Dir` (`addCompletedMission(6)`, part 99), `93.DXR/Dir` (part 54 via `getOnePart`).
- **Impact**: parts 99 and 54 (both in the Destinations list) and the tree's random part can never be earned; missions 6 (Luddelabb) cannot complete. Dest objects 11 (map 5), 16 (map 18), 8 (maps 3/12/13) pop up a JS `alert()`.
- **Fix**: implement the three scenes; at minimum give the part, set the cache/mission and return to the world without an alert.

### 4. WRONG (all objects) - every trigger radius is half the original
- **JS**: `objects/drivecar.js:574-575` `dist <= obj.InnerRadius / 2`, `dist <= obj.OuterRadius / 2`; `world.js:169` same for `#Correct`; debug circles (`mapobject.js:84-85`) use the radius as Phaser.Circle *diameter*.
- **Lingo**: `05.DXR / DrivingHandlers / checkRadius`: `set hypo to sqrt(tempH^2 + tempV^2); if hypo <= the OuterRadius of reportObject ... if hypo <= the InnerRadius of reportObject`. No halving; both car and object positions are stage-pixel coordinates in both versions (objects are placed at the same loc in the JS data).
- **Impact**: destinations (inner 25 -> 12 px), cows/goats (55/85 -> 27/42), hills, bridges, gas, stop, racing gates all trigger at half the intended distance; cows/goats start parting much later, destinations need to be driven almost on top.
- **Fix**: remove the `/ 2`.

### 5. WRONG - `#Correct` (map-edge road alignment) objects use the wrong radius
- **JS**: `world.js:165-176`: snaps the car only if `dist <= InnerRadius/2` where InnerRadius is def (25) or optional (25/50/55/205) -> 12-25 px.
- **Lingo**: `05.DXR / Dir / goThroughObjects`:
  ```
  if count(objectOptional) = 0 then set tempRadius to 80
  else set tempRadius to getaProp(objectOptional, #InnerRadius); if voidp(tempRadius) then set tempRadius to 80
  if hypo < tempRadius then set correctedCarLoc to objectLoc
  ```
- **Difference**: default 80 (not the object's 25), optional radius full (not halved). With JS the car is often not snapped onto the road when crossing a map border (map 18, 24 etc. have `[]` optional data -> 80 in the original, 12.5 in JS).
- **Fix**: use 80 when no optional radius, else the optional InnerRadius, no halving.

### 6. WRONG - Car cache (`CacheList`) lifecycle is the opposite of the original
- **JS**: `scenes/yard.js:123` `Car.resetCache()` every time you drive out of the yard; nothing clears cache/medals when the car is changed in the garage (`objects/buildcar.js:296` clears Medals only in `trash()`).
- **Lingo**: cache and medals live on the car and are cleared only by `clearCar` (called on every part grab/drop on the car: `03.DXR / ParentScript 2 - PartsCommon.ls` lines ~20 and ~186: `clearCar(the car of the user of gMulleGlobals)`; `00.CXT / Car / clearCar`: `set cacheList to [:] / set name to newCarName / set medals to []`). They survive trips home and are saved with the car.
- **Impact**: `#Dog`, `#Lemonade`, `#RoadThingN`, `#GotDogOnce`, `#Exhibition`, `#ExtraTank`, `#RescuedMudCar` vanish on each new drive-out: road things and mud car re-appear and re-give parts on every trip; Dog/Lemonade chains must be finished within one trip; medals stay when the car is modified (original: lost).
- **Fix**: remove the resetCache in yard.js; clear `CacheList`, `Medals` (and Name) in the garage whenever a part is attached/detached.

### 7. WRONG/MISSING - Ferry never checks the ferry ticket
- **JS**: `objects/mapobjects/Ferry.js:19-70`: boards the car whenever `dist < 40`; no `FerryTicket` check; no voice lines; hard-coded drop-off points `(254,177)/(369,224)`; ferry loop leaks timers after the map changes (`game.time.events.add` keeps calling `ferryLoop` on a destroyed object) `[UNVERIFIED runtime effect]`.
- **Lingo**: `ObjectFerryScript init`: `if getUserProp(the user, tempProp) = #NoProp then set active to 0` (tempProp = `getAt(getCheckFor(child,#UserStuff),1)` = `#FerryTicket`); `carClose` when not active: `play(gSound, getAt(the sounds of child, 1), #EFFECT)` (31d008v0 "you need a ticket") and the car is NOT boarded; on boarding/leaving: `play(sounds 2)` (31d009v0) + `play(sounds 3)` (31e005v0). Ferry shuttles at 5 px/step with waitCounter 15, random start position.
- **Impact**: the whole Solhem/Mia ladder mission (86 -> `#FerryTicket`) is bypassed; the ferry is a free ride from the start.
- **Fix**: `if (!user.hasStuff('#FerryTicket'))` play `Sounds[0]` and do not board; play `Sounds[1]`/`Sounds[2]` on landing.

### 8. WRONG - Mud car (82) rewards nothing and uses the wrong strength threshold
- **JS**: `scenes/mudcar.js:46-52` `if (strength <= 2) weakCar() else strongCar()`; `mudcar.js:55-58 addPart()` only *shows* the part (partUtil.getPart) - there is **no `user.addPart('yard', ...)`** in the whole scene; `#MudCar` cache never set.
- **Lingo**: `82.DXR / Dir / init`:
  ```
  setCacheProp(car, cacheToSet)  -- #MudCar always
  if getProperty(the car of the user, #Strength) > 4 then
    addJunkPart(the user, #yard, partToGive)
    setCacheProp(car, cacheToSetJustDo)  -- #RescuedMudCar
    set myMarker to "JustDoIt"
  else set myMarker to "CantDoIt"
  ```
- **Impact**: the player sees the part but never gets it; strength 3-4 cars pass in JS but fail in the original.
- **Fix**: threshold `strength > 4`; call `user.addPart('yard', partId)` (+ `addCache('#MudCar')`).

### 9. WRONG - Mission completion is never recorded; `Done`-states of destinations are not implemented
- **JS**: no code path calls anything that appends to `user.CompletedMissions`/`givenMissions` (`struct/savedata.js:65-72,187-208` only store them); `isMissionCompleted` does not exist.
- **Lingo**: `00.CXT / User / addCompletedMission` adds to `completedMissions` AND `givenMissions`. Callers: 86 (mission 5), 88 (3), 89 (7), 90 (4), 91 (6), 92 (1), 94 (2), Racing object (8). Gates: 87 `Done` if `#Lemonade` cache or `isMissionCompleted(3)`; 88 `Done` if `isMissionCompleted(3) or findPart(user, 162)`; 89/90/93 `Done` if `partToGive` is 0; 92 `Done` if mission 1 done; `Object.init` `checkFor #missions`.
- **Consequences in JS**: Sture Stortand re-runs the delivery every time you carry lemonade (JS even deletes `#Lemonade` after delivery, `sturestortand.js:72`, which the original never does) and re-adds part 162; Saftfabrik never says "the factory is closed" (`87d007v0` is only a comment, `saftfabrik.js:97-104`); Viola (`viola.js:96-99`) gives part 172 again even if you own it (writes `Junk.yard[172]` unconditionally, no `user.save()`); Doris and Solhem do not mark their missions.
- **Fix**: add `User.addCompletedMission(id)`/`isMissionCompleted(id)`; call from each scene as in the Lingo list above; add `Done` branches.

### 10. MISSING - Mission delivery (phone / mail) system is not implemented
- **JS**: `scenes/yard.js:45-52` shows the mailbox only if `user.mail === 1`, a flag that is set **only by the cheat button** (`yard.js:216`); the click handler is `alert('Mission')`. `garage.js:264` sets `missionIsComing = true` but nothing reads it. `MissionsDB` (`load.js:7`, `missions.hash.json`) is loaded and never used.
- **Lingo**: `00.CXT / Missions / checkMissions`: runs on garage and yard start; condition `(nrOfBuiltCars mod 2) = 0 and missionIsComing = 1 and nrOfBuiltCars > 0`, picks the first mission of `missionList` (ids 1..8) not in `givenMissions`; `#Telephone` missions (1, 4, 5, 6) ring (`03e001v0`), shake the phone, then play the mission sound (`50d001v0`...) in the garage; `#Mail` missions (2, 3, 7, 8) show the letter `50b00Xv0` in the yard mailbox (`showMail`, `kickMail`, `finishMail`).
- **Fix**: implement checkMissions; the data is already in `missions.hash.json`.

### 11. WRONG - destination voice/entry flow is on inner radius, not outer; `#NoEnter` ignored; `doCheck` handles only Cache
- **JS**: `mapobject.js:179-190`: voice (`Sounds[0]`) plays on inner enter, and `soundPlay.onStop` throws if `playAudio` returns `false` (sound missing) leaving the car disabled (softlock) `[only if an asset were missing; all 31xxxxx ids exist in driving-audio.json]`. `mapobject.js:250-266 doCheck()` only implements `Cache` + `#NoDisplay`.
- **Lingo**: `00.CXT / Destination`: `enterOuterRadius` -> `playSound` (`sounds[1]` if `canEnter`, `sounds[2]` otherwise); `EnterInnerRadius` -> `programControl 1`, `setUserProp(Visited<DirResource>)`, `setSpeed 0`; `step`: leave only when `readyToGo and insideInner and canEnter and finished(sndId)`. `00.CXT / Object / init` evaluates `checkFor` types `#Cache`, `#medals`, `#UserStuff`, `#missions`, `#parts` with `ifFound #NoDisplay` (hide) and `#NoEnter` (canEnter=0).
- **Missing in JS**: car show (object 4, `ifFound #NoEnter`, checkFor `Medals[4]`, `Cache[#Exhibition]`, sounds `["31d025v0","31d027v0"]`) can be entered again and again; the "already visited" line `31d027v0` never plays. Objects 8, 10, 19-24 (`checkFor Parts [...]` + `#NoDisplay`) should vanish when no part is left to give (Lingo: `foundOne = not getOnePart(me, #checkFor)`); in JS `roadthing.js:46-51` would call `rnd.pick([])` -> `new MulleCarPart(undefined)` crash. Object 28 (FarAway, `checkFor Medals[2]`) is not hidden after medal 2.
- **Missing**: `Visited<DirResource>` user prop is never set. `03.DXR / Dir / checkFigge` requires `getUserProp(user, #Visited92)` before Figge comes to the garage; JS `garage.js:353` has no such condition (cross-subsystem).
- **Fix**: add `#NoEnter` (play `Sounds[1]` instead), implement `Medals`/`UserStuff`/`Missions`/`Parts` in doCheck, `user.addStuff('#Visited'+DirResource)` on inner enter, guard `playAudio` result.

### 12. WRONG - Cow bridge (27, `CBridge`) is wrong in sound, timing and blocking
- **JS**: `CBridge.js:11-22`: bridge sound `Sounds[0]` played once at map load regardless of distance (`playAudio` in `onCreate`); car stopped only at the moment of entering the OUTER radius and only if `this.animations.frame > 37` (magic atlas index; Phaser `frame` is the global atlas frame, not 1..3); 3 fps ping-pong of frames [3,2,1,1,2,3].
- **Lingo**: `ObjectCBridgeScript step`: every step `bridgeCounter += opening` over `listLen` (3) frames, waits `17` steps at frame 1 (open for traffic) and `10` at frame 3 (raised); `if insideInner then if not (waitCounter and (opening = 1)) then restoreData(carDriving); setSpeed(carDriving, 0)` - blocked every step while inside the INNER radius unless in the 17-step "down" window; `play(gSound, sounds[1], #OPEFFECT)` each time the bridge returns to frame 1 only `if insideOuter`.
- **Fix**: port the counter state machine (opening/waitCounter 17/10) and the per-step inner-radius block; play the bell on each cycle if in outer radius.
- This is probably what the wiki calls "bridges missing"/broken. Timing in real seconds `[UNVERIFIED]` (movie 05 tempo not in the Lingo).

### 13. WRONG - Weak bridge (26, `WBridge`) lacks car hiding / persistent block, medal fanfare
- **JS**: `WBridge.js:20-41` `weight >= 20` => splash, `car.speed = 0; car.stepback(9)`; sounds `Sounds[0]` then `Sounds[1]`, `playedSound` never reset; medal 6: only `05d010v0`.
- **Lingo**: `ObjectWBridgeScript`: `canDoIt = getProperty(car,#Weight) < 20` (threshold matches); inner enter when !canDoIt: `exists = 0`, `programControl 1`, `play(sounds 1)`, car sound off, bridge `Splash` frames (doubled), at counter 9 `show(carDriving, 0)` (car hidden = fell in), at end `play(sounds 2)`, `restoreData`, car shown again at outer-entry position; `enterOuterRadius`: `if not exists then setSpeed 0; restoreData` (bridge stays gone for this map visit); medal 6 via MedalBH (`00e021v0` + `05d010v0`).
- **Difference**: car never disappears, voice `31d010v0` plays right after the splash sound without waiting for the animation; `Sounds` play only once per map load. Medal 6 logic correct.
- **Severity**: MINOR/WRONG.

### 14. WRONG - Hill sounds are swapped; medal sounds/blink missing
- **JS**: `Hill.js:11-21`: SmallHill -> `Sounds[0]` (05d004v0), BigHill -> `Sounds[1]` (05d005v0); medal "TODO: Play sound".
- **Lingo**: `ObjectHillScript EnterInnerRadius`: `if hillType = #BigHill then play(gSound, getAt(the sounds of child, 1))  else play(... getAt(sounds, 2))` => Big = 05d004v0, Small = 05d005v0 (the Lingo `getAt` is 1-based, so JS indexes are inverted). Also only plays when `finished(gSound, sndId)`.
- **Medals** (`05.DXR / MedalBH`): `medalList ["00n004v0","00n005v0","00n006v0","00n007v0","00n010v0","00n009v0"]`, `soundList ["05d008v0","05d009v0","05d007v0",EMPTY,"05d006v0","05d010v0"]`; `Blink` plays `00e021v0` then the medal sound while blinking the medal icon (sprite 64). JS: medal 1 silent, medal 3 draws a permanent static sprite (`drivecar.js:500-503`, "TODO: Add blink"), medal 2 plays the wrong sound (see 15), medal 5/4 no presentation.

### 15. WRONG - Far-away medal (2) sound and trigger
- **JS**: `FarAway.js:8-17`: on INNER enter; plays `05d010v0` (that is medal 6's sound).
- **Lingo**: `ObjectFarAwayScript`: triggers on `#Outer` radius once (`enterOK`), `Blink` medal `getAt(getSetWhenDone(child, #medals), 1)` = 2 -> `05d009v0`.
- **Fix**: use outer radius and `05d009v0` (+ `00e021v0`).

### 16. WRONG - Racing (map 28) is implemented but incomplete
- **JS**: `Racing.js`: lap gate logic equals Lingo (`mustEnterFrom` 12, `diff <= 3`, `nrOfTimesPassed`), but: no medal 5, no mission 8 completion, no `#racing` cache, no persisted hiscores, no initial board text, `alert(finalTime)` (blocking dialog) at the end (`Racing.js:119`), time measured in wall clock.
- **Lingo**: `ObjectRacingScript EnterInnerRadius`: on finish `play(sounds 2)`; `addCompletedMission(getAt(getSetWhenDone(child,#missions),1))` (8); `setCacheProp(car, #racing, tempTime)`; `if tempTime < 150 then ... addMedal(car, 1st of #medals)` (medal 5 = under 15.0 s, `tempTime = 10 * counter / fps`); hiscores table `CustomRacingDB` default `[186: "SIEN", 232: "STAF"]` (18.6 s, 23.2 s), board shows two rows `"<s>:<tenth>0 NAME"`, name = `upperCase(userId)` first 6 chars; best entries replace the last one.
- **Fix**: add medal 5 (`< 15.0 s`), mission 8, board seeding/persistence; replace `alert`.

### 17. MISSING - ExtraTank (Figge Ferrum reward) has no gameplay effect; Figge Ferrum details
- **JS**: `figgeferrum.js:95-97` `addCache('#ExtraTank')` and `lastSession.carFuel = carMaxFuel`; `drivecar.js:144-145` `fuelMax = getQuickProperty('fuelvolume')` ignores the cache; `#Dog` is not deleted; mission 1 not recorded.
- **Lingo**: `92.DXR/Dir`: `deleteCacheProp(car, stuffNeeded)` (`#Dog`), `setCacheProp(car, cacheToSet, 20)` (value 20), `setProp(the drivingInfo of the user, #fuel, #Full)`, `addCompletedMission`; `CarDriving fillErUp`: `tempExtra = getCacheProp(car, #ExtraTank) (20)`; `tempGas = (tempExtra + 100) * FuelVolume / 100` => tank is 120% on every fill (Gas objects too).
- **Fix**: `fuelMax *= 1 + extraTank/100` when cache `#ExtraTank`; delete `#Dog`.
- Also `figgeferrum.js:67` checks `#ExtraTank` before `#Dog`; the original checks `#Dog` first, then mission 1 done -> "Done".

### 18. WRONG (minor) - Part choice for `#Random` is random in JS, first-available in the original
- **JS**: `savedata.js:167-171 getRandomPart()` -> `rnd.pick(availableParts.Random)`.
- **Lingo**: `00.CXT/Object/getOnePart`: `set tempAvail to getCurrentlyAvailable(externalParts, #random); if count(tempAvail) then return getAt(tempAvail, 1)` - deterministic first not-yet-owned part in `ExternalPartsDB` order. Fixed parts are only selected from the `#Destinations` list (`getPos(tempAvail, index)`).
- The JS hard-codes the category lists (`savedata.js:~140`); `[UNVERIFIED]` against `ExternalPartsDB` (cast text not in the audit tree).

### 19. WRONG (minor) - Map-object frame direction uses `Show` instead of `Direction`
- **JS**: `mapobject.js:107-113 onCreate`: `if (this.opt && this.opt.Show) setFrameList('normal', this.opt.Show)`; the data uses `"Direction"` (map 17 object 10 `{"Direction": 2}`).
- **Lingo**: `00.CXT/Object/init`: `set tempDir to getaProp(optionalData, #direction)` selects `FrameList[tempDir]` (objects 10, 26, 32).
- **Impact**: the mud-car sprite on map 17 shows the wrong mirrored variant (31b009v0 instead of 31b010v0). WBridge/Stop already use `opt.Direction`.

### 20. WRONG (minor) - Cows/Goats ambient sound and sound slots
- **JS**: `Cows.js:33-44`: when allowed plays horn + `Sounds[1]` (ambient moo) only once inside inner radius; `onExitOuter` stops `Sounds[1]`.
- **Lingo**: `ObjectCowsScript`/`Goats`: `enterOuterRadius: set opSndId to play(gSound, getAt(sounds,2), #OPEFFECT)` for ALL cars (ambient moo/bleat when you approach, stopped at `ExitOuterRadius`); inner enter: if allowed -> parting + `play(hornSound)`; else `play(sounds[1])` (guarded by `finished`), `setSpeed 0`, `stepback 2`. Goats additionally call `stopSound(gDir)` first.
- **Conditions match** (Cows `HornType <> 0`, Goats `HornType = 5`); horn sound table (Dutch names excluded per instruction).

### 21. MINOR - Stubs / unimplemented objects
- `objects/mapobjects/Sound.js` (id 33, map 28): `console.error('unfinished object')`, no sound. Lingo `ObjectSoundScript`: on inner enter once `play(gSound, getaProp(optionalData,#sound), #EFFECT)` (`31d007v0`).
- `objects/mapobjects/Teleport.js` (id 34): `console.error('unfinished object')`. Lingo `ObjectTeleportScript` teleports on border (`teleport(gDir, toWorld, toMap, toLoc)`). No map in `maps.hash.json` contains object 34, so unused here.
- `Hill.js:20 TODO: Play sound`, `WBridge.js:20 TODO: Check and add cutscene`, `FarAway.js:7 TODO: Cutscene?`, `drivecar.js:502 TODO: Add blink`.
- `Racing.js`/`Gas.js` use the global `game` (not `this.game`) in some places (`Gas.js:19`, `Ferry.js:49`). Harmless in the single-game page.

### 22. MINOR - Car show (94) details
- **JS**: `carshow.js:55-101`: rating thresholds (`<2`,`<3`,`<5`,`<7`) and the medal condition (`funny > 8`) match `94.DXR/Dir/init` exactly (`funny < 2 -> 1`, `< 3 -> 2`, `< 5 -> 3`, `< 7 -> 4`, else 5; `(funny > 8) and not getMedal(...)`).
- **Missing**: `setCacheProp(car, #Exhibition)` and `addCompletedMission(2)` (see 9/11); the medal ceremony (`BehaviorScript 4`: `if the medal of gDir then go(#next)`, `94d009v0` sound "medalj" unused in JS, `carshow.js:78` comment only); `getSetWhenDone(...,#medals)` is read from the global `mulle.SetWhenDone`, fine when entered via the map but `undefined` -> TypeError via cheat scene list.

### 23. MINOR - Persistence
- `savedata.js:200-211 toJSON` omits `figgeIsComing`/`missionIsComing`/`gifts`/`toYardThroughDoor`, which `00.CXT/User/toList` saves (`[#userId, #car, #junk, #nrOfBuiltCars, #saves, #completedMissions, #ownStuff, #myLastPile, #gifts, #toYardThroughDoor, #givenMissions, #figgeIsComing, #missionIsComing]`). Cross-subsystem (save/menu agent) - only listed here because missions depend on them.
- `viola.js:96-99` writes `Junk.yard[172]` without `user.save()`.

---

## Checked and found CORRECT (coverage)
- Object type/definition data: `objects.hash.json` Sounds/radii/SetWhenDone/CheckFor match each Lingo script's use (e.g. Hill sounds 05d004v0/05d005v0, WBridge 31e003v0/31d010v0, Gas 31e006v0); only the JS *use* of them is wrong in places above.
- `Stop` (`Stop.js`): inner radius -> `speed 0; stepback(2)`; matches `ObjectStopScript`.
- `Picture` (`Picture.js`): shows `FrameList.normal[0]` (the Lingo ignores optional `#FrameList` because of the `voidp(temp)` bug - the JS data `["31b043v0"]` equals normal anyway).
- `Gas` fills the tank fully (10 x 10 %, `31e006v0`) like `fillErUp`; (trigger: JS outer/2 = 12 px vs Lingo inner 15 px - nearly equal by coincidence). The Lingo `OKToEnter` check (needs a fuel engine or electric engine) is absent but harmless.
- Hill criteria thresholds `BigHill: 3`, `SmallHill: 2`, `MudGrip: 8`, `HolesDurability: 3` and "strength > threshold" (`cardata.js` criteria vs `CarDriving.convertCarProps`); WBridge weight limit `< 20`; Cows (`HornType <> 0`) / Goats (`HornType = 5`) permission checks.
- Racing lap-gate logic (`mustEnterFrom`, tolerance 3 of 16 directions, `nrOfTimesPassed`, `calcDirection`) = `ObjectRacingScript`.
- RoadThing (84), RoadDog (85) outcomes (cache names, part added to `yard`), Solhem (86) ladder (part 173 on the car -> `#FerryTicket`), Doris (90) part 306 only when not owned, Car-show rating table and medal 4 (funny > 8).
- `World` map grid + start data (`StartMap` (4,3), `StartCoordinate` (300,250), `StartDirection` 16) vs `World.getStartInfo`; `Map` fields; `calcRandomDestinations` logic (types `#rdest` only).
  - `worlds.hash.json` row 5 is `[26,26,27,28,28,30]` and maps 25/29 do not exist in `maps.hash.json`; consistent with an original World DB that repeats edge maps (`Map25DB`/`Map29DB` absent) `[UNVERIFIED - cast text not available]`.
- `Teleport` unused in data; `rDest` objects present in the data: 8, 9, 10.
- Fuel kept across destination visits through `lastSession.carFuel` (Lingo `drivingInfo.fuel`).
- Re-entry protection after returning from a destination (`loadSession` flags the entered object like Lingo's `readyToGo = 0` / init inside-radius test).

## Cross-checks for the lead
- Items 1, 2, 4, 5, 6, 8, 9 change progression the most. The quickest big win: fix #1 (one-line reorder), #4 (remove `/2`), #6 (stop resetting the cache in yard.js), #7 (ticket check), #8 (mud car threshold + addPart).
- Subsystems not mine but touched: `drivecar.js` medal 3 sprite (permanent, no blink), `garage.js:353` Figge condition lacks `Visited92`, `savedata.js` persistence.
