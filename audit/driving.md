# Audit: DRIVING subsystem (world-map car), Lingo `05.DXR` vs JS port

Scope read: all of `05.DXR` (CarDriving, Wheels, DrivingHandlers, OutOfFuelScript, DisplayCar, KeyHandlers, KeyStuff, Dir, ShowCarDriving, ShowOffScript, PetrolBH, KPHBH, MedalBH, FDialogWorldBH, 05CursorBH), `00.CXT` Car/Part/Object/Destination/World scripts, and the driving-related bits of `04.DXR` (OkToRun) and `92.DXR` (ExtraTank).
JS: `objects/drivecar.js`, `scenes/world.js`, `struct/cardata.js`, `objects/mapobject.js`, `struct/world.js`, `objects/mapobjects/Gas.js`.
Lingo paths below are relative to `audit/lingo/05.DXR/05/casts/Internal/` unless stated; JS paths relative to `MulleJS/source/src/`.

## Ground truth established during the audit (used by several findings)

* **Movie frame rate = 12 fps** [UNVERIFIED as a documented field: `DRCF` config chunk of `05.dir`, offset 0x36 = `0x000c`]. Corroboration: the port's quick speed factor `speed*20/25` = Lingo `speed*100*20/10 /100` × 0.4, and 0.4 = 12 fps / 30 Hz (the port's logic loop is 30 Hz, `drivecar.js:117`). So the port's authors scaled speed per tick by 0.4. Correctly scaled values: speed ×0.4, acceleration/brake per tick ×0.16, steering per tick ×0.4, time constants ×2.5.
* **Topography data** (decoded from `site/assets/topography/topography.png`, R channel): values are `0` (flat), `1..11` (altitude), `16` (holes, alt 0), `32` (mud, alt 0), `240` (wall). Altitude is an absolute level, not a slope; whole tiles (30t005, 30t006) and large plateaus of many tiles (2,3,4,7,10,11,12,16,17,23,26) sit at altitude 3..11.
* **Slope (front−middle altitude difference, wheel offset 5 topo px) in the data**: max 2 almost everywhere (≈600 px in tile 5, ≈300 tile 6, ≈400 tile 11, …); `>2` occurs in only 6 px of tile 23. I computed it with the exact Lingo `wheelPositions` table.
* World edge openings: free (non-wall) pixels exist at the world's outer border at tile 4 (top, 27 px at y<3), tile 30 (bottom), tile 12 (right), tile 13 (left).

---------------------------------------------------------------------------

## FINDINGS

### BREAKS

**B1. Hill logic blocks weak cars on every tile at altitude ≥3 (whole NE hill tiles unreachable). Original never blocks.**
* JS: `objects/drivecar.js:463-481` (`altitude = checkNext % 16; if (altitude > 2) … if (!criteria.BigHill) {setOk=false; speed=0}` and `else if (altitude > 1) … criteria.SmallHill`), criteria in `struct/cardata.js:191-199`.
* Lingo: `ParentScript 5 - CarDriving` / `checkTerrain`:
  ```
  set inclination to getAt(info, 3) - getAt(info, 4)        -- front altitude MINUS middle altitude (slope), not absolute
  if inclination > 2 then ... if getProp(quickCarProps, #Strength) <= getProp(criteria, #BigHill) then setSpeed(me,0) stepback(me,1) return 0
  else if inclination > 1 then if getProp(quickCarProps, #Strength) <= getProp(criteria, #SmallHill) then ... return 0
  ```
  and `convertCarProps` first turns `criteria` into 0/1 flags (`setProp(criteria,#BigHill, 1|0)`; confirmed in `.lasm` lines 481-505). So the stop test is `Strength <= 0/1` → only Strength 0 can ever be stopped. In the original no car is ever blocked by hills; slopes of 2 only slow you (speed ×0.9/frame uphill).
* Difference: JS compares **absolute altitude** to the thresholds (3 / 2) and stops (`speed=0`, move rejected). With the actual topography, any car with summed Strength ≤3 can never enter tile 30t005/30t006 or cross altitude-3 plateaus (and Strength ≤2 stops at the first altitude-2 ramp pixel). That makes parts of the map (and the destinations there) unreachable for normal early cars.
* Fix: drop the absolute-altitude test. Compute `inclination = altFront − altMiddle` (front = pixel at `position + wheelPositions[dir]`, middle = pixel at position, both in topo px), use it for sprite tilt/speed (below) and only apply the (effectively never true) stop rule `Strength <= 0`.
**Summary**
- The core driving physics port is close to the original. Constants, speed, hits, terrain, borders and map changes match per tick, with three exceptions: D1, D3 and D4.
- The biggest feel bug is D1: a held accelerator keeps working after forced stops, so the car jitters against Stop signs, cows, hills and closed map edges instead of stopping dead.
- D2: every map object measures distance from the car's ground position instead of the drawn position (y − 3×altitude), so trigger circles are shifted on raised ground.
- Other notable gaps: pedal fallback speed is half the original (D5), the fuel needle is wrong with the extra tank (D6), the show-off demo has no engine sound (D7), and the map, objects and real car show behind the tutorial plate (D8).
- The rest are minor (D9–D22).

**B2. World-edge crash/freeze: no validation that the neighbouring map exists.**
* JS: `drivecar.js:551-564` sets the new position first and then calls `state.changeMap(b)`; `scenes/world.js:106` `this.activeWorld.getMap(newX,newY)` → `struct/world.js:12` `this.map[y-1][x-1]` throws `TypeError` for y∉[1,5] / x∉[1,6] (or `map.MapId` of undefined). The throw happens inside a Phaser timer event (game update) so the loop dies (Phaser 2 does not reschedule RAF after an update exception) [UNVERIFIED runtime effect, exception is certain].
* Lingo: `CarDriving.step`:
  ```
  set temp to checkBorders(wheels, direction, forwardBackward)
  if listp(temp) then
    if integerp(getNewMapId(the world of gMulleGlobals, temp, #Relational, 1)) then ... changeMap(gDir, temp) ...
    else stepback(me, 1) setSpeed(me, 0)
  ```
  (`World.getNewMapId` returns `#InvalidYIndex/#InvalidXIndex` outside the grid.)
* Reachable: tiles 4 (top), 30 (bottom), 12 (right), 13 (left) have free pixels on the world border.
* Fix: before changing map, check bounds (`getMap` returns null); if invalid: `stepback(1)`, `setSpeed(0)`, don't move position.
# Deep audit: world map driving and map objects (05.DXR)

