**Summary**
- The core driving physics port is close to the original. Constants, speed, hits, terrain, borders and map changes match per tick, with three exceptions: D1, D3 and D4.
- The biggest feel bug is D1: a held accelerator keeps working after forced stops, so the car jitters against Stop signs, cows, hills and closed map edges instead of stopping dead.
- D2: every map object measures distance from the car's ground position instead of the drawn position (y − 3×altitude), so trigger circles are shifted on raised ground.
- Other notable gaps: pedal fallback speed is half the original (D5), the fuel needle is wrong with the extra tank (D6), the show-off demo has no engine sound (D7), and the map, objects and real car show behind the tutorial plate (D8).
- The rest are minor (D9–D22).

# Deep audit: world map driving and map objects (05.DXR)

## Findings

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

**D2 · WRONG · Object radius tests use the ground position, not the show coordinate**
- JS: `objects/mapobject.js:36,57` `car.position.distance(this.position)`. Also `world.js:119` (#Correct), `Ferry.js` (`car.position.distance`), `Racing.js onStartSide(car.position)`, `Teleport.js` (`car.position`).
- Lingo: `Dir.ls loop` does `set carLoc to getShowCoordinate(carDriving)` and passes it to every object `step`. `goThroughObjects` uses `tempCarLoc = getShowCoordinate`. `CarDriving.getShowCoordinate` = `coordinate/100 - point(0,3)*altitude`.
- Player-visible: on raised terrain (altitude > 0) every trigger circle is offset by 3×altitude px vertically. This affects destinations, cows/goats, bridges, hills, Stop, Sound, Gas, Ferry, Racing gate direction and #Correct snapping.
- Fix: add `showPosition()` = `(x, y − 3*altitude)` on `MulleDriveCar` and use it for all object distance and direction tests (`mapobject.step` and constructor, `changeMap` #Correct, Ferry carClose, Racing `onStartSide`, Teleport border test).
- [UNVERIFIED] Actual altitude values on roads (topology images not decoded).

**D3 · WRONG · Car does not move when the post-hit recheck fails**
- JS: `objects/drivecar.js:390-392` `sampled = this.quickCheck(this.trial)` … `if (!this.shouldCheckGround || (sampled && this.checkTerrain())) this.position.copyFrom(this.trial)`.
- Lingo: `CarDriving.ls step` does `if checkTerrain(me, info) then set coordinate to tryCoordinate`, and `checkTerrain` starts with `if info = 0 then return 1`.
- Player-visible: on a #Turn hit the original still moves to `tryCoordinate` (with the new heading), so the car glances along walls. JS loses that tick, so the car "sticks" on every glancing hit. For #stop the trial equals the current position, so nothing changes there.
- Fix: when the second `quickCheck` fails, still copy `trial` to `position` and skip terrain: `if (!shouldCheckGround || !sampled || this.checkTerrain())`.
- Note: as in the original, this lets a reversing car push its middle pixel into a wall after a stop+turn.

**D4 · WRONG · #Correct snap ignores #AdjustTopo**
- JS: `world.js:132` `if (correction) car.setCoordinate(correction)`.
- Lingo: `Dir.changeMap` calls `setCoordinate(carDriving, correctedCarLoc, #AdjustTopo)`. `CarDriving.setCoordinate`: `checkTerrain(me)` then `coordinate + point(0,3)*altitude*decimalPrec`.
- Player-visible: after a snap the original keeps the drawn car at the #Correct point. JS puts the ground position there, so the car is drawn 3×altitude px higher and its ground point is off.
- Fix: after snapping, sample terrain (`quickCheck(position)` + `checkTerrain()`) and add `3*altitude` to `y`.
- [UNVERIFIED] Magnitude depends on topology altitude at the snap points (maps 1, 2, 7, 8, 12, 17, 18, 21–24, 27, 28, 30).

**D5 · WRONG · Pedal fallback max speed halved**
- JS: `drivecar.js:99` `if (!this.fuelCurrent && !this.electricCurrent && this.props.pedals) this.props.speed = 1`.
- Lingo: `DrivingHandlers.updateEngine(#NoFuel)` keeps parts without consumption: the pedals part 132 (`Strength 1, speed 1, Pedals 1, enginetype 2`). Then `convertCarProps` gives speed = 1×100×20/10 = 200. The `setProp(quickCarProps,#speed,decimalPrec)` override is only in the non-pedal branch, just before `OutOfFuel`.
- Player-visible: pedalling in the original reaches 2 px/tick (1.5 with mouse steering). JS caps it at 1.
- Fix: delete line 99. The loop already yields `speed*2`.

**D6 · WRONG · Fuel needle: extra-tank range clamped, fill overshoot off by one**
- JS: `world.js:654` `let frame = Math.min(12, Math.floor(percent * 13 / 100))`. `:658` `if (filling > (car.fuelMax > car.props.fuelvolume ? 15 : 12)) this.refillTime = null`.
- Lingo (`05/PetrolBH.ls`):
  - `loop`: `percent = (percentElec+percentComb)/maxFuel`, only `if percent = 100 then 99`, then `nr = percent*13/100`. No clamp, so with `#ExtraTank` 20 a full gas-only tank gives percent 120, nr 15 (member 42).
  - `#Filling`: stops when `(nr/10) > (nrOfSteps + fillMax)`, so it shows up to step 13 (member 40), or 16 with the extra tank.
- Player-visible: with the extra tank the original needle sits past "full" (members 40–42) and comes down as fuel burns. JS shows plain full until the fuel drops below 100%. Without the extra tank, the refill swing past full (member 40) is missing.
- Fix:
  - Drop the `Math.min(12, …)` clamp (cap at 15, the highest exported member, 42).
  - Make the refill stop at `> 13` normally and `> 16` with the extra tank. Member 43 is not in the atlas, so cap the display at 15 or export 43.

**D7 · MISSING · No engine sound during the show-off demo**
- JS: `drivecar.js:373` `if (this.state.tutorial) { this.state.stepTutorial(); return }` returns before `setEngineSound()`. `stepTutorial` plays only `P38ef005`.
- Lingo: `ShowCarDriving.convertCarProps` calls `setEngine(displayObject)` with EngineType = the user car's `#EngineType` (or 3). `DisplayCar.display` runs in `#Showing` mode and plays `sndList[tier+2]` as #BG from demo speed / max 6.
- Player-visible: the original demo car revs (idle → speed tiers) in step with its motion, using the player's engine type.
- Fix: in `stepTutorial`, select the sound like `setEngineSound`:
  - Use `this.engineSounds[(enginetype||3)-1]`.
  - Percent = `100*Math.trunc(Math.abs(t.speed))/6` with tiers 10/20/40/70.
  - Respect `soundOn`.
  - Stop it in `endTutorial`.

**D8 · WRONG · Map, objects and real car visible behind the show-off** [UNVERIFIED stage colour]
- JS: `world.js:196` (`changeMap`) and `driveCar` are created before `startTutorial()` (`:233`).
- Lingo: `Dir.new`/`init` only `loadMap` (no sprite member). `changeMap` and `goThroughObjects` run only in `startCar`, which ShowOffScript `kill` calls after dismissal. In the 05 score, ch2 (map sprite 1) and ch21 (car sprite 20) hold the placeholder 2:2.
- Player-visible: the original shows only the plate, keys, demo car and dashboard over an empty stage. JS shows the live map, map objects and the parked real car behind the plate.
- Fix: while `this.tutorial` is active, hide `mapSprite`, the `mapObjects` group and `driveCar`. Call `changeMap` and reveal them in `endTutorial`.

**D9 · FIXED · Show-off actions not delayed 8 frames**
- JS: `world.js:569-597`. Key highlight, demo motion and click sound all happen on the action frame.
- Lingo: `ShowOffScript beginSprite`: `if the machineType = 256 then delayList = [0×9]`. `doIt` plays `P38ef005` immediately, but `memberChange(me, getAt(delayList, 1))` applies the action from 8 frames earlier.
- Player-visible: on Windows the key lights and the car moves 8 frames (667 ms) after the click sound.
- Fix (applied, `world.js` `startTutorial`/`stepTutorial`): an 8-frame FIFO of actions, including the `#stop` command. The sound plays on the action frame. Keys and physics come from the FIFO head. `demo.x` is never reset. The timeline now matches the `actionList`: forward 4–8 and 57–61, reverse 14–19 and 31–46, stop at 63, right 74–79, left 93–98, cycle of 108 frames.
- Earlier bug: the stop ran undelayed at frame 64 and the cycle was 111 frames. The second forward burst then ran after the stop, and the car was still moving when it turned, so it slid through the corners. The 9-slot list in `delayList` gives a delay of 8 frames, not 9.

**D10 · MINOR · Hill criteria not recomputed after engine loss**
- JS: `drivecar.js:320-322` `const criteria = this.car.criteria` (full car) vs `this.props.strength` (reduced). `Hill.js` uses `user.Car.criteria`.
- Lingo: `convertCarProps` (called again after `#NoGas`/`#NoElectricity`) rebuilds `criteria` from the current Strength. `ObjectHillScript.init` uses `the criteria of the carDriving`.
- Example: Strength 4 gas + 1 electric, gas runs out. The original passes small slopes (`1 <= 0` is false); JS blocks them (`1 <= true`). Hill objects also use full-car criteria in JS.
- Fix: recompute `criteria` in `MulleDriveCar.updateEngine`/`fillErUp` from `props.strength`, grip and durability, and use it in `checkTerrain` and `Hill.js`.

**D11 · MINOR · Medal blink icon 3–4 px too low**
- JS: `util/medals.js:21-22` `BLINK_X = 16, BLINK_Y = 420`, raw `Phaser.Sprite` with top-left anchor.
- Score: 05 ch65 (sprite 64) loc (41,442). Members 00n004–009 have regpoint (25,25); 00n010v0 has (25,26). Top-left is therefore (16,417) or (16,416).
- Fix: use a `MulleSprite` at (41,442) with `setDirectorMember('05.DXR', image)`.

**D12 · MINOR · Toolbox dialog: hover voice delay, click sound, cursor, steering marker**
- JS: `world.js:305-307` plays the hover voice immediately. No click sound. Default cursor. A vector-drawn steering marker (`:264`).
- Lingo (`05/FDialogWorldBH.ls`):
  - `sndDelay 10`: the voice starts 10 frames after entering a rect, and replays only after the pointer was outside and the sound finished.
  - `mouseUp` plays `SndMouseClick`.
  - Cursor `c_click` over rects, `c_standard` elsewhere.
  - Steering marker is member `09b005v0` at (320,200). It is not in the assets.
- Fix: delay the voice 833 ms (cancel on leave), play `SndMouseClick` on click, set the click cursor, and export and use `09b005v0`.

**D13 · MINOR · Toolbox slide and trigger**
- JS: `objects/toolbox.js:32-50` slides 40 px over 200 ms, plays `00e040v0` on every hover, and triggers on input down.
- Lingo (`00/ToolBoxBH.ls`):
  - Slides 4 steps × 11 px = 44 px, one step per frame (333 ms).
  - Plays the sound only `if counter < 4`.
  - Leave is tested against `rect(560,400,800,650)`.
  - Opens on `mouseUp` and stays slid out.
- Fix: match the 44 px distance, 4-frame timing and mouseUp trigger.

**D14 · MINOR · Engine sound tier uses fractional speed**
- JS: `drivecar.js:143` `percent = 100*Math.abs(this.speed)/this.props.speed`.
- Lingo: `DisplayCar.display` uses `speed = abs(getSpeed(...))` (`speed/decimalPrec`, integer) and `maxSpeed = quickCarProps.speed/100` (integer). Below 1 px/tick it stays idle.
- Fix: `percent = Math.trunc(100*Math.trunc(Math.abs(speed))/Math.trunc(props.speed))`.

**D15 · MINOR · Shutdown sound conditions**
- JS: `world.js:703` `if (sounds && car.soundOn) playAudio(sounds[1])`. After out-of-fuel, `props.enginetype` is 0, so it is silent.
- Lingo: `prepareToLeave` calls `DisplayCar.stopEngine`, which always plays `sndList[2]` (the last engine with type > 0, even when the sound was toggled off, including out-of-fuel via `OutOfFuelScript → prepareToLeave("03")`). Quit (`go(1,"12")`) plays nothing.
- Fix:
  - Remember the last non-zero engine list.
  - Play it regardless of `soundOn` on destination, home, diploma and out-of-fuel exits.
  - Skip it for quit/farewell.

**D16 · MINOR · Engine mute persists across movies**
- JS: `world.js:60` `car.soundOn = session.soundOn`.
- Lingo: `DisplayCar.new` sets `soundOn to 1` each time 05 starts. It is not part of drivingInfo.
- Fix: don't restore `soundOn` from the session.

**D17 · MINOR · Fuel events don't silence other effects**
- JS: `drivecar.js:111-123` plays 05d015/016/017 and the out-of-fuel voice on top of other sounds.
- Lingo: `CarDriving.step` and `OutOfFuelScript.new` first do `stopAllEffects(gSound)` and `sendSprite(#medal, #stop)` (hide the blink).
- Fix: stop effects and the medal blink before those voices.

**D18 · MINOR [UNVERIFIED visual] · Gas pump sprite drawn**
- JS: `mapobjects/Gas.js:5` `if (this.opt.Show) this.animationHelper.play('normal')` draws `Bensinmack`.
- Lingo: `ObjectGasScript.init` has `if not voidp(tempShow) then end if` (empty) and never sets a member. The sprite stays Dummy.
- Fix: draw nothing, after checking the map art (for example map 1 at (120,350)) to rule out a duplicate pump.

**D19 · MINOR · Missing transition stills**
- JS: toolbox Home, out-of-fuel home and Diploma start the next state without `activeCutscene`.
- Lingo: 05 score `GoHome` frame 17 ch119 shows 2:66 (`00b008v0`); label `08` frame 24 shows 2:81 (`00b022v0`). `00/MovieScript 7 prepareMovie` shows `00b008v0` in the next movie when coming from 05.
- Fix: set `activeCutscene = '00b008v0'` for Home and out-of-fuel, and `'00b022v0'` for Diploma.

**D20 · MINOR · Ferry geometry and timing**
- JS: `Ferry.js:9,47,77`. Interpolates between the docks exactly; boarding and leaving take 10 ticks; boarding ends at the ferry centre.
- Lingo (`ObjectFerryScript`):
  - The counter overshoots to `maxCounter+1` before clamping, so the ferry docks 1 step (5 px) past `endLoc`.
  - `carBoarding` runs 11 ticks (`carCounter > 10`).
  - Boarding target is `endLoc` (the dock point), with 11/10 of the distance.
- Fix: copy the step model if exact placement matters.

**D21 · MINOR · Terrain sampled every stationary tick**
- JS: `drivecar.js:394` `else if (this.shouldCheckGround && this.quickCheck(this.position)) this.checkTerrain()`.
- Lingo: `step` calls `checkTerrain` at speed 0 only `if Steering`.
- Fix: also require `this.Steering`. This avoids repeated protest sounds and stepbacks while parked.

**D22 · MINOR · Closed-edge block keeps the new heading**
- JS: `drivecar.js:360` `this.position.copyFrom(this.previousPosition)` (direction not restored).
- Lingo: `stepback(me, 1)` restores coordinate and direction.
- Fix: also restore the direction from the last history entry.

## Deliberate divergences (original bugs the port avoids; don't change)
- On resume, Lingo `start` rebuilds the full engine properties even with an empty gas tank, so the car regains full speed. JS keeps the reduced engine (`world.js:63`).
- Lingo keeps `previousData` across map changes and starts it at point(0,0), so a stepback or restore could teleport the car. JS clears the history.
- Picture's optional FrameList is ignored in Lingo (`if voidp(temp)`). The data is identical, so there's no visible difference.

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