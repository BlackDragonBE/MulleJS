# miel1 audit: garage, junk piles, yard, parts, characters, toolbox

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

Static read of `audit/lingo/{00.CXT,02.DXR,03.DXR,04.DXR}`, `audit/scores/` and `src/`. Nothing was run in the game.

The anim charts (`*AnimChart` text members) are empty in `audit/lingo`. They were recovered from the movies in `iso/miel1/MOVIES` with `iso/tools/extract_movies.py`. Chart frame numbers are 1-based offsets from the sprite's first member.

The findings of `audit/carbuild.md` were re-checked. F1-F6, F9-F27 (except the point under "Figge visit" below) and F28 are fixed. F30 is confirmed and listed here. F32 is not a gap: port member 37 is the same picture as score member 145. F7/F8 are only partly fixed.

## High

### H1. Junk yard and yard ambience plays once, then silence
- Original: `02 startmovie.ls` and `04 startmovie.ls`: `play(gSound, "02e010v0", #BG)`. The cast sound loops.
- Port: `scenes/junk.js:222` and `scenes/yard.js:276` call `playAudio('02e010v0')`. `game.js:200` defaults `loop = false`, and `objects/audio.js:23` passes `{ loop }`, which overrides the marker's `loop: true` in `shared-audio.json`.
- Player: the outdoor background stops after 6.4 s.
- Fix: `playAudio('02e010v0', null, true, true)` in both scenes, or let `MulleAudio.play` keep the marker's loop when the caller gives none.

### H2. Crash scene: the dazed Mulle animation is missing
- Original: `04_DXR` frames 65-68 (fence) draw background 27 and member 81 at (449,257). Frames 85-88 (offroad) draw background 30 and member 88 at (74,260). No car is drawn. Members 81-87 are Mulle sitting in the grass, holding his head. `04.DXR` chart member 95 animates him: `#Yr:[1,2,3,3,2,3,3,2,3,3,4,6,7,6,7,6,7,5,5,5,5,5,4,3,2,1]`. The frames have `ASoundBH` sounds `04e002v1`, then `04d005v0` or `04d006v0`. A transition still (frames 64/84) comes first.
- Port: `scenes/yard.js:49-60` draws the player's car tilted on the background with Mulle still in it. It plays `04e002v0` and the line. `04e002v1` has no reference (it is in `yardextras-audio.json`). `04.DXR` 81-94 are not in `site/assets`.
- Player: sees a tilted car, not Mulle sitting dazed beside the road. One crash sound is missing.
- Fix: export the sitting-Mulle members, hide the car, play the animation at the score position (mirrored set for offroad), and play `04e002v1` before the line.

### H3. Mulle never moves when idle (garage, yard, in the car)
- Original, garage (`03.DXR` chart 129 "Verkstad", member 271 = frame 1): `#Wait` holds 5-10 s, then plays `#Scratch` (frames 2-6) or `#ScratchHead` (7-12).
- Original, yard on foot (`00.CXT` Mulle charts, `MulleyardBH`): the same scratch cycle.
- Original, in the car (`04.DXR` chart 61, member 245 = frame 1): `#Wait` picks `#waveFromCar` (waves, members 245-252) or `#buffa` (frames 17-19, members 261-263).
- Port: `scratchChin`, `scratchHead`, `wave` and `smilePlayer` are defined (`objects/actor.js:37-64`) and never played. `scenes/garage.js` and `scenes/yard.js` only play talk animations.
- Player: Mulle stands or sits like a statue between lines.
- Fix: add an idle timer to `MulleActor` that plays these after a random hold while not talking.

## Medium

### M1. Junk pile signs are up to 44 px off
- Original: `02_DXR` sprites 82/83 (channels 83/84). Right sign per pile 1-6: (283,240), (291,243), (276,266), (320,240), (350,241), (363,239). Left sign: (313,252), (320,240), (320,240), (320,240), (302,253), (319,244). The drop test uses these sprite rects (`02 PileBH.releasePart`).
- Port: `scenes/junk.js:102-121` puts every sign at (320,240). The registration points equal the original ones, so the offset is real.
- Player: the arrow signs stand in the wrong place in the picture (pile 3 right sign: 44 px right and 26 px high). Drop zones move with them.
- Fix: a per-pile position table for both signs.

