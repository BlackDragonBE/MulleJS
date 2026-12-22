// Port of Weather (00.CXT ParentScript 142) and LevelHandler (ParentScript 31).
// The weather changes with the frame count of the movie, so a scene calls weather.loop() 12 times a second.
import { random } from './junkview'

const MIN_BUILT_BOATS = [0, 6, 9, 12, 15]
const PARTS_REQUIRED = [[], [], [30], [17, 46], [975]]
const INVENTORY_REQUIRED = [[], [], [], ['mappiece1'], ['helmet', 'suit', 'fishingrod', 'mappiece2', 'mappiece3']]

/** LevelHandler.getLevel: 1 to 5, from the number of built boats, the parts and the inventory of the player */
export function getLevel (user) {
  let level = 0
  for (let i = 1; i <= MIN_BUILT_BOATS.length; i++) {
    if (user.nrOfBuiltBoats >= MIN_BUILT_BOATS[i - 1] &&
      PARTS_REQUIRED[i - 1].every(id => user.gotPart(id)) &&
      INVENTORY_REQUIRED[i - 1].every(name => user.isInInventory(name))) level = i
  }
  return level
}

const POSSIBLE_IN_LEVEL = [[1], [1], [1, 2], [3, 4], [1, 2, 3, 4], [1, 2, 3, 4]]
const WIND_INFO = [
  { speeds: [1], directions: [12] },
  { speeds: [0, 1, 2], directions: [16, 2, 6, 8, 10] },
  { speeds: [0, 1, 2, 3], directions: [16, 2, 6, 8, 10] },
  { speeds: [0, 2, 3], directions: [2, 4, 4, 6, 8, 10, 12, 12, 14, 16] }
]

/** A random item of a list that is not `old`, as far as the list allows */
const pickNew = (list, old) => {
  const rest = list.filter(v => v !== old)
  const real = rest.length > 0
  const pool = real ? rest : [list[0]]
  return [pool[random(pool.length) - 1], real]
}

export default class Weather {
  /** @param {function(): number} level Gives the level of the player (1 to 5) */
  constructor (level) {
    this.level = level
    this.weatherType = 1
    this.windspeed = 0
    this.windDirection = 1
    this.changeWaitCounter = 0
    this.reportTime = 0
    this.realChange = 0
    this.nextWeather = null
    this.reportObject = null
    // The last forecast, for a radio that was not there to hear it
    this.forecast = null
    this.setNextWeather()
  }

  /** Choose the next weather: type, wind speed and direction all differ from the present when they can */
  setNextWeather (randomWait = 0) {
    this.realChange = 0
    const next = {}
    let real
    ;[next.type, real] = pickNew(POSSIBLE_IN_LEVEL[this.level() - 1], this.weatherType)
    if (real) this.realChange++
    const info = WIND_INFO[next.type - 1]
    ;[next.speed, real] = pickNew(info.speeds, this.windspeed)
    if (real) this.realChange++
    ;[next.direction, real] = pickNew(info.directions, this.windDirection)
    if (real) this.realChange++
    this.nextWeather = next
    this.reportTime = Math.floor(randomWait / 4) + (randomWait >= 4 ? random(Math.floor(randomWait / 4)) : 0)
    if (randomWait) {
      this.changeWaitCounter = randomWait
    } else {
      this.changeWaitCounter = 0
      this.loop()
    }
  }

  loop () {
    if (this.changeWaitCounter === 0) {
      this.weatherType = this.nextWeather.type
      this.windDirection = this.nextWeather.direction
      this.windspeed = this.nextWeather.speed
      if (this.reportObject) this.reportObject.weatherReport({ ...this.nextWeather, timeLeft: 0 })
      this.setNextWeather(3000 + random(3000))
    } else if (this.changeWaitCounter === this.reportTime) {
      if (this.realChange) {
        this.forecast = { ...this.nextWeather, timeLeft: this.changeWaitCounter }
        this.reportObject?.weatherReport(this.forecast)
      }
    }
    this.changeWaitCounter--
  }

  getComingWeather () {
    return this.changeWaitCounter < this.reportTime
      ? this.nextWeather
      : { type: this.weatherType, direction: this.windDirection, speed: this.windspeed }
  }

  /** Name of the sky picture (00.CXT) */
  skyMember () {
    return '00b0' + (10 + this.weatherType) + 'v0'
  }
}
