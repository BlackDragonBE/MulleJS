// Director stretches a bitmap to the rect of its sprite in the score (the movie 12 pictures are 646 x 490 in the cast and
// 768 x 578 on the stage). Scores also hold rects that are not a real stretch: Lingo-driven sprites keep the rect of a
// stage-size placeholder (a 63 x 197 figure with a 640 x 480 rect). A factor outside 0.5 to 2 is taken as such a
// placeholder, and the sprite keeps its size.
const MIN_STRETCH = 0.5
const MAX_STRETCH = 2

/** [scaleX, scaleY] that turns a member frame into the rect w x h of the score */
export function stretchOf (frame, w, h) {
  if (!w || !h || !frame.width || !frame.height) return [1, 1]
  const sx = w / frame.width
  const sy = h / frame.height
  const ok = f => f >= MIN_STRETCH && f <= MAX_STRETCH
  return ok(sx) && ok(sy) ? [sx, sy] : [1, 1]
}
