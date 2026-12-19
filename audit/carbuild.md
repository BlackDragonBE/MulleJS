# Audit: car building, parts, junk piles, yard and garage

Scope: CDDATA.CXT and 00.CXT (Car, Part, Parts, User, junkPileHandlers, DrawCar, FDialog/ToolBox), 02.DXR (junk piles), 03.DXR (garage), 04.DXR (yard), 06.DXR (album load/save, partial), 12.DXR/18.DXR (checked, little relevance).

JS side: `source/src/` `struct/cardata.js`, `struct/partdata.js`, `struct/savedata.js`, `objects/buildcar.js`, `objects/carpart.js`, `objects/junkpile.js`, `scenes/garage.js`, `scenes/junk.js`, `scenes/yard.js`, `scenes/album.js`, `util/LoadSaveCar.js`, plus `site/data/parts.hash.json`.

Part data was analysed with a script over `parts.hash.json` (300 parts, 141 of them morph results with `master != 0`).

Paths: `L:` = `lingo/<MOVIE>/<movie>/casts/...`. JS line numbers are for the current `source/src`.

Severity: BREAKS / WRONG / MISSING / MINOR. `[UNVERIFIED]` marks anything I could not confirm.

---

## A. Car property and attachment rules (highest impact)

### A1. WRONG: `Covers` is ignored, so parts can be attached under a body or cab that covers their attach points
- JS: `objects/buildcar.js:94-107`. `usedPoints` is built from `Requires` only; the `coveredPoints` block is commented out. `objects/carpart.js:689-718` (`checkCanAttach`) tests `car.coveredPoints`, which is always `{}`.
- Lingo: 00.CXT / `ParentScript 50 - Car` / `addPart`, `areTheseFree`.
```
set coversPoints to getCoveredPoints(part)
repeat with index in coversPoints
  deleteOne(carSnapPoints, index)
...
on areTheseFree me, theList  -> every point must still be in carSnapPoints
```
  03.DXR `PartsCommon.generateSnapRects` only offers a part if `areTheseFree(Required)`.
- Data: 92 parts have a `Covers` list that includes points not in their `Requires`.
  - Cab/hood parts (b1: 17, 19, 22, 24, 25, 30, 33, 119, 154, 168, ...) cover #a5, #a6, #a7, the front engine, battery and tank points.
  - Rear body parts (b4: 21, 23, 28, 36, ...) cover #a15, #a16, #a17.
  - Cargo parts (b2: 13, 18, 20, 26, ...) cover #a8 to #a12, the seat and steering points.
  - Wheels also cover #a2 and #a14.
- Difference: in the original, once a cab, bed or rear body is on the car, an engine, battery, fuel tank, seat or steering part can no longer be placed there. The player gets the "no free point" protest. In the JS they can be attached under the body, and the car can end up in states the original forbids.
- Fix: keep a `carSnapPoints` multiset exactly like `Car.addPart`. Add `new` points, then delete `Covers` points. `checkCanAttach` becomes "ALL `Requires` points are in the free list". `Requires` alone is not enough.
- The same rule gives the correct engine choice: with a front cab on, only the rear engine morph (a16) is offered, and the reverse.

### A2. WRONG: attach-point snap offsets are ignored, so horns, lamps and accessories are drawn and snapped in the wrong place
- JS: `objects/buildcar.js:90` stores `offset: v.offset` but nothing reads it. Sprite position at `:123` is `partData.offset` only. `objects/carpart.js:605-618` and `:648` snap against `car.x + morph.offset.x` with no snap offset.
- Lingo: 00.CXT / `BehaviorScript 49 - DrawCar` / `setSpriteThings`.
```
set snapOffset to duplicate(getSnapInfo(tempCar, firstSnapPoint, #offset))
set the loc of sprite theSP to theOffset + partOffset + theSnapOffset
```
  03.DXR `PartsCommon.generateSnapRects` and `showUseView` also add `snapOffset`.
- Data: 25 parts offer points with non-zero offsets. These are #b3, offered by 13, 20, 26, 27, 29, 31, 32, 37, 127, 147, ..., and #a4, offered by 15, 17, 22, 24, 30, 33, 168, 192, 227, 278. The parts that attach there are the accessories:
  - lamps: 130, 131, 185, 211, 213, 219, 280;
  - horns: 65, 89, 195, 213, 219, 287, 289;
  - funny items: 42, 190, 228, 234, 286, 290, 296.
- Difference: all of them sit at the wrong pixel position, and the snap magnet position is wrong too.
- Fix: sprite pos = chassis pos + `partData.offset` + `points[Requires[0]].offset`. Use the same sum for the snap target.

### A3. WRONG: durability is computed with max, the original uses the lowest non-zero value
- JS: `struct/cardata.js:141` `durability = Math.max(...)`.
- Lingo: 00.CXT / `Car.updateProperties`.
```
set tempDur to getProperty(part, #Durability)
if integerp(tempDur) then
  if (tempDur < getaProp(carProperties, #Durability)) or ((tempDur <> 0) and (getaProp(carProperties, #Durability) = 0)) then
    setProp(carProperties, #Durability, getProperty(part, #Durability))
```
- Only wheels and tracks carry `Durability` (35 parts, values 1 to 5). Example: wheels with durability 5 and 5 on one axle and 1 and 1 on the other give 1 in the original and 5 in the JS.
- Effect: `criteria.HolesDurability` (`> 3`) is passed in the JS when any tyre is good. The original needs the weakest tyre to be good.
- Fix: `if (d !== undefined && (d < cur || (d !== 0 && cur === 0))) cur = d`. Only parts that actually have the property take part.
- Everything else in `updateProperties` was compared and matches the JS (see section I).

### A4. WRONG (probable): `steering` quick property is miscalculated through missing parentheses
- JS: `struct/cardata.js:184` `steering + 3 * 2 / 20 * 70`, which is `steering + 21`.
- Lingo: 05.DXR / `CarDriving.convertCarProps`: `setProp(quickCarProps, #Steering, (getaProp(quickCarProps, #Steering) + 3) * decimalPrec * 2 / 20)`, i.e. `(steering + 3) * 10` at decimalPrec = 100.
- The JS number is added, not multiplied, so steering quality barely scales with the part. `drivecar.js:399` uses it directly: `internalDirection += Steering * quickProperties.steering`.
- The other quick properties are scaled for the JS physics engine. This one is scaled differently and is almost certainly an operator-precedence bug. [UNVERIFIED how drivecar tuned it]
- Fix: `(steering + 3) * 7` or whatever matches the other quick-property scale. Hand it to AuditDriving as well.

