# Audits

Reports in `audit/` compare the original Lingo code with the JS port. Each lists findings with JS and Lingo references.

The `audit/miel1-*.md` and `audit/miel2-*.md` reports describe the port before commit 330a6ce (2026-12-22). That commit and 7012a77 fixed the findings, except where `docs/differences.md` lists a deliberate difference.

| File | Subsystem |
|---|---|
| `audit/driving.md` | World-map driving: CarDriving, wheels, terrain, hills, fuel (`05.DXR`). |
| `audit/destinations.md` | Destination movies 82-94: missions, scenes, timing. |
| `audit/carbuild.md` | Car building, parts, junk piles, yard, garage. |
| `audit/menusave.md` | Start menu, user and save data, album, diploma, medals, file browser. |
| `audit/scores/` | Score dumps of every original movie (sprite members, positions, frame labels) as JSON. See its README. |

Boat game (miel2). Lingo paths are relative to `iso/lingo/miel2/`:

| File | Subsystem |
|---|---|
| `audit/miel2-places.md` | Shipyard, blueprint book, quay, yard, shelves and the shared place code (`01`-`04`, `15`). |
| `audit/miel2-sea.md` | Sailing, sea objects, weather at sea, show boat (`05`). |
| `audit/miel2-destinations.md` | Destination movies 70-88 and their missions. |
| `audit/miel2-menus.md` | Album, diploma, login, intro, farewell, logo, toolbox, cursors (`06`-`14`, LBstart). |

Notes:
- Findings are static reads, not runtime tests. Entries marked `[INFERENCE]` or `[UNVERIFIED]` need a check.
- Lingo paths in reports are relative to `audit/lingo/<MOVIE>/...`. JS paths are relative to `src/`.
- Known ground truth: the original movie runs at 12 fps. The driving logic loop runs at 12 Hz (`drivecar.js`), the movie rate; per-tick values equal the Lingo values with decimalPrec 100 removed.
