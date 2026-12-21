# Known issues and limits

## miel2: sprite stretch rule

`showFrame` in `src/games/miel2/scene.js` scales a score sprite to the rect of the score (`src/games/miel2/stretch.js`). Director does the same. The intro pictures need it: they are 646 x 490 in the cast and 768 x 578 on the stage.

Some score rects are not a real stretch. Lingo-driven sprites keep the rect of a stage-size placeholder, for example a 63 x 197 figure with a 640 x 480 rect (`80a002v0`, `77a002v0`, `86a001v0`). `stretchOf` ignores a rect when a scale factor is outside 0.5 to 2, so such sprites keep their size. A real stretch outside that range would also be ignored. If a scene shows a picture at the wrong size, compare the frame with `python iso/tools/render_score.py <movie> <frame>` and check `site2/data/score/<movie>.json` (fields 5 and 6 of a sprite span are the rect).

## miel2 e2e test timing

`npx playwright test -c playwright.miel2.config.mjs` timed out once when it ran right after the full miel1 suite (waiting for the show boat or the world after the click on the sea). It passed on the next run and when run alone. Run the two suites one after the other, not in parallel.

## Destination paths

`tests/e2e/dest-paths.mjs` takes about 15 minutes in three parallel runs (about 50 minutes in one run). Do not start more than three runs on one test server. With six runs the server stopped and the runs timed out.