### A5. MINOR: other `quickProperties` mismatches
- `cardata.js:178-182`: the "acceleration 0 becomes 1" fallback is applied to `quickProperties.acceleration`, which is always 0 at that point. It is then overwritten by `properties.acceleration * 2 / 100`. The original (`convertCarProps`) tests `acceleration = 0` first, sets it to 1, then scales. A car with `acceleration` 0 (a pedal car) has quick acceleration 0 in the JS and cannot move.
- Not computed in the JS (Lingo `convertCarProps`):
  - `ElectricVolume * 15`;
  - `FuelVolume = 0` when `FuelConsumption = 0`;
  - `ElectricVolume = 0` when there is no electric engine.
  See AuditDriving.

### A6. WRONG: parts that carry other parts can be removed, leaving orphan accessories
- JS: `objects/buildcar.js:125-145` makes every part with `Requires` clickable and detachable.
- Lingo: 03.DXR / `PartsCommon.freeOrBindParts`. A part whose provided points (`new`) are in use becomes "bound". `CarPartBH.activate(0)` then disables it, so it cannot be grabbed until the lamps, horns or accessories on it are removed.
- Difference: in the JS the host (body or cab) can be pulled off while horn, lamp or funny parts stay in `Car.Parts` and still count in properties. Horn and lamps still work with nothing under them. `usedPoints` also keeps #b3 and #a4 marked as used, so attaching a new host leaves its point already taken.
- Fix: make a part's sprite non-draggable while any of its `new` points is in `usedPoints`.

