import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_PARTS, PILES, addJunkPart, checkPoint, removeJunkPart, sortedIds } from 'struct/junkpiles'

// Deterministic game stub: random picks the lowest value. Every part image is 20x20.
function makeGame (parts = {}) {
  const Junk = { yard: {}, shopFloor: {} }
  PILES.forEach(p => { Junk[p] = {} })
  return {
    rnd: { integerInRange: (min) => min, pick: (list) => list[0] },
    mulle: {
      user: { Junk, myLastPile: 1 },
      getPart: (id) => parts[id] || { junkView: 1, master: 0 },
      getDirectorImage: () => ({ frame: { width: 20, height: 20 } })
    }
  }
}

describe('checkPoint', () => {
  const game = makeGame()

  it('accepts a point inside the pile', () => {
    expect(checkPoint(game, { x: 300, y: 300 }, 5, 1)).toBe(true)
  })

  it('moves a part up when it sticks out below the pile', () => {
    // Pile1 bottom is 400; a 20 high part at y=405 reaches 415
    expect(checkPoint(game, { x: 300, y: 405 }, 5, 1)).toEqual({ x: 300, y: 390 })
  })

  it('refuses a part that overlaps the pile door', () => {
    expect(checkPoint(game, { x: 30, y: 200 }, 5, 1)).toBe(false)
  })
})

describe('sortedIds', () => {
  it('sorts by sequence number, then by part id, entries without a number first', () => {
    const entries = { 30: { t: 2 }, 5: { t: 2 }, 7: {}, 9: { t: 1 } }
    expect(sortedIds(entries)).toEqual(['7', '9', '5', '30'])
  })
})

describe('addJunkPart', () => {
  let game
  beforeEach(() => { game = makeGame({ 99: { junkView: 1, master: 50 } }) })

  it('stores a master part under its master id, with the next sequence number', () => {
    expect(addJunkPart(game, 'Pile2', 11, { x: 1, y: 2 })).toBe(true)
    expect(addJunkPart(game, 'Pile2', 99, { x: 3, y: 4 })).toBe(true)
    expect(game.mulle.user.Junk.Pile2).toEqual({ 11: { x: 1, y: 2, t: 1 }, 50: { x: 3, y: 4, t: 2 } })
  })

  it('refuses a part for a full pile', () => {
    for (let i = 1; i <= MAX_PARTS.Pile1; i++) game.mulle.user.Junk.Pile1[i] = { x: 0, y: 0, t: i }
    expect(addJunkPart(game, 'Pile1', 200)).toBe(false)
    expect(Object.keys(game.mulle.user.Junk.Pile1)).toHaveLength(MAX_PARTS.Pile1)
  })

  it('refuses a random-pile part when all piles are full', () => {
    for (const pile of PILES) {
      for (let i = 1; i <= MAX_PARTS[pile]; i++) game.mulle.user.Junk[pile][i] = { x: 0, y: 0, t: i }
    }
    expect(addJunkPart(game, 'RandomPile', 200)).toBe(false)
  })

  it('moves the oldest yard part to a pile when the yard is full', () => {
    const yard = game.mulle.user.Junk.yard
    for (let i = 1; i <= MAX_PARTS.yard; i++) yard[i + 100] = { x: 300, y: 410, t: i + 5 }
    expect(addJunkPart(game, 'yard', 7)).toBe(true)
    expect(Object.keys(yard)).toHaveLength(MAX_PARTS.yard)
    expect(yard[101]).toBeUndefined()
    expect(yard[7]).toBeDefined()
    expect(game.mulle.user.Junk.Pile1[101]).toBeDefined()
  })

  it('keeps the yard unchanged when the oldest part has no free pile', () => {
    for (const pile of PILES) {
      for (let i = 1; i <= MAX_PARTS[pile]; i++) game.mulle.user.Junk[pile][i] = { x: 0, y: 0, t: i }
    }
    const yard = game.mulle.user.Junk.yard
    for (let i = 1; i <= MAX_PARTS.yard; i++) yard[i + 100] = { x: 300, y: 410, t: i }
    expect(addJunkPart(game, 'yard', 7)).toBe(false)
    expect(yard[101]).toBeDefined()
    expect(yard[7]).toBeUndefined()
  })
})

describe('removeJunkPart', () => {
  it('removes from the named pile or from any pile, by master id', () => {
    const game = makeGame({ 99: { junkView: 1, master: 50 } })
    const junk = game.mulle.user.Junk
    junk.Pile3[50] = { x: 0, y: 0, t: 1 }
    junk.Pile4[8] = { x: 0, y: 0, t: 1 }
    expect(removeJunkPart(game, 'Pile4', 50)).toBe(false)
    expect(removeJunkPart(game, null, 99)).toBe(true)
    expect(junk.Pile3).toEqual({})
    expect(removeJunkPart(game, 'Pile4', 8)).toBe(true)
    expect(removeJunkPart(game, null, 8)).toBe(false)
  })
})
