import Phaser from 'phaser'
import { readDrive } from '../input/drive'
/**
 * World scene
 * @module WorldState
 */

import MulleScene from './base'

import MulleSprite from '../objects/sprite'
import MulleDriveCar from '../objects/drivecar'
import MulleToolbox from '../objects/toolbox'

import MulleMapObject from '../objects/mapobject'

import MulleBuildCar from '../objects/buildcar'

import MulleWorld from '../struct/world'
import TopographyMap from '../util/topography'
import { R, pointerWorld } from '../engine/display'

/**
 * World scene, extension of phaser state
 * @extends MulleScene
 */
class WorldState extends MulleScene {
  packs = ['driving', 'tutorial', 'map']

  preload () {
    super.preload()
    this.load.atlas('topography', 'assets/topography/topography.png', 'assets/topography/topography.json')
  }

  saveSession (obj) {
    console.log('save session')

    this.game.mulle.lastSession = {
      mapCoordinate: { x: this.mapCoordinate.x, y: this.mapCoordinate.y },
      worldName: this.activeWorld.WorldId,
      rDests: this.activeWorld.rDests,
      keySteer: this.driveCar.keySteer,
      carElectric: this.driveCar.electricCurrent,
      carPosition: new Phaser.Math.Vector2(this.driveCar.x, this.driveCar.y),
      carDirection: this.driveCar.direction,
      carFuel: this.driveCar.fuelCurrent,
      carMaxFuel: this.driveCar.fuelMax
    }

    if (obj) {
      this.game.mulle.lastSession.mapObject = obj.id
      if (obj.def.DirResource === '83') this.backOffFromTree(obj)
    }
  }

  // A car too weak to pull the tree away returns outside the tree's outer radius, facing it.
  // Left inside the radius it could drive straight through the tree, because the trigger only re-arms after leaving.
  backOffFromTree (tree) {
    const user = this.game.mulle.user
    if (user.Car.hasCache('#TreeInRoad') || user.Car.getProperty('strength') > 3) return
    const car = this.driveCar
    const here = car.showPosition()
    let dx = here.x - tree.x
    let dy = here.y - tree.y
    const length = Math.hypot(dx, dy) || 1
    dx /= length
    dy /= length
    const lift = 3 * car.altitude
    const session = this.game.mulle.lastSession
    // Farthest-first would skip the road; take the nearest clear spot just outside the outer radius.
    for (let extra = 4; extra <= 40; extra += 4) {
      const distance = tree.OuterRadius + extra
      const target = new Phaser.Math.Vector2(Math.round(tree.x + dx * distance), Math.round(tree.y + dy * distance + lift))
      if (car.quickCheck(target)) {
        session.carPosition = target
        session.carDirection = tree.directionTo(target, tree)
        return
      }
    }
  }

  loadSession () {
    const session = this.game.mulle.lastSession
    const car = this.driveCar
    car.setCoordinate(session.carPosition)
    car.setDirection(session.carDirection)
    car.keySteer = session.keySteer
    if (session.carMaxFuel === car.fuelMax) {
      car.fuelCurrent = session.carFuel
      car.electricCurrent = session.carElectric
      if ((car.fuelMax && !car.fuelCurrent) || (car.electricMax && !car.electricCurrent)) car.updateEngine()
    }
    this.startCar(session.mapCoordinate)
    if (session.mapObject) {
      this.mapObjects.each(o => {
        if (o.id !== session.mapObject) return
        o.enteredInner = o.enteredOuter = true
        // The radius test at creation ran before the altitude of the car was known
        o.readyToGo = false
      })
    }
  }

  // Dir.startCar: build the map, then take altitude and tilt from the ground under the placed car
  startCar (map) {
    this.changeMap(map, true)
    const car = this.driveCar
    if (car.quickCheck(car)) car.checkTerrain()
    car.updateImage()
  }

  removeSession () {
    this.game.mulle.lastSession = null
  }