### A7. WRONG: no `clearCar` when the car's parts change
- JS: `objects/buildcar.js` `attach()` (`:211`) and `detach()` (`:231`) never touch `Name`, `Medals` or `CacheList`. Only `trash()` clears name and medals.
- Lingo: 03.DXR `PartsCommon.grabbedPart` (`fromWhere = #car`) and `letGoOfPart` (`where = #car`) both call `clearCar(the car of the user)`.
```
on clearCar me
  set cacheList to [:]
  set name to newCarName
  set medals to []
```
- Effect: medals earned with one car configuration, for example a big-hill medal, survive any later rebuild in the JS. In the original they vanish when the car is touched. Cache entries (#Lemonade, #Dog, #ExtraTank, ...) are not cleared either.
- Fix: reset `Name`, `Medals`, `CacheList` in `attach` and `detach`.
- Default name: `newCarName` is the text of member `00t002v0`. The JS uses `''`. [UNVERIFIED text]

### A8. WRONG: the cache is wiped on every departure from the yard
- JS: `scenes/yard.js:123` `Car.resetCache()` in the "go on road" click.
- Lingo: grep over all of `lingo/` finds no clearing on departure. `cacheList` is only cleared in `clearCar` and `fromList`.
- Effect: items carried by the car persist while the car is unchanged: #ExtraTank (Figge, stored with value 20), #Lemonade, #Dog, #RescuedMudCar, #RoadThing n. The JS forgets them every time the player leaves the yard.
- Also, the JS cache is an array of names. The original stores a value per prop (`setCacheProp(car, #ExtraTank, 20)`). Album saves in the original also keep `cacheList` (`Car.toList`); the JS album does not.
- Fix: remove `resetCache()` there and clear on part changes (see A7).

---

## B. Leaving the garage and driving off (checks differ from the original)

### B1. WRONG: the JS garage door runs a stricter and different rule set than the original
- JS: `scenes/garage.js:251` calls `Car.isRoadLegal(true)`; `struct/cardata.js:205-292` is the rule set.
- Lingo, garage side: 03.DXR / `BehaviorScript 21 - GaragePortBH` / `report`. It checks only two things:
```
if sendSprite(#Mulle, #checkEquipment, #wheels) then  -> MakeMulleSpeak #noWheels (03d011v0)
else if sendSprite(#Mulle, #checkEquipment, #Seat) then -> #noSeat (03d039v0)
```
  `MulleShopBH.checkEquipment`: wheels fail if `a1` OR `a13` is still free; seat fails if `Comfort = 0`.
- Lingo, yard side: 04.DXR / `MulleCarBH.setMulleSpeak`, `OkToRun`.
```
if Pedals = 0 then
  if acceleration = 0 then add 04d004
  if EngineType = 0 then add 04d022
  if ElectricVolume = 0 then add 04d003
  if FuelVolume = 0 and EngineType <> 3 then add 04d002   (electric engine needs no fuel)
else startSounds = []
if startSounds = [] -> OkToRun = 1
```
  `Steering = 0` or `break = 0` only add crash sounds, and the car may still go (see B3).
- Differences in the JS rule set (`isRoadLegal`):

| Issue | JS | Original |
|---|---|---|
| Seat (`Comfort`) | not required | required, 03d039v0 |
| Pedal-powered cars (`Pedals`; parts 132 and 233, both in the Figge list) | blocked: `FuelConsumption`, `FuelVolume`, `acceleration` all required, so these cars can never leave | all checks skipped when `Pedals != 0` |
| Electric engines (EngineType 3, parts 102 and 103 have only `ElectricConsumption`) | blocked by the `fuelconsumption == 0` and `fuelvolume == 0` tests | never need fuel |
| `FuelConsumption` / `break` | required | not required |
| `Steering` | required | not required |

  Also the JS checks `enginetype` first with `03d013v0`.
- JS also requires `electricvolume` for pedal cars, which is wrong for the same reason.
- Fix:
  - garage door = wheels at a1 and a13 (or a part requiring both, such as 149) plus `Comfort > 0`;
  - move the rest into the yard click handler with the `Pedals` / `EngineType == 3` branches above;
  - show the Refuse sound list there.

### B2. MISSING: the yard Mulle never reacts when the car is not ready; no engine start sound, no crash exits
- JS: `scenes/yard.js:116-128`. The "go on road" button directly starts `world`.
- Lingo: 04.DXR / `carClickBH.mouseUp`, `kickEngine`, `GoOut`, plus `MulleCarBH.MakeMulleSpeak #Refuse`.
```
if OkToRun then
  ... kickEngine(me)  -> play engine sound by EngineType (05e074 ... 05e032), go("05")
else
  sendSprite(#mulleInCar, #MakeMulleSpeak, #Refuse)
```
- Missing in the JS: the Refuse chatter, the engine start sound by `EngineType` (lead is fixing the sound names), and the crash exits (`go("fence")` / `go("offroad")` with `04d005v0` / `04d006v0`).
- Fix: port `setMulleSpeak` plus `carClickBH` (OkToRun, crash states, `kickEngine`).

### B3. WRONG: the built-car counter is incremented in the wrong place
- JS: `scenes/garage.js:257-266`. On leaving through the car door, if parts differ from what the garage was entered with: `NrOfBuiltCars += 1`, `figgeIsComing = true`, `missionIsComing = true`.
- Lingo: 04.DXR / `carClickBH.checkNrofBuiltCars`, called when the car is clicked in the yard to drive.
```
if the enterParts of the carCopy of gDir <> the parts of the carCopy of gDir then
  set nrOfBuiltCars to nrOfBuiltCars + 1
  set figgeIsComing to 1
  set missionIsComing to 1
end if
set the enterParts of the carCopy of gDir to duplicate(the parts ...)
```
  `enterParts` belongs to the car object and starts as `[]`.
- Difference:
  - the original counts only when the player really starts driving, compared with the last driven configuration;
  - the JS counts garage exits compared with the garage-entry snapshot, even if the player never drives, and again after each garage round trip with edits;
  - the first drive always counts in the original, because `[]` differs from the car.
- Fix: do the check in the yard drive click and keep `enterParts` on the car object (not saved).

---

## C. Garage floor, junk door and trash

### C1. WRONG: "break up car" (Trash) does not match the original
- JS: `objects/buildcar.js:281-300` and `scenes/garage.js:393-396`.
- Lingo: 00.CXT / `BehaviorScript 96 - FDialogBH.mouseUp`, case "1", plus `Car.trash`.
```
trash(the car of the user of gMulleGlobals)            -> parts go to #RandomPile (random non-full pile)
if nrOfBuiltCars = 0 then list [82,133,152] else if 1 then [82,152] else if 2 then [82] else []
addPart(car, each); removeJunkPart(user, VOID, each)   -> starter parts go straight back on the car
... MakeMulleSpeak #AfterTrash3/2/1/#afterTrash0       (03d028 / 03d029 / 03d030 / 03d031)
... functionDialogSwitch(me)                           -> dialog closes
```
- Differences in the JS:
  1. All parts go to `Pile1` with a random position over the whole 640x480 screen, so some land outside the pile rects or under the door. The original uses a random non-full pile and `setPartPosition` (random point inside the pile rects and not over the door). When all piles are full the original shows an alert and drops the part; the JS has no limits.
  2. The starter parts are not given back. The original returns the starter parts on the first three cars (`nrOfBuiltCars < 3`), so the car is not completely stripped.
  3. No Mulle comment after trash (`03d028` to `03d031`), and the toolbox dialog stays open (`this.car.trash()` only) instead of closing.
  4. `CacheList` is not cleared (see A7).
  5. Parts are only removed from the car object. The floor and car sprites are not redrawn until the next refresh. [UNVERIFIED visually]
- Fix: pick a random non-full pile and a valid position inside it, reproduce the starter-part list, call `talk` with the AfterTrash sound, close the dialog.
- Same for trash from other scenes: the original toolbox also works in junk (02) and yard (04), where `trash` is followed by `go(1,"03")`. The JS toolbox exists in the garage only (`scenes/garage.js:362`).
The top findings, in order of player impact:
1. **Floor and yard parts fall and clatter every time you enter the garage or yard** (F1). Read from the code, not seen running.
2. **Yard parts can lie anywhere along the bottom of the screen** (F2). In the original they stay in the yard strip x 290..580, y 400..445.
3. **The car in the yard sits 28 px too high** (F3). The score puts it at (368,268); the port uses (368,240).
4. **Junk-yard Mulle is in the wrong place on piles 3 and 4** (F4). Pile 4 is 70 px too high.
5. **The toolbox dialog is 40 px too high** (F5).
6. **Mulle's line when you drive out of the garage is missing** (F6). The sounds `03d009v0`/`03d010v0` exist but nothing plays them.
7. **Buffa is missing from the junk yard, and stands frozen in the yard** (F7, F8).
8. **The camera and album hover highlights never appear** (F9).
9. **A part pulled off the car does not follow the cursor** (F10), and drags snap to the part's position instead of the mouse. Read from the code, not seen running.

### C2. WRONG: dropping a part on the junk door in the garage ignores `myLastPile` and the pile limit
- JS: `scenes/garage.js:153-158`: `Junk.Pile1[partId] = {x: random(0..640), y: 240}`, sound `00e004v0` always.
- Lingo: 03.DXR / `BehaviorScript 13 - DragPartBH.report`:
```
set tmpPile to symbol("pile" & the myLastPile of the user ...)
if checkFull(the junkPileHandlers ..., tmpPile) then
  letGoOfPart(... point(mouseH, the mouseV))  -> part lands on the floor
  MakeMulleSpeak #fullPile                    (03d033v0)
else letGoOfPart(..., #ToJunkPile)            -> addJunkPart(user, 0, ...) = pile myLastPile, valid random position
```
  The pile limit is 50 per pile (`maxParts`).
- The weight-dependent sound is also lost: `kickPartSound #ExternalGround` plays 00e004/5/6 by `Weight`.
- Also, `myLastPile` is never written or read in the JS (`savedata.js:67`, `:189`, `:209` carry it, but `scenes/junk.js:270` always `setPile(1)`).
- Fix: store the last visited pile in `user.myLastPile` from the junk scene arrows, start the junk scene on it, use it in the garage door drop, enforce 50.
# Deep audit: car building, junk piles, garage, yard, parts

### C3. WRONG: the garage side and yard doors are not drop targets in the original
- JS: `scenes/garage.js:160-172` registers `door_side` and `door_garage` as drop targets that move the part to the yard pile.
- Lingo: 03.DXR `DragPartBH.report` only tests `mediaName = "02"` (the junk door) for the three door sprites. The other two doors are plain exits. Dropping there leaves the part on the floor.
- Effect: invented feature, a minor deviation. In the original the floor part count is also capped: `drawJunk` only renders 35 sprites.
Ground truth: `audit/lingo/02|03|04.DXR`, `00.CXT`, `audit/scores/02|03|04_DXR.json`. Each finding is still present in the current code.

### C4. MINOR: junk positions in the garage and yard are not generated like the original
- JS spawns them at random x with y = 240 and lets physics drop them.
- Original:
  - floor: 20..600 by 400..460, via `setPartPosition`;
  - yard: rect (290,400,580,445);
  - `correctPosition` clamps x to 20..600 and the floor y to 460, adding the "falling" flag (the part falls from where it was dropped).
- Visual only.
## BREAKS / WRONG (high impact)

---
**F1 WRONG – Floor and yard parts drop and play landing sounds on every scene entry** [found by reading the code; not seen running]
- JS: `objects/carpart.js:163` turns on Arcade physics for every non-junk part. `scenes/garage.js:185` and `yard.js:159` set gravity 800. `carpart.js:43` sets `groundSound = false`, and `onHitGround` (`:498`) plays `sound_floor` the first time a part touches the world edge. Garage parts are created at their saved positions (`garage.js:~337`, `makePart`), yard parts at `yard.js:90`. Nothing stops them from moving, so each one drops to y=480 and plays one floor sound.
- Lingo: `03 DrawJunkBH.beginSprite`/`drawJunk` and `04 DrawJunkBH.drawJunk` → `FloorPartBH.setPart(…, isFalling=0)` just place the saved loc. A part only falls when `letGoOfPart` passes `isFalling=1`.
- Player sees/hears: a burst of floor sounds on every garage or yard entry, and parts slide down to the screen bottom.
- Fix: create floor/yard parts with `body.moves = false` (or `allowGravity = false`). Turn gravity on only in `onDrop`, and only when the original would fall.

## D. Junk piles (02.DXR)
**F2 WRONG – Yard parts can rest anywhere; the original keeps them in the yard strip**
- JS: yard parts have no `dropHandler` (`yard.js:90-97`). Physics lets them fall to y=480 at any x from 0 to 640.
- Lingo: `04 PartsCommon.letGoOfPart`: if the drop y is greater than 445 (bottom of the yard rect) → `addJunkPart(#yard, id)`, which picks a random spot in rect(290,400,580,445). Otherwise `FloorPartBH.setPart`/`exitFrame`:
  - It falls if y < 400 or x < 290, with velV += 8 per frame capped at about 30–32.
  - x < 290 drifts right 20 px per frame; x > 580 is clamped to 580.
  - It stops as soon as locV ≥ 400 with x inside 290..580, and plays `#InternalGround`.
- Fix: add a yard `dropHandler` with these rules: y > 445 → `setPartPosition('yard')`; otherwise fall at 8 px/frame² (cap 32), clamp x to 290..580, and stop at the first y ≥ 400.

### D1. WRONG: no capacity limits, no "pile full" or "shop full" logic
- JS: `scenes/junk.js:205-247` drop targets never check counts. `thoughtSounds`, `sortSounds`, `shopFullSounds`, `pileFullSounds` (`:48-51`) are defined but never used.
- Lingo: 02.DXR `BehaviorScript 51 - PartBH.moveToShop` / `moveToDifferentPile`.
```
if getaProp(the maxParts of the junkPileHandlers, #shopFloor) <= count(...shopFloor) then
  sendSprite(120, #flowBack) ... MakeMulleSpeak #shopFull       (02d009-02d011)
...
moveToDifferentPile: if full -> flowBack + #pileFull           (02d013-02d015)
```
  Limits from 00.CXT `junkPileHandlers.new`: `Pile1..6 = 50, shopFloor = 15, yard = 20`.
- Effects: unlimited garage floor and piles; no refusal; Mulle's `Reject` sort sounds when a pile holds 30 or more parts, and his random idle chatter (1 in 250 per frame, 02d001 to 02d008) never occur.
- Fix: add the counts and talk lines.
**F3 WRONG – The car in the yard is 28 px too high**
- JS: `yard.js:234` → `new MulleBuildCar(this.game, 368, 240, null, true, true)`.
- Score `04_DXR`:
  - ch27 (sprite 26 = CarStart 19 + chassis 7) shows castLib3 member 196 at **(368,268)**.
  - ch39 (sprite 38, Mulle in car) shows 00.CXT member 245 at **(368,268)**.
  - `DrawCar.drawCar` uses the chassis loc as `theOffset`. For comparison, the garage `03_DXR` ch18 is at (368,240).
- Fix: `new MulleBuildCar(this.game, 368, 268, …)`. The crash positions (`yard.js` crash) need the same review.

### D2. WRONG: pile drops and moves use random positions instead of valid ones
- JS: moving to a neighbour pile or the door puts the part at a random x and y = 240; a drop inside the pile uses the sprite position `contains(this.x, this.y)` and tweens to a random point in a drop rect if outside (`objects/carpart.js:824-840`).
- Lingo: 02.DXR `PileBH.releasePart` / `checkPoint` / `flowBack`. Position tests use the mouse point, keep the part's bottom at or above the pile's lowest line, reject positions that would overlap the pile door (`rects[#PileDoors]`), and slide the part to the corrected position.
- Effect: parts can appear under the door image or below the visible floor. MINOR/WRONG.
**F4 WRONG – Junk-yard Mulle (head and body) is wrongly placed on piles 3 and 4**
- JS: `scenes/junk.js:20` → `3: { mulle: { pos: [90, 309] } }`, and `:21` → `4: { mulle: { pos: [561, 229] } }`.
- Score `02_DXR`:
  - ch102 (body, members 141/142) and ch103 (sprite 102 = #Mulle, the head) sit at frames 21-30 **(99,319)** and frames 31-40 **(561,299)**.
  - Piles 1, 2, 5 and 6 match.
- Fix: pile 3 → [99,319]; pile 4 → [561,299].

### D3. MINOR: part description is not guarded
- Lingo: `releasePart` plays the description only when the mouse stayed within a 4 px box and `partId <> tmpId`. The JS replays on every short click. Cosmetic.
**F5 WRONG – The toolbox dialog is drawn 40 px too high**
- JS: `garage.js:445` → `new MulleSprite(game, 320, 200)`. The buttons at `:467-476` (`button(1,165,85,80,135)` …) are shifted up with it.
- Lingo:
  - `03 Dir.new` and `04 Dir.new` both do `set the loc of sprite getProp(spriteList,#fDialog) to point(320, 240)`. In `02_DXR`, ch115 is at 320,240.
  - `FDialogBH.startMeUp` → `rectList [rect(161,129,247,263), rect(279,136,340,263), rect(371,135,443,263), rect(465,204,521,310)]`.
- Fix: put the popup at (320,240). Use these rects: 1: (161,129,86,134), 2: (279,136,61,127), 3: (371,135,72,128), 4: (465,204,56,106).

### D4. MINOR: `objects/junkpile.js` (`MulleJunkPile`) is dead code
- Nothing imports it.
**F6 MISSING – Mulle's line when driving out of the garage**
- JS: `garage.js:236-241` starts the `yard` scene right away, with cutscene 67. Nothing in `source/src` plays `03d009v0` or `03d010v0`; both exist in `garage-audio.json`.
- Lingo: frame "garage" (40) has frame script `BehaviorScript 30` → `case random(2): play "03d009v0" / "03d010v0"`. Frame 41 has `BehaviorScript 32` → `if finished(transitionSound) then go(1,"04") else go(the frame)`.
- Fix: after the road-legal check, block input and show member 67 (`00b009v0`). Play `rnd.pick(['03d009v0','03d010v0'])`, then start `yard` when it finishes.

---
**F7 MISSING – Buffa is absent from the junk yard**
- JS: `junk.js` has no Buffa at all.
- Lingo / score:
  - `02 Dir`: `#Buffa: 103`.
  - `02_DXR` ch104 shows 00.CXT member 174 at (303,377) on all pile frames 1-60.
  - `00.CXT BuffaBH` gives him idle behaviour: random(100) per frame → walk left, walk right, `#Talk`, or `#GetDown`→`#Sleep`; asleep he gets up at random(30) per sleep loop.
  - Clicking him in `#Wait` triggers a random move; clicking while asleep → `#GetUp`.
  - `changePile`: walks in from x 500 (moving left) or x 140 (moving right).
  - `PileBH.GoLeft`/`GoRight` call `changePile(±1)`.
- Fix: add a Buffa actor at (303,377) with this behaviour. The walk/sleep frames are [UNVERIFIED]: the Buffa anim chart is not in `audit/lingo` (`BuffaShopAnimChart.ls` is empty).

## E. Yard (04.DXR)
**F8 MISSING / WRONG – Yard Buffa is frozen; member and position differ**
- JS: `yard.js:200` → `new MulleActor(this.game, 320, 222, 'buffa')`. It plays no animation and has no click handler.
- Lingo / score:
  - `04_DXR` ch59 (sprite 58 = #Buffa) shows 00.CXT member **174** at **(330,222)**.
  - `04 BuffaYardBH`: random(100) per frame → `randomMove(3)`, choosing walk right, walk left (only after he went right), or `#GetDown`→`#Sleep`; a sleeping Buffa gets up at random(30).
  - `mouseUp`: in `#Wait` → random move; asleep → `#GetUp`.
- Fix: place him at (330,222) and add the same idle/sleep/click logic the garage Buffa already has (`garage.js:313-327`). Walking frames are [UNVERIFIED].

### E1. MISSING: gift package, note and postal parts
- JS: no use of `gifts` except `savedata.js:68` `this.gifts = []`. No package sprite, note, or Mulle package speech in `scenes/yard.js`.
- Lingo: 00.CXT `User.new`: `set gifts to [[27, point(462, 179)]]`. 04.DXR `startMovie`:
```
checKPostal()   -> adds every available #Postal part to the gifts
if the gifts of the user <> [] then
  MakeMulleSpeak #Package   (04d013-04d015)
  member 04b004v0 shown at point(180, 410)
```
  `packageBH`: click plays the note sound `04d023v0` and shows `04b006v0`. `noteBH.mouseDown`: `addYardPart(user, #yard, tmpId)` for every gift, `gifts = []`.
- Result: the new-game package with part 27 never appears, and nothing is delivered by post. Part 27 is in the JS Figge list (`savedata.js` JunkMan), so it still reaches the player later.
- Fix: port the package sprite, `Package` speech, note click, and the delivery into the yard. Persist `gifts` in `toJSON` (it is currently omitted: `savedata.js:200-210`).
**F9 WRONG – Camera and album hover highlights never appear**
- JS: `garage.js:273-290` uses `MulleButton.fromRectangle(…, { imageHover: ['03.DXR', 104] / 103 })`.
  - `MulleButton` only calls `game.add.existing(displaySprite)` when `imageDefault` is set (`button.js:22-25`), so the hover member is applied to a sprite that is never on stage.
  - That sprite would also sit at (589,62) and (383,41) instead of (320,240).
- Lingo:
  - `03 SaveCarBH.mouseEnter` → `set the loc of sprite #HighLight to point(320,240)`, member `"03b006v0"` (104), plus `02e011v0`.
  - `FetchCarBH` does the same with `"03b004v0"` (103).
  - On `mouseLeave`, the highlight becomes `"dummy"`.
- Fix: give each hotspot a highlight `MulleSprite(320,240)` that is shown on over and hidden on out.

### E2. MISSING: mission phone and mail (and the yard mailbox)
- JS: `scenes/yard.js:45-52` `alert('Mission')` stub; `user.mail` is never set except by a cheat button. `load.js` loads `MissionsDB`, nothing uses it. Garage has no phone.
- Lingo: 00.CXT `Missions` (`checkMissions` runs when `nrOfBuiltCars mod 2 = 0`, `missionIsComing = 1`), 03.DXR `startMovie` (telephone) and 04.DXR `startMovie` (mail). There are 8 missions in `missions.hash.json`, 4 telephone and 4 mail. Each plays a narrated hint sound and logs `givenMissions`.
- Fix: a mission scheduler plus the phone shake (03e001v0 + 03b002v0) and the mail sprite.
**F10 WRONG – A part pulled off the car does not follow the cursor; snapping and drops use the sprite position, not the mouse** [found by reading the code]
- JS:
  - `garage.js:296-304` places the new junk part at `fg.worldPosition + regPoint` and calls `startDrag`. Phaser CE keeps the sprite-to-pointer offset when `lockCenter=false` (`carpart.js` `enableDrag(false)`).
  - Most parts use `offset [0,0]`, so their fg position is the car origin (368,240). The junk view therefore appears with its top-left near (368,240) and keeps that offset while dragged.
  - The snap test `carpart.js:296` uses the `x, y` passed by `onDragUpdate`, which is the sprite position, not the pointer.
- Lingo: `03 DragPartBH.exitFrame` → `set the loc of sprite to the mouse; checkSnapRects(me, mouseLoc)`. `letGoOfPart`/`correctPosition` use `point(mouseH, mouseV)`. The junk pile's `PileBH.putOnTop` also uses the mouse point.
- Fix: on grab (floor, car or pile), set `part.position` to the pointer before or at drag start (regpoint under the mouse). Run the snap and drop tests on `pointer.x/y`.

### E3. WRONG: yard capacity and overflow rule are absent
- JS: `scenes/yard.js:170-194`, `savedata.js:128-140` `addPart('yard')` gives random positions anywhere in 0..640 by 0..480 with no count limit.
- Lingo: `User.addYardPart`:
```
if checkFull(..., #yard) then
  set removeId to getPropAt(getaProp(junk, #yard), 1)   -> oldest yard part
  removeJunkPart(user, #yard, removeId); addJunkPart(me, #RandomPile, removeId)
```
  Limit `yard = 20`; `DrawJunkBH.drawJunk` renders at most 20. Positions come from `setPartPosition(#yard)` (rect 290..580 by 400..445). Parts left of x = 290 slide right.
- Effect: parts delivered by Figge, destinations and the post can pile up anywhere, including over the doors, and more than 20 are allowed.
- Same limit is missing when dragging a yard part to the garage door: original `letGoOfPart` checks `shopFloor` 15 and says `#shopFull` (04d016 to 04d018), keeping the part in the yard. The JS (`yard.js:179-191`) puts it on the floor unconditionally.
## MINOR

### E4. MINOR: Figge remark in the yard
- JS: `scenes/yard.js:103-107`, only without the car, uses `user.figgeBeenHere` (never persisted).
- Lingo: `04.DXR startMovie`: speaks `#FiggeRemark` (04d021v0) in both layouts (car or standing Mulle) and only if there is no pending gift.
**F11** While snapped, the preview is the dragged sprite (`carpart.js:317`, `setImage('UseView')`, at the top of `junkParts`). It draws above every car part and shows no `UseView2`.
- Original: `PartsCommon.showUseView` puts UseView and UseView2 on the car's layer sprites `CarStart + layer`, with +2 when layer > 17.
- Fix: show the preview inside the car group at `snap.fg`/`snap.bg`, including UseView2.

---
**F12** Only the front sprite of a car part can be grabbed (`buildcar.js:138`). The back sprite (`:165-180`, e.g. the back halves of wheels and bodies) has no input.
- Original: `freeOrBindParts` activates or deactivates both layers (`repeat with n = 1 to 2`).
- Fix: give `sprite_bg` the same input and bound check as the front.

## F. Figge deliveries
**F13** Draw order in the garage: Mulle and Buffa are added after the car (`garage.js:309,313`), so they draw over car parts.
- Original: `#Mulle: 6`, `#Buffa: 7`, `#CarStart: 10` → the car draws over them. Figge is sprite 8, also under the car.
- Fix: add Mulle and Buffa before `this.car`.

### F1. WRONG: Figge visits too early and with no stock check
- JS: `scenes/garage.js:353-359`, `figgeGiveParts` `:127-145`. The Figge sequence runs whenever `NrOfBuiltCars % 3 === 0 && figgeIsComing`.
- Lingo: 03.DXR `Dir.checkFigge`:
```
set NotMetHim to getUserProp(the user of gMulleGlobals, #Visited92)
if not (NotMetHim = #NoProp) then
  calcCurrentlyAvailable(the externalParts ...)
  if count(getCurrentlyAvailable(..., #JunkMan)) > 0 then
    if ((nrOfBuiltCars mod 3) = 0) and (figgeIsComing = 1) then  -> doFigge
```
- Differences:
  1. He only comes after the player has entered destination 92 (Figge's place; `Destination.EnterInnerRadius` sets `#VisitedNN` for every destination). The JS never records any `Visited…` flag.
  2. He does not come if the JunkMan list is exhausted. The JS still plays the cutscene, and gives nothing.
  3. The original can be skipped with a click (`interuptFiggeBH`, `Interupt`). The JS cannot.
  4. Order with missions: a due telephone mission is skipped when Figge is due (`not ((nrOfBuiltCars mod 3 = 0) and figgeIsComing = 1)`). If a phone mission runs, the Figge check is not made on that entry (`EnterShopEvent`).
- Fix: write `Visited<DirResource>` into user props when a destination is entered (needs AuditMapDest coordination); gate Figge on that flag and on stock.
**F14** The phone mission rings when the original would hold it back.
- JS (`garage.js:350-354`): Figge needs the full condition; otherwise `startPhone`.
- Original `03 Dir.startMovie`: the telephone is skipped whenever `nrOfBuiltCars mod 3 = 0 and figgeIsComing = 1`, even if Figge can't come (92 not visited, or no JunkMan parts left).
- Fix: `else if (!(user.NrOfBuiltCars % 3 === 0 && user.figgeIsComing) && startPhone(...))`.

### F2. UNVERIFIED: JunkMan / Random / Destinations lists
- JS: `savedata.js:142-165` hard-codes the lists; `ExternalPartsDB` is not in the extracted Lingo (it lives in the data cast). Cross-check with `MovieScript 59.leftOvers` ("For Figge" = `largePartsList`) shows the JS list is plausible but not identical (JS adds 89, 120, 185, 290, 297, 132, 216 and leaves out 283 and 306 as destination parts). Order, which decides which three parts come first, cannot be verified.
- Original random rewards (`Object.getOnePart`) take `getAt(tempAvail, 1)`, the first available in list order, not a random pick. The JS `getRandomPart` (`savedata.js:167-171`) uses `rnd.pick`. MINOR.
**F15** The garage background is member 33 (`garage.js:194`), which has the phone painted in. The score shows member **101** (no phone) plus the small phone sprite 102 at **(319,240)** (`03_DXR` ch2/ch3).
- JS adds the shaking phone only during a mission (`missions.js:36-38`, x 320↔322), so a painted phone shows under the shaking one. The original shake is 319↔321 (`Missions.loop`, ±2 px).
- Fix: use background 101, keep phone sprite 102 on stage at (319,240), and shake it ±2.

---
**F16** Clicking Mulle while he talks restarts the hint (`garage.js:347` → `hint`, no guard). Original `MulleShopBH.mouseUp` only acts in `mode = #Wait` with `activeClick`.
- The same applies to the empty yard mailbox (`missions.js` click → talk). Original `MailBH.report` requires `mode = #Wait`.

## G. Garage Mulle (voices and reactions) and misc UI
**F17** Clicking Mulle in the junk yard makes him chat (`junk.js:133`, `onInputUp` → `chat`). `02 MulleJunkBH` has no mouse handler, so he says nothing in the original. Remove the handler.

### G1. MISSING: most of Mulle's garage behaviour
- JS: `scenes/garage.js:333-337` Mulle is a plain sprite; no click behaviour; no idle chatter.
- Lingo: 03.DXR / `BehaviorScript 23 - MulleShopBH` and `Dir.startMovie`.
  - `yourTurn` (03d028v0) on the very first garage visit with `[1,82,133,152]`;
  - `InspireYou` (03d052 to 056) with 1/6 chance on entering;
  - random idle talk from three lists by car size: 12 or more parts = `greatSounds` (03d037, 038), 8 or more = `okSounds` (03d034 to 036, 061), else `startSounds` (03d027, 060, 062);
  - clicking Mulle plays one `leadSounds` hint for what the car lacks (no wheels 03d005 to 007 / 011 / 012, no brake 03d018, no engine 03d013, no battery 03d014, no fuel tank 03d015, no gearbox 03d016, no steering 03d017, no horn 03d019, no exhaust 03d020, no lamps 03d021);
  - `fullPile` (03d033v0) and `noSeat` (03d039v0) when leaving or dropping.
- Present in the JS and consistent: the "no free point" protest (03d040 to 042, `carpart.js:586-588`, counted in drag-update ticks instead of the original ~14 frames), part description on click, and the Figge talk order (03e009, 03d043, door 02e016, 03d044, 03d045, 03d046, door 02e015, 03e010).
- Fix: port `MulleShopBH` with `leadSounds`, random talk and the `checkEquipment` calls.
**F18** Clicking a yard part makes Mulle describe it (`carpart.js:431-432` runs for every scene). Original `04 PartsCommon.letGoOfPart` has no description. Turn this off in the yard.

### G2. MINOR: toolbox popup
- JS: `scenes/garage.js:393-407`. Trash does not close the dialog (see C1). Quit goes to the menu; the original goes to movie 12 which quits the application.
- Toolbox missing in junk (02) and yard (04); original `ToolBoxBH` is used in 02, 03, 04, 05.
**F19** Junk arrows have no hover sound (`junk.js:101-114`). Original `Sign.mouseEnter` plays `02e011v0`; add `soundHover: '02e011v0'`.
- Also, the junk door and arrows have no `cursorHover`/`cursorDrag`. `carpart.js:253` sets `cursor = cursorDrag` (undefined), and `onDrop` sets `cursor = cursorHover` (undefined), so after a drag they lose the Click cursor.
- Original `02 DoorBH`: `c_click`, or `c_MoveIn` while dragging. Set `cursorHover = 'Click'` and `cursorDrag = 'MoveIn'` on the door.

### G3. MINOR: sort order of equal layers
- `buildcar.js:119-121`, `:160`, `:200`: the chassis gets `sortIndex` 8 (fallback) while its original layer is 7; parts on #a19 (74, 178, 220, 271) have `fg` = 8 and tie with it. The comparator returns 1 on equality, so the order of ties is arbitrary. [UNVERIFIED visually] Also `bg` = 0 (#a13 wheels) is treated as falsy and becomes 7 instead of 0.
**F20** Junk slide-back takes 250 ms with no landing sound (`junk.js:138-141`).
- Original `PileBH.exitFrame`: 10 frames (833 ms), then `kickPartSound #InternalGround`.
- On a valid drop, the original skips the sound while Mulle is talking (`currentAction <> #none`).

---
**F21** Moving a part to the neighbouring pile accepts a pile holding 49 parts. Original `PartBH.moveToDifferentPile` rejects when `max <= count + 1`. Use `count >= 49` for moves between piles.

## H. Album, camera and saved cars
**F22** After reloading, piles and the shop floor draw parts in part-id order (`junk.js:166`, `garage.js` `for…in`). The original property lists keep insertion order (the last dropped part on top). The yard already stores `t`; do the same for piles and `shopFloor`.

### H1. WRONG: `page in savedCars` is true for empty pages after reload; clicking them throws
- JS: `util/LoadSaveCar.js:77-79` `isSaved(page) { return page in this.game.mulle.user.savedCars }`, with `saveCar` doing `savedCars[page] = ...` on an array.
- After a save and reload, `JSON.stringify` turns the holes into `null`, so `in` is true for every index up to the highest page. `showSavedCar` then calls `loadCar` (`:50-60`), which does `'parts' in null` and throws a TypeError. Pages 1 to N-1 also show as "occupied" in `buildPages`.
- Fix: `savedCars[page] != null`.
**F23** Yard with a full shop floor: JS puts the part back at the drag start (`yard.js:82`). Original `04 letGoOfPart` stores it at the drop point (`addJunkPart(#yard, id, onDoorWhere)`) and then lets it fall into the yard strip.

### H2. WRONG: loading a saved car can lose parts (`in` on an array)
- JS: `scenes/album.js:132-141`: `if (!(partId in parts))`, where `parts` is the saved car's part list. `in` tests indexes, not values.
- Effect: any current-car part whose id is less than the saved list length is treated as "in the saved car" and is not returned to the junk. With a saved car of about 12 parts these ids are 1 to 11, including engines 3, 4, 7, 8, 10, 11 (morph results of 2, 6, 9). Such an engine is lost permanently.
- Lingo: 06.DXR `Dir.loadCar`:
```
trash(the car of the user)                       -> everything goes to random piles
fromList(the car of the user, theOption)
repeat with partId in getParts(the car): if partId > 1 then removeJunkPart(user, VOID, partId)
```
- Fix: use `parts.includes(partId)`, or just follow the original order: trash all, set parts, remove from piles.
**F24** Trash from the yard or junk yard (`garage.js:~469` → `state.start('garage', …, 'trash')`): JS plays an AfterTrash line and skips phone, Figge and greeting. Original `FDialogBH` outside 03 → `go(1,"03")`, a normal `startMovie`, with no AfterTrash line.

### H3. WRONG: album load differs further from the original
- Redundant parts go to `Pile1` at random screen positions (see C1) instead of random piles.
- `CacheList` is not saved with the car and is not restored (original `Car.toList` includes `cacheList`).
- No "replace this car?" dialog when pasting onto an occupied page (original `ReplaceScript`; JS `pasteCar` `album.js:114-122` overwrites directly).
- `Export car not implemented` (`album.js:247`) is a `console.warn` stub; the Lingo exports through FileIO. MISSING.
**F25** Toolbox timing:
- Dialog hover voice: the original waits 10 frames (`FDialogBH.loop`, `loopcount = 10`); JS plays it immediately.
- Toolbox slide: the original moves 4 × 11 = 44 px over 4 frames, leaving the rect (560,400,800,650) to slide back; JS moves 40 px in 200 ms.

### H4. OK: hooks
- Garage hotspots to the album (`garage.js:298-316`, `car_camera` = save mode, `album` = load mode) match `SaveCarBH` (marker "06") and `FetchCarBH` (marker "07"). [UNVERIFIED which hotspot is which in the original score]
**F26** The "your turn" line (`03d028v0`) depends on persisted `visitedGarage` (`garage.js:355-358`). Original: the per-session `justStarted`, cleared only when the line actually plays.

---
**F27** Figge visit:
- The JS blocker is active from the knock (`garage.js:95`), so one click skips the whole visit.
- The original interrupt sprite becomes clickable only after `leaveStuff` (when the door opens).
- On interrupt, JS removes Figge with no exit animation.
- The door sounds `02e015v0` and `03e010v0` play at the same time in the original; JS plays them one after the other.

## I. Checked and found correct
**F28** Grabbing a floor part that lies inside a snap zone snaps it right away. Original `DragPartBH.justStarted` blocks snapping until the cursor leaves every snap rect; JS applies this only to parts just taken off the car.

- `Car.updateProperties`: sum rules for Weight, break, Grip, Strength, FuelConsumption, FuelVolume, ElectricConsumption, ElectricVolume, Comfort, FunnyFactor, LoadCapacity; max rules for Steering, acceleration, speed, EngineType, HornType; 0/1 flags for Horn, ExhaustPipe, Lamps, Pedals. (Exception: Durability, A3.)
- `criteria` thresholds (MudGrip 8, HolesDurability 3, BigHill 3, SmallHill 2) match 05.DXR `convertCarProps` (input value aside, A3).
- Starting car `[1, 82, 133, 152]` and the initial six piles in `SaveData.setDefaults` match 00.CXT `InitialJunkDB` exactly.
- Detach returns the master (`newId = partData.master`) like `grabbedPart`; trash un-morphs and skips chassis 1 like `Car.trash`; `hasPart` (piles, floor, yard, car including morph masters) matches `User.findPart` except gifts.
- Morph handling at attach time: the JS offers each `MorphsTo` entry and attaches the morph id actually snapped (`carpart.js:597-630`), equal to `generateSnapRects` over `getMorphList`.
- Part drop sounds by `Weight` (1 / 2-3 / 4-5) match `SharedSound.kickPartSound` for floor and car (junk-door drop excepted, C2).
- Figge sequence order and the 3-parts-per-visit rule match `FiggeShopBH.leaveStuff`.
- 18.DXR (world chooser) only matters when `nrOfWorlds > 1`; `worlds.hash.json` has one world, so no finding. 12.DXR is the quit movie.
**F29** Clicking the gift parcel doesn't stop Mulle's speech or check whether he is talking. Original `packageBH.mouseDown` requires `gCurrentSound = EMPTY`, then does `stopAllEffects`.

## J. Stubs, TODOs and warnings in this area
**F30 [UNVERIFIED]** The crash scenes use fixed pictures in the score: fence frames 65-68 show member 81 at (449,257); offroad frames 85-88 show member 88 at (74,260). These are not in `site/assets`. JS draws the player's car tilted at 268 / 412 (positions mirrored).

- `scenes/yard.js:45-52`: `alert('Mission')`, `user.mail` stub (E2).
- `scenes/album.js:247`: `console.warn('Export car not implemented')`.
- `objects/junkpile.js`: dead legacy class (D4).
- Not persisted in `SaveData.toJSON` (`savedata.js:200-210`): `gifts`, `figgeIsComing`, `missionIsComing`, `toYardThroughDoor`, `Saves`, `figgeBeenHere`. A reload between building a car and the next garage visit loses the pending Figge or mission visit. `fromJSON` (`:178-193`) writes `undefined` into those fields.
- `OwnStuff` is an array of names (original: property list `#name: value`); fine for the flags in use.
- `console.log('default', ...)` in `objects/carpart.js:406` fires for every part spawn (noise only).
**F31 [UNVERIFIED]** The yard drive hotspot is `carClick` sprite 101: member 35, which Dir moves to (50,15), size 170×149. JS uses member 16 at (320,240), covering 46..218 × 95..185. The regpoint of member 35 is unknown.

## K. Suggested fix order
**F32 [UNVERIFIED]** The yard background in the score is member 145 (`04_DXR` ch2); JS uses 37. Member 145 is not in the assets.

1. Covers rule plus `areTheseFree` semantics (A1), snap offsets (A2), durability (A3), steering formula (A4).
2. Garage/yard leave rules and Pedals/electric branches (B1), clearCar on parts change (A7), cache lifetime (A8).
3. Junk limits and pile selection (C2, D1, E3), trash (C1), `myLastPile` (C2).
4. Album bugs (H1, H2).
5. Gifts/package and Figge conditions (E1, F1), missions (E2), Mulle garage chatter (G1).
## Checked and correct
- Attach rules:
  - Requires, Covers, new points (multiset, first offset kept).
  - Morph choice (first free candidate), master on detach.
  - Bound parts (from part 2), the ±40 snap rect around view middles.
  - Layers, including bg -1 and the driver layer (no part layer 18, so Mulle at 18 doesn't clash).
  - Snap offsets.
- `Car.updateProperties` sums and max/min rules. No part has durability 0. Weight 6 (part 160) only affects totals.
- Road-legal rules: `#a1`/`#a13` free → `03d011v0`; Comfort 0 → `03d039v0`.
- `startSounds`/OkToRun, refusal lines `04d002/003/004/022`, crash choice (fence / offroad / random).
- Engine sounds 1-9, built-car counter via `enterParts`.
- Mulle lines:
  - Hint list (`03d005-007` / `011-012` + `13-21` in order).
  - Idle pools (`27/60/62`, `34/35/36/61`, `37/38`; 1/250 per frame).
  - Inspire line on entry at random(6).
  - noPoints protest after 14 frames (`03d040-042`), cancelled on drop.
  - Full pile `03d033v0`, AfterTrash `28-31`.
- Weight sounds (`00e001-006`, `03e003v0-2`), the tables in `junkpileHandlers` (rects, PileDoors, capacities 50/15/20), `getRandomPile`, `setPartPosition`, `checkPoint`, `correctPosition`.
- Yard overflow (oldest part → random pile), trash (master to random pile, starter parts by build count, floor parts kept).
- Pile navigation: wraparound, `myLastPile`, backgrounds 66/71/70/69/68/72, doors 85-95.
- Junk Mulle pools: think/sort at ≥30, shopFull `02d009-011`, pileFull `02d013-015`.
- Garage doors (members 34-39, hover sounds, cursors, cutscenes 70/67/68/86/83/81), yard doors (13/14, 40/41, cutscenes 00b011/015/016/008).
- Mailbox (42/43/44, `04d001`, `04d020` → letter, close after sound), gift package (`04b004v0` at 180,410, note `04b006v0`, `04d023v0`, Postal → gifts, Figge remark `04d021v0`).
- Figge condition and sequence, parts left (first 3 JunkMan to the yard).
- Phone flow (`03e001v0` → member 100 → mission sound), mission selection (even counter, `missionIsComing`).
- Positions: toolbox 657,432; garage Mulle 118,188; yard Mulle 67,173; garage car 368,240.

### Critical Files for Implementation
- `source/src/objects/carpart.js` — physics on entry, drag anchor and pointer-based snapping, snap preview, yard description.
- `source/src/scenes/yard.js` — car y (268), yard drop strip and falling, Buffa, shopFull return.
- `source/src/scenes/garage.js` — exit line, toolbox dialog position, camera/album highlight, background 101, phone vs Figge, draw order, hint guard.
- `source/src/scenes/junk.js` — Mulle pile 3/4 positions, Buffa, arrow sound and cursors, slide timing and sound, no Mulle click.
- `source/src/objects/buildcar.js` — back-layer grabbing, in-layer snap preview.