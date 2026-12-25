# miel2 audit: places on land (movies 01, 02, 03, 04, 15)

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Scope: `shipyard.js`, `blueprint.js`, `quay.js`, `yard.js`, `shelf.js`, `place.js`, `junk*.js`, `boat*.js`, `characters.js`, `weather.js` and the 00.CXT scripts they use. Checked by reading code and scores. Nothing was run.

`00.CXT/…` means `iso/lingo/miel2/00.CXT/00/casts/External/`.

## High

### H1. The radio never gives a mission

- Original: `04.DXR/…/ParentScript 22 - Dir.ls:85` calls `startreportRadioToMe`, and `:118` accepts the report. `00.CXT/ParentScript 47 - RadioHandler.ls:132-180` picks a mission every 720+random(2160) ticks, says a random intro (`00d074`-`00d079`) plus `50d0xx`, then calls `addGivenMission`.
- Port: `missions.js:12` `nextRadioMission` has no caller. `quay.js:59` only plays the very first message.
- Player: the radio stays silent. Missions 22 and 19 never start, so `MapPiece1` and `MapPiece2` never appear (`missions.js:92`, `:158`). Level 4 needs `mappiece1` (`weather.js:8`), so levels 4 and 5 are unreachable. The blind dog quest (mission 4) cannot start either.
- Fix: port RadioHandler as a persistent object on `mulle` (counter, dialog list). Tick it on the quay (and at sea, see `05.DXR … WeatherRenderer.ls:7`). Feed the list to `setRadioList`, and give the mission only when the scene accepts it.

### H2. The shipyard toolbox is dead

- Original: score 01, frames 1-7, channel 67 (`01b004v0`) carries `ToolBoxBH` (00.CXT member 86).
- Port: `shipyard.js:21` has no `ToolBox` in `spriteList` and never calls `startToolBox()`. Only quay, shelf and yard do. `showFrame(1)` still draws the picture.
- Player: the toolbox is visible in the shipyard but does not slide or open. No trash boat, diploma, quit or inventory there.
- Fix: add `ToolBox: 67` and call `this.startToolBox()` after `showFrame(1)`. Also map `ShipYard` to `'01'` in `place.js:113` (`01 Dir.ls:90`) so the diploma returns to the shipyard.

### H3. Radio weather forecasts are missing

- Original: `RadioHandler.ls:66-130`. Before a weather change (`TimeLeft > 0`) it queues intro + `00d056v0` + direction (`00d039`-`00d048`) + strength (`00d049`-`051`, `072`) + type (`00d053`-`055`, `073`) + sign-off (`00d067/069/071`). Mulle says the first line, the radio says the rest.
- Port: `quay.js:218` ignores reports with `timeLeft > 0`. No reference to these sounds in `src/`.
- Player: never hears a forecast.
- Fix: build the forecast list in the same RadioHandler as H1.

## Medium

### M1. Changing the boat wipes its name and medals

- Original: only `trash` (`00.CXT/ParentScript 11 - Boat.ls:119`) and picking a part off the boat (`ParentScript 28 - BoatHandler.ls:40`) call `clearBoat`. `addPart`, `replacePart` and the blueprint book do not.
- Port: `boat.js:109` (`attach`) and `boat.js:151` (`build`, used by the blueprint and by the shipyard wood/metal switch) call `clearIdentity()`.
- Player: adding a part, choosing another hull or rudder, or switching wood/metal removes the name and medals.
- Fix: remove `clearIdentity()` from `attach` and `build`. Keep it in `detach` and `trash`.

### M2. The shelf arrow sound is cut off

- Original: the arrow plays `02e003v0`, then `go("NewShelf")`. `02.DXR … BehaviorScript 11.ls` only does `go(1, "02")`, so the sound plays on.
- Port: `shelf.js:33` plays it, `shelf.js:52` restarts the scene at once, and `scene.js:303-305` runs `stopAll()`.
- Player: the arrow click is silent or a short blip. A line Mulle is saying also stops.
- Fix: redraw the shelf in place (new junk handler, number picture, arrows), or keep that sound across the restart.

## Low

### L1. Yard small talk does not always face the player

- Original: `03.DXR … ParentScript 2 - Dir.ls`, `on loop`: the general lines use `#InfoTalk` (always the TalkToMe chart).
- Port: `yard.js:99` falls back to `place.js` `talkLoop`, which uses `NormalTalk` (TalkToMe half of the time).
- Player: Mulle sometimes says a random line with his back to them.
- Fix: override the general line in `yard.js` with `InfoTalk`.

### L2. The blueprint book blocks more exits than the original

- Original: `15.DXR … BehaviorScript 4 - ExitBluePrintBH.ls` refuses only with a rudder and no hull.
- Port: `blueprint.js:146` (`exitBook`) refuses whenever any part is left without a hull.
- Player: after removing the hull from a boat with equipment but no rudder, they cannot leave. The original lets them.
- Fix: test `this.boat.rudder && !this.boat.hull`. If the port blocks this on purpose, document it.

## Deliberate or harmless differences (not gaps)

- Postal pack parts arrive as yard gifts by chance (`yard.js` `postPackPart`).
- The port refuses a hull size change when the shelves are full. The original loses the parts.
- The shipyard updates sky and background sound on a weather change. The original only does so on entry.
- `partsview.js` is a developer tool with no original.
