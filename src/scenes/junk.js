'use strict'

import MulleScene from './base'

import MulleSprite from '../objects/sprite'
import MulleButton from '../objects/button'
import MulleCarPart from '../objects/carpart'
import MulleJunkActor from '../objects/JunkActor'
import { installToolbox } from './garage'
import { installBuffa } from '../objects/buffa'
import { addJunkPart, checkPoint, RECTS, inRect, setPartPosition, sortedIds, count } from '../struct/junkpiles'
import SubtitleLoader from '../objects/SubtitleLoader'
import { toTop } from '../engine/display'

// 02_DXR sprites 82/83: sign positions of the right and left arrow, per pile
const SIGNS = {
  1: { right: [283, 240], left: [313, 252] },
  2: { right: [291, 243], left: [320, 240] },
  3: { right: [276, 266], left: [320, 240] },
  4: { right: [320, 240], left: [320, 240] },
  5: { right: [350, 241], left: [302, 253] },
  6: { right: [363, 239], left: [319, 244] }
}

class JunkState extends MulleScene {
  packs = ['junk', 'places']

  constructor () {
    super()

    this.pile_actors = {
      1: { mulle: { pos: [90, 309] } },
      2: { mulle: { pos: [86, 290] } },
      3: { mulle: { pos: [99, 319] } },
      4: { mulle: { pos: [561, 299] } },
      5: { mulle: { pos: [570, 270] } },
      6: { mulle: { pos: [520, 297] } }
    }

    this.thoughtSounds = ["02d001v0", "02d002v0", "02d003v0", "02d004v0", "02d005v0"]
    this.sortSounds = ["02d006v0", "02d007v0", "02d008v0"]
    this.shopFullSounds = ["02d009v0", "02d010v0", "02d011v0"]
    this.pileFullSounds = ["02d013v0", "02d014v0", "02d015v0"]
  }

  preload () {
    super.preload()
    this.subtitles = new SubtitleLoader(this.game, 'junk', ['english'])
    //this.subtitles.preload()
    this.subtitles.preload('carparts')
  }

  savePile () {
    console.log('save junk parts', this.currentPile)

    this.game.mulle.user.Junk['Pile' + this.currentPile] = {}

    this.junkParts.each((obj) => {
      this.game.mulle.user.Junk['Pile' + this.currentPile][obj.part_id] = {
        x: obj.x,
        y: obj.y,
        t: obj.seq
      }
    })

    this.game.mulle.user.save()
  }

  setPile (num) {
    if (this.junkParts) {
      this.savePile()
      this.junkParts.destroy()
      this.mulleBody.destroy()
      this.game.mulle.actors.mulle.destroy()
    }

    this.currentPile = num

    this.game.mulle.user.myLastPile = num
    const offset = (num - 1) * 2
    const pile = { bg: '02b00' + num + 'v0', door: 85 + offset, right: 162 + offset, left: 174 + offset }

    if (this.background) this.background.destroy()

    this.background = new MulleSprite(this, 320, 240)
    this.background.setDirectorMember('02.DXR', pile.bg)
    this.add.existing(this.background)

    var leftPile = this.currentPile - 1
    if (leftPile < 1) leftPile = 6

    var rightPile = this.currentPile + 1
    if (rightPile > 6) rightPile = 1

    if (this.doorShop) this.doorShop.destroy()

    this.doorShop = new MulleButton(this, 320, 240, {
      imageDefault: ['02.DXR', pile.door],
      imageHover: ['02.DXR', pile.door + 1],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 71
        this.game.mulle.goto('garage')
      }
    })
    this.doorShop.cursorHover = 'Click'
    this.doorShop.cursorDrag = 'MoveIn'
    this.add.existing(this.doorShop)

    if (this.arrowRight) this.arrowRight.destroy()

    this.arrowRight = new MulleButton(this, ...SIGNS[num].right, {
      imageDefault: ['02.DXR', pile.right],
      imageHover: ['02.DXR', pile.right + 1],
      soundHover: '02e011v0',
      click: () => {
        this.setPile(rightPile)
        this.buffa.changePile(1)
      }
    })
    this.arrowRight.cursorHover = 'Click'
    this.arrowRight.cursorDrag = 'MoveRight'
    this.add.existing(this.arrowRight)

    if (this.arrowLeft) this.arrowLeft.destroy()

    this.arrowLeft = new MulleButton(this, ...SIGNS[num].left, {
      imageDefault: ['02.DXR', pile.left],
      imageHover: ['02.DXR', pile.left + 1],
      soundHover: '02e011v0',
      click: () => {
        this.setPile(leftPile)
        this.buffa.changePile(-1)
      }
    })
    this.arrowLeft.cursorHover = 'Click'
    this.arrowLeft.cursorDrag = 'MoveLeft'
    this.add.existing(this.arrowLeft)

