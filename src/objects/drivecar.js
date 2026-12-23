import Phaser from 'phaser'
import { vibrate } from '../util/vibrate'
/**
 * MulleDriveCar object
 * @module objects/drivecar
 */
'use strict'

import MulleSprite from 'objects/sprite'

// Heading 16 points north. Wheel offsets are in half-resolution topology pixels.
const directions = []
for (let i = 1; i <= 16; i++) {
  const x = Math.round(100 * Math.sin(i * Math.PI / 8)) / 100
  const y = -Math.round(100 * Math.cos(i * Math.PI / 8)) / 100
  directions[i] = { x, y, wx: Math.trunc(5 * x), wy: Math.trunc(5 * y) }
}

function wrap (dir) {
  return ((dir + 15) % 16) + 1
}

function topo (value) {
  return Math.trunc((Math.trunc(value) - 4) / 2)
}

function hundredths (n) {
  return Math.trunc(n * 100 + Math.sign(n) * 1e-8) / 100
}

/**
 * Overworld car
 * @extends MulleSprite
 */
class MulleDriveCar extends MulleSprite {
  constructor (scene) {
    super(scene, 0, 0)

    this.car = this.game.mulle.user.Car
    this.altitude = 0
    this.inclination = 0
    this.stopTimer = 0
    this.keySteer = true
    this.enabled = true
    this.soundOn = true
    this.programControl(false)
    this.setSpeed(0)
    this.previousPosition = new Phaser.Math.Vector2()
    this.trial = new Phaser.Math.Vector2()
    this.history = []
    this.setDirection(1)
    this.logicLoop = scene.time.addEvent({ delay: 1000 / 12, loop: true, callback: this.drive, callbackScope: this })
    this.engineSounds = [
      ['05e073v0', '05e079v0', '05e074v0', '05e075v0', '05e076v0', '05e077v0', '05e078v0'],
      ['05e067v0', '05e073v0', '05e068v0', '05e069v0', '05e070v0', '05e071v0', '05e072v0'],
      ['05e025v0', '05e031v0', '05e026v0', '05e027v0', '05e028v0', '05e029v0', '05e030v0'],
      ['05e004v0', '05e010v0', '05e005v0', '05e006v0', '05e007v0', '05e008v0', '05e009v0'],
      ['05e011v0', '05e017v0', '05e012v0', '05e013v0', '05e014v0', '05e015v0', '05e016v0'],
      ['05e053v0', '05e059v0', '05e054v0', '05e055v0', '05e056v0', '05e057v0', '05e058v0'],
      ['05e018v0', '05e024v0', '05e019v0', '05e020v0', '05e021v0', '05e022v0', '05e023v0'],
      ['05e060v0', '05e066v0', '05e061v0', '05e062v0', '05e063v0', '05e064v0', '05e065v0'],
      ['05e032v0', '05e038v0', '05e033v0', '05e034v0', '05e035v0', '05e036v0', '05e037v0']
      // 0          1           2           3           4           5           6
      // startup    shutdown    idle        speed1      speed2      speed3      speed4
    ]

    this.hornSounds = ['05e050v0', '05e049v0', '05e044v0', '05e042v0', '05d013v0']

    this.fillErUp()
  }

  getQuickProperty (name) {
    return this.props[name.toLowerCase()]
  }

  fillErUp () {
    this.props = Object.assign({}, this.car.quickProperties)
    this.gotElectricEngine = this.car.getParts().some(part => part.getProperty('electricconsumption') > 0)
    const extra = this.car.getCache('#ExtraTank') || 0
    this.fuelMax = this.props.fuelvolume * (100 + extra) / 100
    this.fuelCurrent = this.fuelMax
    this.electricMax = this.props.electricvolume
    this.electricCurrent = this.electricMax
    this.maxAcc = Math.max(this.props.break, this.props.acceleration)
    if (this.props.enginetype > 0) this.lastEngineSounds = this.engineSounds[this.props.enginetype - 1]
    this.criteria = this.computeCriteria()
  }

  computeCriteria () {
    return {
      BigHill: this.props.strength > 3,
      SmallHill: this.props.strength > 2,
      MudGrip: this.car.getProperty('grip', 0) > 8,
      HolesDurability: this.car.getProperty('durability', 0) > 3
    }
  }

  // Object tests use the show coordinate: the sprite position with altitude applied
  showPosition () {
    return new Phaser.Math.Vector2(this.x, this.y - 3 * this.altitude)
  }

