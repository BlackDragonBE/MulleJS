/* global alert, Phaser */
/**
 * GarageState
 * @module GarageState
 */
'use strict'

import MulleState from './base'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import MulleButton from '../objects/button'
import MulleCarPart from '../objects/carpart'
import MulleToolbox from '../objects/toolbox'
import SubtitleLoader from '../objects/SubtitleLoader'
import { startPhone } from '../util/missions'
import { addJunkPart, correctPosition, sortedIds } from '../struct/junkpiles'

/**
 * GarageState
 * @extends MulleState
 */
class GarageState extends MulleState {
  preload () {
    this.DirResource = '03.DXR'
    super.preload()

    this.game.load.pack('garage', 'assets/garage.json', null, this)
    this.game.load.pack('mission', 'assets/mission.json', null, this)
    this.game.load.json('partNames', 'data/part_names.json')
    this.subtitles = new SubtitleLoader(this.game, 'garage', ['english'])
    this.subtitles.preload()
    this.subtitles.preload('carparts')
  }

  init (action) {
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
      const part = this.junkParts.children.find(p => Number(p.part_id) === id)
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
    let blocker = null
    const figge = new MulleActor(game, 320, 240, 'figgeDoor')
    game.mulle.actors.figge = figge
    game.add.existing(figge)
    figge.visible = false
    const mulle = this.mulleActor
    let sound
    let leaving = false
    let skipped = false
    const finish = () => {
      game.mulle.actors.figge = null
      if (sound && sound.isPlaying) sound.stop()
      mulle.resetTalk()
      mulle.talkAnimation = 'talkPlayer'
      mulle.silenceAnimation = 'lookPlayer'
      figge.destroy()
      if (blocker) blocker.destroy()
      this.door_junk.displaySprite.setDirectorMember('03.DXR', 34)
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
        this.door_junk.displaySprite.setDirectorMember('03.DXR', 34)
        // the door sounds play together
        game.mulle.playAudio('02e015v0')
        skipped = false
        play('03e010v0', finish)
      }
      if (!entered) return closeDoor()
      figge.animations.play('exit').onComplete.addOnce(closeDoor)
    }
    // the interrupt sprite becomes clickable once the door is open (leaveStuff)
    const armSkip = () => {
      blocker = game.add.sprite(0, 0)
      blocker.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
      blocker.inputEnabled = true
      blocker.input.priorityID = 100
      blocker.events.onInputDown.addOnce(() => {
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
      figge.animations.play('enter').onComplete.addOnce(() => {
        figge.talk('03d044v0', () => {
          mulle.silenceAnimation = 'idle'
          mulle.talkAnimation = 'talkRegular'
          // Defer: the actor's own stop handler resets it to its silence animation and would cancel the exit animation.
          mulle.talk('03d045v0', () => figge.talk('03d046v0', () => game.time.events.add(1, leave)))
        })
      })
    }
    play('03e009v0', () => play('03d043v0', () => {
      this.door_junk.displaySprite.setDirectorMember('03.DXR', 35)
      armSkip()
      play('02e016v0', enter)
    }))
  }

  makePart (partId, x, y) {
    const cPart = new MulleCarPart(this.game, partId, x, y)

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
        d.fall(floor.pos.y, { maxVel: 60, clamp: true })
      } else {
        d.position.set(floor.pos.x, floor.pos.y)
      }
    }

    this.junkParts.addChild(cPart)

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


    const background = new MulleSprite(this.game, 320, 240)
    // background.setFrameId('03b001v0');
    background.setDirectorMember('03.DXR', 101)

    this.game.add.existing(background)

    // the telephone is a sprite of its own, it shakes during a call
    this.phone = new MulleSprite(this.game, 319, 240)
    this.phone.setDirectorMember('03.DXR', 102)
    this.game.add.existing(this.phone)

