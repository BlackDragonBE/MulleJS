# Score dumps

One JSON file per movie of the original game (`F:\MOVIES\*.DXR` on the ISO). Made with `tools/dump_scores.py`.

- `frames`: number of score frames. The movie runs at 12 fps.
- `labels`: frame label name to frame number (Lingo `go to frame "name"`).
- `channels`: score channel (string) to a list of intervals `{from, to, s}`. `s` is `[castLib, member, x, y, w, h]`.
  castLib 1 is the movie's own cast, castLib 2 is the shared cast `00.CXT`. `x, y` is the sprite location (registration point). `w, h` is the size on stage (0 means a hidden or script-placed sprite).
  The Lingo sprite number is the score channel number minus 1 (for example the garage `#Mulle: 6` is channel 7).
- `main`: the first 24 bytes of the frame header (hex), listed when they change. Bytes 2-3 are the frame script member.
- Film loop members (for example `cykel_loop`) are not expanded. A film loop sprite is drawn with its picture centre at `x, y`.
