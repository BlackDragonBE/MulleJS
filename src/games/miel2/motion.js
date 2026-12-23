// Movie 05: BoatBase, the three propulsion ancestors, DrivingHandlers and Waves.
// Coordinates are stage pixels. Speed, velocity and steering use hundredths.
import { random } from './junkview'
import { vibrate } from 'util/vibrate'
import { getLevel } from './weather'

const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit))
const sound = n => '05d' + String(n).padStart(3, '0') + 'v0'
const pick = list => list[random(list.length) - 1]
const STEP = Math.PI / 8
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => {
  const angle = (i + 1) * STEP
  return { x: Math.trunc(100 * Math.sin(angle)) || 0, y: Math.trunc(-100 * Math.cos(angle)) || 0 }
})

export function correctDirection (n) {
  return ((n - 1) % 16 + 16) % 16 + 1
}

export function velocity (direction) {
  return DIRECTIONS[correctDirection(direction) - 1]
}

export function calcDirection (x1, y1, x2, y2) {
  return correctDirection(Math.round(Math.atan2(x2 - x1, y1 - y2) / STEP))
}

// Internal cast member 138 (SpeedLists), encoded as the first power at
// which each successive speed is reached. Repeated thresholds skip speeds.
function curve (thresholds) {
  const speeds = new Uint8Array(251)
  for (let i = 0; i < thresholds.length; i++) speeds.fill(i + 1, thresholds[i], thresholds[i + 1])
  return speeds
}

const SPEEDS = {
  Small: curve([1, 2, 3, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 8, 11, 11, 12, 12, 12, 13, 13, 13, 14, 15, 17, 19, 20, 23, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 150, 200, 250]),
  Medium: curve([1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 13, 14, 14, 15, 15, 15, 17, 18, 19, 20, 23, 25, 28, 30, 33, 35, 38, 40, 43, 45, 48, 50, 53, 55, 58, 60, 63, 65, 68, 70, 72, 74, 76, 78, 80, 90, 100, 150, 200, 250]),
  Large: curve([1, 8, 10, 12, 13, 14, 15, 17, 19, 20, 23, 25, 28, 30, 33, 35, 45, 60, 80, 100])
}
const STROKE = [0, 20, 20, 40, 40, 40, 40, 60, 60, 60, 60, 80, 80, 80, 100, 80, 60, 60, 40, 40, 40, 20, 20, 20, 20]
const SAIL_FORCE = [0, 20, 70, 80, 100]

export function possibleTypes (p) {
  const types = []
  if (p.engine || p.outboardengine) types.push('Motor')
  if (p.sailwithpole && p.sailsize) types.push('Sail')
  if (p.oar) types.push('Oar')
  return types
}

export function powerError (p, type) {
  if (type === 'Sail' || (type === 'Motor' && !p.outboardengine)) {
    if (!p.rudder) return '05d055v0'
    if (!p.steerpart) return '05d056v0'
  }
  if (type === 'Motor' && !p.fuelvolume) return '05d023v0'
  return null
}

// SingleWave has two identical 88-frame cycles. Its strength is also
// its picture number and affects both travel speed and local height.
function waveFrame (tick) {
  const i = tick % 88
  return 1 + Math.min(3, Math.trunc(Math.min(i + 1, 87 - i) / 10))
}

const AMPLITUDES = Array.from({ length: 100 }, (_, i) => Math.round(100 * Math.sin((i + 1) * Math.PI / 50)))

export default class Motion {
  constructor (scene) {
    this.scene = scene
    this.user = scene.boat.user
    this.level = getLevel(this.user)
    const world = scene.sea.world
    this.x = world.StartCoordinate.x
    this.y = world.StartCoordinate.y
    this.direction = world.StartDirection
    this.steering = 0
    this.speed = 0
    this.map = scene.sea.map
    this.driftX = this.driftY = 0
    this.history = Array.from({ length: 10 }, () => ({ x: this.x, y: this.y }))
    this.last = 0
    this.shallow = false
    this.shallowTicks = 0
    this.crashWait = this.lurchWait = this.borderWait = 0
    this.freeZone = this.noMotor = false
    this.returning = this.fishing = false
    this.hunger = (this.user.lookUpInventory('Belly')?.nr ?? 1000) * 10
    this.health = 1000 + (this.user.lookUpInventory('Pills')?.nr ?? 0) * 25
    this.sway = this.altitude = this.frontBack = this.side = 0
    this.waves = []
    this.waveSpeed = 0
    this.mouseMode = false
    this.oarSound = 127
    this.types = possibleTypes(scene.boat.properties)
    this.maxFuel = this.fuel = (scene.boat.properties.fuelvolume ?? 0) * 4500
    this.curve = SPEEDS[scene.boat.size]
    if (!this.changeType()) this.goHomeForInvalidBoat()
  }

