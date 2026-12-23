import { describe, it, expect } from 'vitest'
import { withinTap, heldPoint } from '../../src/input/tap'
import { setDrive, readDrive } from '../../src/input/drive'

// a phone shows the 1280 px canvas about 456 CSS px wide
const scale = { x: 2.8, y: 2.8 }

describe('tap tolerance', () => {
  it('counts a wobble below 10 CSS pixels as a tap, in any direction', () => {
    expect(withinTap(0, 0, scale)).toBe(true)
    expect(withinTap(9 * 2.8, 0, scale)).toBe(true)
    expect(withinTap(-6 * 2.8, -7 * 2.8, scale)).toBe(true)
    expect(withinTap(11 * 2.8, 0, scale)).toBe(false)
    expect(withinTap(8 * 2.8, 8 * 2.8, scale)).toBe(false)
  })

  it('leaves a mouse pointer where it is', () => {
    const mouse = { worldX: 10, worldY: 20, wasTouch: false }
    expect(heldPoint(null, mouse)).toBe(mouse)
  })
})

describe('drive state', () => {
  it('adds touch and gamepad without going past full', () => {
    setDrive('touch', { turn: -1, throttle: 1 })
    setDrive('pad', { throttle: 1, faster: true })
    expect(readDrive()).toEqual({ turn: -1, throttle: 1, faster: true, slower: false })
    setDrive('pad', { turn: 1 })
    expect(readDrive()).toEqual({ turn: 0, throttle: 1, faster: false, slower: false })
    setDrive('touch', {})
    setDrive('pad', {})
    expect(readDrive()).toEqual({ turn: 0, throttle: 0, faster: false, slower: false })
  })
})
