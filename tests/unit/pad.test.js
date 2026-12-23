import { describe, it, expect } from 'vitest'
import { DEAD_ZONE, deadZone, readPad, newPresses, nextTarget, padFamily } from '../../src/input/pad'

const pad = (axes, pressed = {}) => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i in pressed && pressed[i] === 1, value: pressed[i] || 0 }))
})

describe('dead zone', () => {
  it('ignores a resting stick and starts from zero at its edge', () => {
    expect(deadZone(0.1, -0.2)).toEqual({ x: 0, y: 0 })
    expect(deadZone(DEAD_ZONE + 0.001, 0).x).toBeLessThan(0.01)
  })

  it('reaches full speed at the rim, also diagonally', () => {
    expect(deadZone(1, 0).x).toBeCloseTo(1)
    const corner = deadZone(1, 1)
    expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1)
  })
})

describe('buttons', () => {
  it('reads buttons and a half-pressed trigger', () => {
    expect([...readPad(pad([0, 0], { 0: 1, 7: 0.5, 6: 0.1 })).held]).toEqual(['a', 'rt'])
  })

  it('reports a press once', () => {
    expect(newPresses(new Set(['a', 'b']), new Set(['a']))).toEqual(['b'])
  })
})

describe('button pictures', () => {
  it('follows the maker of the pad, with Xbox as the default', () => {
    expect(padFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation')
    expect(padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('switch')
    expect(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox')
    expect(padFamily('USB Gamepad')).toBe('xbox')
  })
})

describe('D-pad target choice', () => {
  const targets = [{ x: 100, y: 100 }, { x: 160, y: 140 }, { x: 300, y: 100 }, { x: 100, y: 300 }]

  it('prefers a target in line over a nearer one off to the side', () => {
    expect(nextTarget({ x: 100, y: 100 }, 'right', targets)).toEqual({ x: 300, y: 100 })
  })

  it('takes one off to the side when nothing is in line', () => {
    expect(nextTarget({ x: 300, y: 100 }, 'down', targets)).toEqual({ x: 160, y: 140 })
  })

  it('stays when there is nothing that way', () => {
    expect(nextTarget({ x: 100, y: 100 }, 'left', targets)).toBeNull()
  })
})
