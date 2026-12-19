import { describe, expect, it } from 'vitest'
import MulleCar from 'struct/cardata'

// Minimal stand-in for MullePartData: lowercase property lookup and Covers.
function part (props = {}, covers = []) {
  return { Covers: covers, getProperty: (name, def = null) => (props[name] !== undefined ? props[name] : def) }
}

function carWith (parts, ids) {
  const PartsDB = {}
  ids.forEach((id, i) => { PartsDB[id] = parts[i] })
  const game = { mulle: { PartsDB, actors: { mulle: { talk () {} } } } }
  return new MulleCar(game, { Parts: ids, Name: 'test', Medals: [], CacheList: [] })
}

describe('MulleCar.normalizeParts', () => {
  it('turns Director bare-chassis encodings into the chassis part', () => {
    expect(MulleCar.normalizeParts([])).toEqual([1])
    expect(MulleCar.normalizeParts([0, 5])).toEqual([1])
    expect(MulleCar.normalizeParts([1, 82])).toEqual([1, 82])
  })
})

describe('MulleCar.normalizeCache', () => {
  it('upgrades old name-only saves, with ExtraTank at 20', () => {
    expect(MulleCar.normalizeCache(['#ExtraTank', 'Foo'])).toEqual({ '#ExtraTank': 20, '#Foo': 0 })
  })

  it('keeps values of property-list saves and drops bad keys', () => {
    expect(MulleCar.normalizeCache({ '#Gas': '7', 'bad key!': 1, '#Nope': 'x' })).toEqual({ '#Gas': 7, '#Nope': 0 })
  })

  it('returns an empty list for missing data', () => {
    expect(MulleCar.normalizeCache(undefined)).toEqual({})
    expect(MulleCar.normalizeCache(null)).toEqual({})
  })
})

describe('MulleCar stats', () => {
  it('adds additive stats, takes max of steering, acceleration and speed', () => {
    const car = carWith([
      part({ weight: 10, grip: 3, speed: 2, steering: 1 }),
      part({ weight: 5, grip: 4, speed: 4, steering: 0, acceleration: 2 })
    ], [1, 2])
    expect(car.properties).toMatchObject({ weight: 15, grip: 7, speed: 4, steering: 1, acceleration: 2 })
  })

  it('uses the lowest non-zero durability', () => {
    const car = carWith([part({ durability: 5 }), part({}), part({ durability: 2 })], [1, 2, 3])
    expect(car.properties.durability).toBe(2)
  })

  it('maps speed 5 to 13.5 and other speeds to twice their value', () => {
    expect(carWith([part({ speed: 5 })], [1]).quickProperties.speed).toBe(13.5)
    expect(carWith([part({ speed: 3 })], [1]).quickProperties.speed).toBe(6)
  })

  it('gives fuel volume only when something burns fuel', () => {
    expect(carWith([part({ fuelvolume: 2 })], [1]).quickProperties.fuelvolume).toBe(0)
    expect(carWith([part({ fuelvolume: 2, fuelconsumption: 1 })], [1]).quickProperties.fuelvolume).toBe(24)
  })

  it('sets terrain criteria with strict greater-than', () => {
    const at = carWith([part({ grip: 8, durability: 3, strength: 3 })], [1])
    expect(at.criteria).toEqual({ MudGrip: false, HolesDurability: false, BigHill: false, SmallHill: true })
    const over = carWith([part({ grip: 9, durability: 4, strength: 4 })], [1])
    expect(over.criteria).toEqual({ MudGrip: true, HolesDurability: true, BigHill: true, SmallHill: true })
  })
})

describe('MulleCar road checks', () => {
  const wheels = part({ comfort: 1 }, ['#a1', '#a13'])

  it('is road legal with both wheel axles and comfort', () => {
    expect(carWith([wheels], [1]).isRoadLegal()).toBe(true)
  })

  it('refuses a car without comfort or without wheels', () => {
    expect(carWith([part({}, ['#a1', '#a13'])], [1]).isRoadLegal()).toBe(false)
    expect(carWith([part({ comfort: 1 }, ['#a1'])], [1]).isRoadLegal()).toBe(false)
  })

  it('speaks the refusal line only when asked to talk', () => {
    const said = []
    const car = carWith([part({})], [1])
    car.game.mulle.actors.mulle.talk = (id) => said.push(id)
    car.isRoadLegal()
    expect(said).toEqual([])
    car.isRoadLegal(true)
    expect(said).toEqual(['03d011v0'])
  })

  it('lists missing parts that stop the engine from starting', () => {
    const car = carWith([part({})], [1])
    expect(car.startSounds()).toEqual(['04d004v0', '04d022v0', '04d003v0', '04d002v0'])
    expect(car.okToRun()).toBe(false)
    expect(carWith([part({ pedals: 1 })], [1]).okToRun()).toBe(true)
  })
})

describe('MulleCar save round trip', () => {
  it('keeps parts, name, medals and cache through toJSON', () => {
    const car = carWith([part({})], [1])
    car.addCache('#Gas', 3)
    car.addMedal(4)
    const json = JSON.parse(JSON.stringify(car))
    expect(json).toEqual({ Parts: [1], Name: 'test', Medals: [4], CacheList: { '#Gas': 3 } })
  })

  it('reports cache changes only when the value changes', () => {
    const car = carWith([part({})], [1])
    expect(car.addCache('#Gas', 1)).toBe(true)
    expect(car.addCache('#Gas', 1)).toBe(false)
    expect(car.removeCache('#Gas')).toBe(true)
    expect(car.removeCache('#Gas')).toBe(false)
  })
})
