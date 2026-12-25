# miel1 audit: world driving (05.DXR)

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Static read of the original Lingo and the current port. Nothing was run. Lingo paths are under `audit/lingo/`, port paths under `src/`.

Short names used below:
- `05/X` = `05.DXR/05/casts/Internal/X`
- `00/X` = `00.CXT/00/casts/External/X`
- `CD/X` = `CDDATA.CXT/CDDATA/casts/External/X`

Counts: 1 High, 4 Medium, 6 Low.

Of the findings in `audit/driving.md`, D1-D11, D13-D19, D21 and D22 are fixed. D12 is partly open (L1, L2). D20 is fixed except for L4.

## High

### H1. Duplicate sound names: engine type 5 and two horns play the wrong cast member
- Original: `05/ParentScript 11 - DisplayCar.ls` `setEngine` and `05/ParentScript 5 - CarDriving.ls` `new` (`hornSound`) play sounds by name. Director takes the lowest member with that name.
- `05.DXR` has two members each for `05e012v0` to `05e016v0` (cast slots 245-249 and 309-313), `05e042v0` (225, 229) and `05e049v0` (228, 230). In `driving-audio.json` these are `dirNum` 301-305 and 365-369, 269 and 273, 272 and 274.
- Port: `game.js` `addAudio` does `audioIndex.set(dirName, …)` in marker order, so the later member wins. `objects/drivecar.js` `engineSounds[4]` and `hornSounds` use names.
- Player notices: cars with engine type 5 (parts 7, 8, 39, 40, 182, 183) idle and drive on samples of 0.19-0.49 s (originals are 1.1-3.1 s). It sounds like a stutter. Horn types 2 and 4 give a different honk at cows and goats.
- Fix: in `addAudio`, keep the first entry for a name (`if (!this.audioIndex.has(name))`). Check that no other pack relies on "last wins". The other duplicates I saw are in `05.DXR` only; other packs were not checked.

## Medium

### M1. Fuel needle sweeps from empty at every trip start and every return to the road
- Original: `05/ParentScript 2 - Dir.ls` `startCar` runs `init(carDriving)`, which sends `#fillErUp` to the needle, and then sends `#init`. `05/BehaviorScript 43 - PetrolBH.ls` `init` sets `mode = #normal`, so no fill animation runs. On resume with saved fuel, `fillErUp` is not called at all. Only a gas station animates the needle.
- Port: the `MulleDriveCar` constructor calls `fillErUp()`, which calls `scene.startRefill()` (`objects/drivecar.js`). `lastFuelAmount` is -1, so `refillFrom` is 0 (`scenes/world.js` `startRefill`, `update`).
- Player notices: the needle shows empty for about 1.7 s, climbs past full, then drops to the real level. This happens after every destination, after the diploma and at every new trip.
- Fix: remove `startRefill()` from `fillErUp` and call it from `objects/mapobjects/Gas.js`.

### M2. Altitude and tilt are not sampled when the car is placed
- Original: `Dir.ls` `startCar` calls `checkTerrain(carDriving)` after `changeMap`, for new and resumed trips.
- Port: `scenes/world.js` `loadSession` and the new-trip branch only call `setCoordinate` and `changeMap`. `checkTerrain` runs from `changeMap` only for `#Correct`, and at speed 0 only while steering (`drivecar.js` `drive`). `altitude` stays 0.
- Player notices: back from a destination on raised ground, the car is drawn flat and too low. It jumps up when it first moves. Sampled topography near destinations: map 5 by destination 91 is altitude 11 (33 px); maps 3, 5, 10, 12 and 26 have spots with 3 (9 px).
- Fix: after placing the car in `create`/`loadSession`, run `if (car.quickCheck(car)) car.checkTerrain()` and `car.updateImage()`.

### M3. Looping sounds are played once
- Original: these cast members have the loop flag on: the goat ambience `31e002v0` and most engine idle and speed samples (for example `05e005v0`-`05e009v0`). The audio packs keep the flag (`loop: true` on the marker).
- Port: `objects/audio.js` `play` always passes `{ loop }`, and `game.js` `playAudio` defaults it to `false`. That overrides the marker flag.
  - `objects/mapobjects/Cows.js` `onEnterOuter` (used by Goats) plays the ambience once.
  - `drivecar.js` `setEngineSound` restarts an ended engine sample on the next 12 Hz tick.
  - `scenes/world.js` `stepTutorial` restarts only when the speed tier changes.
