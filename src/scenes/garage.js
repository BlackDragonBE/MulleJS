import Phaser from 'phaser'
/**
 * GarageState
 * @module GarageState
 */
'use strict'

import MulleScene from './base'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import MulleButton from '../objects/button'
import MulleCarPart from '../objects/carpart'
import MulleToolbox from '../objects/toolbox'
import { installBuffa } from '../objects/buffa'
import SubtitleLoader from '../objects/SubtitleLoader'
import { startPhone, blockInput } from '../util/missions'
import { addJunkPart, correctPosition, sortedIds } from '../struct/junkpiles'
import { toTop } from '../engine/display'

/**
 * GarageState
 * @extends MulleScene
 */
class GarageState extends MulleScene {
  packs = ['garage', 'mission', 'places']
  next = ['yard', 'junk']

  preload () {
    this.DirResource = '03.DXR'
    super.preload()
    this.subtitles = new SubtitleLoader(this.game, 'garage', ['english'])
    this.subtitles.preload()
    this.subtitles.preload('carparts')
  }

  init (data) {
    super.init(data)
    const action = data.arg
    this.breakUp = action === 'trash'
    // trash from the yard or the junk yard: no AfterTrash line, a normal entry
    this.trashQuiet = action === 'trashQuiet'
  }

  speak (ids) {
    this.mulleActor.talk('03d0' + ('0' + this.game.rnd.pick(ids)).slice(-2) + 'v0')
  }

  hint () {
    if (this.mulleActor.talkAudio) return
    const car = this.game.mulle.user.Car
    const hints = this.car.areTheseFree(['#a1']) || this.car.areTheseFree(['#a13']) ? [11, 12] : [5, 6, 7]
    const equipment = ['FuelConsumption', 'ElectricVolume', 'FuelVolume', 'acceleration', 'Steering', 'break', 'Horn', 'ExhaustPipe', 'Lamps']
    equipment.forEach((name, i) => {
      if (!car.getProperty(name)) hints.push(13 + i)
    })
    this.speak(hints)
  }

  trash (quiet = false) {
    const starter = this.car.trash()
    for (const id of starter) {
      const part = this.junkParts.list.find(p => Number(p.part_id) === id)
      if (part) part.destroy()
    }
    if (!quiet) this.speak([31 - starter.length])
  }

  figge () {
    const user = this.game.mulle.user
    user.calculateParts()
    if (!user.availableParts.JunkMan.length) return
    user.figgeIsComing = false
    user.figgeBeenHere = true
    for (const id of user.availableParts.JunkMan.slice(0, 3)) addJunkPart(this.game, 'yard', id)
    user.save()

    const game = this.game
    // FiggeShopBH.doFigge: the doors and parts are dead from the knock to the end of the visit
    const blocker = blockInput(this)
    const figge = new MulleActor(this, 320, 240, 'figgeDoor')
    game.mulle.actors.figge = figge
    this.add.existing(figge)
    figge.visible = false
    const mulle = this.mulleActor
    let sound
    let leaving = false
    let skipped = false
    const finish = () => {
      game.mulle.actors.figge = null
      if (sound && sound.isPlaying) sound.stop()
      mulle.resetTalk()
      mulle.talkAnimation = null
      mulle.silenceAnimation = null
      figge.destroy()
      blocker.destroy()
      this.door_junk.setDirectorMember('03.DXR', 34)
    }
    const play = (id, next) => {
      sound = game.mulle.playAudio(id, () => {
        if (game.mulle.actors.figge === figge && !skipped) next()
      })
    }
    let entered = false
    const leave = () => {
      if (leaving) return
      leaving = true
      const closeDoor = () => {
        figge.visible = false
        this.door_junk.setDirectorMember('03.DXR', 34)
        // the door sounds play together
        game.mulle.playAudio('02e015v0')
        skipped = false
        play('03e010v0', finish)
      }
      if (!entered) return closeDoor()
      figge.playAnimation('exit', { onComplete: closeDoor })
    }
    // a click ends the visit, but only once the door is open (leaveStuff)
    const armSkip = () => {
      blocker.once('pointerdown', () => {
        skipped = true
        if (sound && sound.isPlaying) sound.stop()
        mulle.resetTalk()
        figge.resetTalk()
        leave()
      })
    }
    const enter = () => {
      entered = true
      figge.visible = true
      figge.playAnimation('enter', { onComplete: () => {
        figge.talk('03d044v0', () => {
          mulle.silenceAnimation = 'idle'
          mulle.talkAnimation = 'talkRegular'
          // Defer: the actor's own stop handler resets it to its silence animation and would cancel the exit animation.
          mulle.talk('03d045v0', () => figge.talk('03d046v0', () => this.time.delayedCall(1, leave)))
        })
      } })
    }
    play('03e009v0', () => play('03d043v0', () => {
      this.door_junk.setDirectorMember('03.DXR', 35)
      armSkip()
      play('02e016v0', enter)
    }))
  }