### M2. Buffa never shrugs, barks or yawns
- Original, junk yard and yard (`00.CXT` Buffa chart): `#Wait` holds 20-40 frames, then `#Shrug` (members 214/215), and 1 time in 11 `#talk`: a bark `00e017v0`/`00e018v0`/`00e019v0` with members 222/223. In the junk yard, `#Talk` is also one of the idle and click moves (`00.CXT BuffaBH.randomMove`).
- Original, garage (`03.DXR` chart 78): shrugs every 1-5 s; `#GetDown` plays `00e031v0`.
- Port: `scenes/garage.js:395-433` shows a still picture until he lies down. `scratch1` and `bark` (`objects/actor.js:117,121`) are not used there. No reference to `00e017v0`-`00e019v0` or `00e031v0` for these scenes.
- Player: a silent, frozen dog.
- Fix: in `installBuffa`, shrug after a random hold, bark now and then (junk yard and yard), and play `00e031v0` with `sleep_intro`.

### M3. Buffa never walks; click and sleep behaviour is the garage one everywhere
- Original, junk yard (`BuffaBH`): idle 1/100 per frame picks walk right, walk left, bark or lie down. A click picks walk right, walk left or bark, never sleep. He walks in when you change pile (`changePile`).
- Original, yard (`04 BuffaYardBH`): walks right, later walks back, or lies down.
- Original chart frames 1-40 are `00.CXT` 174-213.
- Port: `scenes/garage.js:395` (also used by `junk.js:210` and `yard.js:227`) only sleeps; the comment says walking is not ported. Members 175-213 are not in `site/assets`.
- Player: Buffa never moves around. In the junk yard a click puts him to sleep, and he sleeps four times as often.
- Fix: export the walk frames and add the two walk behaviours. Keep "click = lie down" only in the garage.

### M4. Figge visit: clicks work until the door opens
- Original: `FiggeShopBH.doFigge` calls `activate(gDir, 0)` first. All doors and parts are dead from the knock to the end of the visit.
- Port: `scenes/garage.js:68-150` creates the blocker only in `armSkip`, after `03e009v0` and `03d043v0`.
- Player: can leave the garage or click Mulle during the knock. Leaving loses the visit (`figgeIsComing` is already false).
- Fix: block input from the start of `figge()`; let a click skip only after the door opens.

## Low

### L1. Parts draw over Mulle and Buffa in the junk yard
- Original: junk parts are channels 13 and up; Mulle is 102/103, Buffa 104 (`02_DXR`). The characters and signs are on top.
- Port: `scenes/junk.js:125-137` adds Mulle, then moves Buffa up, then adds the part container above both.
- Player: a part can cover Buffa or Mulle.
- Fix: move Mulle, Buffa and the signs above `junkParts`. The dragged part must stay on top.

### L2. Mulle always talks to the camera
- Original: garage, yard (shop full) and junk yard pick at random between a normal talk (garage frames 26-32, members 296-302; junk frames 1-8) and `TalkToMe`.
- Port: `objects/actor.js:360` uses `talkPlayer` unless a scene sets another. `talkRegular` is used only after Figge. The junk actor defines `talk` (`objects/JunkActor.js:28`) but never plays it.
- Player: less variation when Mulle speaks.
- Fix: pick one of the two per line.

### L3. Toolbox dialog has no click sound
- Original: `00.CXT FDialogBH.mouseUp`: `play(gSound, "SndMouseClick", #EFFECT)` (`00.CXT` member 20).
- Port: `scenes/garage.js:482` has no sound. `SndMouseClick` is not in any miel1 audio pack.
- Fix: add the sound to the shared pack and play it on the four dialog buttons.

### L4. Junk pile arrows lose the pointer cursor after a part drag
- Original: `02 Sign` and the cursor scripts keep their cursor.
- Port: `objects/carpart.js:311,323,580` set `button.cursor` to `cursorDrag`/`cursorHover`. The arrows have neither (`scenes/junk.js:102-121`), so `cursor` becomes `undefined`.
- Player: after dragging a part over an arrow, hovering it shows the default cursor until the pile changes.
- Fix: give both arrows `cursorHover` and `cursorDrag`.

### L5. Yard parcel cannot be clicked while Mulle on foot talks
- Original: `04 packageBH.mouseDown` needs `gCurrentSound = EMPTY`. Only the car Mulle and the parcel set it; the standing Mulle does not, so a click cuts his line and opens the note.
- Port: `scenes/yard.js:154` returns while any Mulle talks.
- Player: a click during "you got a parcel" does nothing.
- Fix: apply the guard only when Mulle is in the car.

### L6. [INFERENCE] Yard drive hotspot is about 30 px lower at the top and bottom
- Original: `04 Dir.new` moves `carClick` (member 35, no bitmap, 170x149) to (50,15): about (50,15)-(220,164).
- Port: `scenes/yard.js:232` uses the picture of member 16: about (46,95)-(218,185).
- Player: clicking the upper part of the road does not drive off.
- Fix: use a rectangle button with the original rect.
