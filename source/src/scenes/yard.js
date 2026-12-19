import Phaser from 'phaser'
'use strict'

import MulleScene from './base'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
// import MulleActor from '../objects/actor'
import MulleButton from '../objects/button'
import MulleCarPart from '../objects/carpart'
import MulleActor from '../objects/actor'
import SubtitleLoader from '../objects/SubtitleLoader'
import { addMailbox } from '../util/missions'
import { installToolbox, installBuffa } from './garage'
import { addJunkPart, setPartPosition } from '../struct/junkpiles'
import { ENGINE_START } from './destination'

// Parts from the extra plugin packs (pakket1-10.cst, #Postal lists). One may arrive per yard visit.
const EXTRA_PACK_PARTS = [5, 300, 302, 301, 281, 69, 291, 282, 279, 280, 289, 184]
const EXTRA_PACK_CHANCE = 0.25

class YardState extends MulleScene {
  preload () {
    super.preload()

    // game.load.pack('04.DXR', 'assets/04.DXR/pack.json', null, this);

    this.game.load.pack('yard', 'assets/yard.json', null, this)
    this.game.load.pack('yardextras', 'assets/yardextras.json', null, this)
    this.subtitles = new SubtitleLoader(this.game, 'yard', ['english'])
    this.subtitles.preload()
  }

  drive () {
    const game = this.game
    const user = game.mulle.user
    const car = user.Car
    const missing = car.startSounds()
    if (missing.length) {
      if (!this.mulleActor.talkAudio) this.mulleActor.talk(game.rnd.pick(missing))
      return
    }

    const engine = ENGINE_START[car.getProperty('EngineType')]
    const noSteering = !car.getProperty('Steering')
    const noBrakes = !car.getProperty('break')
    if (noSteering || noBrakes) {
      const offroad = noSteering && (!noBrakes || game.rnd.integerInRange(1, 2) === 1)
      const block = game.add.sprite(0, 0)
      block.inputEnabled = true
      block.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
      const crash = () => {
        const background = new MulleSprite(game, 320, 240)
        background.setDirectorMember('04.DXR', offroad ? 30 : 27)
        game.add.existing(background)
        game.world.bringToTop(this.car)
        this.car.position.set(offroad ? 412 : 268, 248)
        this.car.angle = offroad ? 15 : -12
        game.mulle.playAudio('04e002v0', () => {
          this.mulleActor.talk(offroad ? '04d005v0' : '04d006v0', () => game.state.start('garage'))
        })
      }
      if (!engine || !game.mulle.playAudio(engine, crash)) crash()
      return
    }

    const last = car.enterParts
    if (last.length !== car.Parts.length || car.Parts.some((id, i) => last[i] !== id)) {
      user.NrOfBuiltCars++
      user.figgeIsComing = true
      user.missionIsComing = true
      car.enterParts = car.Parts.slice()
    }
    if (engine) game.mulle.playAudio(engine)
    game.mulle.activeCutscene = '00b008v0'
    game.mulle.lastSession = null
    game.state.start('world')
  }

  drawParts () {
    const user = this.game.mulle.user
    this.junkParts.removeAll(true)
    const store = part => {
      const entry = user.Junk.yard[part.part_id]
      if (entry) {
        entry.x = part.x
        entry.y = part.y
      }
    }
    // 04 PartsCommon.letGoOfPart / FloorPartBH: parts rest in the yard strip
    const dropHandler = part => {
      if (part.y > 445) {
        const p = setPartPosition(this.game, 'yard', part.part_id)
        part.position.set(p.x, p.y)
        store(part)
      } else if (part.y < 400 || part.x < 290) {
        part.fall(400, { maxVel: 30, driftLeftOf: 290, maxX: 580, onLand: store })
      } else {
        part.x = Math.min(part.x, 580)
        store(part)
      }
    }
    const transfer = part => {
      if (!addJunkPart(this.game, 'shopFloor', part.part_id)) {
        // the shop floor is full: the part stays where it was dropped and falls into the yard
        this.mulleActor.talk(this.game.rnd.pick(['04d016v0', '04d017v0', '04d018v0']))
        return false
      } else {
        delete user.Junk.yard[part.part_id]
        this.game.mulle.playAudio(part.sound_external)
        part.destroy()
      }
      return true
    }
    for (const id in user.Junk.yard) {
      const pos = user.Junk.yard[id]
      const part = new MulleCarPart(this.game, id, pos.x, pos.y)
      part.junkParts = this.junkParts
      part.dropHandler = dropHandler
      part.dropTargets.push([this.door_side, transfer], [this.door_garage, transfer])
      this.junkParts.addChild(part)
    }
  }

  savePositions () {
    const yard = this.game.mulle.user.Junk.yard
    this.junkParts.forEach(part => {
      yard[part.part_id].x = part.x
      yard[part.part_id].y = part.y
    })
  }