  makePart (partId, x, y) {
    const cPart = new MulleCarPart(this, partId, x, y)

    cPart.car = this.car
    cPart.junkParts = this.junkParts

    cPart.dropTargets.push([this.door_junk, d => {
      if (!addJunkPart(this.game, 0, partId)) {
        this.mulleActor.talk('03d033v0')
        return false
      }
      this.game.mulle.playAudio(d.sound_external)
      d.destroy()
      return true
    }])
    cPart.dropHandler = d => {
      const floor = correctPosition(this.game, partId, d)
      if (floor.falling) {
        d.x = floor.pos.x
        // FloorPartBH: no landing sound after a click for the description
        d.fall(floor.pos.y, { maxVel: 60, clamp: true, silent: d.clicked })
      } else {
        d.setPosition(floor.pos.x, floor.pos.y)
        this.game.mulle.playAudio(d.sound_floor)
      }
    }

    this.add.existing(cPart)
    this.junkParts.add(cPart)

    return cPart
  }

  create () {
    super.create()

    this.car = null
    this.junkPile = null
    this.junkParts = null

    this.door_junk = null

    this.mulleActor = null

    this.toolbox = null
    this.popupMenu = null

    this.door_junk = null
    this.door_garage = null
    this.door_side = null

    this.game.mulle.addAudio('garage')
    this.subtitles.load()
    this.subtitles.load('carparts')


    const background = new MulleSprite(this, 320, 240)
    // background.setFrameId('03b001v0');
    background.setDirectorMember('03.DXR', 101)

    this.add.existing(background)

    // the telephone is a sprite of its own, it shakes during a call
    this.phone = new MulleSprite(this, 319, 240)
    this.phone.setDirectorMember('03.DXR', 102)
    this.add.existing(this.phone)

    this.door_junk = new MulleButton(this, 320, 240, {
      imageDefault: ['03.DXR', 34],
      imageHover: ['03.DXR', 35],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 70
        this.game.mulle.goto('junk')
      }
    })

    this.door_junk.cursor = 'Click'
    this.door_junk.cursorHover = 'Click'
    this.door_junk.cursorDrag = 'MoveIn'

    this.add.existing(this.door_junk)

    this.door_garage = new MulleButton(this, 320, 240, {
      imageDefault: ['03.DXR', 36],
      imageHover: ['03.DXR', 37],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        if (!this.game.mulle.user.Car.isRoadLegal(true)) return

        this.game.mulle.activeCutscene = 67
        this.game.mulle.user.toYardThroughDoor = false

        blockInput(this)

        const go = () => this.game.mulle.goto('yard')
        if (this.mulleActor.talk(this.game.rnd.pick(['03d009v0', '03d010v0']), go) === false) go()
      }
    })

    this.door_garage.cursor = 'Left'
    this.door_garage.cursorHover = 'Left'
    this.door_garage.cursorDrag = 'MoveLeft'

    // door_garage.moveJunk = 'yard';

    this.add.existing(this.door_garage)

    this.door_side = new MulleButton(this, 320, 240, {
      imageDefault: ['03.DXR', 38],
      imageHover: ['03.DXR', 39],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 68
        this.game.mulle.user.toYardThroughDoor = true
        this.game.mulle.goto('yard')
      }
    })

    this.door_side.cursor = 'Left'
    this.door_side.cursorHover = 'Left'
    this.door_side.cursorDrag = 'MoveLeft'

    // door_side.moveJunk = 'yard';

    this.add.existing(this.door_side)

    // SaveCarBH / FetchCarBH: the highlight is a full-screen sprite
    const hotspot = (button, member) => {
      const highlight = new MulleSprite(this, 320, 240)
      highlight.setDirectorMember('03.DXR', member)
      highlight.visible = false
      this.add.existing(highlight)
      button.on('pointerover', () => { highlight.visible = true })
      button.on('pointerout', () => { highlight.visible = false })
    }

    this.car_camera = MulleButton.fromRectangle(this, 589, 62, 41, 117, {
      soundHover: '02e011v0',
      click: () => {
        this.game.mulle.activeCutscene = 86
        this.game.mulle.goto('album', 'save')
      }
    })
    this.add.existing(this.car_camera)
    hotspot(this.car_camera, 104)

    this.album = MulleButton.fromRectangle(this, 383, 41, 50, 28, {
      soundHover: '02e011v0',
      click: () => {
        this.game.mulle.activeCutscene = 83
        this.game.mulle.goto('album', 'load')
      }
    })
    this.add.existing(this.album)
    hotspot(this.album, 103)

    // Mulle and Buffa are drawn under the car
    this.mulleActor = new MulleActor(this, 118, 188, 'mulleDefault')
    this.add.existing(this.mulleActor)
    this.game.mulle.actors.mulle = this.mulleActor
    // MulleShopBH: a line is normal talk or TalkToMe by chance, the protest is always TalkToMe
    this.mulleActor.useRegularTalk = id => !/^03d04[012]/.test(id) && this.game.rnd.integerInRange(1, 2) === 1
    this.mulleActor.startIdle()

    installBuffa(this, 763, 170, 'garage')

    this.car = new MulleBuildCar(this, 368, 240, null, false)

    this.car.on('detach', (partId, newId, newPos) => {
      const part = this.makePart(newId, newPos.x, newPos.y)

      part.justDetached = true
      part.cameFrom = partId
      part.noSnapUntilLeave = true

      const pointer = this.input.activePointer
      part.setPosition(pointer.worldX, pointer.worldY)

      part.startDrag(pointer)

      this.game.mulle.playAudio(part.sound_attach)
    })

    // spawn junk parts
    this.junkParts = this.add.container(0, 0)
    this.junkParts.pileName = 'shopFloor'
    this.car.junkParts = this.junkParts

    for (const partId of sortedIds(this.game.mulle.user.Junk.shopFloor)) {
      const pos = this.game.mulle.user.Junk.shopFloor[partId]

      this.makePart(partId, pos.x, pos.y)
    }

    installToolbox(this)
    const user = this.game.mulle.user
    this.mulleActor.setInteractive()
    this.mulleActor.on('pointerup', this.hint, this)
    user.calculateParts()
    if (this.trashQuiet) this.trash(true)
    if (this.breakUp) {
      this.trash()
    } else if (user.hasVisited(92) && user.availableParts.JunkMan.length &&
               user.NrOfBuiltCars % 3 === 0 && user.figgeIsComing) {
      this.figge()
    } else if (!(user.NrOfBuiltCars % 3 === 0 && user.figgeIsComing) && startPhone(this)) {
      // phone call
    } else {
      if (this.game.mulle.justStarted && user.Car.Parts.join(',') === '1,82,133,152') {
        if (this.mulleActor.talk('03d028v0') !== false) this.game.mulle.justStarted = false
      } else if (this.game.rnd.integerInRange(1, 6) === 1) this.speak([52, 53, 54, 55, 56])
    }
    this.idleTalk = this.time.addEvent({ delay: 1000, loop: true, callback: () => {
      if (this.children.list.some(child => child.isBlocker) ||
          this.input.activePointer.isDown || this.toolbox.isShowing || this.mulleActor.talkAudio ||
          this.game.mulle.actors.figge || this.game.rnd.integerInRange(1, 21) !== 1) return
      const size = user.Car.Parts.length
      this.speak(size >= 12 ? [37, 38] : size >= 8 ? [34, 35, 36, 61] : [27, 60, 62])
    } })

  }

  saveState () {
    this.game.mulle.user.Junk.shopFloor = {}

    // the drawing order is the order of the parts in the group
    this.junkParts.list.forEach((p, i) => {
      this.game.mulle.user.Junk.shopFloor[p.part_id] = { x: p.x, y: p.y, t: i + 1 }
    })
  }

  shutdown () {
    console.log('shutdown garage')

    if (this.idleTalk) this.idleTalk.remove(false)
    this.saveState()
    this.game.mulle.user.save()

    this.game.mulle.actors.mulle = null

    super.shutdown()
  }
}