  // Stop every running voice before a driving voice (medal, fuel messages)
  speak (id, onStop) {
    this.stopAudio()
    this.game.sound.stopAll()
    this.game.mulle.stopMedalSound()
    return this.game.mulle.playAudio(id, onStop)
  }

  updateEngine () {
    if (this.props.enginetype > 0) this.lastEngineSounds = this.engineSounds[this.props.enginetype - 1]
    let speed = 0
    let strength = 0
    let engine = 0
    for (const part of this.car.getParts()) {
      if (!(part.getProperty('strength') > 0)) continue
      if (!this.fuelCurrent && part.getProperty('fuelconsumption') > 0) continue
      if (!this.electricCurrent && part.getProperty('electricconsumption') > 0) continue
      strength += part.getProperty('strength')
      speed = Math.max(speed, part.getProperty('speed', 0))
      engine = Math.max(engine, part.getProperty('enginetype', 0))
    }
    this.props.speed = speed === 5 ? 13.5 : speed * 2
    this.props.strength = strength
    this.props.enginetype = engine
    this.criteria = this.computeCriteria()
    this.stopAudio()
  }

  consumeFuel () {
    const gas = this.fuelCurrent
    const electric = this.electricCurrent
    const distance = Math.abs(this.speed)
    this.fuelCurrent = Math.max(0, gas - Math.floor(distance * this.props.fuelconsumption + 1e-8) / 100)
    this.electricCurrent = Math.max(0, electric - Math.floor(distance * this.props.electricconsumption + 1e-8) / 100)
    if (gas && !this.fuelCurrent && electric) this.speak('05d015v0')
    if (electric && !this.electricCurrent && this.fuelCurrent) this.speak('05d016v0')
    if ((gas && !this.fuelCurrent) || (electric && !this.electricCurrent)) {
      this.updateEngine()
      if (!this.electricCurrent && !this.fuelCurrent && this.props.pedals) this.speak('05d017v0')
    }
    if (this.fuelCurrent || this.electricCurrent || this.props.pedals) return

    this.enabled = false
    this.scene.toolbox.disableInteractive()
    this.setSpeed(0)
    this.stopAudio()
    const message = electric || !this.fuelMax ? '05d014v0' : this.game.rnd.pick(['05d001v0', '05d011v0', '05d012v0'])
    const home = () => {
      if (!this.scene || this.game.mulle.sceneKey() !== 'world') return
      this.scene.removeSession()
      this.game.mulle.activeCutscene = '00b008v0'
      this.game.mulle.goto('garage')
    }
    if (!this.speak(message, home)) home()
  }

  stopAudio () {
    if (this.engineAudio) this.engineAudio.stop()
    this.engineAudio = null
  }

  setEngineSound () {
    const sounds = this.engineSounds[this.props.enginetype - 1]
    if (!this.soundOn || !sounds || !this.enabled) {
      this.stopAudio()
      return
    }
    const maxSpeed = Math.trunc(this.props.speed)
    const percent = maxSpeed ? Math.trunc(100 * Math.trunc(Math.abs(this.speed)) / maxSpeed) : 0
    const id = sounds[percent >= 70 ? 6 : percent >= 40 ? 5 : percent >= 20 ? 4 : percent >= 10 ? 3 : 2]
    // A sound starts only when the speed tier changes: members without the loop flag play once
    if (this.lastSound === id && this.engineAudio) return
    this.stopAudio()
    this.lastSound = id
    this.engineAudio = this.game.mulle.playAudio(id)
  }

  destroy (fromScene) {
    if (!this.scene) return
    this.stopAudio()
    this.logicLoop.remove(false)
    super.destroy(fromScene)
  }

  setDirection (dir) {
    this.direction = wrap(dir)
    this.internalDirection = this.direction * 100
    this.updateImage()
  }

  updateImage () {
    const frame = 77 + this.direction + (2 + this.inclination) * 16
    if (this.lastFrame !== frame) {
      this.setDirectorMember('05.DXR', frame)
      this.lastFrame = frame
    }
    // The sprite is drawn 3 px per altitude step above its ground position
    this.displayOriginY = (this.frame.regpoint ? this.frame.regpoint.y : 0) + this.altitude * 3
  }

  setCoordinate (point) {
    this.setPosition(point.x, point.y)
    this.previousPosition.set(point.x, point.y)
  }

  record () {
    const entry = this.history.length === 10 ? this.history.shift() : { point: new Phaser.Math.Vector2() }
    entry.point.set(this.x, this.y)
    entry.direction = this.direction
    entry.hit = this.hit
    this.history.push(entry)
    this.hit = null
  }

