import { describe, it, expect } from 'vitest'
import Boat from '../../src/games/miel2/boat'
import { MielUser } from '../../src/games/miel2/user'
import MullePartData from '../../src/struct/partdata'
import parts from '../../site2/data/parts.hash.json'
import DatacstDB from '../../site2/data/datacst.json'

function boatWith (...ids) {
  const game = {
    cache: { json: new Map([['DatacstDB', DatacstDB]]) },
    mulle: { director: { byFileName: new Map(), byName: new Map() } }
  }
  const data = {}
  game.mulle.getPart = id => (data[id] ??= new MullePartData(game, id, parts[id]))
  const user = game.mulle.user = new MielUser(game)
  user.boat.parts = ids
  for (let i = 1; i <= 6; i++) user.junk['Shelf' + i] = []
  return new Boat(game)
}

describe('boat construction', () => {
  it('anchors nested snaps to the first requirement and locks a supporting part until uncovered', () => {
    const boat = boatWith(1, 820)
    expect(boat.candidates(7)).toEqual([79, 80, 81])
    expect(boat.attach(80)).toBe(true)
    expect(boat.snaps.get('#m2')).toEqual({ x: 79, y: -79, layers: [28, 26] })
    expect(boat.candidates(42)).toEqual([242, 126, 76])
    expect(boat.attach(76)).toBe(true)
    expect(boat.free.has('#m2')).toBe(false)
    expect(boat.snaps.get('#m2').x).toBe(79)
    expect(boat.snaps.get('#k4')).toEqual({ x: 104, y: -126, layers: [29, -1] })
    expect(boat.capacity).toBe(84)
    expect(boat.detach(80)).toBe(false)
    expect(boat.detach(76)).toBe(true)
    expect(boat.snaps.has('#k4')).toBe(false)
    expect(boat.free.has('#m2')).toBe(true)
    expect(boat.detach(80)).toBe(true)
    expect(boat.capacity).toBe(100)
  })

  it('distinguishes Requires from Covers when two parts cover the same snap', () => {
    const boat = boatWith(1)
    expect(boat.attach(128)).toBe(true)
    expect(boat.free.has('#h1')).toBe(true)
    expect(boat.attach(47)).toBe(false)
    expect(boat.attach(213)).toBe(true)
    boat.detach(213)
    expect(boat.free.has('#r1')).toBe(false)
    expect(boat.candidates(2)).not.toContain(47)
  })

  it('offers preview positions but rejects a sinking drop without changing the saved boat', () => {
    const boat = boatWith(92, 842)
    expect(boat.candidates(5)).toEqual([397, 398])
    expect(boat.attach(397)).toBe(false) // within the weight limit but unstable
    expect(boat.attach(851)).toBe(false) // overweight
    expect(boat.parts).toEqual([92, 842])
    expect(boat.attach(79)).toBe(true) // exactly full
    expect(boat.capacity).toBe(0)
    expect(boat.drawOffset('Quay')).toEqual({ x: -55, y: 45 })
  })

  it('restores a saved boat, inherits morph properties and keeps sailing scales out of construction', () => {
    const boat = boatWith(734, 827, 162, 323)
    expect(boat.properties).toMatchObject({
      weight: 32, smallship: 1, stability: 3, luxuryfactor: 1, funnyfactor: 2, manoeuverability: 15
    })
    expect(boat.sailingProperties('Sail')).toMatchObject({
      power: 24,
      realdepth: 7,
      realresistance: 8,
      stabilities: [100, 97],
      durability: 6000,
      manoeuverability: 30,
      retardation: 43,
      acceleration: 30
    })
    expect(boat.properties.durability).toBe(6)
    expect(boat.properties.power).toBeUndefined()
  })

  it('keeps equipment for a same-size hull picked after the blueprint book was left without one', () => {
    const boat = boatWith(92, 842, 3)
    boat.build(null, 842)
    boat.build(null, null)
    const reopened = new Boat({ cache: { json: new Map([['DatacstDB', DatacstDB]]) }, mulle: boat.mulle })
    reopened.build(734, null)
    expect(reopened.parts).toEqual([734, 3])
  })

  it('retains the rudder and equipment on matching designs, including a temporary hull deselection', () => {
    const boat = boatWith(92, 842, 3)
    expect(boat.detach(92)).toBe(false)
    expect(boat.detach(842)).toBe(false)
    expect(boat.snaps.get('#l1').x).toBe(188)
    boat.setMaterial('Metal')
    expect(boat.parts).toEqual([730, 842, 3])
    expect(boat.snaps.get('#l1').x).toBe(0)
    expect(boat.drawOffset('ShipYard')).toEqual({ x: 285, y: 190 })
    boat.build(null, 842)
    expect(boat.hull).toBeNull()
    expect(boat.free.size).toBe(0)
    boat.build(734, 827)
    expect(boat.parts).toEqual([734, 827, 3])
    expect(boat.material).toBe('Wood')
    expect(boat.properties.weight).toBe(29)
  })

  it('keeps name and medals when parts are added or the material changes, not when a part comes off', () => {
    const boat = boatWith(92, 842)
    const saved = boat.user.boat
    saved.name = 'Orion'
    saved.medals.push(2)
    boat.attach(3)
    boat.setMaterial('Metal')
    expect(saved).toMatchObject({ name: 'Orion', medals: [2] })
    boat.detach(3)
    expect(saved).toMatchObject({ name: '', medals: [] })
  })

  it('changes size only if every loose part fits, returning morphs to shelves as their masters', () => {
    const boat = boatWith(1, 820, 80, 76)
    const { user } = boat
    user.boat.name = 'Orion'
    user.boat.medals.push(2)
    for (const list of Object.values(user.junk)) {
      for (let i = 0; i < 80; i++) list.push([i + 200, 300, 75])
    }
    const shelf = user.junk.Shelf1
    shelf.pop()
    expect(boat.build(45, 844)).toBe(false)
    expect(shelf).toHaveLength(79)
    expect(user.boat).toEqual({ parts: [1, 820, 80, 76], name: 'Orion', medals: [2] })
    expect(boat.free.has('#k4')).toBe(true)
    shelf.pop()
    expect(boat.build(45, 844)).toBe(true)
    expect(shelf.slice(-2).map(p => p[0])).toEqual([7, 42])
    expect(user.boat).toEqual({ parts: [45, 844], name: '', medals: [] })
    expect(boat.size).toBe('Medium')
    expect(boat.drawOffset('Quay')).toEqual({ x: -25, y: 5 })
  })
})
