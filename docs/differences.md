# What is different from the original

The port aims to match the original games. Where it differs, the changes are listed here. The controls are in the [README](../README.md#controls).

## Engine and platform

- Runs in a browser on Phaser 4.3.0. The originals are Director games for Windows.
- One bundle (`site/bundle.js`) runs both games. The page sets `window.MULLE_GAME`; the default is `miel1`. Code that only miel2 uses is in `src/games/miel2/`.
- Multiplayer code from the base project is removed.
- Saves go to browser storage, per address and port. miel1 uses `mulle_SaveData`, miel2 uses `miel2_SaveData`. The two games never overwrite each other's saves. They share the settings (volume, subtitles).

## Graphics

- Sprites are upscaled to 2x with ESRGAN (`site/` and `site2/`). The original files stay in `site_original/`. `site2_original/` holds the miel2 files before the upscale (do not edit it).
- miel1: upscaling blurred some lettering. These were redrawn by script: the road signs on the map backgrounds, the "MIEL MONTEUR" mailbox label in the yard, and the button labels in the diploma, photo album and plugin scenes. miel2: only the word "DIPLOMA" on the print button of the diploma was redrawn.
- miel2: the diploma page shows the whole paper at once, scaled down on a wooden board. The original shows it at full size and scrolls it with two arrows. Print gives the paper at full size.
- miel2: the terrain data (`topography-*`) is not upscaled, because the game reads it as pixel data.

## Quality of life

- Volume control and mute (M key).
- Subtitle toggle. Voice clips that play without an actor (letters, hover voices, phone calls, dialogs) now have subtitles too. The miel2 subtitles were written from the audio with Whisper, because the game data has none.
- Save backup and restore (export and import).
- A damaged save is restored from the last good copy. The game says so, and says when saving fails.
- Only one tab at a time plays a game, so that two tabs do not overwrite each other.
- Safari deletes saves after 7 days without a visit; the game reminds you to make a backup.
- If a part of the game cannot download, the game offers to try again.
- P opens the pause menu.
- The online version can be downloaded to play without internet ("Offline spelen") and links to the other game.
- Pause menu (the menu button on the picture) with the settings and full screen. The game and its sounds stop while it is open.
- "Klikken om te dragen": click to pick up a part and click again to drop it, so you do not have to hold the button. Off by default.
- Deleting a player, car or boat asks first.
- Car and boat building (both games) show why a part cannot move. If you hold a part that does not fit, the parts in its way flash red. A part that cannot be removed shows a "not allowed" cursor. If you press and hold it, the parts that keep it in place flash red. The held part turns see-through, so you can see the parts behind it.
- Extra plugin packs (`pakket1-10`): each yard visit has a 10% chance to mail one part that you do not own yet. miel1 picks a random part. In miel2 the parts are the 28 master parts of the "Extra Pakketjes" and arrive as a gift. The original miel2 posts all of them at once.
- miel2: the CD check (`StartCD`) is not ported, because a browser has no CD.

## Phone, tablet and gamepad

The originals need a mouse and keyboard. The port also works with touch and with a gamepad, in both games.

- Phone and tablet: the page layout fits the screen, and drive buttons show while you drive or sail. A part held by a finger is drawn above the finger. Names are typed with the phone keyboard. A short vibration ("Trillen") can be turned off.
- Phones use less memory: they load only the pictures of the scene on screen, at half size on the online version.
- Each game can be added to the home screen to play it full screen. On an iPhone this is the only way to get full screen.
- Gamepad: a cursor you move with the stick, a letter board for name fields, and a list of the controls beside the picture with the button icons of your pad.

## Original bugs not carried over

The audit found bugs in the original Lingo code of miel1. The port avoids them on purpose (see [audit/driving.md](../audit/driving.md)):

- With an empty gas tank, the original gives the car full speed again after you resume driving. The port keeps the reduced engine.
- The original keeps its position history across map changes. A step back or a restore could teleport the car. The port clears the history.
- In the original, `Car.removePart` gives a part's covered snap points back without checking for other parts. If you remove a part that another part covers, the snap points get out of step with the car. The port blocks the removal while another part covers the snap point. It also lets only later parts count as covers, so two parts on one snap point do not lock each other. The "not allowed" cursor and the red flashing parts belong to this change.

## Debug tools and tests

Debug tools are hidden from normal play (see [build-and-run.md](build-and-run.md)): `window.dbg` console tools, a debug panel with live car stats, and a cheats panel (scene jump, any part, map jump).

The tests are Vitest unit tests and Playwright tests: visual, flow and world tests for miel1, an end-to-end suite for miel2, and phone and gamepad tests for both.