export function installToolbox (scene) {
  const game = scene.game
  const toolbox = new MulleToolbox(scene, 657, 432)
  scene.toolbox = toolbox
  scene.add.existing(toolbox)

  toolbox.showToolbox = () => {
    const menu = scene.add.container(0, 0)
    // swallows clicks outside the menu
    menu.add(scene.add.zone(0, 0, 640, 480).setOrigin(0).setInteractive())
    const popup = new MulleSprite(scene, 320, 240)
    popup.setDirectorMember('00.CXT', 84)
    scene.add.existing(popup)
    menu.add(popup)
    let audio
    let timer
    const stopVoice = () => {
      if (timer) timer.remove(false)
      timer = null
      if (audio) audio.stop()
      audio = null
    }
    toolbox.hideToolbox = () => {
      stopVoice()
      game.mulle.cursor.current = null
      menu.destroy()
      return true
    }
    const button = (n, x, y, w, h, action) => {
      const item = scene.add.zone(x, y, w, h).setOrigin(0).setInteractive()
      menu.add(item)
      // FDialogBH: the voice starts after 10 frames of hovering
      item.on('pointerover', () => {
        game.mulle.cursor.current = 'Click'
        stopVoice()
        timer = scene.time.delayedCall(10 * 1000 / 12, () => {
          timer = null
          audio = game.mulle.playAudio('09d00' + n + 'v0')
        })
      })
      item.on('pointerout', () => {
        game.mulle.cursor.current = null
        stopVoice()
      })
      item.on('pointerup', () => {
        game.mulle.playAudio('SndMouseClick', null, false)
        toolbox.toggleToolbox(toolbox)
        if (action) action()
      })
    }
    button(1, 161, 129, 86, 134, () => {
      game.mulle.input.confirm('Je auto uit elkaar halen?', () => {
        if (scene.scene.key === 'garage') scene.trash()
        else game.mulle.goto('garage', 'trashQuiet')
      })
    })
    button(2, 279, 136, 61, 127, () => {
      game.mulle.activeCutscene = 81
      game.mulle.goto('diploma', scene.scene.key)
    })
    button(3, 371, 135, 72, 128, () => game.mulle.goto('farewell'))
    button(4, 465, 204, 56, 106)
    // the toolbox icon stays above the dialog: a second click on it closes the dialog
    toTop(toolbox)
    return true
  }
}

export default GarageState
