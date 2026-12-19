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

# Deep audit: car building, junk piles, garage, yard, parts

Ground truth: `audit/lingo/02|03|04.DXR`, `00.CXT`, `audit/scores/02|03|04_DXR.json`. Each finding is still present in the current code.

## BREAKS / WRONG (high impact)

**F1 WRONG – Floor and yard parts drop and play landing sounds on every scene entry** [found by reading the code; not seen running]
- JS: `objects/carpart.js:163` turns on Arcade physics for every non-junk part. `scenes/garage.js:185` and `yard.js:159` set gravity 800. `carpart.js:43` sets `groundSound = false`, and `onHitGround` (`:498`) plays `sound_floor` the first time a part touches the world edge. Garage parts are created at their saved positions (`garage.js:~337`, `makePart`), yard parts at `yard.js:90`. Nothing stops them from moving, so each one drops to y=480 and plays one floor sound.
- Lingo: `03 DrawJunkBH.beginSprite`/`drawJunk` and `04 DrawJunkBH.drawJunk` → `FloorPartBH.setPart(…, isFalling=0)` just place the saved loc. A part only falls when `letGoOfPart` passes `isFalling=1`.
- Player sees/hears: a burst of floor sounds on every garage or yard entry, and parts slide down to the screen bottom.
- Fix: create floor/yard parts with `body.moves = false` (or `allowGravity = false`). Turn gravity on only in `onDrop`, and only when the original would fall.

**F2 WRONG – Yard parts can rest anywhere; the original keeps them in the yard strip**
- JS: yard parts have no `dropHandler` (`yard.js:90-97`). Physics lets them fall to y=480 at any x from 0 to 640.
- Lingo: `04 PartsCommon.letGoOfPart`: if the drop y is greater than 445 (bottom of the yard rect) → `addJunkPart(#yard, id)`, which picks a random spot in rect(290,400,580,445). Otherwise `FloorPartBH.setPart`/`exitFrame`:
  - It falls if y < 400 or x < 290, with velV += 8 per frame capped at about 30–32.
  - x < 290 drifts right 20 px per frame; x > 580 is clamped to 580.
  - It stops as soon as locV ≥ 400 with x inside 290..580, and plays `#InternalGround`.
- Fix: add a yard `dropHandler` with these rules: y > 445 → `setPartPosition('yard')`; otherwise fall at 8 px/frame² (cap 32), clamp x to 290..580, and stop at the first y ≥ 400.

**F3 WRONG – The car in the yard is 28 px too high**
- JS: `yard.js:234` → `new MulleBuildCar(this.game, 368, 240, null, true, true)`.
- Score `04_DXR`:
  - ch27 (sprite 26 = CarStart 19 + chassis 7) shows castLib3 member 196 at **(368,268)**.
  - ch39 (sprite 38, Mulle in car) shows 00.CXT member 245 at **(368,268)**.
  - `DrawCar.drawCar` uses the chassis loc as `theOffset`. For comparison, the garage `03_DXR` ch18 is at (368,240).
- Fix: `new MulleBuildCar(this.game, 368, 268, …)`. The crash positions (`yard.js` crash) need the same review.