  saveData (before) {
    if (before === 'none') {
      this.remembered = null
      return
    }
    const entry = Number.isInteger(before) && this.history[Math.max(0, this.history.length - before - 1)]
    this.remembered = entry
      ? { point: entry.point.clone(), direction: entry.direction, hit: entry.hit }
      : { point: new Phaser.Math.Vector2(this.x, this.y), direction: this.direction, hit: this.hit }
  }

  restoreData () {
    if (!this.remembered) return
    this.setCoordinate(this.remembered.point)
    this.setDirection(this.remembered.direction)
    this.hit = this.remembered.hit
    this.history.length = 0
    this.record()
  }

  stepback (steps) {
    const entry = steps === 'remembered' && this.remembered
      ? this.remembered : this.history[Math.max(0, this.history.length - (Number(steps) || 2))]
    if (!entry) return
    this.setPosition(entry.point.x, entry.point.y)
    this.setDirection(entry.direction)
  }

  programControl (active, noCheck = false) {
    this.userSteer = !active
    this.shouldCheckGround = !noCheck
    this.Steering = this.acceleration = 0
  }

  setSpeed (speed) {
    this.speed = speed
    this.acceleration = 0
  }

  changeSpeed (acceleration) {
    this.acceleration = acceleration
  }

  calculateSpeed () {
    if (this.stopTimer) this.stopTimer--
    if (!this.acceleration || this.stopTimer) return
    const braking = this.speed * this.acceleration < 0
    if (braking && Math.abs(this.speed) <= this.maxAcc) {
      this.speed = 0
      this.stopTimer = 5
      return
    }
    const max = this.props.speed * (this.keySteer ? 1 : 0.75)
    if (this.speed <= max && this.speed >= -max / 2) {
      this.speed += this.acceleration * (braking ? this.props.break : this.props.acceleration)
    }
    this.speed = hundredths(Math.min(max, Math.max(-max / 4, this.speed)))
  }

  pixel (x, y) {
    if (x < 1 || x > 316 || y < 1 || y > 198) return 0
    return this.topology.data[((y - 1) * 316 + x - 1) * 4]
  }

  quickCheck (pos) {
    const x = topo(pos.x)
    const y = topo(pos.y)
    const d = directions[this.direction]
    let middle = this.pixel(x, y)
    let front = this.pixel(x + d.wx, y + d.wy)
    if ((this.speed < 0 ? middle : front) >= 240) return false
    if (front >= 240) front = middle
    if (middle >= 240) middle = front
    this.front = front
    this.middle = middle
    return true
  }

  // At low speeds round along the tangent. Above the side-step limit,
  // test clearance two topology pixels sideways before shifting one.
  slide (side) {
    const wheel = directions[this.direction]
    const vector = directions[wrap(this.direction + side * 4)]
    const scale = (side ? 2 : Math.sign(this.speed)) / Math.max(Math.abs(vector.x), Math.abs(vector.y))
    const origin = side ? this.trial : this
    const x = topo(origin.x)
    const y = topo(origin.y)
    const wx = this.speed > 0 ? wheel.wx : 0
    const wy = this.speed > 0 ? wheel.wy : 0
    const probe = side ? scale * 4 / 3 : scale
    if (this.pixel(x + wx + Math.trunc(vector.x * probe), y + wy + Math.trunc(vector.y * probe)) >= 240) return false
    const move = side ? scale / 2 : scale
    this.trial.set(4 + 2 * (x + Math.trunc(vector.x * move)), 4 + 2 * (y + Math.trunc(vector.y * move)))
    return true
  }

  resolveHit () {
    // once per bump, not on every frame against the edge of the road
    const now = Date.now()
    if (Math.abs(this.speed) > 2 && now - (this.lastBuzz || 0) > 600) vibrate(this.scene?.game)
    this.lastBuzz = now
    if (Math.abs(this.speed) <= 2 && this.slide(0)) return
    if (this.speed > (this.keySteer ? 4 : 3) && (this.slide(1) || this.slide(-1))) {
      this.speed = hundredths(this.speed * 7 / 8)
      this.hit = 'sideStep'
      return
    }
    let turn = 1
    let distance = 1
    for (; distance <= 5; distance++) {
      // Wheels.whichSideIsFree tests the left side on probe two only.
      turn = distance === 2 ? -1 : 1
      const d = directions[wrap(this.direction + turn * distance)]
      const step = Math.trunc(this.speed) / 2
      const x = topo(this.x) + (this.speed > 0 ? d.wx : 0) + Math.trunc(step * d.x)
      const y = topo(this.y) + (this.speed > 0 ? d.wy : 0) + Math.trunc(step * d.y)
      if (this.pixel(x, y) < 240) break
    }
    const previous = this.history[this.history.length - 1]
    if (distance > 2 || (this.speed < 3 && (!previous || previous.hit !== 'stop'))) {
      this.setSpeed(0)
      this.hit = 'stop'
      this.setDirection(this.direction + turn)
      this.trial.set(this.x, this.y)
    } else {
      this.speed = hundredths(this.speed * 0.75)
      if (Math.abs(this.speed) < this.maxAcc) this.setSpeed(0)
      this.setDirection(this.direction + turn * (this.keySteer ? 1 : 2))
      this.hit = 'turn'
    }
  }