  goHomeForInvalidBoat () {
    this.returning = true
    this.homeStill = []
    this.scene.makeMulleTalk(powerError(this.scene.boat.properties, this.types[0]) ?? sound(1))
  }

  save () {
    const pills = Math.trunc((this.health - 1000) / 25)
    if (pills > 0) this.user.setInInventory('Pills', { nr: pills })
    else this.user.deleteFromInventory('Pills')
    this.user.setInInventory('Belly', { nr: Math.trunc(this.hunger / 10) })
    return {
      direction: this.direction,
      loc: { x: Math.trunc(this.x), y: Math.trunc(this.y) },
      fuel: this.fuel,
      durability: this.durability,
      type: this.type
    }
  }

  changeType (requested) {
    const raw = this.scene.boat.properties
    const type = requested ?? this.types.find(t => !powerError(raw, t) && (t !== 'Motor' || (!this.noMotor && this.fuel > 0)))
    if (!this.types.includes(type) || (type === 'Motor' && this.noMotor)) return false
    const error = powerError(raw, type) || (type === 'Motor' && !this.fuel && '05d137v0')
    if (error) {
      this.scene.makeMulleTalk(error)
      return false
    }
    if (!requested && this.type === 'Motor' && type !== 'Motor') {
      this.scene.makeMulleTalk(sound(random(2) === 1 ? 33 : type === 'Sail' ? 20 : 19))
    } else if (!requested && this.type === 'Sail' && type === 'Oar') this.scene.makeMulleTalk(sound(16))
    if (type === 'Sail' && this.scene.windSpeed === 0) this.scene.makeMulleTalk(sound(134 + random(2)))
    this.type = type
    // calculateMyProps: the gauge counts 4000 per tank volume until a petrol station fills up to 4500
    this.gaugeMax = 4000 * (raw.fuelvolume ?? 0)
    this.props = this.scene.boat.sailingProperties(type)
    this.durability ??= this.props.durability
    const depth = this.props.realdepth
    this.draft = depth < 2 ? 0 : depth < 4 ? 1 : depth < 10 ? 2 : depth < 16 ? 3 : 4
    this.motorSpeed = this.neutralWait = this.stroke = 0
    this.tightness = 2
    this.sailDirection = 9
    this.maxSpeed = this.targetSpeed(type === 'Oar' ? 1300 : type === 'Motor' ? 100 : 140 * (this.scene.windSpeed ?? 0))
    const times = this.user.lookUpInventory('DrivenTimes') ?? { Motor: 0, Sail: 0, Oar: 0 }
    times[type]++
    this.user.setInInventory('DrivenTimes', times)
    return true
  }

  targetSpeed (force) {
    const power = Math.min(25000, Math.abs(force * this.props.power))
    const lower = Math.trunc(power / 100)
    const resistance = 100 - this.props.realresistance
    const slow = Math.trunc(this.curve[lower] * resistance / 10)
    const fraction = power % 100
    if (!fraction) return Math.sign(force) * slow
    const fast = Math.trunc(this.curve[lower + 1] * resistance / 10)
    return Math.sign(force) * (slow + Math.trunc(fraction * (fast - slow) / 100))
  }

  stopMotor () {
    this.motorSpeed = 0
  }

  motor (throttle) {
    if (this.neutralWait) this.neutralWait--
    else if (throttle && this.motorSpeed * throttle < 0 && Math.abs(this.motorSpeed) <= 2) {
      this.neutralWait = 15
      this.stopMotor()
    } else if (throttle > 0) this.motorSpeed = Math.min(100, this.motorSpeed + 2)
    else if (throttle < 0) this.motorSpeed = Math.max(-20, this.motorSpeed - (this.motorSpeed > 0 ? 4 : 2))
    if (!this.freeZone) {
      this.fuel = Math.max(0, this.fuel - Math.trunc(Math.abs(this.motorSpeed) * this.props.fuelconsumption / 30))
      if (!this.fuel && !this.changeType()) {
        // BoatBase.OutOfFuel: with more than one kind of power, the line names what is wrong with the first
        const [first] = this.types
        const line = this.types.length === 1
          ? 29 + random(3)
          : powerError(this.scene.boat.properties, first) ?? (first === 'Motor' ? sound(137) : sound(1))
        // A number or a sound name
        this.goHome(line, '33b011v0', '33e011v0')
      }
    }
    return this.motorSpeed
  }

