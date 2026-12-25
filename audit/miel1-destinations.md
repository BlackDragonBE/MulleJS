# miel1 audit: destination movies 82-94

Status: this report describes the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

## Method
- Lingo in `audit/lingo/`, score dumps in `audit/scores/`.
- New source of evidence: the sprite behaviour parameters (sound names, anim charts, waits), read from the `VWSC` chunk of `iso/miel1/MOVIES/*.DXR`. `audit/scores/` does not hold them. "Score f15 ch17" below means frame 15, score channel 17.
- Anim charts are the `*AnimChart` text members in the same files.
- Static read only. Nothing was run in a browser.
- JS paths are relative to `src/`.

The findings D-01 to D-18 of `audit/destinations.md` are fixed, except the parts repeated below (ticket blink, animation rates). D-19 is now solved (finding H2). The old inference for `94d002v0` and the old "93 adds 1000 ms twice" were wrong.

Counts: High 3, Medium 3, Low 9.

## High

### H1. Background loops play only once
- Original: these members loop and run for the whole movie: `86e005v0`, `88e001v0`, `89e001v0`, `90e001v0`, `91e001v0`, `92e002v0`, `93e001v0`, `94e001v0` (score `ASoundBH`, prio `#BG`).
- Port: the audio JSON has `loop: true`, but `game.js:200` `playAudio(..., loop = false)` passes `{ loop: false }` to `MulleAudio.play` (`objects/audio.js:20-23`). That overrides the marker's flag. No destination passes `true`.
- Player notices: the ambience stops after 5-20 s, often in the middle of the dialogue (`88e001v0` is 5 s, `92e002v0` 6.5 s, `94e001v0` 7 s).
- Fix: pass `loop = true` for the BG clips (`scenes/destination.js` helper). Or make the default come from the spritemap, then check every other `playAudio` caller. `scenes/junk.js:222` and `scenes/yard.js:276` (`02e010v0`, also a loop member) have the same effect.

### H2. Narrator lines missing in 86, 87 and 92 ("cannot do it" branch)
- Original: an `ASoundBH` with `WaitForSound` plays the place introduction before anyone talks:
  - 86: f15 ch17 `86d001v0` ("Juffrouw Sien is de lerares van het dorp...", 12 s).
  - 87: f11 ch16 `87d001v0` ("Frank Ptank heeft een hotel en een fruitsapfabriek...", 9 s). The JustDoIt branch jumps over it (f43 `go(#next)`).
  - 92: f20 ch17 `92d001v0` ("Stafs Groot is ... schroothandelaar...", 19 s).
- Port: never played. `scenes/solhem.js:66` starts with `86d002v0` (`:138` only a comment), `scenes/saftfabrik.js:56` with `87d002v0`, `scenes/figgeferrum.js:75` with `92d002v0`. The clips are in the scene packs.
- Player notices: on a first visit without the part or the dog, the story introduction is gone.
- Fix: in those three branches only, play the clip, then start the first talk. The click-to-skip stays active.

### H3. 94 car show plays a line the original never plays, in the wrong order
- Original: f2 judge says `94d003v0` (welcome) alone. f6 the car appears. f9 Mulle turns, silent (`MulleTurn` `#turn`, no sound). f15 the judge raises the card. `94d002v0` is in the cast, but no behaviour and no Lingo names it.
- Port: `scenes/carshow.js:103-108` shows car, then Mulle, lets Mulle lip-sync `94d002v0` ("Dit is de scheidsrechter..."), and only then the welcome (`:94`).
- Player notices: Mulle speaks a narrator-like sentence that is not in the game, and the welcome comes late.
- Fix: welcome first, then car, then Mulle's silent turn (13 frames front, then look left), then `raiseScore`. Remove `94d002v0`.

## Medium

### M1. 86 cat is silent and frozen
- Original: the cat sprite (f15-19 and f23-24 ch76) runs `CatAnimChart` `#Wait`: hold 11-45 frames, then `#jam`: frames 22-25 (members 51-54) with a random meow `86e001v0`/`86e002v0`/`86e003v0`, repeating. At f25 `#GetDown` plays `86e004v0` as the cat starts down.
- Port: `scenes/solhem.js:60-62` creates the cat with a static idle. `jump1` (`:80`) has no sound. `86e001`-`86e004` appear only in comments (`:131-134`).
- Player notices: no meowing from the cat in the tree and no jam animation.
- Fix: add the `jam` anim (`objects/actor.js:213`) with random meows on a random timer; play `86e004v0` when `jump1` starts. Small extra: `jump2` uses members 42-45 (`actor.js:225`), the original `#FinalDown` is 43-46.

### M2. 87 has no ambient sound
- Original: f1-86 ch17 `ASoundBH` `02e010v0`, `#BG` (member 416 export, looping, in `00.CXT`).
- Port: `scenes/saftfabrik.js` never plays it.
- Player notices: the juice factory is quiet.
- Fix: play `02e010v0` looped (shared audio) and stop it in `shutdown()`. See H1.

### M3. Buffa never moves or barks at the destinations
- Original: Buffa sprites run `SpriteAnimBH` `#object: #Buffa`, `#movement: #Wait`, `autoSound` (82 f13, f111; 83 f160-224; 89 f16-20; 90 f15-21; 91 f17-29; 92 f20-96). `BuffaAnimChart`: hold 20-40 frames, then mostly `#Shrug` (frames 41/42, members 214/215), sometimes `#talk` (barks `00e017v0`-`00e019v0`).
- Port: static `idle` in `dorisdigital.js:44`, `figgeferrum.js:60`, `luddelabb.js:31`, the plain sprite in `mudcar.js`; `viola.js:33-34` scratches for 1.6 s and stops.
- Player notices: a frozen, silent dog.
- Fix: one shared Wait loop on the `buffa` actor (`scratch1` and `bark` already exist in `objects/actor.js:114`) with the random bark sound; use it in these scenes.