    this.door_junk = new MulleButton(this.game, 320, 240, {
      imageDefault: ['03.DXR', 34],
      imageHover: ['03.DXR', 35],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 70
        this.game.state.start('junk')
      }
    })

    this.door_junk.cursor = 'Click'
    this.door_junk.cursorHover = 'Click'
    this.door_junk.cursorDrag = 'MoveIn'

    /*
    this.game.mulle.cursor.addHook(door_junk, function( obj, state, event) {

      this.game.add.existing(this.door_junk)

      if (event.dragging) return 'cursor-drag_forward'

      if (state == 'over') {
        return 'point'
      }

      return false
    })
    */

    this.game.add.existing(this.door_junk)

    this.door_garage = new MulleButton(this.game, 320, 240, {
      imageDefault: ['03.DXR', 36],
      imageHover: ['03.DXR', 37],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        if (!this.game.mulle.user.Car.isRoadLegal(true)) return

        this.game.mulle.activeCutscene = 67
        this.game.mulle.user.toYardThroughDoor = false

        const blocker = this.game.add.sprite(0, 0)
        blocker.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
        blocker.inputEnabled = true
        blocker.input.priorityID = 100

        const go = () => this.game.state.start('yard')
        if (this.mulleActor.talk(this.game.rnd.pick(['03d009v0', '03d010v0']), go) === false) go()
      }
    })

    this.door_garage.cursor = 'Left'
    this.door_garage.cursorHover = 'Left'
    this.door_garage.cursorDrag = 'MoveLeft'

    // door_garage.moveJunk = 'yard';

    this.game.add.existing(this.door_garage)

    this.door_side = new MulleButton(this.game, 320, 240, {
      imageDefault: ['03.DXR', 38],
      imageHover: ['03.DXR', 39],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 68
        this.game.mulle.user.toYardThroughDoor = true
        this.game.state.start('yard')
      }
    })

    this.door_side.cursor = 'Left'
    this.door_side.cursorHover = 'Left'
    this.door_side.cursorDrag = 'MoveLeft'

    // door_side.moveJunk = 'yard';

    this.game.add.existing(this.door_side)

    // SaveCarBH / FetchCarBH: the highlight is a full-screen sprite
    const hotspot = (button, member) => {
      const highlight = new MulleSprite(this.game, 320, 240)
      highlight.setDirectorMember('03.DXR', member)
      highlight.visible = false
      this.game.add.existing(highlight)
      button.events.onInputOver.add(() => { highlight.visible = true })
      button.events.onInputOut.add(() => { highlight.visible = false })
    }

    this.car_camera = MulleButton.fromRectangle(this.game, 589, 62, 41, 117, {
      soundHover: '02e011v0',
      click: () => {
        this.game.mulle.activeCutscene = 86
        this.game.state.start('album', true, false, 'save')
      }
    })
    this.game.add.existing(this.car_camera)
    hotspot(this.car_camera, 104)

    this.album = MulleButton.fromRectangle(this.game, 383, 41, 50, 28, {
      soundHover: '02e011v0',
      click: () => {
        this.game.mulle.activeCutscene = 83
        this.game.state.start('album', true, false, 'load')
      }
    })
    this.game.add.existing(this.album)
    hotspot(this.album, 103)

    // Mulle and Buffa are drawn under the car
    this.mulleActor = new MulleActor(this.game, 118, 188, 'mulleDefault')
    this.game.add.existing(this.mulleActor)
    this.game.mulle.actors.mulle = this.mulleActor

    installBuffa(this, 763, 170)

    this.car = new MulleBuildCar(this.game, 368, 240, null, false)
    this.game.add.existing(this.car)

    this.car.onDetach.add((partId, newId, newPos) => {
      const part = this.makePart(newId, newPos.x, newPos.y)

      part.justDetached = true
      part.noSnapUntilLeave = true

      const pointer = this.game.input.activePointer
      part.position.set(pointer.x, pointer.y)

      part.input.startDrag(pointer)

      this.game.mulle.playAudio(part.sound_attach)
    })

    // this.mulleActor.talk('20d001v0');
    // console.log('actor', this.mulleActor);

    // spawn junk parts
    this.junkParts = this.game.add.group()
    this.junkParts.pileName = 'shopFloor'
    this.car.junkParts = this.junkParts

    for (const partId of sortedIds(this.game.mulle.user.Junk.shopFloor)) {
      const pos = this.game.mulle.user.Junk.shopFloor[partId]

      this.makePart(partId, pos.x, pos.y)
    }

    installToolbox(this)
    const user = this.game.mulle.user
    this.mulleActor.inputEnabled = true
    this.mulleActor.events.onInputUp.add(this.hint, this)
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
    this.idleTalk = this.game.time.events.loop(1000, () => {
      if (this.game.world.children.some(child => child.input && child.input.priorityID === 100) ||
          this.game.input.activePointer.isDown || this.toolbox.isShowing || this.mulleActor.talkAudio ||
          this.game.mulle.actors.figge || this.game.rnd.integerInRange(1, 21) !== 1) return
      const size = user.Car.Parts.length
      this.speak(size >= 12 ? [37, 38] : size >= 8 ? [34, 35, 36, 61] : [27, 60, 62])
    })

    // spawn parts cheat

    if (this.game.mulle.cheats) {
      const partNames = this.game.cache.getJSON('partNames')
      document.getElementById('cheats').innerHTML = ''

      const b_figge = document.createElement('button')
      b_figge.innerHTML = 'Figge'
      b_figge.className = 'button'
      b_figge.addEventListener('click', () => {
        this.figge()
      })
      document.getElementById('cheats').appendChild(b_figge)

      for (const partId in this.game.mulle.PartsDB) {
        const partData = this.game.mulle.PartsDB[partId]

        if (partData.master) continue

        const has = this.game.mulle.user.hasPart(partId)

        const b = document.createElement('button')
        b.innerHTML = (partNames && partNames[partId]) ? '(' + partId + ') ' + partNames[partId] : partId
        b.className = 'button'

        if (has) b.setAttribute('style', 'background: #222')

        b.addEventListener('click', () => {
          if (has) {
            for (const pile in this.game.mulle.user.Junk) {
              if (partId in this.game.mulle.user.Junk[pile]) {
                console.log(`Remove part ${partId} from ${pile}`)
                delete this.game.mulle.user.Junk[pile][partId]
              }
            }
          }

          this.makePart(partId, 320, 240)
        })

        document.getElementById('cheats').appendChild(b)
      }
    }
  }

  shutdown () {
    console.log('shutdown garage')

    if (this.idleTalk) this.game.time.events.remove(this.idleTalk)
    this.game.mulle.user.Junk.shopFloor = {}

    // the drawing order is the order of the parts in the group
    this.junkParts.children.forEach((p, i) => {
      this.game.mulle.user.Junk.shopFloor[p.part_id] = { x: p.x, y: p.y, t: i + 1 }
    })

    this.game.mulle.user.save()

    this.game.mulle.net.send({ parts: this.game.mulle.user.Car.Parts })

    this.game.mulle.actors.mulle = null

    document.getElementById('cheats').innerHTML = ''

    super.shutdown()
  }
}

