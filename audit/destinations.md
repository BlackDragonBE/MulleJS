# Deep audit: destination movies 82–94

## Summary
- **D-01 (MISSING, all 13 movies):** no engine-start sound when you leave a destination.
- **D-02 (WRONG, 7 movies):** reward parts are drawn half their height too low.
- **D-03 / D-04 (WRONG, 84 and 85):** the car is drawn 28 px right and 19 px too high; the part in 84 is in the wrong place.
- **D-05 / D-06 (MISSING / WRONG, 92):** the car is never drawn, the Done scene shows the wrong cast, and the gas can blinks after Mulle thanks instead of before.
- **D-07 / D-08 (82):** the moose disappears after about 2 s, and the weak-car branch is missing Buffa and Mulle.
- **D-09 / D-10 (86):** Mia is missing in Done; the ferry ticket never shows.
- **D-11 (89, 91, 93):** Mulle sits in the car in scenes where the original has no driver.
- **D-12 / D-13 (90):** the gift scene can be skipped, and the part never blinks.
- **Known hints:** neither 88 (members 33/41) nor 92 (member 208) needs a fix. Details at the end.

**How to read the score evidence.** Each sprite is `[castLib, member, x, y]`; channel N is Lingo sprite N−1. Frame scripts: `1:6` / `1:3` / `1:2` wait (`go the frame`), `2:90` is `DestToEndBH`, `2:91` is `DestFinalBH`. Sound channels and behaviour parameters (which sound a `SpriteAnimBH` plays) are not in the dump, so the exact sound order inside a label section can't be proven. Those items are marked [UNVERIFIED].

## Findings

**D-01 MISSING — no engine-start sound on leaving (all 13 movies)**
- Every "Leave" frame runs `2:91` (82:f120, 83:229, 84:21, 85:20, 86:45, 87:86, 88:90, 89:36, 90:25, 91:34, 92:100, 93:26, 94:50). Clicking also lands there through `mouseUp → go("Leave")`.
- Lingo, `00.CXT/.../BehaviorScript 91 - DestFinalBH.ls` `exitFrame`: `tempList = ["05e074v0","05e067v0","05e025v0","05e004v0","05e011v0","05e053v0","05e018v0","05e060v0","05e032v0"]`; it picks by the car's `#EngineType` (falls back to 4 if out of range), plays it as `#EFFECT`, then `go(1,"05")`.
- JS, `destination.js:16-20` `exit()`: only `this.game.state.start('world')`. 85, 86, 87 and 92 also call `state.start('world')` directly (`roaddog.js:55`, `solhem.js:103,114,123`, `saftfabrik.js:81,91`, `figgeferrum.js:82,108,116`).
- Player sees: the car silently reappears on the map.
- Fix: in `exit()`, play `engines[user.Car.getProperty('EngineType')] || '05e004v0'` (same list as `yard.js:16`; the clips are in shared audio, loaded in `load.js:76`). Don't stop it in `shutdown()`. Send every direct `state.start('world')` in 85/86/87/92 through `this.exit()`.

**D-02 WRONG — reward part drawn floor(h/2) too low (82, 83, 84, 88, 89, 91, 93)**
- Lingo, `BehaviorScript 105 - BlinkThingBH.ls` `beginSprite`: `if isPart then set the loc of sprite SP to the loc of sprite SP - point(0, tempHeight / 2)`, where `tempHeight` is the junk-view height. Junk views have centred registration points (e.g. 20b162v1 is 52×91 with reg 26,45).
- JS, `destination.js:34-36` `showPart(id, x, y)` places the centre at the raw score location. Only `dorisdigital.js` (`82, 373 - 47`) applies the shift.
- Player sees, per movie:
  - 88: part 162 is 45 px low (437,417 should be 437,372).
  - 89: tank 172 is 122 px low (3,456 should be 3,334); its bottom 122 px are off-screen.
  - 91: part 99 is 92 px low (372,368 should be 372,276).
  - 93: part 54 is 28 px low (14,469 should be 14,441).
  - 82, 83, 84: random part, off by its own half height.
- Fix: in `showPart`, subtract `Math.floor(origJunkViewHeight / 2)` from y. Then change `dorisdigital.js` to `showPart(306, 82, 373)`.

**D-03 WRONG — car position in 84 and 85**
- Score `84_DXR`/`85_DXR` channel 28 (chassis = CarStart 20 + 7): `[3,196,340,259]`. Mulle (channel 39) is `[2,245,340,259]`. `DrawCar.ls` uses the chassis location as the car offset; the garage chassis (368,240) matches the JS garage, so this is how the JS maps it.
- JS: `roadthing.js:24` and `roaddog.js:31` both use `new MulleBuildCar(this.game, 368, 240, …)`.
- Player sees: car and Mulle 28 px right and 19 px too high.
- Fix: use `340, 259` in both.

