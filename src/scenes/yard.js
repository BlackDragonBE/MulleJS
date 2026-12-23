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
import { addMailbox, blockInput } from '../util/missions'
import { toTop } from '../engine/display'
import { installToolbox } from './garage'
import { installBuffa } from '../objects/buffa'
import { drawStill, MIN_MS } from '../util/cutscene'
import { addJunkPart, setPartPosition } from '../struct/junkpiles'
import { ENGINE_START } from './destination'

// Parts from the extra plugin packs (pakket1-10.cst, #Postal lists). One may arrive per yard visit.
const EXTRA_PACK_PARTS = [5, 300, 302, 301, 281, 69, 291, 282, 279, 280, 289, 184]
const EXTRA_PACK_CHANCE = 0.1

class YardState extends MulleScene {
  packs = ['yard', 'yardextras', 'places']
  next = ['world']

  preload () {
    super.preload()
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
      const block = blockInput(this)
      // markers "fence" and "offroad": Mulle sits dazed beside the road, the car is not drawn
      const dazed = () => {
        const background = new MulleSprite(this, 320, 240)
        background.setDirectorMember('04.DXR', offroad ? 30 : 27)
        this.add.existing(background)

        // YrMulleAnimChart #Yr, offsets from the first member of the sprite
        const first = offroad ? 88 : 81
        const mulle = new MulleSprite(this, offroad ? 74 : 449, offroad ? 260 : 257)
        mulle.setDirectorMember('04.DXR', first)
        const yr = [1, 2, 3, 3, 2, 3, 3, 2, 3, 3, 4, 6, 7, 6, 7, 6, 7, 5, 5, 5, 5, 5, 4, 3, 2, 1]
        mulle.addAnimation('yr', yr.map(n => ['04.DXR', first + n - 1]), 12, true)
        mulle.play('yr')
        this.add.existing(mulle)
        toTop(block)

        game.mulle.playAudio('04e002v1', () => {
          this.mulleActor.talk(offroad ? '04d005v0' : '04d006v0', () => game.mulle.goto('garage'))
        })
      }
      const crash = () => {
        game.mulle.playAudio('04e002v0')
        const still = drawStill(this, '00b014v0')
        this.time.delayedCall(MIN_MS, () => {
          still.destroy()
          dazed()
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
    game.mulle.goto('world')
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
        part.setPosition(p.x, p.y)
        this.game.mulle.playAudio(part.sound_floor)
        store(part)
      } else if (part.y < 400 || part.x < 290) {
        part.fall(400, { maxVel: 30, driftLeftOf: 290, maxX: 580, onLand: store })
      } else {
        part.x = Math.min(part.x, 580)
        this.game.mulle.playAudio(part.sound_floor)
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
      const part = new MulleCarPart(this, id, pos.x, pos.y)
      part.junkParts = this.junkParts
      part.dropHandler = dropHandler
      part.dropTargets.push([this.door_side, transfer], [this.door_garage, transfer])
      this.add.existing(part)
      this.junkParts.add(part)
    }
  }

  savePositions () {
    const yard = this.game.mulle.user.Junk.yard
    this.junkParts.each(part => {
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
    const parcel = new MulleButton(this, 180, 410, {
      imageDefault: ['04.DXR', '04b004v0'],
      click: () => {
        // packageBH: only the Mulle in the car blocks the parcel; on foot the click cuts his line
        if (this.car && this.mulleActor.talkAudio) return
        if (this.mulleActor.talkAudio) this.mulleActor.talkAudio.stop()
        const block = blockInput(this)
        const note = new MulleSprite(this, 320, 240)
        note.setDirectorMember('04.DXR', '04b006v0')
        this.add.existing(note)
        const voice = game.mulle.playAudio('04d023v0')
        block.on('pointerdown', () => {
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
    this.add.existing(parcel)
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

    const background = new MulleSprite(this, 320, 240)
    background.setDirectorMember('04.DXR', 37)
    this.add.existing(background)

    addMailbox(this)

    if (this.game.mulle.user.toYardThroughDoor) {
      // without car

      this.door_side = new MulleButton(this, 320, 240, {
        imageDefault: ['04.DXR', 13],
        imageHover: ['04.DXR', 14],
        soundDefault: '02e015v0',
        soundHover: '02e016v0',
        click: (a) => {
          this.game.mulle.activeCutscene = '00b011v0'
          this.game.mulle.goto('garage')
        }
      })
      this.add.existing(this.door_side)

      this.door_garage = new MulleButton(this, 320, 240, {
        imageDefault: ['04.DXR', 40],
        imageHover: ['04.DXR', 41],
        soundDefault: '02e015v0',
        soundHover: '02e016v0',
        click: (a) => {
          this.game.mulle.activeCutscene = '00b016v0'
          this.game.mulle.goto('garage')
        }
      })
      this.add.existing(this.door_garage)

      this.door_side.cursor = 'Right'
      this.door_side.cursorHover = 'Right'
      this.door_side.cursorDrag = 'MoveRight'

      this.mulleActor = new MulleActor(this, 67, 173, 'mulleDefault')
      this.add.existing(this.mulleActor)
      // MulleyardBH: only the shop-full line picks the chart by chance, the others are TalkToMe
      this.mulleActor.useRegularTalk = id => /^04d01[678]/.test(id) && this.game.rnd.integerInRange(1, 2) === 1
      installBuffa(this, 330, 222, 'yard')

    } else {
      // with car

      // carClick: a rectangle without picture, moved to (50, 15) by the movie's Dir script
      const go_road = MulleButton.fromRectangle(this, 50, 15, 170, 149, {
        click: () => this.drive()
      })
      this.add.existing(go_road)

      // dummy door
      this.door_side = new MulleSprite(this, 320, 240)
      this.door_side.setDirectorMember('04.DXR', 13)
      this.add.existing(this.door_side)

      // garage door, drop zone
      this.door_garage = new MulleButton(this, 320, 240, {
        imageDefault: ['04.DXR', 41],
        imageHover: ['04.DXR', 41],
        click: (a) => {
          this.game.mulle.activeCutscene = '00b015v0'
          this.game.mulle.goto('garage')
        }
      })

      // The original rectangle is relative to the sprite position. Phaser hit areas start at the
      // top left of the frame, so shift it by the origin (the registration point).
      const door = this.door_garage
      door.input.hitArea = new Phaser.Geom.Rectangle(220 + door.displayOriginX, -190 + door.displayOriginY, 100, 240)

      this.add.existing(this.door_garage)

      this.car = new MulleBuildCar(this, 368, 268, null, true, true)
      this.mulleActor = this.car.mulleSit
    }

    this.door_garage.cursor = 'Right'
    this.door_garage.cursorHover = 'Right'
    this.door_garage.cursorDrag = 'MoveRight'

    this.game.mulle.actors.mulle = this.mulleActor
    this.mulleActor.startIdle()
    this.junkParts = this.add.container(0, 0)
    this.junkParts.pileName = 'yard'
    this.drawParts()
    this.deliveries()
    installToolbox(this)
    this.game.mulle.playAudio('02e010v0')

    console.log('Yard', 'through door')
  }

  saveState () {
    this.savePositions()
  }

  shutdown () {
    this.game.mulle.stopAudio('02e010v0')

    console.log('shutdown yard')

    this.saveState()
    this.game.mulle.actors.mulle = null
    this.game.mulle.user.save()

    super.shutdown()
  }
}

export default YardState
