# Audits

Reports in `audit/` compare the original Lingo code with the JS port. Each lists findings with JS and Lingo references.

| File | Subsystem |
|---|---|
| `audit/driving.md` | World-map driving: CarDriving, wheels, terrain, hills, fuel (`05.DXR`). |
| `audit/destinations.md` | Destination movies 82-94: missions, scenes, timing. |
| `audit/carbuild.md` | Car building, parts, junk piles, yard, garage. |
| `audit/menusave.md` | Start menu, user and save data, album, diploma, medals, file browser. |
| `audit/scores/` | Score dumps of every original movie (sprite members, positions, frame labels) as JSON. See its README. |

Notes:
- Findings are static reads, not runtime tests. Entries marked `[INFERENCE]` or `[UNVERIFIED]` need a check.
- Lingo paths in reports are relative to `audit/lingo/<MOVIE>/...`. JS paths are relative to `source/src/`.
- Known ground truth: the original movie runs at 12 fps. The driving logic loop runs at 12 Hz (`drivecar.js`), the movie rate; per-tick values equal the Lingo values with decimalPrec 100 removed.