    const actor = this.pile_actors[this.currentPile]

    this.game.mulle.actors.mulle = new MulleJunkActor(this, actor['mulle']['pos'][0], actor['mulle']['pos'][1], this.currentPile > 3 )
    this.add.existing(this.game.mulle.actors.mulle)

    const mulle = this.game.mulle.actors.mulle
    // MulleJunkBH: a line is normal talk or TalkToMe by chance
    mulle.useRegularTalk = () => this.game.rnd.integerInRange(1, 2) === 1
    this.mulleBody = new MulleSprite(this, mulle.x, mulle.y)
    this.mulleBody.setDirectorMember('02.DXR', num > 3 ? 210 : 209)
    this.add.existing(this.mulleBody)

    this.junkParts = this.add.container(0, 0)
    // parts lie below the signs, Mulle and Buffa (02_DXR channels)
    for (const sprite of [this.arrowRight, this.arrowLeft, mulle, this.mulleBody, this.buffa]) toTop(sprite)
    const source = 'Pile' + num
    const parts = this.game.mulle.user.Junk[source]
    // PileBH.exitFrame: 10 frames back to the pile, then the part lands
    const slide = (part, to) => {
      this.input.setDraggable(part, false)
      this.tweens.add({
        targets: part,
        x: to.x,
        y: to.y,
        duration: 10 * 1000 / 12,
        ease: 'Linear',
        onComplete: () => {
          this.input.setDraggable(part, true)
          if (!mulle.talkAudio) this.game.mulle.playAudio(part.sound_floor)
        }
      })
    }
    const topSeq = () => Math.max(0, ...this.junkParts.list.map(p => p.seq || 0)) + 1
    const transfer = pileName => part => {
      // PartBH.moveToDifferentPile: a neighbour pile with 49 parts is full
      const full = pileName !== 'shopFloor' && count(this.game, pileName) >= 49
      if (full || !addJunkPart(this.game, pileName, part.part_id)) {
        slide(part, setPartPosition(this.game, source, part.part_id))
        mulle.talk(this.game.rnd.pick(pileName === 'shopFloor' ? this.shopFullSounds : this.pileFullSounds))
      } else {
        this.game.mulle.playAudio(part.sound_external)
        part.destroy()
        this.savePile()
      }
      return true
    }
    const targets = [
      [this.doorShop, transfer('shopFloor')],
      [this.arrowLeft, transfer('Pile' + leftPile)],
      [this.arrowRight, transfer('Pile' + rightPile)]
    ]
    const drop = (part, pointer) => {
      const valid = RECTS[source].some(r => inRect(pointer.worldX, pointer.worldY, r)) &&
        checkPoint(this.game, { x: pointer.worldX, y: pointer.worldY }, part.part_id, num)
      if (!valid) slide(part, setPartPosition(this.game, source, part.part_id))
      else if (valid !== true) slide(part, valid)
      else if (!mulle.talkAudio) this.game.mulle.playAudio(part.sound_floor)
      if (valid) part.seq = topSeq()
    }
    sortedIds(parts).forEach((id, i) => {
      const pos = parts[id]
      const part = new MulleCarPart(this, id, pos.x, pos.y, true)
      part.seq = i + 1
      part.dropTargets = targets
      part.dropHandler = drop
      part.liftOnDrag = true
      this.add.existing(part)
      this.junkParts.add(part)
    })
    if (this.toolbox) toTop(this.toolbox)
  }

  padPage (direction) {
    (direction < 0 ? this.arrowLeft : this.arrowRight)?.opt.click()
  }

  chat () {
    const sounds = this.junkParts.length >= 30 ? this.sortSounds : this.thoughtSounds
    this.game.mulle.actors.mulle.talk(this.game.rnd.pick(sounds))
  }

  create () {
    super.create()

    this.background = null
    this.doorShop = null
    this.arrowRight = null
    this.arrowLeft = null
    this.junkParts = null
    this.toolbox = null

    installBuffa(this, 303, 377, 'junk')
    this.setPile(Number(this.game.mulle.user.myLastPile))
    installToolbox(this)

    this.game.mulle.addAudio('junk')
    this.idleTalk = this.time.addEvent({ delay: 1000, loop: true, callback: () => {
      if (!this.toolbox.isShowing && !this.input.activePointer.isDown &&
          !this.game.mulle.actors.mulle.talkAudio && this.game.rnd.integerInRange(1, 21) === 1) this.chat()
    } })
    //this.subtitles.load()
    this.subtitles.load('carparts')

    this.game.mulle.playAudio('02e010v0')
  }

  saveState () {
    this.savePile()
  }

  shutdown () {
    console.log('junk shutdown')

    this.game.mulle.stopAudio('02e010v0')
    this.idleTalk.remove(false)

    this.saveState()
    this.game.mulle.actors.mulle = null
    super.shutdown()
  }

}

export default JunkState
