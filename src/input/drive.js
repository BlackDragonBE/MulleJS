// Driving and sailing controls of the touch buttons and the gamepad. The world scenes add them to the keys.

const idle = () => ({ turn: 0, throttle: 0, faster: false, slower: false })
const sources = { touch: idle(), pad: idle() }
const state = idle()

/** @param {'touch'|'pad'} source @param {{turn?: number, throttle?: number, faster?: boolean, slower?: boolean}} values */
export function setDrive (source, values) {
  Object.assign(sources[source], idle(), values)
}

/** The combined state. The object is reused: read it at once and do not keep it. */
export function readDrive () {
  const { touch, pad } = sources
  state.turn = Math.sign(touch.turn + pad.turn)
  state.throttle = Math.sign(touch.throttle + pad.throttle)
  state.faster = touch.faster || pad.faster
  state.slower = touch.slower || pad.slower
  return state
}