  checkTerrain () {
    const front = this.front % 16
    const middle = this.middle % 16
    const slope = front - middle
    this.inclination = Math.max(-2, Math.min(2, slope))
    const criteria = this.criteria
    if (slope) this.speed = hundredths(this.speed - Math.sign(slope) * Math.abs(this.speed) / 10)
    if (slope > 1 && this.props.strength <= Number(slope > 2 ? criteria.BigHill : criteria.SmallHill)) {
      this.setSpeed(0)
      this.stepback(1)
      return false
    }
    if (slope > 2 && !this.car.hasMedal(1)) this.game.mulle.awardMedal(1)
    this.altitude = Math.floor((front + middle) / 2)

    const a = this.front >> 4
    const b = this.middle >> 4
    const terrain = (a && b) || this.speed > 0 ? a : b
    if ((terrain === 1 && !criteria.HolesDurability) || (terrain === 2 && !criteria.MudGrip)) {
      if (!this.protest || !this.protest.isPlaying) {
        this.protest = this.game.mulle.playAudio(terrain === 1 ? '05d002v0' : '05d003v0')
      }
      this.setSpeed(0)
      return false
    }
    if (a && b) {
      this.speed = hundredths(this.speed * 0.8)
      if (!this.inTerrain) {
        if (a === 2 && !this.car.hasMedal(3)) this.game.mulle.awardMedal(3)
        this.inTerrain = a
      }
    } else if (!a && !b) this.inTerrain = false
    return true
  }

  checkBorders () {
    const d = directions[this.direction]
    const x = topo(this.x) + (this.speed > 0 ? d.wx : 0)
    const y = topo(this.y) + (this.speed > 0 ? d.wy : 0)
    const dx = x < 3 ? -1 : x > 314 ? 1 : 0
    const dy = dx ? 0 : y < 3 ? -1 : y > 196 ? 1 : 0
    if (!dx && !dy) return
    const map = this.scene.mapCoordinate
    const row = this.scene.activeWorld.map[map.y + dy - 1]
    if (!row || !row[map.x + dx - 1]) {
      this.setPosition(this.previousPosition.x, this.previousPosition.y)
      const last = this.history[this.history.length - 1]
      if (last) this.setDirection(last.direction)
      this.setSpeed(0)
      return
    }
    if (dx) this.x = dx < 0 ? 631 : 12
    if (dy) this.y = dy < 0 ? 395 : 12
    this.scene.changeMap({ x: dx, y: dy })
    this.history.length = 0
    this.previousPosition.set(this.x, this.y)
  }

  drive () {
    if (!this.enabled) return
    if (this.scene.tutorial) {
      this.scene.stepTutorial()
      return
    }
    this.previousPosition.set(this.x, this.y)
    if (this.userSteer) this.scene.readControls()
    this.calculateSpeed()
    if (this.Steering) {
      this.internalDirection = (this.internalDirection + this.Steering * this.props.steering + 1600) % 1600
      this.direction = Math.floor(this.internalDirection / 100) || 16
    }
    if (this.speed) {
      const d = directions[this.direction]
      this.trial.set(this.x + hundredths(this.speed * d.x), this.y + hundredths(this.speed * d.y))
      let sampled = this.shouldCheckGround && this.quickCheck(this.trial)
      if (this.shouldCheckGround && !sampled) {
        this.resolveHit()
        sampled = this.quickCheck(this.trial)
      }
      if (!this.shouldCheckGround || !sampled || this.checkTerrain()) this.setPosition(this.trial.x, this.trial.y)
      this.checkBorders()
    } else if (this.shouldCheckGround && this.Steering && this.quickCheck(this)) this.checkTerrain()
    this.consumeFuel()
    if (!this.enabled) return
    if (this.userSteer) this.record()
    this.scene.checkObjects()
    // A visited map object has started a scene, which destroys the car
    if (!this.scene) return
    this.updateImage()
    this.setEngineSound()
  }
}

export default MulleDriveCar
