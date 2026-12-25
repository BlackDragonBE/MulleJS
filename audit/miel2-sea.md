# miel2 audit: the sea (movie 05 and the show boat)

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Scope: `world.js`, `motion.js`, `sailinghud.js`, `seaview.js`, `seaworld.js`, `seaobjects.js`, `seaobjectrace.js`, `showboat.js`.
Original paths: `05/` = `iso/lingo/miel2/05.DXR/05/casts/Internal/`, `00/` = `iso/lingo/miel2/00.CXT/00/casts/External/`.
Nothing was run in a browser. All findings come from reading code and data.

## Summary

- **High:** the port loses the voyage after every destination visit. Resume also moves the random destinations. The sea radio is missing.
- **Medium:** mouse steering, the lighthouse compass, the sea toolbox, water ambience and the big-wave sound differ.
- **Low:** eight small sound, timing and control differences.
- **Matching:** speed curves, motor throttle and fuel, sail force and pictures, oar strokes, depth and crash damage, capsize, vomit, hunger, fishing, borders, weather tables, waves, meters, chart areas and marker, object visibility, gas, pickups, bridge, NoMotor, race, and the show boat script logic.

## High

### H1. Every destination visit restarts the voyage at the harbour
- Original: `05/ParentScript 2 - Dir.ls:298-327` (`prepareToLeave`) clears `drivingInfo` only for `04` and `03`. All other exits save the boat and map. `Dir.ls:46-49` restores them.
- Port: `world.js:129` sends `DEST_MOVIES` through `leave()`. `world.js:176-177` discards `craft.save()` and sets `drivingInfo = 0`. `destinations.js` returns to `world`, so `world.js:44` resumes nothing.
- Player: after any island or lighthouse the boat is back at the start with a full tank and full durability. The fuel reward in `missions.js:143` never applies.
- Fix: keep `drivingInfo` with `map` for `DEST_MOVIES` (as `suspend()` does). Clear it only for quay, yard and farewell.

### H2. Resume moves the random destinations
- Original: `Dir.ls:153-165` calls `randomizeDestinations` only when `getDrivingInfo = 0`. The result stays on the global world object.
- Port: `seaworld.js:34` draws new places in the constructor, so every `WorldScene.create` redraws them.
- Player: after the diploma, the show boat or a destination, a random island or pickup is somewhere else. A place already searched can now hold it.
- Fix: store `rDests` on `mulle` and draw only when a new voyage starts. Fix together with H1.

### H3. No radio at sea
- Original: `05/ParentScript 18 - WeatherRenderer.ls:7,35` registers with `RadioHandler`. `00/ParentScript 47 - RadioHandler.ls` then plays weather forecasts and mission calls at sea, and `addGivenMission` on acceptance.
- Port: `world.js:69-71` uses the weather report only for waves. `missions.js:12` `nextRadioMission` has no caller.
- Player: no forecast and no new radio missions while sailing.
- Fix: same RadioHandler as `audit/miel2-places.md` H1/H3; tick it at sea too.

## Medium

### M1. Mouse steering stops when the button is released
- Original: `05/ParentScript 39 - MotorBoatAncestor.ls:69-78`, `37:69-72`, `40:55-57`. In `#mouse` mode the boat keeps turning toward the cursor every tick. The button only controls throttle. A key ends the mode.
- Port: `world.js:109-114` passes the point only while the button is down. `motion.js:197-204` then steers nothing; it only slows the motor.
- Player: the boat runs straight on after release. A sail boat must be held down the whole time.
- Fix: while `mouseMode` is on, always pass the pointer; pass the button state separately.

### M2. The compass is wrong after the lighthouse
- Original: `05/ParentScript 48 - ObjectCompassScript.ls:31-35` reads the world's `enteredObjectId`. After object 26 it turns the needle half a turn (home) and skips `05d057v0`. The value survives the movie change (`00/ParentScript 137 - World.ls:30-35`).
- Port: `seaobjects.js:99` resets `enteredObjectId` for every new scene, so `seaobjects.js:179` cannot be true after a return.
- Player: on the compass map the needle still points to the lighthouse, and Mulle repeats the hint.
- Fix: store the entered object on `mulle` or in `drivingInfo`.

### M3. The sea toolbox has no voices, slide or sound
- Original: `00/BehaviorScript 86 - ToolBoxBH.ls` (`where = #Sea`). The box slides 44 px with `00e110v0`. Resting 14 ticks on an entry says `09d001/002/003/005/006`. (`05/BehaviorScript 60 - ZZToolBoxBH.ls:66` does the same.)
- Port: `sailinghud.js:44,124-136` jumps the box and only swaps pictures. `toolbox.js` has this logic but the sea does not use it.
- Player: a non-reader hears nothing about the four choices at sea.
- Fix: use `ToolBox` at sea with a sea variant (ReturnHome, 14 ticks, Mulle talk).