  loadWorld (name, rDests) {
    this.activeWorld = new MulleWorld(this.game, name)
    this.activeWorld.fromJSON(this.game.mulle.WorldsDB[name])
    if (rDests) {
      this.activeWorld.rDests = rDests
    } else {
      this.activeWorld.calcRandomDestinations()
      this.activeWorld.randomizeDestinations()
    }
  }

  changeMap (pos, absolute = false) {
    const x = absolute ? pos.x : this.mapCoordinate.x + pos.x
    const y = absolute ? pos.y : this.mapCoordinate.y + pos.y
    const map = this.activeWorld.getMap(x, y)
    this.mapCoordinate = { x, y }
    this.mapId = map.MapId
    this.mapSprite.setDirectorMember('CDDATA.CXT', map.MapImage)
    this.topography.draw(map.Topology)

    const group = this.mapObjects
    for (let i = group.list.length - 1; i >= 0; i--) {
      const object = group.list[i]
      if (object instanceof MulleMapObject) group.remove(object, true)
    }

    // Test all edge corrections against the original crossing point.
    let correction
    const car = this.driveCar
    for (const [id, point, options] of map.objects || []) {
      const def = this.game.mulle.ObjectsDB[id]
      if (def.type === '#Correct') {
        const radius = options && typeof options.InnerRadius === 'number' ? options.InnerRadius : 80
        if (car.showPosition().distance(point) < radius) correction = point
        continue
      }
      const destination = this.activeWorld.rDests[id]
      if (def.type === '#rdest' && !(destination && this.mapCoordinate.x === destination.x && this.mapCoordinate.y === destination.y)) continue

      const object = new MulleMapObject(this, id, point, options, car)
      if (!object.enabled) {
        object.destroy()
        continue
      }
      if (def.SpriteInfo.Over || car.parentContainer !== group) object.addTo(group)
      else object.addTo(group, group.getIndex(car))
    }
    if (correction) {
      car.setCoordinate(correction)
      if (car.quickCheck(car)) car.checkTerrain()
      car.y += 3 * car.altitude
      car.previousPosition.set(car.x, car.y)
    }
  }

  checkObjects () {
    const tile = this.mapCoordinate
    for (const object of this.mapObjects.list) {
      if (!(object instanceof MulleMapObject)) continue
      object.step(this.driveCar)
      if (tile !== this.mapCoordinate || !this.driveCar.enabled) break
    }
  }

