import { describe, expect, it } from 'vitest'
import { stretchOf } from '../../src/games/miel2/stretch'

describe('stretchOf', () => {
  it('stretches a picture to the rect of the score (intro picture 646 x 490 on a 768 x 578 stage)', () => {
    const [sx, sy] = stretchOf({ width: 646, height: 490 }, 768, 578)
    expect(sx).toBeCloseTo(768 / 646)
    expect(sy).toBeCloseTo(578 / 490)
  })

  it('keeps the size when the rect is the member size', () => {
    expect(stretchOf({ width: 640, height: 480 }, 640, 480)).toEqual([1, 1])
  })

  it('ignores a stage-size placeholder rect on a small figure', () => {
    expect(stretchOf({ width: 63, height: 197 }, 640, 480)).toEqual([1, 1])
  })

  it('ignores a score without a size', () => {
    expect(stretchOf({ width: 63, height: 197 }, 0, 0)).toEqual([1, 1])
  })
})