  row (throttle) {
    if (!throttle) this.stroke = 0
    else if (!this.stroke) {
      this.stroke = throttle
      if (throttle > 0) {
        this.scene.play(sound(this.oarSound), 'OPEFFECT')
        this.oarSound = 253 - this.oarSound
      }
    }
    if (!this.stroke) return 0
    const index = Math.abs(this.stroke) - 1
    const sign = Math.sign(this.stroke)
    if (this.mouseMode && index === STROKE.length - 1) this.stroke = 0
    else if (index < STROKE.length - 1) this.stroke += sign
    else return 0 // Keyboard requires release between strokes.
    return sign * STROKE[index] * 13
  }

  /**
   * A click on the water starts mouse steering: the boat turns to the pointer until an arrow key is used, and the
   * button is only the throttle. With the keys, Shift and Ctrl also run the engine faster and slower.
   */
  steer ({ turn, throttle, faster, slower, mouse, down }) {
    if (turn || throttle) this.mouseMode = false
    else if (down) this.mouseMode = true
    if (this.mouseMode) {
      const diff = calcDirection(this.x, this.y, mouse.x, mouse.y) - this.direction
      turn = Math.sign(Math.abs(diff) >= 8 ? -diff : diff)
      if (this.type === 'Sail') throttle = 0
      else if (down) throttle = 1
      else throttle = this.motorSpeed > 0 ? -1 : 0
    }
    // Shift and Ctrl work the sail sheet also while the mouse steers (Sail.calcDirection)
    if ((faster || slower) && (this.type === 'Sail' || (this.type === 'Motor' && !this.mouseMode))) throttle = faster ? 1 : -1

    let force
    this.rowing = false
    if (this.type === 'Motor') {
      force = this.motor(throttle)
      if (this.type !== 'Motor' || this.returning) return 0
    } else if (this.type === 'Oar') {
      force = this.row(throttle)
      this.rowing = force !== 0
    } else {
      const diff = Math.abs(this.sailDirection - this.scene.windDirection) % 8
      force = Math.trunc(SAIL_FORCE[Math.min(diff, 8 - diff)] * this.scene.windSpeed / 10)
      if (this.mouseMode && force) force = Math.trunc((force + 10) / 2)
      force *= 14
      this.maxSpeed = this.targetSpeed(140 * this.scene.windSpeed)
    }
    const delta = this.targetSpeed(force) - this.speed
    const rate = delta > 0 ? this.props.acceleration : this.props.retardation
    this.speed += Math.trunc(rate * clamp(delta, 100) / 100)
    this.steering += Math.trunc(turn * this.props.manoeuverability / (this.type === 'Oar' ? 2 : 1))
    const steps = Math.trunc(this.steering / 100)
    this.direction = correctDirection(this.direction + steps)
    this.steering -= steps * 100
    if (this.type === 'Sail') {
      this.tightness = Math.min(4, Math.max(0, this.tightness - throttle))
      const wind = this.scene.windDirection
      let diff = correctDirection(wind + 8) - correctDirection(this.direction + 8)
      if (Math.abs(diff) > 8) diff -= Math.sign(diff) * 16
      this.sailDirection = correctDirection(this.direction + clamp(diff, this.tightness))
      let side = correctDirection(wind - this.direction - 8)
      if (side > 4) side = 8 - side
      if (side < -4) side = -8 - side
      return force / 14 * side * this.props.sailsize
    }
    return 0
  }

  stepback (steps) {
    this.speed = 0
    if (steps < 1) return
    const n = Math.min(steps, this.history.length)
    const pos = this.history[(this.last + 11 - n) % 10]
    this.x = pos.x
    this.y = pos.y
    for (let i = 0; i < n - 1; i++) Object.assign(this.history[(this.last + 10 - i) % 10], pos)
  }

  /** @param {string[]} still Picture and sound of the way home, when it is not the usual one */
  goHome (line, ...still) {
    this.returning = true
    this.homeStill = still
    this.scene.makeMulleTalk(typeof line === 'number' ? sound(line) : line)
  }