## Low

### L1. Pauses between steps are still missing
Original waits are `#waitForWhat: #Path` with `nrOfSteps` frames (12 fps), or `WaitBH`.

| Movie | Original | Port |
|---|---|---|
| 82 | 14 frames after `82d003v0`; 12-14 frames after the part blink | exits at once (`mudcar.js`) |
| 83 | 12 frames after the weak pull (f13); 14 frames after `83d003v0` | none (`treecar.js`) |
| 84, 85 | 14 frames between Mulle's line and the blink | blink at once (`roadthing.js`, `roaddog.js`) |
| 86 | 14 frames after `86d003v0`, `86d006v0`, `86d007v0` | exits at once (`solhem.js`) |
| 87 | 8 frames before `87d003v0` and `87d004v0`; 24 frames at the end of CantDoIt | only a 1 s end delay |
| 89, 90, 91 Done | 14-28 frames after the revisit line | exits at once |
| 93 | 1 s after each of `93d001v0` and `93d003v0` (`WaitBH` f7, f17, f19) | Done: 2 frames (`ocean.js:35`); JustDoIt: `93d003v0` and blink start at once, 2 frames at the end |

Fix: `this.wait(n, ...)` at those places.

### L2. Mulle does not wave goodbye in 87 and 92 "Done"
- Original: after the line, `MuBil` `#vink` (87 f5 ch54, 92 f8 ch54). 92 also looks at the player for 13 frames before the line (f6 `#lookfront`), 87 holds 14 frames (f3).
- Port: `saftfabrik.js:34` and `figgeferrum.js:48` exit when the line ends.
- Fix: `mulleSit.play('wave')` (exists) for 14 frames, then `exit()`.

### L3. No "leaving" still on the way back to the map
- Original: every `Leave` frame range shows `00.CXT` member 66 (`00b008v0`), for example 82 f120-126 ch2.
- Port: only 85 sets `activeCutscene` for the exit (`roaddog.js:25`). `destination.js:19` `exit()` does not.
- Player notices: the map appears without the transition picture.
- Fix: set `this.game.mulle.activeCutscene = '00b008v0'` in `exit()`; drop the line in `roaddog.js`.

### L4. 94 has no score transition when the car appears
- Original: f6 frame transition, cast member 48 of 94.DXR (800 ms; type byte 2, a wipe [INFERENCE]).
- Port: the car pops in (`carshow.js:104`).
- Fix: wipe the car in over 800 ms.

### L5. 86 ferry ticket does not blink
- Original: f29 ch74 `BlinkThingBH` on `86b002v0`: blinks every 2 frames for 38 frames with `00e028v0`, then is gone.
- Port: `solhem.js:97-99` shows it steadily, silent, until Mia's line ends.
- Fix: use `blinkThing` on the ticket.

### L6. Smaller animations not ported
- 82: before the driver talks, a 14-frame sigh (`titt` `#suck`, 82a002v0 frames 1-3; f5 and f23 ch8). It repeats during the weak pull (f7). Port holds still (`mudcar.js:38-39`).
- 83: the mirror Mulle slides in (`spegel` `#in`, frames 37-46 = members 82-91, f18 and f155) while Buffa sits up. Port pops him in (`treecar.js:84`).
- Idle blinks: Mia, Sture, waiter, Figge, judge and the three 88 children (members 93, 97, 101) blink every 1-4 s. Mulle in the car blinks; standing Mulle sometimes scratches. All are static in the port (`objects/actor.js`, `sturestortand.js:36,50-51`).

### L7. Loop animations use other frames or rates (all 12 fps in the original)

| Item | Original | Port |
|---|---|---|
| 87 juice splash | 4 frames, 12 fps | 5 fps (`saftfabrik.js:66`) |
| 88 tube | members 17-24 | 16-22 at 5 fps; 23 (the wide frame) and 24 never show (`sturestortand.js:53`) |
| 89 window fire | 18,18,19,19,19 | 18,19,20 at 4 fps (`viola.js:36`) |
| 93 fish | 1x4, 2x5, 3x7, 2x4 frames (20 frames) | 3 frames at 4 fps (`ocean.js`) |
| 94 judge raise/lower | 7 steps at 12 fps (members 31-37) | 4 frames at 5 fps (`actor.js:131,144`) |

### L8. 94 medal blink hides the medal instead of swapping pictures
- Original: f40 ch5 `ThingAnimChart` `#blink` alternates members 61 and 62 every 2 frames.
- Port: `carshow.js:84-85` toggles the visibility of 61. Member 62 is not exported.
- Fix: export 62 and alternate.

### L9. 92 adds a sound to the gas can
- Original: the gas can blink (f83 ch10) plays only `00e028v0`. `92e001v0` is not named by any behaviour or Lingo.
- Port: `figgeferrum.js:90` plays `92e001v0` on top.
- Fix: remove the line.

## Checked and matching
- Branch conditions, rewards, mission numbers, medal 4, caches, `#Dog`/`#ExtraTank`, fuel refill: match the `Dir` scripts for all 13 movies.
- Click to leave: always in 82-85, not in the JustDoIt branch of 86-93, never in 94. Port matches.
- Engine start sound on leaving, part half-height shift, car and driver positions, 86 ladder and Mia in Done, 90 computer and blink, 92 order and cast.
- `85d001v0`, `87` JustDoIt narrator, `88d004v0`, `93d002v0`, `94d001v0`: not played by the original score in these places, so not gaps.
- Destination scenes have no clickable sprites besides click-to-leave: no `MulleBH`/`BuffaBH` in any score.
