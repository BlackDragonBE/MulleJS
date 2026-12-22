import { describe, expect, it, vi } from 'vitest'
import Boat from '../../src/games/miel2/boat'
import Motion, { powerError } from '../../src/games/miel2/motion'
import { MielUser } from '../../src/games/miel2/user'
import MullePartData from '../../src/struct/partdata'
import parts from '../../site2/data/parts.hash.json'
import DatacstDB from '../../site2/data/datacst.json'

const idle = { throttle: 0, turn: 0, mouse: null }
const up = { ...idle, throttle: 1 }

function launch (...ids) {
  const game = {
    cache: { json: new Map([['DatacstDB', DatacstDB]]) },
    mulle: { director: { byFileName: new Map(), byName: new Map() } }
  }
  const data = {}
  game.mulle.getPart = id => (data[id] ??= new MullePartData(game, id, parts[id]))
  const user = game.mulle.user = new MielUser(game)
  user.boat.parts = ids
  const sea = {
    world: { StartCoordinate: { x: 520, y: 190 }, StartDirection: 4 },
    map: {},
    depth: () => 240
  }
  return new Motion({
    boat: new Boat(game),
    sea,
    windSpeed: 0,
    windDirection: 12,
    play: vi.fn(),
    makeMulleTalk: vi.fn(),
    hitWave: vi.fn(),
    home: vi.fn()
  })
}

describe('sailing', () => {
  it('distinguishes a rudder from a steering part and allows a self-steering outboard', () => {
    expect(powerError(launch(1, 820, 4, 20).scene.boat.properties, 'Motor')).toBe('05d056v0')
    expect(powerError(launch(734, 827, 4).scene.boat.properties, 'Motor')).toBe('05d023v0')
    const boat = launch(92, 3)
    for (let i = 0; i < 60; i++) boat.loop(up)
    expect(boat.motorSpeed).toBe(100)
    expect(boat.x).toBeGreaterThan(520)
    expect(boat.speed).toBeGreaterThan(100)
    expect(boat.speed).toBeLessThanOrEqual(boat.maxSpeed)
    expect(boat.fuel).toBeLessThan(boat.maxFuel)
  })

  it('drops the spent engine and its draft without repairing damage or refilling the tank', () => {
    const boat = launch(92, 3, 123)
    expect(boat.props.power).toBe(6)
    const draft = boat.props.realdepth
    boat.durability = 4000
    boat.motorSpeed = 100
    boat.fuel = 1
    boat.loop(idle)
    expect(boat.type).toBe('Oar')
    expect(boat.props.power).toBe(1)
    expect(boat.props.realdepth).toBe(draft - 1)
    expect(boat.durability).toBe(4000)
    expect(boat.fuel).toBe(0)
    expect(boat.changeType('Motor')).toBe(false)
    boat.fuel = boat.maxFuel
    boat.noMotor = true
    expect(boat.changeType('Motor')).toBe(false)
    boat.noMotor = false
    expect(boat.changeType('Motor')).toBe(true)
  })

  it('can reverse away from a motor exclusion zone after a forced stop', () => {
    const boat = launch(92, 3)
    boat.noMotor = true
    boat.stopMotor()
    for (let i = 0; i < 12; i++) boat.loop({ ...idle, throttle: -1 })
    expect(boat.x).toBeLessThan(520)
  })

  it('gives a single keyboard stroke until release and allows rowing backwards', () => {
    const boat = launch(92, 123)
    for (let i = 0; i < 16; i++) boat.loop(up)
    expect(boat.speed).toBeGreaterThan(150)
    for (let i = 0; i < 45; i++) boat.loop(up)
    expect(boat.speed).toBeLessThan(5)
    boat.loop(idle)
    for (let i = 0; i < 16; i++) boat.loop({ ...idle, throttle: -1 })
    expect(boat.speed).toBeLessThan(-150)
  })

  it('takes the short mouse turn across north and drifts away from the wind', () => {
    const boat = launch(92, 3)
    boat.direction = 16
    boat.scene.windSpeed = 1
    for (let i = 0; i < 3; i++) boat.loop({ ...idle, mouse: { x: 570, y: 70 }, down: true })
    expect(boat.direction).toBe(1)
    expect(boat.x).toBeGreaterThan(521)
  })

  it('keeps turning to the pointer after the button is released, until an arrow key is used', () => {
    const boat = launch(92, 3)
    const mouse = { x: 320, y: 190 }
    boat.loop({ ...idle, mouse, down: true })
    const { direction } = boat
    for (let i = 0; i < 10; i++) boat.loop({ ...idle, mouse, down: false })
    expect(boat.direction).not.toBe(direction)
    expect(boat.motorSpeed).toBe(0)
    boat.loop({ ...up, mouse, down: false })
    const held = boat.direction
    for (let i = 0; i < 10; i++) boat.loop({ ...idle, mouse, down: false })
    expect(boat.direction).toBe(held)
  })

  it('halves movement at matching shallow depth, rewinds and damages below it', () => {
    const boat = launch(734, 827, 162)
    boat.scene.sea.depth = x => x >= 526 ? 1 : 2
    boat.speed = 400
    boat.loop(idle)
    expect(boat.x).toBe(524)
    boat.speed = 200
    boat.loop(idle)
    expect(boat.x).toBe(525)
    boat.speed = 200
    boat.loop(idle)
    expect(boat.x).toBe(524)
    expect(boat.durability).toBe(5800)
    boat.freeZone = true
    boat.speed = 400
    boat.loop(idle)
    expect(boat.durability).toBe(5800)
  })

  it('never restores a point from the previous map after a border collision', () => {
    const boat = launch(92, 3)
    boat.scene.changeMap = (dx, dy) => {
      if (dx !== 1 || dy !== 0) return false
      boat.scene.sea.map = {}
      return true
    }
    boat.x = 629
    boat.speed = 200
    boat.loop(idle)
    expect(boat.x).toBe(16)
    boat.scene.sea.depth = () => 0
    boat.loop(idle)
    expect(boat.x).toBe(16)
    boat.x = 14
    boat.driftX = -4
    boat.loop(idle)
    expect(boat.driftX).toBe(0)
    expect(boat.x).toBeLessThan(20)
  })

  it('uses the moving crest at each corner and protects a free zone from capsizing', () => {
    const boat = launch(92, 3)
    boat.direction = 16
    boat.setWaves(12, 4)
    // Coincident crests on the starboard side put the roll over 30.
    for (const w of boat.waves) {
      w.x = 550
      w.y = 195
      w.tick = 40
      w.frame = 4
    }
    boat.freeZone = true
    boat.loop(idle)
    expect(boat.altitude).toBeGreaterThan(100)
    expect(Math.abs(boat.side)).toBe(2)
    expect(boat.returning).toBe(false)
    boat.freeZone = false
    boat.loop(idle)
    expect(boat.returning).toBe(true)
  })

  it('waits for the last warning before towing a disabled boat home', () => {
    const boat = launch(92, 3)
    boat.scene.talking = true
    boat.fuel = 1
    boat.motorSpeed = 100
    boat.loop(idle)
    boat.loop(up)
    expect(boat.scene.home).not.toHaveBeenCalled()
    boat.scene.talking = false
    boat.loop(idle)
    expect(boat.scene.home).toHaveBeenCalledOnce()
  })
})