  hit () {
    const damage = Math.abs(this.speed)
    // once per bump, not on every frame against the shore
    if (!this.crashWait) vibrate(this.scene.game)
    this.stepback(2)
    if (!this.crashWait) {
      this.scene.makeMulleTalk(sound(pick([94, 99, 100])), 'Talk')
      this.crashWait = 100
    }
    // After the talk, which may break off the sound effects
    if (!this.crashSound?.isPlaying) {
      this.crashSound = this.scene.play('05e008v1', 'OPEFFECT')
      if (this.crashSound) this.crashSound.setVolume(damage > 300 ? 0.9 : damage > 100 ? 0.75 : 0.6)
    }
    if (!this.freeZone) {
      this.durability -= damage
      if (this.durability <= 0) this.goHome(88 + random(5), '33b011v0', '33e011v0')
    }
  }

  borders () {
    const x = Math.trunc(this.x)
    const y = Math.trunc(this.y)
    const dx = x < 14 ? -1 : x >= 630 ? 1 : 0
    const dy = dx ? 0 : y < 14 ? -1 : y >= 394 ? 1 : 0
    if (!dx && !dy) return
    if (this.scene.changeMap(dx, dy)) {
      if (dx) this.x = dx < 0 ? 628 : 16
      if (dy) this.y = dy < 0 ? 384 : 16
    } else {
      this.x = Math.min(629, Math.max(14, this.x))
      this.y = Math.min(393, Math.max(14, this.y))
      if (!this.borderWait) this.scene.makeMulleTalk(sound(51), 'Talk')
      this.borderWait = 30
    }
  }

  move () {
    const v = velocity(this.direction)
    const wind = velocity(this.scene.windDirection + 8)
    const drift = 0.009 * this.props.drift * this.scene.windSpeed
    const divider = this.shallow ? 2 : 1
    this.x += (Math.trunc(v.x * this.speed / 100) + Math.trunc(drift * wind.x)) / (100 * divider) + this.driftX
    this.y += (Math.trunc(v.y * this.speed / 100) + Math.trunc(drift * wind.y)) / (100 * divider) + this.driftY
    this.driftX = this.driftY = 0
    this.borders()
    // Never rewind into another map, including a teleport by a sea object.
    if (this.map !== this.scene.sea.map) {
      this.map = this.scene.sea.map
      for (const point of this.history) {
        point.x = this.x
        point.y = this.y
      }
    }
    const depth = this.scene.sea.depth(Math.trunc(this.x), Math.trunc(this.y))
    if (!depth || depth < this.draft) this.hit()
    else {
      this.shallow = depth < 4 && depth === this.draft
      if (!this.shallow) this.shallowTicks = 0
      else if (this.shallowTicks++ % 50 === 0) this.scene.play('05e0' + (57 + random(3)) + 'v0', 'OPEFFECT')
    }
    this.last = (this.last + 1) % this.history.length
    this.history[this.last].x = this.x
    this.history[this.last].y = this.y
  }

  setWaves (from, speed) {
    this.waves.length = 0
    this.phase = 0
    this.waveSpeed = Math.round(speed)
    this.waveDirection = correctDirection(from + 8)
    this.period = 30 + 30 * this.waveSpeed
    this.waveSin = Math.sin(this.waveDirection * STEP)
    this.waveCos = Math.cos(this.waveDirection * STEP)
    if (this.waveSpeed) {
      for (let i = 0; i < 4; i++) this.spawn(random(640), random(400))
    }
  }

  spawn (x, y) {
    const tick = random(175)
    this.waves.push({ x, y, tick, direction: this.waveDirection, amplitude: this.waveSpeed * 30, frame: waveFrame(tick) })
  }