### M4. Water and wind ambience differ
- Original: `05/ParentScript 24 - AmbienceSound.ls` loops `WaveSm` below 20 % speed and `Vatten` at 20 % or more (volume `70 * pct / 100`, of speed 600). One replaces the other. `05e043v0` plays only when wind speed is above 1.5.
- Port: `world.js:53-56,86-88` loops all three together. Wind is audible at any wind above zero.
- Player: a constant mix instead of a clear change when the boat gets going; wind noise on calm days.
- Fix: switch between the two water loops at 120 speed; mute wind at 1.5 or less.

### M5. The big-wave slap is missing
- Original: `05/ParentScript 22 - Waves.ls:179-181` calls `hitWave` when the wave total exceeds 7000. `AmbienceSound.ls:65-72` plays `OneWave2` at volume 75 if it is not already playing.
- Port: `OneWave2` is in `m05-audio.json`, but nothing in `src/` refers to it.
- Player: large waves make no sound.
- Fix: play `OneWave2` from the altitude function in `seaview.js` above the same threshold.

## Low

### L1. Motor sound pitch and volume ignore the engine type
- Original: `MotorBoatAncestor.ls:8-9` sets pitch and volume per `EngineSound`; frequency is `22050 + pitch * |speed| * 2`.
- Port: `world.js:94` uses rate `0.75 + |speed|/100` and volume 0.5 for all engines.
- Player: all motors rise and sound alike.
- Fix: add the two tables.

### L2. The sea freezes while boat or Mulle is paused
- Original: waves and weather run on the loop master, also during the chart, toolbox, gas, medal and go-home speech.
- Port: `world.js:106` returns while the HUD is open. `motion.js` wave advance stops while `objects.paused` or `returning`/`fishing`.
- Player: the water stands still during these moments.
- Fix: advance waves and weather outside the pause checks.

### L3. Wave height jumps at the moment of a weather change
- Original: `WeatherRenderer` acts only on reports with `TimeLeft > 0`; it re-creates waves on a map change.
- Port: `seaview.js:64-67` calls `setWaves` when `timeLeft` is 0.
- Player: waves can jump mid-screen.
- Fix: drop that `setWaves` call.

### L4. Crash thud is tied to the voice cooldown and has one volume
- Original: `05/ParentScript 34 - BoatBase.ls:492-519` plays `05e008v1` whenever it is not already playing, at volume 60/75/90 by damage.
- Port: `motion.js:262-265` plays it once per 100 ticks, together with the voice.
- Player: repeated hits are silent; hard hits sound like soft ones.
- Fix: gate the effect on its own playback and set volume from damage.

### L5. Closing the chart or toolbox does not stop Mulle
- Original: `05/BehaviorScript 78 - MapDisplay.ls:41` deletes the chart sound. The toolbox `kill` stops Mulle at sea.
- Port: `sailinghud.js:85-94` leaves the voice running.
- Player: the place description continues after the chart is gone.
- Fix: stop the current talk in `close()`.

### L6. Mulle's talk priorities are flattened
- Original: `05/ParentScript 42 - MulleSez.ls:53-66`: a lower number interrupts, a higher number is dropped. Chart and hint lines are priority 6, the lowest.
- Port: `sailinghud.js:118` uses the default `PrioTalk` (`scene.js:266`), which breaks off any line.
- Player: moving over the chart can cut off a more important line.
- Fix: give chart lines `InfoTalk`, or interrupt only other chart lines.

### L7. Inventory items at sea talk, the original ones are silent
- Original: the toolbox starts the roll-over countdown only `if not inChest`.
- Port: `sailinghud.js:144-146` says `09d0xx` on hover.
- Player: extra speech. Likely harmless; it may be a deliberate choice (not documented).
- Fix: keep and document, or remove.

### L8. Shift and Ctrl throttle keys are missing
- Original: `MotorBoatAncestor.ls:80-90` (Shift faster, Ctrl slower).
- Port: `world.js:49,111-113` reads the cursor keys only. Possibly deliberate.
- Player: the old keys do nothing.
- Fix: add them or document the change.

## Not verified

- L7: whether the port intends the inventory speech.
- M3: which of the two toolbox scripts the 05 score attaches. Both say the voices at sea.