- Player notices: the goats fall silent after 6 s while the car is still near. The engine has a small gap at every loop, most audible on short samples (0.5-1 s). The demo car's engine can go silent mid-demo.
- Fix: pass `loop = true` for the goat ambience and for engine members whose marker has `loop`. Keep the existing stop calls.

### M4. The toolbox icon cannot close the open dialog
- Original: `00/BehaviorScript 98 - ToolBoxBH.ls` `mouseUp` always sends `#functionDialogSwitch`. `05/BehaviorScript 55 - FDialogWorldBH.ls` then closes an open dialog.
- Port: `objects/toolbox.js` `pointerup` returns early when `isShowing`. Only the Cancel zone closes the dialog.
- Player notices: clicking the toolbox again does nothing. The class is shared, so this applies wherever the toolbox is used.
- Fix: on `pointerup` while showing, call `toggleToolbox()`.

## Low

### L1. No click sound in the driving dialog
- Original: `FDialogWorldBH.ls` `mouseUp` plays `SndMouseClick` (`00.CXT` member 20).
- Port: `scenes/world.js` dialog `pointerdown` plays nothing. `SndMouseClick` is in no miel1 audio pack.
- Player notices: the dialog buttons are silent.
- Fix: export the member and play it before running the action.

### L2. Steering marker in the dialog is hand-drawn
- Original: `FDialogWorldBH.ls` `steerMode` shows member `09b005v0` (`05.DXR` member 54) at (320,200).
- Port: `scenes/world.js` `showToolbox` draws `steeringIndicator` with vector graphics. `09b005v0` is in no atlas.
- Player notices: a different picture when mouse steering is selected.
- Fix: export `09b005v0` and show it.

### L3. The dialog cannot open while the game controls the car
- Original: `ToolBoxBH.ls` and `FDialogWorldBH.ls` have no such condition. `activate(gDir, 0)` pauses the drive.
- Port: `showToolbox` returns false when `!driveCar.userSteer` (gas fill, ferry ride, broken bridge splash).
- Player notices: the toolbox does nothing during a ferry ride.
- Fix: drop the `userSteer` condition and check that the pause holds those sequences.

### L4. Ferry drive-off is one tick short
- Original: `CD/ParentScript 520 - ObjectFerryScript.ls` `carBoarding` ends at `carCounter > 10` for boarding and leaving (11 ticks).
- Port: `objects/mapobjects/Ferry.js` ends leaving at 10.
- Player notices: the car stops 2.5 px earlier.
- Fix: use 11 for both.

### L5. Mouse driving ignores the dashboard area
- Original: `05/ParentScript 12 - KeyHandlers.ls` `myidle` accelerates on `the mouseDown` anywhere.
- Port: `scenes/world.js` `readControls` requires `pw.y < 400`; the direction cursor hides there too.
- Player notices: holding the button on the dashboard does not drive. This may be a deliberate choice (no comment says so).
- Fix: none, or document it.

### L6. Non-looping idle samples repeat in the port
- Original: the engine type 2 idle `05e068v0` and the type 1 idle `05e074v0` (`00.CXT`) have the loop flag off. `DisplayCar.display` starts a sound only when the tier changes, so these idles play once.
- Port: `drivecar.js` `setEngineSound` restarts them whenever they end.
- Player notices: these two engines keep idling audibly. The port is arguably nicer.
- Fix: only if exactness matters; do it together with M3.

## Checked, no open difference

- No radio, weather or phone missions exist in `05.DXR`; nothing to port there.
- Score `05.DXR`: the `Leave`, `GoHome` and `08` stills are covered by the port's cutscene stills.
- Map objects: Cows/Goats horn rules, CBridge, WBridge, Hill, Stop, Sound, FarAway, Picture, Gas, Racing and destination enter/leave match. Racing's `Goal` member is `Dummy`. No map places the Teleport object (34).
- Edge-triggered throttle, hit handling, borders, `#Correct`, fuel use and fuel voices, out-of-fuel exit, shutdown sound, show-off demo timing and engine, medal blink, toolbox slide.
- Resume keeps map, heading, position, fuel, key/mouse mode and destinations. Returning with a full engine after an empty tank is a known deliberate divergence.

## Not verified

- Runtime behaviour of any finding.
- Racing board text position and colour.
- The refill swing with the extra tank reaches step 16 in the original; the port caps the picture at step 15.