  advanceWaves () {
    if (!this.waveSpeed) return
    this.phase = (this.phase + this.waveSpeed) % this.period
    const vx = Math.round(10 * this.waveSpeed * this.waveSin)
    const vy = Math.round(-10 * this.waveSpeed * this.waveCos)
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      if (w.x < -100 || w.y < -100 || w.x > 640 || w.y > 510) {
        this.waves.splice(i, 1)
        continue
      }
      w.tick = (w.tick + 1) % 175
      w.frame = waveFrame(w.tick)
      w.x += (Math.trunc(vx / 2) + Math.trunc(vx * w.frame / 8)) / 10
      w.y += (Math.trunc(vy / 2) + Math.trunc(vy * w.frame / 8)) / 10
    }
    if (this.waves.length >= 6 || random(30) !== 1) return
    // SpawnLines: 300 pixels upwind of (320,202), perpendicular to travel.
    const v = velocity(this.waveDirection)
    for (let i = 0; i < 30; i++) {
      const offset = random(400) - 200
      const x = 320 - v.x * 3 + Math.trunc(v.y * offset / 100)
      const y = 202 - v.y * 3 - Math.trunc(v.x * offset / 100)
      if (!this.waves.some(w => Math.abs(x - w.x) < 100 || Math.abs(y - w.y) < 100)) {
        this.spawn(x, y)
        break
      }
    }
  }

  height (dx, dy) {
    if (!this.waveSpeed) return 0
    const x = Math.trunc(this.x) + Math.round(dx)
    const y = Math.trunc(this.y) + Math.round(dy)
    let total = 0
    for (const wave of this.waves) {
      const distance = Math.hypot(x - Math.trunc(wave.x), y - Math.trunc(wave.y))
      if (distance < 70) total += wave.frame * (70 - distance) * wave.amplitude * 2
    }
    const pos = Math.round((y + 100) * this.waveCos - (x + 100) * this.waveSin)
    const phase = ((pos + this.phase) % this.period + this.period) % this.period
    if (total > 7000) this.scene.hitWave()
    const small = 30 * this.waveSpeed * AMPLITUDES[Math.trunc(100 * phase / this.period)]
    return Math.trunc((small + total) / 200)
  }

  rock (sailForce) {
    const sin = Math.sin(this.direction * STEP)
    const cos = Math.cos(this.direction * STEP)
    const bow = this.height(10 * sin, -10 * cos)
    const left = this.height(5 * (cos - sin), 5 * (cos + sin))
    const right = this.height(-5 * (cos + sin), 5 * (cos - sin))
    this.altitude = Math.trunc((bow + left + right) / 3)
    const [pitch, roll] = this.props.stabilities
    const sway = Math.trunc(pitch * (bow - Math.trunc((left + right) / 2)) / 17)
    if (!this.freeZone && this.level >= 4) {
      this.health -= Math.trunc(Math.abs(sway - this.sway) / 13)
      if (this.health <= 0) {
        if (this.user.isMissionCompleted(3)) this.user.addGivenMission(3)
        return this.goHome(51 + random(3))
      }
    }
    this.sway = sway
    const side = left - right
    const angle = Math.trunc(roll * (sailForce ? Math.trunc(side / 4) - Math.trunc(sailForce / 100) : side) / 100)
    if (Math.abs(angle) > 30 && !this.freeZone) return this.goHome(21, '33b014v0', '05d125v0')
    if (Math.abs(angle) > 23 && !this.lurchWait) {
      this.scene.makeMulleTalk(sound(Math.abs(angle) > 27 ? pick([107, 102, 104, 108]) : 120 + random(3)), 'Talk')
      this.lurchWait = 100
    }
    this.frontBack = clamp(Math.trunc(sway / 100), 2)
    this.side = clamp(Math.trunc(angle / 5), 2)
  }

  /** One tick of the boat. The waves move on their own (advanceWaves), also while the boat waits. */
  loop (input) {
    if (this.returning) {
      if (!this.scene.talking) this.scene.home(...this.homeStill)
      return
    }
    if (this.fishing) {
      if (this.scene.talking) return
      this.scene.setMember(75, 'Dummy')
      this.fishing = false
    }
    if (this.borderWait) this.borderWait--
    if (this.crashWait) this.crashWait--
    if (this.lurchWait) this.lurchWait--
    this.move()
    if (this.returning) return
    const sideForce = this.steer(input)
    if (this.returning) return
    this.rock(sideForce)
    if (this.returning || this.freeZone) return
    this.hunger -= (this.level === 1 ? 3 : 2) * (this.rowing ? 2 : 1)
    if (this.hunger > 0) return
    if (!this.user.isInInventory('Fishingrod')) return this.goHome(12 + random(3))
    this.hunger = 10000
    this.fishing = true
    this.scene.makeMulleTalk(sound(this.user.isInInventory('Fished') ? 120 : 45))
    this.user.setInInventory('Fished')
    this.scene.setMember(75, '33b008v0').setPosition(320, 204)
  }
}