  create () {
    super.create()

    this.topography = null
    this.mapSprite = null
    this.mapObjects = null
    this.driveCar = null
    this.mapId = null

    this.activeWorld = null
    this.lastFuelAmount = -1
    this.refillElapsed = null

    this.game.mulle.addAudio('driving')

    // hit map of the current map's topography
    this.topography = new TopographyMap(this.game)

    // map sprite
    this.mapSprite = new MulleSprite(this, 320, 202)
    this.add.existing(this.mapSprite)

    // map objects and the car
    this.mapObjects = this.add.container(0, 0)

    const session = this.game.mulle.lastSession
    this.loadWorld((session && session.worldName) || 'Da Hood', session && session.rDests)

    const resuming = !!this.game.mulle.lastSession
    this.driveCar = new MulleDriveCar(this)
    this.driveCar.topology = this.topography
    this.add.existing(this.driveCar)
    this.mapObjects.add(this.driveCar)
    if (resuming) {
      this.loadSession()
      this.removeSession()
    } else {
      this.mapCoordinate = { x: this.activeWorld.StartMap.x, y: this.activeWorld.StartMap.y }

      this.driveCar.setCoordinate(this.activeWorld.StartCoordinate)
      this.driveCar.setDirection(this.activeWorld.StartDirection)

      // The show-off plays over an empty stage; the first map is built when it ends
      if (this.game.mulle.user.NrOfBuiltCars >= 4) this.startCar(this.mapCoordinate)
    }

    this.spriteDashboard = new MulleSprite(this, 320, 440)
    this.spriteDashboard.loadDirectorTexture('01b003v0')
    this.add.existing(this.spriteDashboard)

    this.spriteFuelNeedle = new MulleSprite(this, 491, 447)
    this.spriteFuelNeedle.loadDirectorTexture('01a001v0')
    this.add.existing(this.spriteFuelNeedle)

    this.spriteSpeedometer = new MulleSprite(this, 99, 446)
    this.spriteSpeedometer.loadDirectorTexture('01a003v0')
    this.add.existing(this.spriteSpeedometer)

    // The needle only shows between x 88 and 388
    const spdMask = this.make.graphics({}, false)
    spdMask.fillStyle(0xffffff)
    spdMask.fillRect(88, 0, 300, 480)
    this.spriteSpeedometer.enableFilters()
    this.spriteSpeedometer.filters.external.addMask(spdMask)
    this.spriteSpeedometer.once('destroy', () => spdMask.destroy())

    this.directionCursor = new MulleSprite(this, 0, 0)
    this.directionCursor.visible = false
    // Above the dashboard and the toolbox
    this.directionCursor.setDepth(500)
    this.add.existing(this.directionCursor)
    this.keys = this.input.keyboard.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', shift: 'SHIFT', ctrl: 'CTRL',
      w: 'W', a: 'A', s: 'S', d: 'D'
    })
    this.keys.s.on('up', this.toggleSound, this)
    this.waitRelease = false
    this.lastAccelInput = 0
    this.keySteerBeforeMouse = null
    this.quitting = false
    this.tutorial = null
    if (!resuming && this.game.mulle.user.NrOfBuiltCars < 4) this.startTutorial()

    // toolbox, manual
    this.toolbox = new MulleToolbox(this, 659, 439)
    this.add.existing(this.toolbox)

    // debug overlay (game.mulle.debug): object radii and ids
    this.debugGraphics = this.add.graphics().setDepth(1000)
    this.debugLabels = []

    this.toolbox.showToolbox = () => {
      if (this.tutorial || !this.driveCar.enabled) return false

      // The click on the toolbox has switched to mouse steering; the dialog restores the mode from before it
      if (this.keySteerBeforeMouse !== null) this.driveCar.keySteer = this.keySteerBeforeMouse
      this.keySteerBeforeMouse = null

      this.popupMenu = new MulleSprite(this, 320, 200)
      this.popupMenu.loadDirectorTexture('19b001v0')
      this.add.existing(this.popupMenu)
      var rectList = {
        Steering: [116, 114, 197, 244],
        Home: [216, 116, 281, 249],
        Diploma: [316, 127, 368, 264],
        quit: [390, 125, 460, 266],
        Cancel: [470, 255, 528, 365]
      }

      var soundList = {
        Home: '09d006v0',
        Cancel: '09d004v0',
        Steering: '09d005v0',
        quit: '09d003v0',
        Diploma: '09d002v0'
      }

      var currentAudio
      var hoverTimer = null

      // Covers the keyboard-steering picture of the dialog while mouse steering is selected
      const steeringIndicator = new MulleSprite(this, 320, 200)
      steeringIndicator.setDirectorMember('05.DXR', 54)
      this.add.existing(steeringIndicator)
      steeringIndicator.visible = !this.driveCar.keySteer
      this.steeringIndicator = steeringIndicator
      var funcList = {
        Steering: () => {
          this.driveCar.keySteer = !this.driveCar.keySteer
          steeringIndicator.visible = !this.driveCar.keySteer
        },
        Home: () => {
          this.removeSession()
          this.game.mulle.activeCutscene = '00b008v0'
          this.game.mulle.goto('garage')
        },
        Cancel: () => {
          this.toolbox.toggleToolbox()
        },
        quit: () => {
          this.quitting = true
          this.game.mulle.goto('farewell')
        },
        Diploma: () => {
          this.saveSession()
          this.game.mulle.activeCutscene = '00b022v0'
          this.game.mulle.goto('diploma', this.scene.key)
        }
      }

      this.popupMenuButtons = this.add.container(0, 0)

      for (let n in rectList) {
        let r = rectList[n]

        const b = this.add.zone(r[0], r[1] - 40, r[2] - r[0], r[3] - r[1]).setOrigin(0).setInteractive()

        const leave = () => {
          if (hoverTimer) hoverTimer.remove(false)
          hoverTimer = null
          if (currentAudio) currentAudio.stop()
          currentAudio = null
          this.game.mulle.cursor.current = null
        }

        // The voice starts 10 frames after entering the rect
        b.on('pointerover', () => {
          leave()
          this.game.mulle.cursor.current = 'Click'
          hoverTimer = this.time.delayedCall(10 * 1000 / 12, () => {
            hoverTimer = null
            currentAudio = this.game.mulle.playAudio(soundList[n])
          })
        })

        b.on('pointerout', leave)

        b.on('pointerdown', () => {
          leave()
          this.game.mulle.playAudio('SndMouseClick', null, false)
          funcList[n]()
        })
        b.once('destroy', leave)

        this.popupMenuButtons.add(b)
      }

      this.driveCar.enabled = false
      this.driveCar.stopAudio()

      return true
    }

    this.toolbox.hideToolbox = () => {
      this.steeringIndicator.destroy()
      this.waitRelease = true
      this.game.mulle.cursor.current = null

      this.popupMenu.destroy()

      this.popupMenuButtons.destroy()

      this.driveCar.enabled = true

      this.driveCar.setEngineSound()

      return true
    }

  }

  startTutorial () {
    this.game.mulle.addAudio('tutorial')
    const group = this.add.container(0, 0)
    const put = sprite => {
      this.add.existing(sprite)
      group.add(sprite)
      return sprite
    }
    const plate = put(new MulleSprite(this, 320, 220))
    plate.setDirectorMember('05.DXR', 57)
    // Left, right, gas and reverse: the arrow keys of the picture, or what a gamepad has for them
    const pad = this.game.mulle.input?.device === 'pad'
    const keys = [[260, 240, 211, 'left'], [380, 240, 215, 'right'], [320, 190, 209, 'rt'], [320, 240, 213, 'lt']].map(([x, y, member, button]) => {
      if (pad) {
        // the pictures are white: a dark disc behind them, which lights up
        const disc = put(this.add.circle(x, y, 25, 0x1a2140))
        put(this.add.image(x, y, `pad-${this.game.mulle.input.padFamily}-${button}`)).setDisplaySize(46, 46)
        return on => disc.setFillStyle(on ? 0xe08a00 : 0x1a2140)
      }
      const key = put(new MulleSprite(this, x, y))
      key.setDirectorMember('05.DXR', member)
      return on => key.setDirectorMember('05.DXR', member + Number(on))
    })
    const demo = put(new MulleSprite(this, 290, 280))
    demo.setDirectorMember('05.DXR', 113)
    this.tutorial = {
      group,
      keys,
      demo,
      frame: 0,
      speed: 0,
      heading: 400,
      queue: Array.from({ length: 8 }, () => ({ forward: false, reverse: false, left: false, right: false, halt: false }))
    }
    this.mapSprite.visible = false
    this.mapObjects.visible = false
    this.driveCar.visible = false
    this.input.once('pointerdown', this.endTutorial, this)
    this.dismissTutorial = () => this.endTutorial()
    window.addEventListener('keydown', this.dismissTutorial)
  }

  stepTutorial () {
    // The tutorial ends on a click or key; the drive buttons and the gamepad end it too
    const drive = readDrive()
    if (drive.turn || drive.throttle) return this.endTutorial()

    const t = this.tutorial
    const f = ++t.frame
    const forward = (f >= 4 && f < 9) || (f >= 57 && f < 62)
    const reverse = (f >= 14 && f < 20) || (f >= 31 && f < 47)
    const right = f >= 74 && f < 80
    const left = f >= 93 && f < 99
    const action = left ? 0 : right ? 1 : forward ? 2 : reverse ? 3 : -1
    if (action !== t.action) {
      if (action >= 0) this.game.mulle.playAudio('P38ef005')
      t.action = action
    }
    // Key highlight and demo physics trail the sound by eight frames.
    // The stop command is delayed with them, so the car is still when it turns.
    t.queue.push({ forward, reverse, left, right, halt: f === 63 })
    const head = t.queue.shift()
    const active = head.left ? 0 : head.right ? 1 : head.forward ? 2 : head.reverse ? 3 : -1
    if (active !== t.active) {
      t.keys.forEach((highlight, index) => highlight(active === index))
      t.active = active
    }
    const acc = Number(head.forward) - Number(head.reverse)
    if (t.stop) t.stop--
    if (acc && !t.stop) {
      const braking = t.speed * acc < 0
      if (braking && Math.abs(t.speed) <= 0.9) {
        t.stop = 5
        t.speed = 0
      } else t.speed = Math.max(-1.5, Math.min(6, t.speed + acc * (braking ? 0.9 : 0.8)))
    }
    if (head.halt) t.speed = 0
    t.demo.x += t.speed
    if (head.left || head.right) {
      t.heading += head.right ? 70 : -70
      t.demo.setDirectorMember('05.DXR', 109 + Math.floor(t.heading / 100))
    }
    if (f === 108) t.frame = 0

    const car = this.driveCar
    if (car.soundOn) {
      const sounds = car.engineSounds[(car.props.enginetype || 3) - 1]
      const percent = 100 * Math.trunc(Math.abs(t.speed)) / 6
      const id = sounds[percent >= 70 ? 6 : percent >= 40 ? 5 : percent >= 20 ? 4 : percent >= 10 ? 3 : 2]
      if (car.lastSound !== id) {
        car.stopAudio()
        car.lastSound = id
        car.engineAudio = this.game.mulle.playAudio(id)
      }
    }
  }

  endTutorial () {
    this.input.off('pointerdown', this.endTutorial, this)
    window.removeEventListener('keydown', this.dismissTutorial)
    this.tutorial.group.destroy()
    this.tutorial = null
    this.waitRelease = true
    const car = this.driveCar
    car.stopAudio()
    car.lastSound = null
    this.mapSprite.visible = true
    this.mapObjects.visible = true
    car.visible = true
    if (!this.mapId) this.startCar(this.mapCoordinate)
  }

  startRefill () {
    this.refillElapsed = 0
    this.refillFrom = Math.max(0, this.lastFuelAmount)
  }

  toggleSound () {
    // Tap S for the original sound shortcut; holding it brakes in WASD mode.
    if (!this.driveCar.enabled || this.keys.s.duration >= 150) return
    this.driveCar.soundOn = !this.driveCar.soundOn
    this.driveCar.setEngineSound()
  }

  // A dialog stops the car: then the touch buttons go and the gamepad shows its cursor
  get driving () {
    return !!this.driveCar && this.driveCar.enabled
  }

  padToolbox () {
    if (this.toolbox.isShowing || this.driving) this.toolbox.toggleToolbox()
  }

  padBack () {
    if (this.toolbox.isShowing) this.toolbox.toggleToolbox()
  }

  readControls () {
    const car = this.driveCar
    const k = this.keys
    const p = this.input.activePointer
    const rightButton = p.rightButtonDown()
    const pw = pointerWorld(this)
    if (!p.isDown && !rightButton) this.waitRelease = false
    const mouse = !this.waitRelease && (p.isDown || rightButton)
    if (!mouse) this.keySteerBeforeMouse = null
    else if (this.keySteerBeforeMouse === null) this.keySteerBeforeMouse = car.keySteer
    // Touch buttons and gamepad drive like the keys
    const drive = readDrive()
    const forward = k.up.isDown || k.shift.isDown || k.w.isDown || drive.throttle > 0
    const reverse = k.down.isDown || k.ctrl.isDown || (k.s.isDown && k.s.getDuration() >= 150) || drive.throttle < 0
    const left = k.left.isDown || k.a.isDown || drive.turn < 0
    const right = k.right.isDown || k.d.isDown || drive.turn > 0
    if (forward || reverse || left || right) car.keySteer = true
    else if (mouse) car.keySteer = false
    const input = car.keySteer ? Number(forward) - Number(reverse) : mouse ? (rightButton ? -1 : 1) : 0
    // Throttle is edge-triggered: a held input does not re-accelerate after a stop
    if (input !== this.lastAccelInput) car.changeSpeed(input)
    this.lastAccelInput = input
    if (car.keySteer) {
      car.Steering = Number(right) - Number(left)
    } else {
      const angle = Math.atan2(pw.x - car.x, car.y - car.altitude * 3 - pw.y)
      car.cursorDirection = (Math.round(angle * 8 / Math.PI) + 16) % 16 || 16
      const diff = car.cursorDirection - car.direction
      const previous = car.history[car.history.length - 2]
      car.Steering = previous && (previous.hit === 'stop' || previous.hit === 'turn')
        ? 0 : Math.sign(diff) * (Math.abs(diff) >= 8 ? -1 : 1)
    }
  }

  freeze () {
    const car = this.driveCar
    car.enabled = false
    car.setSpeed(0)
    car.stopAudio()
    this.toolbox.disableInteractive()
  }

  update (time, delta) {
    const car = this.driveCar
    const volume = car.props.fuelvolume + car.electricMax
    let percent = volume ? Math.floor(100 * (car.fuelCurrent + car.electricCurrent) / volume) : 0
    if (percent === 100) percent = 99
    let frame = Math.min(15, Math.floor(percent * 13 / 100))
    if (this.refillElapsed !== null) {
      // The needle holds while the dialog pauses the drive
      if (car.enabled) this.refillElapsed += delta
      const elapsed = this.refillElapsed * 12 / 1000
      const filling = this.refillFrom + Math.floor(Math.max(0, elapsed - 20) / 2)
      if (filling > (car.fuelMax > car.props.fuelvolume ? 16 : 13)) this.refillElapsed = null
      else frame = Math.min(15, filling)
    }
    if (frame !== this.lastFuelAmount) {
      this.spriteFuelNeedle.setDirectorMember('05.DXR', 27 + frame)
      this.lastFuelAmount = frame
    }
    this.spriteSpeedometer.x = 100 + 300 * Math.abs(car.speed) / 14
    const pw = pointerWorld(this)
    const visible = !this.tutorial && car.enabled && car.userSteer && !car.keySteer
    if (this.directionCursor.visible !== visible) {
      this.directionCursor.visible = visible
      this.game.canvas.style.cursor = visible ? 'none' : ''
    }
    if (visible) {
      this.directionCursor.setPosition(pw.x, pw.y)
      const member = 159 + 2 * (car.cursorDirection || car.direction)
      if (this.directionCursor.member !== member) {
        this.directionCursor.setDirectorMember('05.DXR', member)
        this.directionCursor.member = member
      }
    }
    this.updateDebugOverlay()
  }

  // Radii and ids of the map objects, redrawn every frame while game.mulle.debug is on
  updateDebugOverlay () {
    const g = this.debugGraphics
    g.clear()
    let used = 0
    if (this.game.mulle.debug) {
      const label = (text, x, y) => {
        let t = this.debugLabels[used]
        if (!t) {
          t = this.add.text(0, 0, '', { font: '14px Courier', color: '#ffffff', resolution: R }).setOrigin(0, 1).setDepth(1001)
          this.debugLabels.push(t)
        }
        used++
        t.setText(text).setPosition(x, y).setVisible(true)
      }
      this.mapObjects.each(v => {
        if (!v.def || !v.outer) return

        g.fillStyle(0x9b0000, 0.6)
        g.fillCircleShape(v.outer)
        g.fillStyle(0xffff00, 0.6)
        g.fillCircleShape(v.inner)
        label('#' + v.id, v.x, v.y)
        label('D ' + v.def.DirResource, v.x, v.y + 16)
      })
    }
    for (let i = used; i < this.debugLabels.length; i++) this.debugLabels[i].setVisible(false)
  }

  shutdown () {
    if (this.tutorial) this.endTutorial()
    this.game.canvas.style.cursor = ''
    const car = this.driveCar
    if (car) {
      if (!this.quitting && car.lastEngineSounds) this.game.mulle.playAudio(car.lastEngineSounds[1])
      car.destroy()
    }

    if (this.cutscene) {
      this.cutscene.destroy()
      this.cutscene = null
    }

  }
}

export default WorldState