**D-04 WRONG — 84 part position**
- Score `84_DXR` channel 62: `[2,102,99,457]` (frames 2–13).
- JS, `roadthing.js:26`: `this.showPart(id, 150, 400)`.
- Fix: `showPart(id, 99, 457)` together with the D-02 shift.

**D-05 MISSING — 92 car never drawn; Done branch shows the wrong cast**
- Lingo, `92 Dir.new`: `drawCar(tempCar, 35)`.
- Score `92_DXR`:
  - channel 43 `[3,196,448,333]` for frames 1–96 (every branch).
  - channel 54 `[2,245,448,333]` (Mulle sitting) only in Done, frames 6–10.
  - Mulle standing (ch3), Buffa (ch8) and Figge (ch79/80) exist only from frame 20 on, so they are absent in Done.
- JS, `figgeferrum.js:42`: the car line is commented out. The Done branch (`:80-86`) shows standing Mulle, Buffa and Figge.
- Fix: always add `MulleBuildCar(448, 333, null, true, isDone)`. In Done, don't create standing Mulle, Buffa or Figge, and let `car.mulleSit` say `92d007v0`.

**D-06 WRONG — 92 JustDoIt order**
- Score labels: `Granntack` 72 (Figge thanks), `Thing` 83 (gas can channel 10 `[1,12,168,413]`, frame 83 only), `Mulle tack` 88 (Mulle's line).
- JS, `figgeferrum.js:100-108`: Figge 92d005v0 → show can → Mulle 92d006v0 → then play 92e001v0 and blink.
- Player sees: Mulle thanks before the can is handed over.
- Fix: Figge 92d005v0 → can blinks with 92e001v0 → Mulle 92d006v0 → about 8 frames → `exit()`.

**D-07 WRONG — 82 moose**
- Score: moose `[1,18,87,155]` on channel 7 for frames 5–7, 12–15 and 23–24, and channel 9 for 25–115. It is visible for the whole movie, including during the driver's talk.
- JS: `mudcar.js:54,79` creates it only after 82d009v0. `:109` `play('blink', 12, false, true)` kills the sprite after one 26-frame cycle.
- Fix: create the moose in `create()` and play the blink with `loop = true` and no kill.

**D-08 MISSING — 82 CantDoIt "Mulle tvekar" (Mulle hesitates)**
- Score: frame 12 Buffa `[1,50,-37,218]` (Sitt walk-in); frames 13–15 Buffa `[2,174,223,225]` and Mulle `[2,271,29,256]`; frame 15 goes to Leave. The driver head `[1,26,412,216]` stays through frames 5–7.
- JS, `mudcar.js:79-87`: 82d003v0 plays with nobody on screen, and the driver head is destroyed at `:31`.
- Fix: keep the head on its still frame during the weak pull. Then run the Buffa enter (same as `buffaEnterAnimation`, start −37,218, ending with member 57 at 223,225). Add a `MulleActor` at 29,256 that talks 82d003v0, then `exit()`.

**D-09 MISSING — 86 Done has no Mia**
- Score `86_DXR`, Done frames 5–7: channel 98 `[1,55,277,246]` (Mia's body) and channel 99 `[1,62,535,336]` (Mia's head) beside the car with Mulle sitting.
- JS, `solhem.js:118-124`: car with driver only.
- Fix: add `miaBody` at 277,246 and `miaHead` at 535,336 (idle) in Done.

**D-10 MISSING — 86 ferry ticket, and Mia's head timing**
- Score: channel 74 `[1,21,424,443]` (member 21 = `86b002v0`) at frame 29, during Mia's 86d005v0. Channel 99 (the head) is absent in frames 30–35 and, in CantDoIt, in frames 18–19.
- JS: no ticket, and the head stays visible.
- Fix:
  - Show member 21 at 424,443 while 86d005v0 plays, then remove it.
  - Hide `miaHead` once her last line ends: after 86d005v0 in JustDoIt, after 86d003v0 in CantDoIt.

**D-11 WRONG — Mulle in the car where the score has no driver**
- Score: the Mulle-sitting sprite (channel 54, `2,245`) exists only in Done in 89 (frames 5–7) and 91 (frames 6–8), and nowhere in 93.
- JS always creates the car with a driver: `viola.js:23`, `luddelabb.js:19`, `ocean.js:17`.
- Fix: pass `hasDriver = !gift` in 89 and 91, and `false` in 93.

**D-12 WRONG — 90 JustDoIt can be skipped**
- Lingo, `90 MovieScript` `mouseUp`: `if not (the myMarker of gDir = "JustDoIt") then go("Leave")`.
- JS, `dorisdigital.js:23`: `this.allowSkip()` runs unconditionally.
- Fix: call `allowSkip()` only in the revisit branch.

**D-13 MISSING — 90 part blink; game-screen sprite on too long**
- Score labels: `JustDoIt` 15, `Gift` 16, `Blink` 17 (channel 8 has its own BlinkThing span at frame 17), then 3 free frames, then Leave. The game screen (channel 9 `[1,18,320,240]`) shows only at frame 15 and never in Done.
- JS, `dorisdigital.js:33-37,59-61`: the screen loops in every branch, and after 90d003v0 the scene exits with no blink.
- Fix:
  - Show the screen only during 90d001v0.
  - After 90d003v0, run `new blinkThing(part, …)`, wait 3 frames, then `exit()`.
  - In the revisit branch, don't create the screen sprite.

**D-14 MISSING — 88 children overlays (and the tube's first frame)**
- Score: channel 6 score member 93 at 441,237 (CantDoIt 16–38). In JustDoIt (55–83), channel 6 score member 97 at 443,240 and channel 7 score member 101 at 537,263.
- The 88 export is numbered one below the score (proof under "Known hints"). So these are exported 92 `Pojk1`, 96 `Pojk2`, 100 `Pojk3`; their pairs 93/97/101 are probably second animation frames.
- JS (`sturestortand.js`): no children.
- The tube: score channel 103 member 17 is exported 16 `88a001v0`, but `:48` starts the animation at exported 17.
- Fix: add the three overlays at those positions in their branches; animation cycle [UNVERIFIED]. Start the tube at exported 16.

**D-15 MINOR — pauses between lines missing (free-running frames between waits, 83 ms each)**

| Movie | Pause in the original | JS now |
|---|---|---|
| 83 | 15 frames (1.25 s) between the Pling blink and Bilstart | `driveAway` runs at once (`treecar.js:87`) |
| 88 CantDoIt | 6 frames after 88d001v0, 11 after 88d002v0 | none |
| 88 JustDoIt | 7 frames before Sture, 7 before the blink, 4 before Mulle, 7 after Mulle | 1000 ms at the end |
| 89 / 91 | 9 frames after the blink | exit at once |
| 92 CantDoIt | 13 frames after 92d003v0 | none |
| 92 JustDoIt | 8 / 10 / 4 / 8 frames | none |
| 93 | no pause between 93d001v0 and 93d003v0, 2 frames at the end | adds 1000 ms twice (`ocean.js:28,36`) |

**D-16 MINOR — 83 tree and car paths**
- Score `83_DXR` channel 5, frames 92–135: the tree moves from 320,240 to 537,135, slowing down after frame 110, and disappears at frame 136. JS (`treecar.js:58`) tweens to 700,30 with Quadratic.In.
- The driver (channel 6) is hidden in frames 113–115 and 118.
- The drive-away path in frames 184–207 ends at 887,−35.
- Fix: replay the score positions frame by frame with `movingAnimation`.

**D-17 MINOR — 94 staging**
- Score: frame 2 shows only the judge; the car appears at frame 6 (`Car`), Mulle `[2,271,89,337]` at frame 9 (`Turn`, a wait frame). Mulle uses member 283 (looking left) only at `Lift` and `Judge`, and 271 from `lower` on.
- JS (`carshow.js`) shows the car and Mulle looking left from the start.
- `94d002v0` ("Dit is de scheidsrechter…", has talk cues) is never played. It is most likely Mulle's line at `Turn` [INFERENCE].

**D-18 MINOR — Figge's mouth stays open in pauses**
- `actor.js:95-100`: `figge` has no `lookPlayer` and no `silenceAnimation`. On a silence cue, `talk()` plays the missing `'lookPlayer'`, so the head freezes on a talking frame.
- Fix: set `silenceAnimation = 'idle'` for figge.

**D-19 [UNVERIFIED] — Done branches have 2–3 wait frames but JS plays one clip**
- Wait frames: 86 (5, 6), 87 (3, 4, 5), 89 (5, 6), 90 (4, 5), 91 (6, 7), 92 (6–9), 93 (5, 6, 7).
- One candidate is the narrator clip (`xxd001v0`) before Mulle's revisit line. Can't be proven without the sound channels.

**D-20 MINOR** — 89 chassis is at 446,368; JS uses 445 (1 px).

**D-21 MINOR [UNVERIFIED]** — some actor and animation rates are not 12 fps: judge raise/lower 5 fps, cat and Mia 10 fps, the 89 window and 93 fish 4 fps, the 88 tube 5 fps. The original steps one chart entry per 12 fps frame, but the charts for 86–94 are not exported.

**[UNVERIFIED] part visibility before the blink** — in 82, 83 and 88 the part sprite (`2,102`) is shown at the label start and the blink frame, with a different-sized span in between (54×1 or 54×27). That may mean the part stays hidden until it blinks; JS shows it the whole time. The 83 members 20 (378,79) and 105 (384,253) in CantDoIt aren't exported, so they couldn't be checked.

## Known hints, resolved
- **88:** the export is numbered one below the score. Proof: score member 17 is 200×114, which matches exported 16 (exported 17 is 202×109); score member 33 is 640×480, which matches exported 32 `88b001v0` (exported 33 is a 40×58 head). So score 33/41 are exported 32/40, and the Lingo `set the member of sprite 1 to member "88b002v0"` is exported 40. **`sturestortand.js:19` (32/40) is correct.** The same shift is why D-14 uses 92/96/100 and why the tube should start at 16.
- **92:** the same shift holds (score 17 is 78×220 = exported 16 Figge's body; score 18 is exported 17 `Granne1`; score 12 is exported 11 `dunk`). Member 208 (and 207) is not in the export, and the only 640×480 picture is exported 1 `92b001v0`. In 87, slot 208 is that movie's own background bitmap, so 208 is almost certainly the same picture or a non-bitmap wrapper around it [INFERENCE]. **No visible difference; keep member 1.**

## Checked and correct
- **Branch conditions and side effects:**
  - 82 / 83: strength >4 / >3 gate, random part, the #MudCar / #RescuedMudCar / #TreeInRoad caches.
  - 84 / 85: object-specific part list and #RoadThingN cache; #Dog and #GotDogOnce.
  - 86: #FerryTicket, mission 5, ladder (173, no morphs), the ladder swap at chassis.
  - 87: #Lemonade or mission 3 means Done, part 172.
  - 88: mission 3 or owning part 162 means Done; #Lemonade means delivery, part 162 goes to the yard.
  - 89 / 90 / 91 / 93: part availability decides JustDoIt vs Done; missions 7 / 4 / 6 recorded.
  - 92: remove #Dog, add #ExtraTank 20, mission 1, tank refilled (the changed `fuelMax` forces a refill in `loadSession`).
  - 94: rating thresholds, medal 4 when funny > 8 and not yet owned, #Exhibition, mission 2, no skip.
- **Skip rules:** 82–85 always skippable; 86–89, 91–93 not skippable in JustDoIt (only 90 is wrong, D-12).
- **Positions:**
  - 82: path data matches score frames 23–72; part 412,326; Buffa 218,244; Mulle 15,254.
  - 83: car, driver, Buffa and Mulle positions; rope frames 82–91 `[1,2,3,4,5,5,4,4,4,5]`.
  - 86: car 257,344; Mulle 350,398; Mia 277,246 / 535,336; cat 278,240; Mia's later spot 278,240 / 528,337.
  - 87: background 208, car 217,335, waiter 537,218, Mulle 496,332, splash 320,241.
  - 88: car 41,301; Mulle 351,234; Sture 289,165 / 285,162.
  - 89–91: buffa / window / chassis.
  - 92: Figge 102,292, Mulle 95,300, Buffa 271,347, Laika 200,363, gas can 168,413.
  - 94: background 200, judge 155,210, score card 177,93 (`94n001v0` + rating − 1), car 321,288, medal 61 at 600,444.
- **Other:** session save/restore on entry and exit; `addJunkPart` yard overflow goes to a random pile.

### Critical Files for Implementation
- `source/src/scenes/destination.js` — `exit()` engine-start sound (D-01); `showPart` half-height shift (D-02).
- `source/src/scenes/figgeferrum.js` — draw the car, fix the Done cast and the JustDoIt order (D-05, D-06, D-18).
- `source/src/scenes/mudcar.js` — moose lifetime, Buffa and Mulle in the CantDoIt branch (D-07, D-08).
- `source/src/scenes/roadthing.js` and `roaddog.js` — car at 340,259; part at 99,457 (D-03, D-04).
- `source/src/scenes/solhem.js`, `dorisdigital.js`, `viola.js` / `luddelabb.js` / `ocean.js`, `sturestortand.js` — D-09 to D-14.