**F4 WRONG – Junk-yard Mulle (head and body) is wrongly placed on piles 3 and 4**
- JS: `scenes/junk.js:20` → `3: { mulle: { pos: [90, 309] } }`, and `:21` → `4: { mulle: { pos: [561, 229] } }`.
- Score `02_DXR`:
  - ch102 (body, members 141/142) and ch103 (sprite 102 = #Mulle, the head) sit at frames 21-30 **(99,319)** and frames 31-40 **(561,299)**.
  - Piles 1, 2, 5 and 6 match.
- Fix: pile 3 → [99,319]; pile 4 → [561,299].

**F5 WRONG – The toolbox dialog is drawn 40 px too high**
- JS: `garage.js:445` → `new MulleSprite(game, 320, 200)`. The buttons at `:467-476` (`button(1,165,85,80,135)` …) are shifted up with it.
- Lingo:
  - `03 Dir.new` and `04 Dir.new` both do `set the loc of sprite getProp(spriteList,#fDialog) to point(320, 240)`. In `02_DXR`, ch115 is at 320,240.
  - `FDialogBH.startMeUp` → `rectList [rect(161,129,247,263), rect(279,136,340,263), rect(371,135,443,263), rect(465,204,521,310)]`.
- Fix: put the popup at (320,240). Use these rects: 1: (161,129,86,134), 2: (279,136,61,127), 3: (371,135,72,128), 4: (465,204,56,106).

**F6 MISSING – Mulle's line when driving out of the garage**
- JS: `garage.js:236-241` starts the `yard` scene right away, with cutscene 67. Nothing in `source/src` plays `03d009v0` or `03d010v0`; both exist in `garage-audio.json`.
- Lingo: frame "garage" (40) has frame script `BehaviorScript 30` → `case random(2): play "03d009v0" / "03d010v0"`. Frame 41 has `BehaviorScript 32` → `if finished(transitionSound) then go(1,"04") else go(the frame)`.
- Fix: after the road-legal check, block input and show member 67 (`00b009v0`). Play `rnd.pick(['03d009v0','03d010v0'])`, then start `yard` when it finishes.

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

**F8 MISSING / WRONG – Yard Buffa is frozen; member and position differ**
- JS: `yard.js:200` → `new MulleActor(this.game, 320, 222, 'buffa')`. It plays no animation and has no click handler.
- Lingo / score:
  - `04_DXR` ch59 (sprite 58 = #Buffa) shows 00.CXT member **174** at **(330,222)**.
  - `04 BuffaYardBH`: random(100) per frame → `randomMove(3)`, choosing walk right, walk left (only after he went right), or `#GetDown`→`#Sleep`; a sleeping Buffa gets up at random(30).
  - `mouseUp`: in `#Wait` → random move; asleep → `#GetUp`.
- Fix: place him at (330,222) and add the same idle/sleep/click logic the garage Buffa already has (`garage.js:313-327`). Walking frames are [UNVERIFIED].

**F9 WRONG – Camera and album hover highlights never appear**
- JS: `garage.js:273-290` uses `MulleButton.fromRectangle(…, { imageHover: ['03.DXR', 104] / 103 })`.
  - `MulleButton` only calls `game.add.existing(displaySprite)` when `imageDefault` is set (`button.js:22-25`), so the hover member is applied to a sprite that is never on stage.
  - That sprite would also sit at (589,62) and (383,41) instead of (320,240).
- Lingo:
  - `03 SaveCarBH.mouseEnter` → `set the loc of sprite #HighLight to point(320,240)`, member `"03b006v0"` (104), plus `02e011v0`.
  - `FetchCarBH` does the same with `"03b004v0"` (103).
  - On `mouseLeave`, the highlight becomes `"dummy"`.
- Fix: give each hotspot a highlight `MulleSprite(320,240)` that is shown on over and hidden on out.

**F10 WRONG – A part pulled off the car does not follow the cursor; snapping and drops use the sprite position, not the mouse** [found by reading the code]
- JS:
  - `garage.js:296-304` places the new junk part at `fg.worldPosition + regPoint` and calls `startDrag`. Phaser CE keeps the sprite-to-pointer offset when `lockCenter=false` (`carpart.js` `enableDrag(false)`).
  - Most parts use `offset [0,0]`, so their fg position is the car origin (368,240). The junk view therefore appears with its top-left near (368,240) and keeps that offset while dragged.
  - The snap test `carpart.js:296` uses the `x, y` passed by `onDragUpdate`, which is the sprite position, not the pointer.
- Lingo: `03 DragPartBH.exitFrame` → `set the loc of sprite to the mouse; checkSnapRects(me, mouseLoc)`. `letGoOfPart`/`correctPosition` use `point(mouseH, mouseV)`. The junk pile's `PileBH.putOnTop` also uses the mouse point.
- Fix: on grab (floor, car or pile), set `part.position` to the pointer before or at drag start (regpoint under the mouse). Run the snap and drop tests on `pointer.x/y`.

## MINOR

**F11** While snapped, the preview is the dragged sprite (`carpart.js:317`, `setImage('UseView')`, at the top of `junkParts`). It draws above every car part and shows no `UseView2`.
- Original: `PartsCommon.showUseView` puts UseView and UseView2 on the car's layer sprites `CarStart + layer`, with +2 when layer > 17.
- Fix: show the preview inside the car group at `snap.fg`/`snap.bg`, including UseView2.

**F12** Only the front sprite of a car part can be grabbed (`buildcar.js:138`). The back sprite (`:165-180`, e.g. the back halves of wheels and bodies) has no input.
- Original: `freeOrBindParts` activates or deactivates both layers (`repeat with n = 1 to 2`).
- Fix: give `sprite_bg` the same input and bound check as the front.

**F13** Draw order in the garage: Mulle and Buffa are added after the car (`garage.js:309,313`), so they draw over car parts.
- Original: `#Mulle: 6`, `#Buffa: 7`, `#CarStart: 10` → the car draws over them. Figge is sprite 8, also under the car.
- Fix: add Mulle and Buffa before `this.car`.

**F14** The phone mission rings when the original would hold it back.
- JS (`garage.js:350-354`): Figge needs the full condition; otherwise `startPhone`.
- Original `03 Dir.startMovie`: the telephone is skipped whenever `nrOfBuiltCars mod 3 = 0 and figgeIsComing = 1`, even if Figge can't come (92 not visited, or no JunkMan parts left).
- Fix: `else if (!(user.NrOfBuiltCars % 3 === 0 && user.figgeIsComing) && startPhone(...))`.

**F15** The garage background is member 33 (`garage.js:194`), which has the phone painted in. The score shows member **101** (no phone) plus the small phone sprite 102 at **(319,240)** (`03_DXR` ch2/ch3).
- JS adds the shaking phone only during a mission (`missions.js:36-38`, x 320↔322), so a painted phone shows under the shaking one. The original shake is 319↔321 (`Missions.loop`, ±2 px).
- Fix: use background 101, keep phone sprite 102 on stage at (319,240), and shake it ±2.

**F16** Clicking Mulle while he talks restarts the hint (`garage.js:347` → `hint`, no guard). Original `MulleShopBH.mouseUp` only acts in `mode = #Wait` with `activeClick`.
- The same applies to the empty yard mailbox (`missions.js` click → talk). Original `MailBH.report` requires `mode = #Wait`.

**F17** Clicking Mulle in the junk yard makes him chat (`junk.js:133`, `onInputUp` → `chat`). `02 MulleJunkBH` has no mouse handler, so he says nothing in the original. Remove the handler.

**F18** Clicking a yard part makes Mulle describe it (`carpart.js:431-432` runs for every scene). Original `04 PartsCommon.letGoOfPart` has no description. Turn this off in the yard.

**F19** Junk arrows have no hover sound (`junk.js:101-114`). Original `Sign.mouseEnter` plays `02e011v0`; add `soundHover: '02e011v0'`.
- Also, the junk door and arrows have no `cursorHover`/`cursorDrag`. `carpart.js:253` sets `cursor = cursorDrag` (undefined), and `onDrop` sets `cursor = cursorHover` (undefined), so after a drag they lose the Click cursor.
- Original `02 DoorBH`: `c_click`, or `c_MoveIn` while dragging. Set `cursorHover = 'Click'` and `cursorDrag = 'MoveIn'` on the door.

**F20** Junk slide-back takes 250 ms with no landing sound (`junk.js:138-141`).
- Original `PileBH.exitFrame`: 10 frames (833 ms), then `kickPartSound #InternalGround`.
- On a valid drop, the original skips the sound while Mulle is talking (`currentAction <> #none`).

**F21** Moving a part to the neighbouring pile accepts a pile holding 49 parts. Original `PartBH.moveToDifferentPile` rejects when `max <= count + 1`. Use `count >= 49` for moves between piles.

**F22** After reloading, piles and the shop floor draw parts in part-id order (`junk.js:166`, `garage.js` `for…in`). The original property lists keep insertion order (the last dropped part on top). The yard already stores `t`; do the same for piles and `shopFloor`.

**F23** Yard with a full shop floor: JS puts the part back at the drag start (`yard.js:82`). Original `04 letGoOfPart` stores it at the drop point (`addJunkPart(#yard, id, onDoorWhere)`) and then lets it fall into the yard strip.

**F24** Trash from the yard or junk yard (`garage.js:~469` → `state.start('garage', …, 'trash')`): JS plays an AfterTrash line and skips phone, Figge and greeting. Original `FDialogBH` outside 03 → `go(1,"03")`, a normal `startMovie`, with no AfterTrash line.

**F25** Toolbox timing:
- Dialog hover voice: the original waits 10 frames (`FDialogBH.loop`, `loopcount = 10`); JS plays it immediately.
- Toolbox slide: the original moves 4 × 11 = 44 px over 4 frames, leaving the rect (560,400,800,650) to slide back; JS moves 40 px in 200 ms.

**F26** The "your turn" line (`03d028v0`) depends on persisted `visitedGarage` (`garage.js:355-358`). Original: the per-session `justStarted`, cleared only when the line actually plays.

**F27** Figge visit:
- The JS blocker is active from the knock (`garage.js:95`), so one click skips the whole visit.
- The original interrupt sprite becomes clickable only after `leaveStuff` (when the door opens).
- On interrupt, JS removes Figge with no exit animation.
- The door sounds `02e015v0` and `03e010v0` play at the same time in the original; JS plays them one after the other.

**F28** Grabbing a floor part that lies inside a snap zone snaps it right away. Original `DragPartBH.justStarted` blocks snapping until the cursor leaves every snap rect; JS applies this only to parts just taken off the car.

**F29** Clicking the gift parcel doesn't stop Mulle's speech or check whether he is talking. Original `packageBH.mouseDown` requires `gCurrentSound = EMPTY`, then does `stopAllEffects`.

**F30 [UNVERIFIED]** The crash scenes use fixed pictures in the score: fence frames 65-68 show member 81 at (449,257); offroad frames 85-88 show member 88 at (74,260). These are not in `site/assets`. JS draws the player's car tilted at 268 / 412 (positions mirrored).

**F31 [UNVERIFIED]** The yard drive hotspot is `carClick` sprite 101: member 35, which Dir moves to (50,15), size 170×149. JS uses member 16 at (320,240), covering 46..218 × 95..185. The regpoint of member 35 is unknown.

**F32 [UNVERIFIED]** The yard background in the score is member 145 (`04_DXR` ch2); JS uses 37. Member 145 is not in the assets.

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