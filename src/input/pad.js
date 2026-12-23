// Gamepad reading. Only pads with the standard mapping are used (the Xbox, PlayStation and Switch Pro layout).

/** A stick this close to the middle counts as at rest */
export const DEAD_ZONE = 0.25
const TRIGGER = 0.3
// Button numbers of the standard mapping
const BUTTONS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, start: 9, up: 12, down: 13, left: 14, right: 15 }

/**
 * A stick outside the dead zone, from 0 at its edge to 1 at the rim
 * @return {{x: number, y: number}}
 */
export function deadZone (x, y) {
  const length = Math.hypot(x, y)
  if (length < DEAD_ZONE) return { x: 0, y: 0 }
  const k = (Math.min(length, 1) - DEAD_ZONE) / (1 - DEAD_ZONE) / length
  return { x: x * k, y: y * k }
}

/** @param {Gamepad} pad @return {{stick: {x: number, y: number}, held: Set<string>}} */
export function readPad (pad) {
  const held = new Set()
  for (const [name, index] of Object.entries(BUTTONS)) {
    const button = pad.buttons[index]
    if (button && (button.pressed || button.value > TRIGGER)) held.add(name)
  }
  return { stick: deadZone(pad.axes[0] || 0, pad.axes[1] || 0), held }
}

/** The names that are down now and were not before */
export const newPresses = (held, before) => [...held].filter(name => !before.has(name))

/** Which button pictures fit a pad, from the id the browser gives it */
export function padFamily (id) {
  // 054c is Sony's vendor number, 057e Nintendo's
  if (/054c|playstation|dualshock|dualsense/i.test(id)) return 'playstation'
  if (/057e|nintendo|switch|joy-con/i.test(id)) return 'switch'
  return 'xbox'
}

/** The first connected pad with the standard mapping, or null */
export function findPad () {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []
  for (const pad of pads) if (pad && pad.connected && pad.mapping === 'standard') return pad
  return null
}

const AHEAD = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
// Targets this far to the side still count as the same row or column
const IN_LINE = 24

/**
 * The next target in a direction: ahead of the point, and as much in line with it as possible. A target more to
 * the side only counts when nothing is in line.
 * @param {{x: number, y: number}} from
 * @param {'up'|'down'|'left'|'right'} direction
 * @param {{x: number, y: number}[]} targets
 */
export function nextTarget (from, direction, targets) {
  const [dx, dy] = AHEAD[direction]
  let best = null
  let score = Infinity
  for (const t of targets) {
    const along = (t.x - from.x) * dx + (t.y - from.y) * dy
    if (along <= 4) continue
    const across = Math.abs((t.x - from.x) * dy - (t.y - from.y) * dx)
    const cost = along + 2 * across + (across > IN_LINE ? 10000 : 0)
    if (cost < score) {
      score = cost
      best = t
    }
  }
  return best
}