**B3. Cars that cannot drive in the port but can in the original (electric engine, pedal car) – no electric support at all.** (Cross-subsystem gate; recorded here because it decides whether driving is possible.)
* JS: `struct/cardata.js:205-250` `isRoadLegal` (called from `scenes/garage.js:251`) requires `fuelconsumption !== 0`, `electricvolume !== 0`, `fuelvolume !== 0`, `acceleration !== 0`, `break !== 0`, `steering !== 0`, tires. `updateStats` (`cardata.js:168-185`) creates no `electricvolume/electricconsumption` quick properties; `drivecar.js:144-145,309` only knows one `fuelCurrent`, and `fuelCurrent <= 0` immediately ends the drive.
* Lingo: `04.DXR / BehaviorScript 33 - MulleCarBH / setMulleSpeak` (the actual gate, OkToRun, in the yard):
  ```
  if getaProp(carProperties, #Pedals) = 0 then
    if acceleration = 0 -> 04d004 ; if EngineType = 0 -> 04d022 ; if ElectricVolume = 0 -> 04d003
    if FuelVolume = 0 then if EngineType <> 3 then 04d002
  else set startSounds to []      -- pedal car: always OK
  ```
  and `CarDriving.convertCarProps/fillErUp/step` keep two tanks `fuel = [gas, electric]`, electric-only (EngineType 3, parts 102/103) cars have no petrol at all; hybrid cars switch engine when one tank empties (`updateEngine(#NoGas/#NoElectricity)`, sounds 05d015v0 / 05d016v0, pedal car 05d017v0, all-empty → `OutOfFuel`).
* Difference: electric-only and pedal cars are refused at the garage door (03d013v0/03d014v0…) and hybrid behaviour is absent. Pure-petrol cars additionally need a battery (`electricvolume`≠0) in the port; the original `OkToRun` also requires `ElectricVolume>0` for non-pedal cars (that part matches), but not `FuelConsumption`.
* Fix: replace `isRoadLegal` with the `setMulleSpeak` OkToRun rule; add `ElectricVolume/ElectricConsumption` quick props (`vol*100*15`, consumption as in `convertCarProps`), a 2-element fuel array and the `NoFuel/NoGas/NoElectricity` flow incl. `updateEngine` (engine parts with `Strength>0` of the exhausted type removed from speed/Strength/EngineType).
## Findings

### WRONG (player-visible differences)
**D1 · WRONG · Held throttle survives forced stops**
- JS: `scenes/world.js:638` `car.changeSpeed(Number(forward) - Number(reverse))` and `:640` `car.changeSpeed(mouse ? … : 0)` run every tick, so the car accelerates again on the very next tick after `setSpeed(0)` or `programControl`.
- Lingo:
  - `05/KeyHandlers.ls myidle` calls `keyDown(gDir,#up)` only when `acc` goes from 0 to 1 (edge-triggered; arrows via KeyPoll, shift, mouse).
  - `CarDriving.ls setSpeed` does `set acceleration to 0`.
  - `setSpeed(0)` is called by: Stop `EnterInnerRadius`, Cows/Goats (horn not allowed), Hill, WBridge (broken bridge), the hill block in `checkTerrain` (`setSpeed(me, 0)`), the closed-edge block in `step` (`stepback(me,1)` / `setSpeed(me,0)`), and Gas/Destination enter.
- Player-visible: in the original the car stops dead and stays stopped until the key or mouse is released and pressed again. In JS, holding forward makes the car creep and jitter into Stop signs, cows, hills and closed map edges (stepback, re-accelerate, stepback…), and it drives off right after a gas fill.
- Fix:
  - Call `changeSpeed` only on input transitions. Forward pressed → `1`, reverse pressed → `-1`, each released → `0`, matching Dir.keyUp `#up/#down → changeSpeed(0)`.
  - Mouse press/release works the same way.
  - Leave `setSpeed()`'s `acceleration = 0` in place so it persists until the next press.

