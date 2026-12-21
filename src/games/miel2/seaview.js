// WeatherRenderer, Wind, SingleWave, DisplayBoat and Sail (movie 05).
import { random } from './junkview'

const WIND_FACTORS = [0, 1, 1.25, 1.5, 1.75, 2]
const SIDE = [2, 1, 0, 3, 4]
const FRONT_BACK = [2, 1, 0, 4, 3]

// Both casts have 25 banks of 16 headings, starting with north.
function boatFrame (direction, side, frontBack) {
  return 1 + direction % 16 + 80 * SIDE[side + 2] + 16 * FRONT_BACK[frontBack + 2]
}

function tilt (value) {
  return Math.max(-2, Math.min(2, Math.round(value)))
}

export default class SeaView {
  constructor (scene) {
    this.scene = scene
    const { size, material } = scene.boat
    this.hullCast = 'B' + size[0] + (material === 'Wood' ? 'W' : 'S') + '.CXT'
    this.flutterWait = 0
    this.waveCount = 0
  }

  // Member names repeat between hulls and even between wave banks in the same cast.
  show (channel, file, number, x, y) {
    const sprite = this.scene.lingoSprite(channel)
    if (sprite.frame.dirFile !== file || sprite.frame.dirNum !== number) {
      const e = this.scene.game.mulle.director.byFileNum.get(file + '_' + number)
      sprite.setTexture(e.key, e.name)
    }
    sprite.setPosition(x, y).setVisible(true)
  }

  load () {
    const scene = this.scene
    const special = scene.sea.map.Special
    if (special?.Fog) {
      scene.setMember(15, 'Dummy')
      scene.setMember(44, 'FogPic').setPosition(320, 202)
    } else {
      this.show(15, '05.DXR', 144, 321, 202) // Weather1 in the score
      scene.setMember(44, 'Dummy')
    }

    const wind = special?.WindSpeed
    const full = wind === '#Full'
    const level = typeof wind === 'string' ? wind.slice(1) : wind
    this.speedFactor = full ? 2 : WIND_FACTORS[level] ?? 1
    const weather = scene.weather.getComingWeather()
    scene.windSpeed = full ? 4 : this.speedFactor * weather.speed
    scene.windDirection = weather.direction
    this.changeTime = 0
    scene.craft.setWaves(scene.windDirection, scene.windSpeed)
    this.draw()
  }

  weatherReport ({ direction, speed, timeLeft }) {
    const scene = this.scene
    this.changeTime = timeLeft
    this.toSpeed = this.speedFactor * speed
    this.toDirection = direction
    if (!timeLeft) {
      scene.windSpeed = this.toSpeed
      scene.windDirection = direction
      scene.craft.setWaves(direction, scene.windSpeed)
      return
    }
    // Wind.slowChange travels the short way around the compass, including across north.
    let delta = direction - scene.windDirection
    if (delta > 8) delta -= 16
    if (delta < -8) delta += 16
    this.direction = scene.windDirection
    this.directionStep = delta / timeLeft
    this.speedStep = (this.toSpeed - scene.windSpeed) / timeLeft
  }

  loop () {
    if (this.changeTime > 0) {
      const scene = this.scene
      if (--this.changeTime === 0) {
        scene.windSpeed = this.toSpeed
        scene.windDirection = this.toDirection
      } else {
        scene.windSpeed += this.speedStep
        this.direction += this.directionStep
        scene.windDirection = (Math.floor(this.direction) + 15) % 16 + 1
      }
    }
    this.draw()
  }

  draw () {
    const { craft, windSpeed, windDirection } = this.scene
    if (this.flutterWait === 0) {
      this.flutterWait = random(6)
      this.flutter = random(2) - 1
    } else this.flutterWait--
    const bank = 3 - Math.min(3, Math.floor(windSpeed))
    const offset = (windDirection * 2 + 1 + this.flutter) % 32
    this.show(64, '05.DXR', 509 + bank * 32 + offset, 36, 366)

    let count = 0
    for (const wave of craft.waves) {
      const first = wave.amplitude > 60 ? 273 : 361
      const frame = first + 4 * (wave.direction - 1) + wave.frame - 1
      this.show(20 + count++, '05.DXR', frame, wave.x, wave.y)
    }
    for (let i = count; i < this.waveCount; i++) this.scene.setMember(20 + i, 'Dummy')
    this.waveCount = count

    const { direction, side, frontBack, sailDirection } = craft
    const x = Math.trunc(craft.x)
    const y = Math.trunc(craft.y) - Math.trunc(craft.altitude / 10)
    this.show(42, this.hullCast, boatFrame(direction, side, frontBack), x, y)
    if (craft.type === 'Sail') {
      // Rotate the hull's inclination into the sail's coordinate system.
      const angle = (direction - sailDirection) * Math.PI / 8
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      const roll = tilt(side * cos + frontBack * sin)
      const pitch = tilt(frontBack * cos - side * sin)
      this.show(43, 'SAIL.CXT', boatFrame(sailDirection, roll, pitch), x, y)
    } else if (this.sailing) this.scene.setMember(43, 'Dummy')
    this.sailing = craft.type === 'Sail'
  }
}