  deliveries () {
    const game = this.game
    const user = game.mulle.user
    user.calculateParts()
    for (const id of user.availableParts.Postal) user.gifts.push([id])
    const pending = EXTRA_PACK_PARTS.filter(id => !user.hasPart(id))
    if (pending.length && game.rnd.frac() < EXTRA_PACK_CHANCE) {
      user.gifts.push([game.rnd.pick(pending)])
      user.save()
    }
    if (!user.gifts.length) {
      if (user.figgeBeenHere) {
        user.figgeBeenHere = false
        this.mulleActor.talk('04d021v0')
      }
      return
    }

    this.mulleActor.talk(game.rnd.pick(['04d013v0', '04d014v0', '04d015v0']))
    const parcel = new MulleButton(game, 180, 410, {
      imageDefault: ['04.DXR', '04b004v0'],
      click: () => {
        if (this.mulleActor.talkAudio) return
        game.sound.stopAll()
        const block = game.add.sprite(0, 0)
        block.inputEnabled = true
        block.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
        const note = new MulleSprite(game, 320, 240)
        note.setDirectorMember('04.DXR', '04b006v0')
        game.add.existing(note)
        const voice = game.mulle.playAudio('04d023v0')
        block.events.onInputDown.add(() => {
          if (voice && voice.isPlaying) return
          this.savePositions()
          user.gifts = user.gifts.filter(gift => !addJunkPart(game, 'yard', gift[0]))
          user.save()
          this.drawParts()
          if (!user.gifts.length) parcel.destroy()
          note.destroy()
          block.destroy()
        })
      }
    })
    game.add.existing(parcel)
  }

  create () {
    super.create()
    this.game.mulle.addAudio('yard')
    this.game.mulle.addAudio('yardextras')
    this.subtitles.load()

    this.car = null
    this.junkParts = null

    this.door_side = null
    this.door_garage = null

    var background = new MulleSprite(this.game, 320, 240)
    background.setDirectorMember('04.DXR', 37)
    this.game.add.existing(background)

    addMailbox(this)

    if (this.game.mulle.user.toYardThroughDoor) {
      // without car

      this.door_side = new MulleButton(this.game, 320, 240, {
        imageDefault: ['04.DXR', 13],
        imageHover: ['04.DXR', 14],
        soundDefault: '02e015v0',
        soundHover: '02e016v0',
        click: (a) => {
          this.game.mulle.activeCutscene = '00b011v0'
          this.game.state.start('garage')
        }
      })
      this.game.add.existing(this.door_side)

      this.door_garage = new MulleButton(this.game, 320, 240, {
        imageDefault: ['04.DXR', 40],
        imageHover: ['04.DXR', 41],
        soundDefault: '02e015v0',
        soundHover: '02e016v0',
        click: (a) => {
          this.game.mulle.activeCutscene = '00b016v0'
          this.game.state.start('garage')
        }
      })
      this.game.add.existing(this.door_garage)

      this.door_side.cursor = 'Right'
      this.door_side.cursorHover = 'Right'
      this.door_side.cursorDrag = 'MoveRight'

      this.mulleActor = new MulleActor(this.game, 67, 173, 'mulleDefault')
      this.game.add.existing(this.mulleActor)
      installBuffa(this, 330, 222)

    } else {
      // with car

      var go_road = new MulleButton(this.game, 320, 240, {
        imageDefault: ['04.DXR', 16],
        click: () => this.drive()
      })
      this.game.add.existing(go_road)

      go_road.cursor = 'Click'

      // dummy door
      this.door_side = new MulleSprite(this.game, 320, 240)
      this.door_side.setDirectorMember('04.DXR', 13)
      this.game.add.existing(this.door_side)

      // garage door, drop zone
      this.door_garage = new MulleButton(this.game, 320, 240, {
        imageDefault: ['04.DXR', 41],
        imageHover: ['04.DXR', 41],
        click: (a) => {
          this.game.mulle.activeCutscene = '00b015v0'
          this.game.state.start('garage')
        }
      })

      this.door_garage.hitArea = new Phaser.Rectangle(220, -190, 100, 240)

      this.game.add.existing(this.door_garage)

      this.car = new MulleBuildCar(this.game, 368, 268, null, true, true)
      this.game.add.existing(this.car)
      this.mulleActor = this.car.mulleSit
    }

    this.door_garage.cursor = 'Right'
    this.door_garage.cursorHover = 'Right'
    this.door_garage.cursorDrag = 'MoveRight'

    this.game.mulle.actors.mulle = this.mulleActor
    this.junkParts = this.game.add.group()
    this.junkParts.pileName = 'yard'
    this.drawParts()
    this.deliveries()
    installToolbox(this)
    this.game.mulle.playAudio('02e010v0')

    if (this.game.mulle.cheats) {
      document.getElementById('cheats').innerHTML = ''
      for (const scene of Object.values(this.game.mulle.scenes))   {
        const b = document.createElement('button')
        b.innerHTML = scene
        b.className = 'button'

        b.addEventListener('click', (e) => {
          this.game.state.start(scene, true, false, this.key)
        })

        document.getElementById('cheats').appendChild(b)
      }

    }

    console.log('Yard', 'through door')
  }

  shutdown () {
    this.game.mulle.stopAudio('02e010v0')

    console.log('shutdown yard')

    this.savePositions()
    this.game.mulle.actors.mulle = null
    this.game.mulle.user.save()

    super.shutdown()
  }
}

export default YardState