**W1. After returning from a destination/minigame the heading snaps back to direction 1 on first steering input.**
* JS: `scenes/world.js:65` `this.driveCar.direction = lastSession.carDirection` only sets `direction`; `internalDirection` stays at 100 from the constructor (`drivecar.js:107` `setDirection(1)`). `drive()` `drivecar.js:399-408` recomputes `direction` from `internalDirection` as soon as `Steering` is non-zero.
* Lingo: `CarDriving.start` → `set internalDirection to decimalPrec * direction` (and `setDirection` always writes both).
* Fix: call `driveCar.setDirection(lastSession.carDirection)` in `loadSession`.
**D2 · WRONG · Object radius tests use the ground position, not the show coordinate**
- JS: `objects/mapobject.js:36,57` `car.position.distance(this.position)`. Also `world.js:119` (#Correct), `Ferry.js` (`car.position.distance`), `Racing.js onStartSide(car.position)`, `Teleport.js` (`car.position`).
- Lingo: `Dir.ls loop` does `set carLoc to getShowCoordinate(carDriving)` and passes it to every object `step`. `goThroughObjects` uses `tempCarLoc = getShowCoordinate`. `CarDriving.getShowCoordinate` = `coordinate/100 - point(0,3)*altitude`.
- Player-visible: on raised terrain (altitude > 0) every trigger circle is offset by 3×altitude px vertically. This affects destinations, cows/goats, bridges, hills, Stop, Sound, Gas, Ferry, Racing gate direction and #Correct snapping.
- Fix: add `showPosition()` = `(x, y − 3*altitude)` on `MulleDriveCar` and use it for all object distance and direction tests (`mapobject.step` and constructor, `changeMap` #Correct, Ferry carClose, Racing `onStartSide`, Teleport border test).
- [UNVERIFIED] Actual altitude values on roads (topology images not decoded).

**W2. Car starts with 80 % fuel; original starts full; ExtraTank (+20 %) is never applied; gas station refill differs.**
* JS: `drivecar.js:144-145` `fuelCurrent = fuelMax * 0.8`; `fuelMax` never includes the extra tank; `scenes/figgeferrum.js:95-97` only adds the cache flag and sets `carFuel = carMaxFuel`; `objects/mapobjects/Gas.js:14-22` gives 10 steps of `fuelMax/10`, clamped to `fuelMax`, triggered by `onEnterOuter`, no check that the car uses fuel.
* Lingo: `CarDriving.fillErUp`:
  ```
  set tempExtra to getCacheProp(the car of the user of gMulleGlobals, #ExtraTank)   -- 0 or 20 (92.DXR Dir: setCacheProp(..., cacheToSet, 20))
  set tempExtra to tempExtra + 100
  set tempGas to tempExtra * getaProp(quickCarProps, #FuelVolume) / 100               -- 100 % (+20 %)
  ```
  `ObjectGasScript`: triggers at `InnerRadius`, `OKToEnter` only if `FuelConsumption>0` or electric engine; stops the car, `programControl(1)`, plays sound, refills tank(s) to full(+extra).
* Fix: start at 100 % (+`ExtraTank` value %), use capacity `vol*12*(1+extra/100)` for refill, trigger on the inner radius, refill electric tank too.
**D3 · WRONG · Car does not move when the post-hit recheck fails**
- JS: `objects/drivecar.js:390-392` `sampled = this.quickCheck(this.trial)` … `if (!this.shouldCheckGround || (sampled && this.checkTerrain())) this.position.copyFrom(this.trial)`.
- Lingo: `CarDriving.ls step` does `if checkTerrain(me, info) then set coordinate to tryCoordinate`, and `checkTerrain` starts with `if info = 0 then return 1`.
- Player-visible: on a #Turn hit the original still moves to `tryCoordinate` (with the new heading), so the car glances along walls. JS loses that tick, so the car "sticks" on every glancing hit. For #stop the trial equals the current position, so nothing changes there.
- Fix: when the second `quickCheck` fails, still copy `trial` to `position` and skip terrain: `if (!shouldCheckGround || !sampled || this.checkTerrain())`.
- Note: as in the original, this lets a reversing car push its middle pixel into a wall after a stop+turn.

**W3. Trigger radii of every map object are halved (area ÷4); "Correct" objects use the wrong default radius.**
* JS: `drivecar.js:574-575` `dist <= obj.InnerRadius / 2`, `OuterRadius / 2`.
* Lingo: `DrivingHandlers.checkRadius` / `Destination.init`: `if hypo <= the OuterRadius of child`, `hypo <= the InnerRadius of child` – full radius in screen px (car show coordinate vs object loc, both screen coordinates; JS uses the same screen coordinates, `pixelCheck` and map placement prove it).
* `Dir.goThroughObjects` for `#Correct` (object 31, placed at 16 road ends): `if count(objectOptional) = 0 then tempRadius=80 else tempRadius=getaProp(objectOptional,#InnerRadius) (void→80)`, `if hypo < tempRadius then set correctedCarLoc to objectLoc`. JS `world.js:138-146` uses `mapObject.InnerRadius/2` where `InnerRadius` falls back to the object def (25) → 12.5 px instead of 80 (opt 50 → 25 instead of 50). Cars entering a tile off-centre are therefore not re-centred onto the road, which is probably why the port has the ad-hoc "out of bounds" teleport hack (see W6).
* Fix: remove `/2` (the `Phaser.Circle` debug shapes also pass radius as diameter, `mapobject.js:84-85`); for `#Correct` use `opt.InnerRadius ?? 80` (not the def radius) and `hypo < r`.
**D4 · WRONG · #Correct snap ignores #AdjustTopo**
- JS: `world.js:132` `if (correction) car.setCoordinate(correction)`.
- Lingo: `Dir.changeMap` calls `setCoordinate(carDriving, correctedCarLoc, #AdjustTopo)`. `CarDriving.setCoordinate`: `checkTerrain(me)` then `coordinate + point(0,3)*altitude*decimalPrec`.
- Player-visible: after a snap the original keeps the drawn car at the #Correct point. JS puts the ground position there, so the car is drawn 3×altitude px higher and its ground point is off.
- Fix: after snapping, sample terrain (`quickCheck(position)` + `checkTerrain()`) and add `3*altitude` to `y`.
- [UNVERIFIED] Magnitude depends on topology altitude at the snap points (maps 1, 2, 7, 8, 12, 17, 18, 21–24, 27, 28, 30).

**W4. Wall response is a different, invented algorithm (pre-emptive heading change, full stop on contact).**
* JS: `drivecar.js:411-431` "turn away from walls" probes ±1 direction at distance `7+speed` and calls `setDirection(direction - dir)` + `speed*0.9` even though the car is not touching anything; `drivecar.js:455-460` a blocked next position just `setSpeed(0)` and `OutOfBounds++`.
* Lingo: `step` → `Wheels.quickCheck(…front/middle)`, `makeTheBestOfHit` (`checkHit` side-step/tangent rounding for slow speeds; `whichSideIsFree` + turn by `leftRight` (×1 keys / ×2 mouse), `speed = 3*speed/4`, `thisHit=#Turn`; full stop `#stop` only if `howBad>2` or slow) with the front probe at 5 topo px = `wheelPositions` (`Wheels.new`: `5*directionList/decimalPrec`).
* Difference: JS cars auto-steer away from walls up to ~10 px away and halt dead on contact instead of sliding along walls; feel and clearances differ.
* Fix: port `quickCheck/checkHit/whichSideIsFree/makeTheBestOfHit` literally (needs front+middle sampling with the 16-entry wheel table [(1,-4),(3,-3),(4,-1),(5,0),(4,1),(3,3),(1,4),(0,5),(-1,4),(-3,3),(-4,1),(-5,0),(-4,-1),(-3,-3),(-1,-4),(0,-5)] topo px).
**D5 · WRONG · Pedal fallback max speed halved**
- JS: `drivecar.js:99` `if (!this.fuelCurrent && !this.electricCurrent && this.props.pedals) this.props.speed = 1`.
- Lingo: `DrivingHandlers.updateEngine(#NoFuel)` keeps parts without consumption: the pedals part 132 (`Strength 1, speed 1, Pedals 1, enginetype 2`). Then `convertCarProps` gives speed = 1×100×20/10 = 200. The `setProp(quickCarProps,#speed,decimalPrec)` override is only in the non-pedal branch, just before `OutOfFuel`.
- Player-visible: pedalling in the original reaches 2 px/tick (1.5 with mouse steering). JS caps it at 1.
- Fix: delete line 99. The loop already yields `speed*2`.

**W5. Terrain effects missing: no mud/hole drag, no slope speed change, no sprite tilt, wrong altitude offset, no per-wheel logic.**
* JS: `drivecar.js:65` `this.inclination = 0` is never updated, so `spriteFrames['-2'..'2']` (`drivecar.js:23-48`, `updateImage` `:293`) always use `'0'`; `:463` altitude = front pixel `%16`, clamped to 2 (`:464-466`) → vertical offset ≤6 px; mud/hole drag absent (`:476-520` only sets/stops).
* Lingo `checkTerrain`:
  ```
  if inclination > 0 then set speed to (100 - (forwardBackward * 10)) * speed / 100 ... else set speed to (100 + (forwardBackward * 10)) * speed / 100
  set altitude to (getAt(info, 3) + getAt(info, 4)) / 2                 -- raw average, up to 11 → car drawn 3*alt px up
  if info[1] and info[2]: case info[1] of 1: (holes) ... set speed to 80 * speed / 100 ; 2: (mud) ... set speed to 80 * speed / 100
  ```
  `DisplayCar.display`: `member (firstFrame + getDirection + ((2 + getInclination) * 16))` (inclination clamped −2..2).
* Differences: (a) driving uphill/downhill does not slow/speed the car; (b) mud and holes (even with enough grip/durability) cost no speed (original ×0.8 per frame while both wheels are in it); (c) tilt sprites unused; (d) on plateaus (altitude 3..11) the car is drawn up to 27 px too low relative to the hill art (clamped to 2 instead of (front+middle)/2).
* Fix: compute `info=[typeFront,typeMid,altFront,altMid]` as in `Wheels.quickCheck` and port `checkTerrain` literally (incl. `inTerrain` flag).
**D6 · WRONG · Fuel needle: extra-tank range clamped, fill overshoot off by one**
- JS: `world.js:654` `let frame = Math.min(12, Math.floor(percent * 13 / 100))`. `:658` `if (filling > (car.fuelMax > car.props.fuelvolume ? 15 : 12)) this.refillTime = null`.
- Lingo (`05/PetrolBH.ls`):
  - `loop`: `percent = (percentElec+percentComb)/maxFuel`, only `if percent = 100 then 99`, then `nr = percent*13/100`. No clamp, so with `#ExtraTank` 20 a full gas-only tank gives percent 120, nr 15 (member 42).
  - `#Filling`: stops when `(nr/10) > (nrOfSteps + fillMax)`, so it shows up to step 13 (member 40), or 16 with the extra tank.
- Player-visible: with the extra tank the original needle sits past "full" (members 40–42) and comes down as fuel burns. JS shows plain full until the fuel drops below 100%. Without the extra tank, the refill swing past full (member 40) is missing.
- Fix:
  - Drop the `Math.min(12, …)` clamp (cap at 15, the highest exported member, 42).
  - Make the refill stop at `> 13` normally and `> 16` with the extra tank. Member 43 is not in the atlas, so cap the display at 15 or export 43.

**W6. "OutOfBounds" teleport hack fires during normal play and jumps the car.**
* JS: `drivecar.js:335-355`, increment at `:459` (every wall contact, never decays). After 6 wall touches in the whole session (not necessarily consecutive) the car is moved `OutOfBounds` (≥6) px up/right/down/left to the first free pixel, which can hop over a wall.
* Lingo: no such mechanism. Recovery is only `stepback(1)` for impossible slopes/edges and `#Correct` object snapping at map entry (see W3).
* Fix: delete; replace by the ported collision handling + `#Correct` logic.
**D7 · MISSING · No engine sound during the show-off demo**
- JS: `drivecar.js:373` `if (this.state.tutorial) { this.state.stepTutorial(); return }` returns before `setEngineSound()`. `stepTutorial` plays only `P38ef005`.
- Lingo: `ShowCarDriving.convertCarProps` calls `setEngine(displayObject)` with EngineType = the user car's `#EngineType` (or 3). `DisplayCar.display` runs in `#Showing` mode and plays `sndList[tier+2]` as #BG from demo speed / max 6.
- Player-visible: the original demo car revs (idle → speed tiers) in step with its motion, using the player's engine type.
- Fix: in `stepTutorial`, select the sound like `setEngineSound`:
  - Use `this.engineSounds[(enginetype||3)-1]`.
  - Percent = `100*Math.trunc(Math.abs(t.speed))/6` with tiers 10/20/40/70.
  - Respect `soundOn`.
  - Stop it in `endTutorial`.

**W7. Toolbox "Steering" button throws; Home goes to the yard instead of the garage; Diploma loses the trip.**
* JS: `scenes/world.js:309-322` `funcList` has `Home, Cancel, quit, Diploma` but `rectList` (`:291-297`) also has `Steering`; `:340` `funcList[n]()` → `TypeError` on click, steering mode cannot be toggled. `Home` → `state.start('yard')` (`:311`). `Diploma` → `start('diploma', true, false, this.key)` (`:320`) without `saveSession`, so `diploma.js:142 close()` returns to a fresh `world` at the start position with `lastSession=null`.
* Lingo `FDialogWorldBH.mouseUp`:
  ```
  1: steerMode(me, #Change)          -- toggles keySteer, shows member "09b005v0" overlay when mouse steering
  2: prepareToLeave(gDir, "03")      -- Home: setDrivingInfo(user,0), go("GoHome") -> go(1,"03") (garage)
  3: prepareToLeave(gDir, "08")      -- Diploma: setDrivingInfo(map, direction, coordinate, fuel, keySteer) then go("08"); 05 resumes from that info afterwards
  4: go(1, "12")                     -- quit movie (plays 12e002v0 then quit())
  5: functionDialogSwitch            -- cancel
  ```
  (`MovieScript`/`Dir.prepareToLeave`.)
* Fix: add Steering handler (toggle `keySteer`, show the `09b005v0` overlay), Home → `'garage'`, Diploma → `saveSession()` first (and restore on return); quit → menu is acceptable for a web build.
**D8 · WRONG · Map, objects and real car visible behind the show-off** [UNVERIFIED stage colour]
- JS: `world.js:196` (`changeMap`) and `driveCar` are created before `startTutorial()` (`:233`).
- Lingo: `Dir.new`/`init` only `loadMap` (no sprite member). `changeMap` and `goThroughObjects` run only in `startCar`, which ShowOffScript `kill` calls after dismissal. In the 05 score, ch2 (map sprite 1) and ch21 (car sprite 20) hold the placeholder 2:2.
- Player-visible: the original shows only the plate, keys, demo car and dashboard over an empty stage. JS shows the live map, map objects and the parked real car behind the plate.
- Fix: while `this.tutorial` is active, hide `mapSprite`, the `mapObjects` group and `driveCar`. Call `changeMap` and reveal them in `endTutorial`.

**W8. Speedometer scale is relative-to-own-max in the port, absolute in the original.**
* JS: `scenes/world.js:585` `x = 100 + |140 * speed / quickSpeed|` → every car tops at x=240.
* Lingo `KPHBH.loop`: `set speed to abs(spacePix * the speed of the carDriving of gDir / maxSpeed / 100)` with `spacePix=300, maxSpeed=14` and `speed` in 1/100 px per 12-fps frame → `x = 100 + 300*v/14`; a speed-1 car reaches ≈143, speed-5 car ≈389 (the existing mask 88..388 matches this range). In port units (v_L = speed/0.4): `x = 100 + 300*(|speed|/0.4)/14`.
* Fix: use the absolute formula.
**D9 · WRONG (minor) · Show-off actions not delayed 8 frames**
- JS: `world.js:569-597`. Key highlight, demo motion and click sound all happen on the action frame.
- Lingo: `ShowOffScript beginSprite`: `if the machineType = 256 then delayList = [0×9]`. `doIt` plays `P38ef005` immediately, but `memberChange(me, getAt(delayList, 1))` applies the action from 8 frames earlier.
- Player-visible: on Windows the key lights and the car moves 8 frames (667 ms) after the click sound.
- Fix: keep a 9-slot FIFO of actions. Play the sound on the action frame, apply keys and physics from the FIFO head, and don't reset `demo.x` at frame 111 (the original never resets; net drift is −1.4 px per cycle).

**W9. Fuel gauge frame mapping differs (and overruns at full tank).**
* JS: `scenes/world.js:576-581` `round(frac*16)` clamped to 16 on a 16-frame animation (members 27..42), so `_outputFrames[16]` is undefined at a full tank [UNVERIFIED visual result]; initial 80 % shows frame 13.
* Lingo `PetrolBH.loop`: 13 steps: `percent*nrOfSteps/100` (`nrOfSteps=13`, `percent=100→99`), frame = `firstMember + nr`, empty → `firstMember`; frames 14-16 are only used in the refill animation with ExtraTank (`fillMax=3`).
* Fix: `nr = min(12, floor(frac*13))`, and also use the electric tank in the percentage as `PetrolBH` does (`(percentElec+percentComb)/maxFuel`).
**D10 · MINOR · Hill criteria not recomputed after engine loss**
- JS: `drivecar.js:320-322` `const criteria = this.car.criteria` (full car) vs `this.props.strength` (reduced). `Hill.js` uses `user.Car.criteria`.
- Lingo: `convertCarProps` (called again after `#NoGas`/`#NoElectricity`) rebuilds `criteria` from the current Strength. `ObjectHillScript.init` uses `the criteria of the carDriving`.
- Example: Strength 4 gas + 1 electric, gas runs out. The original passes small slopes (`1 <= 0` is false); JS blocks them (`1 <= true`). Hill objects also use full-car criteria in JS.
- Fix: recompute `criteria` in `MulleDriveCar.updateEngine`/`fillErUp` from `props.strength`, grip and durability, and use it in `checkTerrain` and `Hill.js`.

**W10. Mouse steering mode differs from the original (speed cap, buttons, cursors).**
* JS: `scenes/world.js:603-650` pointer-down accelerates toward `dir = (ang<-90||ang>90) ? -1 : 1` (reverse when pointer is behind the car), `keySteer` only switched by pointer down / arrow keys (not WASD, `:604-611`); `calculateSpeed` (`drivecar.js:692`) never applies the 75 % cap; no brake with right mouse; no direction cursors.
* Lingo: `KeyHandlers.myidle`: left mouse / Shift / Up = accelerate (mouse sets `keySteer=0`, Shift/Up set `keySteer=1`); right mouse / Ctrl / Down = brake/reverse; `CarDriving.calculateSpeed` `tempMax = speed * ((keySteer*25)+75)/100` (mouse mode tops out at 75 %); `mouseSteer` steers by 16-sector `calcDirection` toward the cursor every frame (`reachForDirection`), and `05CursorBH` shows a direction cursor (`05n002v0 + 2*cursorDirection-2`). Key `s` toggles engine sound (`KeyStuff.keyDown` → `changecarSound`).
* Fix: add 75 % cap in mouse mode, right-button/Ctrl brake, Shift accelerate, `s` toggle, direction cursor; count WASD for `keySteer=1`.
**D11 · MINOR · Medal blink icon 3–4 px too low**
- JS: `util/medals.js:21-22` `BLINK_X = 16, BLINK_Y = 420`, raw `Phaser.Sprite` with top-left anchor.
- Score: 05 ch65 (sprite 64) loc (41,442). Members 00n004–009 have regpoint (25,25); 00n010v0 has (25,26). Top-left is therefore (16,417) or (16,416).
- Fix: use a `MulleSprite` at (41,442) with `setDirectorMember('05.DXR', image)`.

**W11. Car property conversion errors (`updateStats`).**
* JS `struct/cardata.js`:
  * `:184` `steering = properties.steering + 3*2/20*70` (= s+21); Lingo `(Steering + 3) * decimalPrec * 2 / 20` = (s+3)×10 per 12-fps frame → per 30-Hz tick (s+3)×4. Turn rates (s=1..5): JS 22/23/24/–/26 vs correct 16/20/24/–/32 per tick (full circle 2.4 s vs 3.3 s for s=1; 2.05 s vs 1.67 s for s=5).
  * `:176,:182` acceleration `×2/100` and brake `×3/100` = 0.625× the correctly scaled values (`×0.032`, `×0.048` per tick) → top speed reached ≈1.6× slower, braking weaker.
  * `:178-182` `if (quick.acceleration === 0) quick.acceleration = 1` is applied to the already-zero quick value and then overwritten; Lingo sets `properties acceleration = 1` BEFORE scaling (pedal car with accel 0 still moves).
  * `:141` `durability = Math.max(...)` but Lingo `Car.updateProperties` keeps the *lowest non-zero* part durability (`if (tempDur < current) or ((tempDur <> 0) and (current = 0))`, only parts that define it) – weakest part decides whether holes are passable (`HolesDurability = Durability > 3`).
  * Missing: `FuelConsumption=0 ⇒ FuelVolume=0`, electric properties, `Pedals`.
* Fix: `steering=(s+3)*4`, `acceleration=(acc||1)*0.032`, `break=brk*0.048`, `durability=min of defined`, add electric/pedal handling.
**D12 · MINOR · Toolbox dialog: hover voice delay, click sound, cursor, steering marker**
- JS: `world.js:305-307` plays the hover voice immediately. No click sound. Default cursor. A vector-drawn steering marker (`:264`).
- Lingo (`05/FDialogWorldBH.ls`):
  - `sndDelay 10`: the voice starts 10 frames after entering a rect, and replays only after the pointer was outside and the sound finished.
  - `mouseUp` plays `SndMouseClick`.
  - Cursor `c_click` over rects, `c_standard` elsewhere.
  - Steering marker is member `09b005v0` at (320,200). It is not in the assets.
- Fix: delay the voice 833 ms (cancel on leave), play `SndMouseClick` on click, set the click cursor, and export and use `09b005v0`.

**W12. Map transition thresholds and radii are shifted (4-8 px early) and map image/topology offset is (4,2) instead of (4,4).**
* JS: `drivecar.js:90` `mapOffset = (4,2)`, `:102` wheel offset `8*dir` (Lingo `5*dir` truncated to ints), `:625-650`, `:667` `pixelCheck` uses `(x-4)/2,(y-2)/2` with `Math.round`; `scenes/world.js:186` map sprite at (320,200).
* Lingo `Dir.new`: `the loc of sprite #map to point(320, (396/2)+4)` (= 202), `Wheels.new`: `mapOffset = point(4,4)`, `wheelPositions = 5*dir/decimalPrec`, integer (truncating) division `((coord/decimalPrec) - mapOffset)/2`.
* Difference: the map art sits 2 px higher than in the original, objects (absolute screen coordinates) are 2 px off relative to the art, and map changes trigger 4 px (top) / 8 px (bottom) earlier. Also Lingo samples topology char index `tempH + (tempV-1)*316` (1-based) – whether this implies a 1-px sampling shift versus the port's 0-based `getPixel(x,y)` is [UNVERIFIED].
* Fix: map sprite y=202, offset (4,4), wheel table as above.
**D13 · MINOR · Toolbox slide and trigger**
- JS: `objects/toolbox.js:32-50` slides 40 px over 200 ms, plays `00e040v0` on every hover, and triggers on input down.
- Lingo (`00/ToolBoxBH.ls`):
  - Slides 4 steps × 11 px = 44 px, one step per frame (333 ms).
  - Plays the sound only `if counter < 4`.
  - Leave is tested against `rect(560,400,800,650)`.
  - Opens on `mouseUp` and stays slid out.
- Fix: match the 44 px distance, 4-frame timing and mouseUp trigger.

**W13. Out-of-fuel flow detail (beyond the missing sound being fixed).**
* JS: `drivecar.js:309-331` always plays `05d011v0`, then `state.start('garage')` 500 ms later; no engine-off handling per engine type.
* Lingo: `OutOfFuelScript.new`: `[["05d001v0","05d011v0","05d012v0"], ["05d014v0"]]` – random of three for petrol (`outOfWhat=1`), `05d014v0` when the last tank that ran dry was the electric one (`outOfWhat=2`); `loop` waits for the sound to finish, then `prepareToLeave(gDir,"03")` (also clears driving info). Pedal cars (`Pedals=1`) never leave; they keep driving at `speed=decimalPrec` and play `05d017v0`. Note: there is no "low-fuel warning"; 05d012v0 is simply one of the random out-of-fuel messages.
**D14 · MINOR · Engine sound tier uses fractional speed**
- JS: `drivecar.js:143` `percent = 100*Math.abs(this.speed)/this.props.speed`.
- Lingo: `DisplayCar.display` uses `speed = abs(getSpeed(...))` (`speed/decimalPrec`, integer) and `maxSpeed = quickCarProps.speed/100` (integer). Below 1 px/tick it stays idle.
- Fix: `percent = Math.trunc(100*Math.trunc(Math.abs(speed))/Math.trunc(props.speed))`.

**W14. Medal handling in the driving loop is incomplete/stuck on screen.**
* JS: `drivecar.js:497-508` medal 3 (mud) adds the medal and a permanent static sprite at (16,420) member 71 (`//TODO: Add blink`, never destroyed, no sounds); medal 1 (hill) not implemented.
* Lingo `MedalBH.Blink`: plays `00e021v0` (#OPEFFECT) then the medal voice (`05d008v0` medal 1, `05d007v0` medal 3) and blinks `00n004v0`/`00n006v0` for the duration; `CarDriving.checkTerrain` awards medal 1 when `inclination > 2 && Strength > criteria` (only 6 px of tile 23 satisfy that, effectively nearly unobtainable) and medal 3 when both wheels are in mud with enough grip and `not inTerrain`.
* Fix: add Blink (jingle + voice + blink timer, remove sprite) and hill medal.
**D15 · MINOR · Shutdown sound conditions**
- JS: `world.js:703` `if (sounds && car.soundOn) playAudio(sounds[1])`. After out-of-fuel, `props.enginetype` is 0, so it is silent.
- Lingo: `prepareToLeave` calls `DisplayCar.stopEngine`, which always plays `sndList[2]` (the last engine with type > 0, even when the sound was toggled off, including out-of-fuel via `OutOfFuelScript → prepareToLeave("03")`). Quit (`go(1,"12")`) plays nothing.
- Fix:
  - Remember the last non-zero engine list.
  - Play it regardless of `soundOn` on destination, home, diploma and out-of-fuel exits.
  - Skip it for quit/farewell.

### MISSING
**D16 · MINOR · Engine mute persists across movies**
- JS: `world.js:60` `car.soundOn = session.soundOn`.
- Lingo: `DisplayCar.new` sets `soundOn to 1` each time 05 starts. It is not part of drivingInfo.
- Fix: don't restore `soundOn` from the session.

* **M1.** Intro "show-off" (tutorial animation shown when arriving from `03/04` with `nrOfBuiltCars < 4`; click/key starts the drive): `BehaviorScript 61 - ShowOffScript`, `ParentScript 62 - ShowCarDriving`. JS enters driving immediately.
* **M2.** Engine switch-off sound on leaving (`DisplayCar.stopEngine` plays `sndList[2]` #BG) and `activate(0)` stops BG; JS just stops the sound (`mapobject.js:158-160`, `world.js:350`). JS also plays the *startup* sample (`engineSounds[...][0]`, `drivecar.js:191-195`) every time `world` is created, including returns from destinations; Lingo plays startup only from the yard (`kickEngine`).
* **M3.** `s` key engine-sound toggle (`KeyStuff.keyDown` → `DisplayCar.changecarSound`).
* **M4.** Hybrid/electric engine behaviours: `updateEngine`, `NoGas`, `NoElectricity` sounds `05d015v0/05d016v0/05d017v0` (see B3).
* **M5.** Pedal car behaviour (always drivable, no fuel, `05d017v0`).
* **M6.** Cursor feedback in mouse mode (`05CursorBH`) and "keys" cursor mode.
* **M7.** Driving info save on `Diploma` (see W7).
* **M8.** Engine stop timer: `stopTimer` 10 ticks (`drivecar.js:681`) vs original 5 frames @12 fps ≈ 12.5 ticks (MINOR).
**D17 · MINOR · Fuel events don't silence other effects**
- JS: `drivecar.js:111-123` plays 05d015/016/017 and the out-of-fuel voice on top of other sounds.
- Lingo: `CarDriving.step` and `OutOfFuelScript.new` first do `stopAllEffects(gSound)` and `sendSprite(#medal, #stop)` (hide the blink).
- Fix: stop effects and the medal blink before those voices.

### MINOR
**D18 · MINOR [UNVERIFIED visual] · Gas pump sprite drawn**
- JS: `mapobjects/Gas.js:5` `if (this.opt.Show) this.animationHelper.play('normal')` draws `Bensinmack`.
- Lingo: `ObjectGasScript.init` has `if not voidp(tempShow) then end if` (empty) and never sets a member. The sprite stays Dummy.
- Fix: draw nothing, after checking the map art (for example map 1 at (120,350)) to rule out a duplicate pump.

* `drivecar.js:408` `Math.round(internalDirection/100)` vs Lingo truncating integer division (`direction = internalDirection/decimalPrec`): sprite direction flips at ±0.5 instead of at the 100-boundary (left/right asymmetric in the original because `setDirection` sets `internalDirection = dir*100`).
* `setEngineSound` (`drivecar.js:183-229`) percent uses raw `properties.speed` (1-5) rather than quick max (`DisplayCar.display`: `100*speed/(quickCarProps.speed/100)`), shifting tier thresholds by ×1.25 (speed 1-4) / ×0.93 (speed 5); thresholds 10/20/40/70 themselves match, the sound index mapping matches.
* `world.js:590-598` pressing **M** anywhere in the world triggers "meme mode" (teleports to tile (4,5), switches to arcade-physics driving) – not in the original, can be hit by accident.
* `world.js:604-611` WASD do not restore key-steer mode after a click (only arrows do).
* Stubs/noise: `drivecar.js:621` empty `collisionHandler`; `:135` `hornSounds` unused (horns are re-declared in `mapobjects/Cows.js/Goats.js`); `:469,:484,:491,:455 console.log/warn` on every hit; `:502` `TODO: Add blink`; `drivecar.js:215` `console.error('no engine type')`; `world.js:77-86` commented-out SetWhenDone.
* `drivecar.js:106` `wheelPositions` only used by `checkBorders` (no front/middle terrain sampling in the port).
* Cross-subsystem, noticed in passing (owners: yard/garage): `scenes/yard.js:121` `Car.resetCache()` on every departure; the original clears `cacheList` only in `Car.clearCar` (new car), so carried quest items and `#ExtraTank` survive trips (`92.DXR Dir` sets `#ExtraTank` = 20).
* The `Quit` button goes to `menu`; the original `go(1,"12")` plays `12e002v0` then quits the projector (acceptable for web).
**D19 · MINOR · Missing transition stills**
- JS: toolbox Home, out-of-fuel home and Diploma start the next state without `activeCutscene`.
- Lingo: 05 score `GoHome` frame 17 ch119 shows 2:66 (`00b008v0`); label `08` frame 24 shows 2:81 (`00b022v0`). `00/MovieScript 7 prepareMovie` shows `00b008v0` in the next movie when coming from 05.
- Fix: set `activeCutscene = '00b008v0'` for Home and out-of-fuel, and `'00b022v0'` for Diploma.

---------------------------------------------------------------------------
**D20 · MINOR · Ferry geometry and timing**
- JS: `Ferry.js:9,47,77`. Interpolates between the docks exactly; boarding and leaving take 10 ticks; boarding ends at the ferry centre.
- Lingo (`ObjectFerryScript`):
  - The counter overshoots to `maxCounter+1` before clamping, so the ferry docks 1 step (5 px) past `endLoc`.
  - `carBoarding` runs 11 ticks (`carCounter > 10`).
  - Boarding target is `endLoc` (the dock point), with 11/10 of the distance.
- Fix: copy the step model if exact placement matters.

## Checked and found CORRECT (or equivalent)
**D21 · MINOR · Terrain sampled every stationary tick**
- JS: `drivecar.js:394` `else if (this.shouldCheckGround && this.quickCheck(this.position)) this.checkTerrain()`.
- Lingo: `step` calls `checkTerrain` at speed 0 only `if Steering`.
- Fix: also require `this.Steering`. This avoids repeated protest sounds and stepbacks while parked.

* `calculateSpeed` structure: acceleration vs brake selection by `forwardBackward`, reverse cap `-max/4`, `stopTimer` logic, `maxAcc` zero-snap (`drivecar.js:672-712`); no friction while coasting (same in original).
* Speed scaling `speed*20/25` and the speed-5 special case `×27/25` (= Lingo `×20/10`, `×27/10` at 12 fps vs 30 Hz).
* `FuelVolume` ×12 and consumption `|speed|*FuelConsumption/100` per tick: range per tank 1200·vol/cons px equals the original.
* 16-direction table, steering sign convention (left = −1), direction wrap, internal-direction wrap.
* Map-edge detection thresholds (`1+2`, `316-2`, `198-2`) and re-entry coordinates (`640-8-1`, `4+8`, `396-1`, `4+8`); heading/speed preserved across maps.
* Engine sound table (9 engine types × 7 samples), tier thresholds 10/20/40/70 and tier→sample mapping; hole/mud refusal sounds `05d002v0`/`05d003v0`; `HolesDurability`/`MudGrip` thresholds (>3, >8); medal-3 image member 71 = `00n006v0`.
* Toolbox popup hit-rects (`rectList` offset −40 matches `diff = loc − (320,240)`) and hover sounds `09d002..09d006`; Cancel closes.
* Saving on entering a destination (map, position, direction, fuel) and re-disabling the entered object on return (modulo W1).
* `Wheels.checkBorders` forward test uses wheel offset only when `forwardBackward=1` (JS the same).
**D22 · MINOR · Closed-edge block keeps the new heading**
- JS: `drivecar.js:360` `this.position.copyFrom(this.previousPosition)` (direction not restored).
- Lingo: `stepback(me, 1)` restores coordinate and direction.
- Fix: also restore the direction from the last history entry.

## Not verified
## Deliberate divergences (original bugs the port avoids; don't change)
- On resume, Lingo `start` rebuilds the full engine properties even with an empty gas tank, so the car regains full speed. JS keeps the reduced engine (`world.js:63`).
- Lingo keeps `previousData` across map changes and starts it at point(0,0), so a stepback or restore could teleport the car. JS clears the history.
- Picture's optional FrameList is ignored in Lingo (`if voidp(temp)`). The data is identical, so there's no visible difference.

* Exact frame rate (see ground truth); `Math.round` vs truncation effects on collisions; whether Phaser actually halts on the B2 exception; whether `topBitmap.getPixel` returns the exact palette index for every pixel (assumed, since JS relies on it).
## Checked and correct
- **convertCarProps:**
  - speed ×2, or 13.5 for speed 5
  - break ×0.3
  - acceleration ×0.2 (0 → 1)
  - steering (s+3)×10
  - fuel ×12 (0 if no consumption)
  - electric ×15 (only with an electric engine)
  - negative electric consumption → 0
  - extra tank 120%
  - maxAcc
- **Consumption and driving:**
  - fuel consumption formula
  - calculateSpeed: stopTimer 5, 100%/75% max, ½ and ¼ reverse limits, coasting
  - internalDirection wrap
  - direction table, wheel offsets, topo conversion
- **Hits:**
  - quickCheck front/middle rules
  - checkHit rounding (≤2) and sidestep (>4 key / >3 mouse, ±4 directions, 4/3 probe, ½ move)
  - whichSideIsFree (only n=2 left)
  - makeTheBestOfHit stop/turn rules, 7/8 and 3/4 factors, maxAcc zeroing, turn ±1/±2
- **Terrain:**
  - checkTerrain ±10% slopes, hill blocks, medal 1, altitude
  - holes/mud block with 05d002/05d003
  - 80% speed, medal 3, inTerrain
- **Borders and maps:**
  - border thresholds 3/314/3/196, wrap to 631/12/395/12, closed edge
  - #rdest filter and randomisation
  - #Correct default radius 80 and option radius
  - under/over layering
- **Destination:**
  - enter outer → Outer frames + voice after the medal finishes
  - enter inner → stop + Visited flag
  - leave after the voice
  - readyToGo after exiting outer, also on return from a movie
  - NoDisplay/NoEnter, second sound slot
- **Map objects:**
  - Cows/Goats: horn rules, Parting/Gathering, refusal stepback(2), Goats sound stop
  - CBridge: 17/10 waits, passable only during the 17-tick dwell, sound in outer
  - WBridge: weight < 20 medal 6, doubleFrames timing (hide at tick 8), Gone, restore, sound mute/restore
  - Hill, Stop (direction frames), Sound (once), FarAway (once)
  - Racing: timer and result format, 24-tick blink, hiscores, medal < 15.0 s, mission, #racing cache, EnterDir ±3, pass counting
  - Gas: eligibility, refill, release when the sound ends
  - Ferry: ticket gate, 15-tick waits, boarding direction, sounds 2/3, half-speed exit
  - Teleport: not used in the data
- **Fuel and engine:**
  - fuel-switch voices 05d015/016/017
  - out-of-fuel voice selection (gas → 05d001/011/012, electric → 05d014), then garage
  - engine sound tables (all 9) and 10/20/40/70 tiers
  - horn table
- **Controls and cursor:**
  - mouse steering toward the cursor, skipped after stop/turn
  - direction cursor members 159+2d with regpoint hotspot
  - S toggles engine sound
  - shift/ctrl/arrows/mouse buttons
- **HUD:**
  - dashboard 25 @ (320,440)
  - needle 27 @ (491,447)
  - speed strip 46 @ (99,446), KPH formula 100+300·v/14
  - map @ (320,202)
  - toolbox 2:97 @ (659,439)
  - fuel percent→13 steps and refill timing (20-frame wait, 2 frames per step)
- **Toolbox dialog:** rects shifted −40, voices, actions (steering toggle, home, diploma, quit, cancel)
- **Show-off:**
  - trigger (from yard, NrOfBuiltCars < 4)
  - plate and key members/positions
  - demo physics (max 6, accel 0.8, brake 0.9, ±70 steering)
  - action frames, CarPic/ShowCarPic frame math
  - dismissal by click or key
- **Departure:** start sound per engine type (04 kickEngine), NrOfBuiltCars / figge / mission flags
- **Object stepping order:** objects step before the car in Lingo vs after in JS; one-tick difference, negligible.

### Critical Files for Implementation
- `source/src/objects/drivecar.js` — D1 latch interplay (`setSpeed`), D3 post-hit move, D5 pedal speed, D10 criteria, D14–D17, D21, D22, show-position helper for D2/D4
- `source/src/scenes/world.js` — D1 edge-triggered `readControls`, D2/D4 `changeMap` #Correct, D6 needle, D7–D9 tutorial, D12 dialog, D15/D16/D19
- `source/src/objects/mapobject.js` — D2 distance source for all objects
- `source/src/objects/mapobjects/Ferry.js`, `Racing.js`, `Teleport.js`, `Hill.js`, `Gas.js` — D2 per-object distance/direction, D10, D18, D20
- `source/src/util/medals.js`, `source/src/objects/toolbox.js` — D11, D13