/**
 * Buffa of the garage, the junk yard and the yard (BuffaShopBH): he lies down at random
 * and gets up again; a click wakes him or sends him to sleep. Walking is not ported.
 * @param {MulleState} scene
 * @param {number} x
 * @param {number} y
 * @return {MulleActor}
 */
export function installBuffa (scene, x, y) {
  const game = scene.game
  const buffa = new MulleActor(game, x, y, 'buffa')
  buffa.animations.play('idle')
  game.add.existing(buffa)
  scene.buffa = buffa
  scene.buffaMode = 'wait'

  const lieDown = () => {
    scene.buffaMode = 'busy'
    buffa.animations.play('sleep_intro').onComplete.addOnce(() => {
      scene.buffaMode = 'sleep'
      buffa.animations.play('sleep_loop', null, true)
    })
  }
  const getUp = () => {
    scene.buffaMode = 'busy'
    buffa.animations.play('sleep_outro').onComplete.addOnce(() => {
      scene.buffaMode = 'wait'
      buffa.animations.play('idle')
    })
  }

  buffa.inputEnabled = true
  buffa.events.onInputUp.add(() => {
    if (scene.buffaMode === 'wait') lieDown()
    else if (scene.buffaMode === 'sleep') getUp()
  })
  // while waiting, 1 in 100 frames (12 per second) he lies down; asleep, 1 in 30 steps he gets up
  game.time.events.loop(1000 / 12, () => {
    if (scene.buffaMode === 'wait' && game.rnd.integerInRange(1, 100) === 1) lieDown()
  })
  game.time.events.loop(1000, () => {
    if (scene.buffaMode === 'sleep' && game.rnd.integerInRange(1, 30) === 1) getUp()
  })

  return buffa
}

export function installToolbox (scene) {
  const game = scene.game
  const toolbox = new MulleToolbox(game, 657, 432)
  scene.toolbox = toolbox
  game.add.existing(toolbox)

  toolbox.showToolbox = () => {
    const menu = game.add.group()
    const block = menu.create(0, 0)
    block.inputEnabled = true
    block.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
    const popup = new MulleSprite(game, 320, 240)
    popup.setDirectorMember('00.CXT', 84)
    menu.add(popup)
    let audio
    let timer
    const stopVoice = () => {
      if (timer) game.time.events.remove(timer)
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
      const item = menu.create(x, y)
      item.inputEnabled = true
      item.hitArea = new Phaser.Rectangle(0, 0, w, h)
      // FDialogBH: the voice starts after 10 frames of hovering
      item.events.onInputOver.add(() => {
        game.mulle.cursor.current = 'Click'
        stopVoice()
        timer = game.time.events.add(10 * 1000 / 12, () => {
          timer = null
          audio = game.mulle.playAudio('09d00' + n + 'v0')
        })
      })
      item.events.onInputOut.add(() => {
        game.mulle.cursor.current = null
        stopVoice()
      })
      item.events.onInputUp.add(() => {
        toolbox.toggleToolbox(toolbox)
        if (action) action()
      })
    }
    button(1, 161, 129, 86, 134, () => {
      if (scene.key === 'garage') scene.trash()
      else game.state.start('garage', true, false, 'trashQuiet')
    })
    button(2, 279, 136, 61, 127, () => {
      game.mulle.activeCutscene = 81
      game.state.start('diploma', true, false, scene.key)
    })
    button(3, 371, 135, 72, 128, () => game.state.start('farewell'))
    button(4, 465, 204, 56, 106)
    return true
  }
}

export default GarageState
