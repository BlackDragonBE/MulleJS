import { describe, it, expect, vi } from 'vitest'
import SeaWorld from '../../src/games/miel2/seaworld'
import MapsDB from '../../site2/data/maps.hash.json'
import WorldsDB from '../../site2/data/worlds.hash.json'
import misc from '../../site2/data/misc.json'

function voyage () {
  const game = {
    cache: { json: new Map([['MiscDB', misc]]) },
    mulle: { MapsDB, WorldsDB }
  }
  return new SeaWorld({ game })
}

describe('sea navigation', () => {
  it('starts at the quay and leaves the current map intact at holes and world edges', () => {
    const sea = voyage()
    expect([sea.x, sea.y, sea.map.MapId]).toEqual([2, 6, 52])
    expect(sea.move(10, 11)).toBe(true)
    expect(sea.move(11, 11)).toBe(false)
    expect(sea.move(10, 12)).toBe(false)
    expect(sea.move(1, 5)).toBe(false)
    expect([sea.x, sea.y, sea.map.MapId]).toEqual([10, 11, 110])
  })

  it('resolves competing pickups to distinct locations that actually contain each object', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0)
    try {
      const sea = voyage()
      const spots = new Set()
      for (const id of [4, 5, 6, 10, 11]) {
        const { x, y } = sea.rDests[id]
        expect(sea.move(x, y)).toBe(true)
        const [, pos] = sea.map.objects.find(([objectId]) => objectId === id)
        spots.add(`${x},${y}:${pos.x},${pos.y}`)
      }
      expect(spots.size).toBe(5)
    } finally {
      random.mockRestore()
    }
  })

  it('samples two stage pixels per depth cell without wrapping or retaining land in open water', () => {
    const sea = voyage()
    const pixels = new Uint8ClampedArray(316 * 198 * 4)
    sea.pixels = pixels
    pixels[0] = 1
    pixels[4] = 2
    pixels[316 * 4] = 3
    pixels[pixels.length - 4] = 4
    expect(sea.depth(6, 6)).toBe(1)
    expect(sea.depth(7, 7)).toBe(1)
    expect(sea.depth(8, 6)).toBe(2)
    expect(sea.depth(6, 8)).toBe(3)
    expect(sea.depth(636, 400)).toBe(4)
    expect(sea.depth(638, 6)).toBe(0)
    sea.move(7, 1)
    expect(sea.depth(320, 202)).toBe(240)
  })
})
