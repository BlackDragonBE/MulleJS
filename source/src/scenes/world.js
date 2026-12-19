/**
 * World scene
 * @module WorldState
 */

import MulleState from './base'

import MulleSprite from '../objects/sprite'
import MulleDriveCar from '../objects/drivecar'
import MulleToolbox from '../objects/toolbox'

import MulleMapObject from '../objects/mapobject'

import MulleBuildCar from '../objects/buildcar'
import MulleMPCar from '../objects/mpcar'

import MulleWorld from '../struct/world'

/**
 * World scene, extension of phaser state
 * @extends Phaser.State
 */
class WorldState extends MulleState {
  preload () {
    super.preload()

    this.game.load.pack('driving', 'assets/driving.json', null, this)
    this.game.load.pack('tutorial', 'assets/tutorial.json', null, this)

    this.game.load.pack('map', 'assets/map.json', null, this)

    this.game.load.atlas('topography', 'assets/topography/topography.png', 'assets/topography/topography.json', Phaser.Loader.TEXTURE_ATLAS_JSON_HASH)
  }

  saveSession (obj) {
    console.log('save session')

    this.game.mulle.lastSession = {
      mapCoordinate: this.mapCoordinate.clone(),
      worldName: this.activeWorld.WorldId,
      rDests: this.activeWorld.rDests,
      keySteer: this.driveCar.keySteer,
      carElectric: this.driveCar.electricCurrent,
      carPosition: this.driveCar.position.clone(),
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
      const target = new Phaser.Point(Math.round(tree.x + dx * distance), Math.round(tree.y + dy * distance + lift))
      if (car.quickCheck(target)) {
        session.carPosition = target
        session.carDirection = tree.directionTo(target, tree.position)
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
    this.changeMap(session.mapCoordinate, true)
    if (session.mapObject) {
      this.mapObjects.forEach(o => {
        if (o.id === session.mapObject) o.enteredInner = o.enteredOuter = true
      })
    }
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
    this.mapCoordinate = new Phaser.Point(x, y)
    this.mapId = map.MapId
    this.mapSprite.setDirectorMember('CDDATA.CXT', map.MapImage)

    if (!this.topSprite) {
      this.topSprite = this.game.add.sprite(-320, -240, 'topography', map.Topology)
      this.topSprite.smoothed = false
    } else {
      this.topSprite.frameName = map.Topology
    }
    this.topBitmap.draw(this.topSprite, 0, 0)
    this.topBitmap.update()

    const group = this.mapObjects
    for (let i = group.children.length - 1; i >= 0; i--) {
      const object = group.children[i]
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
      if (def.type === '#rdest' && !this.mapCoordinate.equals(this.activeWorld.rDests[id])) continue

      const object = new MulleMapObject(this.game, id, point, options, car)
      if (!object.enabled) {
        object.destroy()
        continue
      }
      if (def.SpriteInfo.Over || car.parent !== group) group.add(object)
      else group.addAt(object, group.getChildIndex(car))
    }
    if (correction) {
      car.setCoordinate(correction)
      if (car.quickCheck(car.position)) car.checkTerrain()
      car.y += 3 * car.altitude
      car.previousPosition.copyFrom(car.position)
    }
    this.game.mulle.net.send({ map: this.mapId })
  }

  checkObjects () {
    const tile = this.mapCoordinate
    for (const object of this.mapObjects.children) {
      if (!(object instanceof MulleMapObject)) continue
      object.step(this.driveCar)
      if (tile !== this.mapCoordinate || !this.driveCar.enabled) break
    }
  }

  create () {
    super.create()

    this.topBitmap = null
    this.topSprite = null
    this.mapSprite = null
    this.mapObjects = null
    this.driveCar = null

    this.activeWorld = null

    this.game.mulle.addAudio('driving')

    this.game.physics.startSystem(Phaser.Physics.ARCADE)

    // hit bitmap
    this.topBitmap = this.game.make.bitmapData(316, 198)

    // map sprite
    this.mapSprite = new MulleSprite(this.game, 320, 202)
    this.mapSprite.inputEnabled = true
    this.mapSprite.hoverPoint = new Phaser.Point(0, 0)
    this.game.add.existing(this.mapSprite)

    // map objects
    this.mapObjects = this.game.add.group()

    const session = this.game.mulle.lastSession
    this.loadWorld((session && session.worldName) || 'Da Hood', session && session.rDests)

    const resuming = !!this.game.mulle.lastSession
    if (resuming) {
      this.driveCar = new MulleDriveCar(this.game)
      this.driveCar.topology = this.topBitmap
      this.driveCar.state = this

      this.mapObjects.add(this.driveCar)
      this.loadSession()
      this.removeSession()
    } else {
      this.mapCoordinate = this.activeWorld.StartMap.clone()

      // car
      this.driveCar = new MulleDriveCar(this.game)
      this.driveCar.setCoordinate(this.activeWorld.StartCoordinate)
      this.driveCar.setDirection(this.activeWorld.StartDirection)
      this.driveCar.topology = this.topBitmap
      this.driveCar.state = this
      // this.game.add.existing( this.driveCar );
      this.mapObjects.add(this.driveCar)

      // The show-off plays over an empty stage; the first map is built when it ends
      if (this.game.mulle.user.NrOfBuiltCars >= 4) this.changeMap(this.mapCoordinate, true)
    }

    this.spriteDashboard = new MulleSprite(this.game, 320, 440)
    this.spriteDashboard.loadDirectorTexture('01b003v0')
    this.game.add.existing(this.spriteDashboard)

    this.spriteFuelNeedle = new MulleSprite(this.game, 491, 447)
    this.spriteFuelNeedle.loadDirectorTexture('01a001v0')
    this.game.add.existing(this.spriteFuelNeedle)

    // console.log('fuel needle animations', this.spriteFuelNeedle.animations);

    this.spriteSpeedometer = new MulleSprite(this.game, 99, 446)
    this.spriteSpeedometer.loadDirectorTexture('01a003v0')
    this.game.add.existing(this.spriteSpeedometer)

    var spdMask = this.game.add.graphics(0, 0)
    spdMask.beginFill(0xffffff)
    spdMask.drawRect(88, 0, 300, 480)

    this.spriteSpeedometer.mask = spdMask
    this.lastFuelAmount = -1
    this.refillTime = null
    this.directionCursor = new MulleSprite(this.game, 0, 0)
    this.directionCursor.visible = false
    this.game.add.existing(this.directionCursor)
    this.previousContextMenu = this.game.canvas.oncontextmenu
    this.game.canvas.oncontextmenu = e => e.preventDefault()
    const keyboard = this.game.input.keyboard
    this.keys = keyboard.addKeys({
      up: 38, down: 40, left: 37, right: 39, shift: 16, ctrl: 17,
      w: 87, a: 65, s: 83, d: 68
    })
    this.keys.s.onUp.add(this.toggleSound, this)
    this.waitRelease = false
    this.lastAccelInput = 0
    this.quitting = false
    this.tutorial = null
    if (!resuming && this.game.mulle.user.NrOfBuiltCars < 4) this.startTutorial()

    // toolbox, manual
    this.toolbox = new MulleToolbox(this.game, 659, 439)
    this.game.add.existing(this.toolbox)

    this.toolbox.showToolbox = () => {
      if (this.tutorial || !this.driveCar.enabled || !this.driveCar.userSteer) return false

      this.popupMenu = new MulleSprite(this.game, 320, 200)
      this.popupMenu.loadDirectorTexture('19b001v0')
      this.game.add.existing(this.popupMenu)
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

      const steeringIndicator = this.game.add.graphics(156, 142)
      steeringIndicator.lineStyle(3, 0x392c1b)
      steeringIndicator.beginFill(0xfaf5d9)
      steeringIndicator.drawRoundedRect(-15, -22, 30, 44, 13)
      steeringIndicator.endFill()
      steeringIndicator.moveTo(-14, -5)
      steeringIndicator.lineTo(14, -5)
      steeringIndicator.moveTo(0, -22)
      steeringIndicator.lineTo(0, -5)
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
          this.game.state.start('garage')
        },
        Cancel: () => {
          this.toolbox.toggleToolbox()
        },
        quit: () => {
          this.quitting = true
          this.game.state.start('farewell')
        },
        Diploma: () => {
          this.saveSession()
          this.game.mulle.activeCutscene = '00b022v0'
          this.game.state.start('diploma', true, false, this.key)
        }
      }

      this.popupMenuButtons = this.game.add.group()

      for (let n in rectList) {
        let r = rectList[n]

        let b = new Phaser.Button(this.game, r[0], r[1] - 40)
        b.width = r[2] - r[0]
        b.height = r[3] - r[1]

        const leave = () => {
          if (hoverTimer) this.game.time.events.remove(hoverTimer)
          hoverTimer = null
          if (currentAudio) currentAudio.stop()
          currentAudio = null
          this.game.mulle.cursor.current = null
        }

        // The voice starts 10 frames after entering the rect
        b.onInputOver.add(() => {
          leave()
          this.game.mulle.cursor.current = 'Click'
          hoverTimer = this.game.time.events.add(10 * 1000 / 12, () => {
            hoverTimer = null
            currentAudio = this.game.mulle.playAudio(soundList[n])
          })
        })

        b.onInputOut.add(leave)

        b.onInputDown.add(() => {
          leave()
          funcList[n]()
        })
        b.events.onDestroy.add(leave)

        this.popupMenuButtons.addChild(b)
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

    // networking
    if (this.game.mulle.net.connected) {
      this.networkTicks = 4

      this.networkListener = this.networkUpdate.bind(this)

      this.game.mulle.net.socket.addEventListener('message', this.networkListener)

      this.netLoop = this.game.time.events.loop(Phaser.Timer.SECOND / this.networkTicks, this.networkSend, this)
      this.clients = {}
      this.clientCars = this.game.add.group()

      this.chatInput = document.createElement('input')
      this.chatInput.style.position = 'absolute'
      this.chatInput.style.bottom = '18%'
      this.chatInput.style.left = '1%'
      this.chatInput.className = 'chatInput'
      this.chatInput.maxLength = 140

      this.chatInput.addEventListener('keyup', (e) => {
        if (e.keyCode === 13) {
          this.game.mulle.net.send({
            msg: this.chatInput.value
          })

          this.chatInput.value = ''
        }
      })

      document.getElementById('player').appendChild(this.chatInput)

      this.chatLog = []

      this.chatHistory = new Phaser.Text(this.game, 0, 0, '', {

        font: '11px arial',
        fill: '#ffffff',
        // backgroundColor: 'rgba(0,0,0,.5)',

        stroke: '#000000',
        strokeThickness: 2,

        boundsAlignH: 'left',
        boundsAlignV: 'bottom'

      })

      this.chatHistory.lineSpacing = -5

      this.chatHistory.setTextBounds(5, 290, 300, 80)
      // this.chatHistory.textBounds = new Phaser.Rectangle( 0, 0, 300, 100 );

      this.game.add.existing(this.chatHistory)
    }

    // cheats
    if (this.game.mulle.cheats) {
      for (let y = 0; y < this.activeWorld.map.length; y++) {
        let row = document.createElement('div')

        for (let x = 0; x < this.activeWorld.map[y].length; x++) {
          let m = this.activeWorld.map[y][x]

          let b = document.createElement('button')
          b.innerHTML = m.MapId
          b.className = 'button'

          b.addEventListener('click', (e) => {
            this.changeMap(new Phaser.Point(x + 1, y + 1), true)
          })

          row.appendChild(b)
        }

        document.getElementById('cheats').appendChild(row)
      }
    }
  }

  networkRefresh () {
    this.clientCars.killAll(true)

    // console.log('network refresh', this.clients);

    for (var id in this.clients) {
      var p = new MulleMPCar(this.game)

      p.position.set(this.clients[id].x, this.clients[id].y)

      p.updateImage()

      if (this.clients[id].n) {
        p.nametag.text = this.clients[id].n
      }

      p.inputEnabled = true
      p.input.useHandCursor = true
      p.events.onInputDown.add(() => {
        this.driveCar.enabled = false

        var showcar = new MulleBuildCar(this.game, 320, 240, this.clients[id].p, true, false)
        this.game.add.existing(showcar)

        // showcar.events.onInputDown.add( () => {

        setTimeout(() => {
          this.driveCar.enabled = true
          showcar.destroy()
        }, 3000)

        // });
      })

      this.clientCars.addChild(p)

      this.clients[id].car = p

      // console.log('add car', id);
    }
  }

  networkUpdate (event) {
    var msg = JSON.parse(event.data)

    // console.log('world network', msg.data);

    console.debug('network receive', msg)

    if (msg.c) {
      // console.log('client list updated');

      this.clients = msg.c

      this.networkRefresh()
    }

    // if( msg.join ) this.clients[ msg.join ] = {};

    if (msg.leave) {
      // console.log('leave', msg.leave);

      delete this.clients[ msg.leave ]

      this.networkRefresh()
    }

    if (msg.x && msg.y) {
      if (!this.clients[ msg.i ]) {
        console.error('invalid client', msg.i)
        return
      }

      this.clients[ msg.i ].x = msg.x
      this.clients[ msg.i ].y = msg.y
      this.clients[ msg.i ].d = msg.d

      // this.clients[ msg.i ].car.position.set( msg.x, msg.y );

      game.add.tween(this.clients[ msg.i ].car).to({
        x: msg.x,
        y: msg.y
        // direction: msg.d,
      }, Phaser.Timer.SECOND / this.networkTicks, Phaser.Easing.Linear.None, true)

      this.clients[ msg.i ].car.direction = msg.d

      this.clients[ msg.i ].car.updateImage()
    }

    if (msg.msg) {
      var t = ''

      this.chatLog.push(msg)

      this.chatLog.forEach((m) => {
        t += m.p + ': ' + m.msg + '\n'
      })

      if (this.chatLog.length > 5) this.chatLog.splice(0, 1)

      this.chatHistory.text = t.trim('\n')
    }
  }

  networkSend () {
    if (this.game.mulle.net.socket) {
      if (Object.keys(this.clients).length === 0) return

      if (
        this.lastX === Math.round(this.driveCar.position.x) &&
        this.lastY === Math.round(this.driveCar.position.y) &&
        this.lastD === this.driveCar.direction
      ) {
        return
      }

      this.game.mulle.net.send({
        x: Math.round(this.driveCar.position.x),
        y: Math.round(this.driveCar.position.y),
        d: this.driveCar.direction
      })

      this.lastX = Math.round(this.driveCar.position.x)
      this.lastY = Math.round(this.driveCar.position.y)
      this.lastD = this.driveCar.direction
    }
  }

  startTutorial () {
    this.game.mulle.addAudio('tutorial')
    const group = this.game.add.group()
    const plate = new MulleSprite(this.game, 320, 220)
    plate.setDirectorMember('05.DXR', 57)
    group.add(plate)
    const keys = [[260, 240, 211], [380, 240, 215], [320, 190, 209], [320, 240, 213]].map(([x, y, member]) => {
      const key = new MulleSprite(this.game, x, y)
      key.baseMember = member
      key.setDirectorMember('05.DXR', member)
      group.add(key)
      return key
    })
    const demo = new MulleSprite(this.game, 290, 280)
    group.add(demo)
    demo.setDirectorMember('05.DXR', 113)
    this.tutorial = {
      group,
      keys,
      demo,
      frame: 0,
      speed: 0,
      heading: 400,
      queue: Array.from({ length: 9 }, () => ({ forward: false, reverse: false, left: false, right: false }))
    }
    this.mapSprite.visible = false
    this.mapObjects.visible = false
    this.driveCar.visible = false
    this.game.input.onDown.addOnce(this.endTutorial, this)
    this.dismissTutorial = () => this.endTutorial()
    window.addEventListener('keydown', this.dismissTutorial)
  }

  stepTutorial () {
    const t = this.tutorial
    const f = ++t.frame
    const forward = (f >= 4 && f < 9) || (f >= 58 && f < 63)
    const reverse = (f >= 14 && f < 20) || (f >= 31 && f < 47)
    const right = f >= 75 && f < 81
    const left = f >= 94 && f < 100
    const action = left ? 0 : right ? 1 : forward ? 2 : reverse ? 3 : -1
    if (action !== t.action) {
      if (action >= 0) this.game.mulle.playAudio('P38ef005')
      t.action = action
    }
    // Key highlight and demo physics trail the sound by nine frames
    t.queue.push({ forward, reverse, left, right })
    const head = t.queue.shift()
    const active = head.left ? 0 : head.right ? 1 : head.forward ? 2 : head.reverse ? 3 : -1
    if (active !== t.active) {
      t.keys.forEach((key, index) => key.setDirectorMember('05.DXR', key.baseMember + Number(active === index)))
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
    if (f === 64) t.speed = 0
    t.demo.x += t.speed
    if (head.left || head.right) {
      t.heading += head.right ? 70 : -70
      t.demo.setDirectorMember('05.DXR', 109 + Math.floor(t.heading / 100))
    }
    if (f === 111) t.frame = 0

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
    this.game.input.onDown.remove(this.endTutorial, this)
    window.removeEventListener('keydown', this.dismissTutorial)
    this.tutorial.group.destroy(true)
    this.tutorial = null
    this.waitRelease = true
    const car = this.driveCar
    car.stopAudio()
    car.lastSound = null
    this.mapSprite.visible = true
    this.mapObjects.visible = true
    car.visible = true
    if (!this.topSprite) this.changeMap(this.mapCoordinate, true)
  }

  startRefill () {
    this.refillTime = this.game.time.now
    this.refillFrom = Math.max(0, this.lastFuelAmount)
  }

  toggleSound (key) {
    // Tap S for the original sound shortcut; holding it brakes in WASD mode.
    if (!this.driveCar.enabled || key.timeUp - key.timeDown >= 150) return
    this.driveCar.soundOn = !this.driveCar.soundOn
    this.driveCar.setEngineSound()
  }

  readControls () {
    const car = this.driveCar
    const k = this.keys
    const p = this.game.input.activePointer
    const rightButton = p.rightButton && p.rightButton.isDown
    if (!p.isDown && !rightButton) this.waitRelease = false
    const mouse = !this.waitRelease && p.y < 400 && (p.isDown || rightButton)
    const forward = k.up.isDown || k.shift.isDown || k.w.isDown
    const reverse = k.down.isDown || k.ctrl.isDown || (k.s.isDown && k.s.duration >= 150)
    const left = k.left.isDown || k.a.isDown
    const right = k.right.isDown || k.d.isDown
    if (forward || reverse || left || right) car.keySteer = true
    else if (mouse) car.keySteer = false
    const input = car.keySteer ? Number(forward) - Number(reverse) : mouse ? (rightButton ? -1 : 1) : 0
    // Throttle is edge-triggered: a held input does not re-accelerate after a stop
    if (input !== this.lastAccelInput) car.changeSpeed(input)
    this.lastAccelInput = input
    if (car.keySteer) {
      car.Steering = Number(right) - Number(left)
    } else {
      const angle = Math.atan2(p.x - car.x, car.y - car.altitude * 3 - p.y)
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
    this.toolbox.inputEnabled = false
  }

  update () {
    const car = this.driveCar
    const volume = car.props.fuelvolume + car.electricMax
    let percent = volume ? Math.floor(100 * (car.fuelCurrent + car.electricCurrent) / volume) : 0
    if (percent === 100) percent = 99
    let frame = Math.min(15, Math.floor(percent * 13 / 100))
    if (this.refillTime !== null) {
      const elapsed = (this.game.time.now - this.refillTime) * 12 / 1000
      const filling = this.refillFrom + Math.floor(Math.max(0, elapsed - 20) / 2)
      if (filling > (car.fuelMax > car.props.fuelvolume ? 16 : 13)) this.refillTime = null
      else frame = Math.min(15, filling)
    }
    if (frame !== this.lastFuelAmount) {
      this.spriteFuelNeedle.setDirectorMember('05.DXR', 27 + frame)
      this.lastFuelAmount = frame
    }
    this.spriteSpeedometer.x = 100 + 300 * Math.abs(car.speed) / 14
    const p = this.game.input.activePointer
    const visible = !this.tutorial && car.enabled && car.userSteer && !car.keySteer && p.y < 400
    if (this.directionCursor.visible !== visible) {
      this.directionCursor.visible = visible
      this.game.canvas.style.cursor = visible ? 'none' : ''
    }
    if (visible) {
      this.directionCursor.position.copyFrom(p.position)
      const member = 159 + 2 * (car.cursorDirection || car.direction)
      if (this.directionCursor.member !== member) {
        this.directionCursor.setDirectorMember('05.DXR', member)
        this.directionCursor.member = member
      }
    }
  }

  render () {
    if (this.game.mulle.debug) {
      this.mapObjects.forEach((v) => {
        if (!v.def) return

        this.game.debug.geom(v.outer, 'rgba(155,0,0,.6)')
        this.game.debug.geom(v.inner, 'rgba(255,255,0,.6)')
        this.game.debug.text('#' + v.id, v.x, v.y)
        this.game.debug.text('D ' + v.def.DirResource, v.x, v.y + 16)
      })
    }
  }

  shutdown () {
    if (this.tutorial) this.endTutorial()
    this.keys.s.onUp.remove(this.toggleSound, this)
    this.game.canvas.oncontextmenu = this.previousContextMenu
    this.game.canvas.style.cursor = ''
    const car = this.driveCar
    if (car) {
      if (!this.quitting && car.lastEngineSounds) this.game.mulle.playAudio(car.lastEngineSounds[1])
      car.destroy()
    }
    if (this.topBitmap) this.topBitmap.destroy()

    if (this.cutscene) {
      this.cutscene.destroy()
      this.cutscene = null
    }

    // networking stuff
    if (this.game.mulle.net.connected) {
      this.game.mulle.net.socket.removeEventListener('message', this.networkListener)
      this.clientCars.destroy()
    }

    if (this.netLoop) this.game.time.events.remove(this.netLoop)
    if (this.chatInput) this.chatInput.parentNode.removeChild(this.chatInput)
    if (this.chatHistory) this.chatHistory.destroy()
  }
}

export default WorldState
