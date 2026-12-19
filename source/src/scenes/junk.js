'use strict'

import MulleState from './base'

import MulleSprite from '../objects/sprite'
import MulleButton from '../objects/button'
import MulleCarPart from '../objects/carpart'
import MulleJunkActor from '../objects/JunkActor'
import { installToolbox, installBuffa } from './garage'
import { addJunkPart, checkPoint, RECTS, inRect, setPartPosition, sortedIds, count } from '../struct/junkpiles'
import SubtitleLoader from '../objects/SubtitleLoader'

class JunkState extends MulleState {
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

    this.game.load.pack('junk', 'assets/junk.json', null, this)
    this.subtitles = new SubtitleLoader(this.game, 'junk', ['english'])
    //this.subtitles.preload()
    this.subtitles.preload('carparts')

    // this.game.load.pack('partdesc', 'assets_new/partdesc.json', null, this);
  }

  savePile () {
    console.log('save junk parts', this.currentPile)

    this.game.mulle.user.Junk['Pile' + this.currentPile] = {}

    this.junkParts.forEach((obj) => {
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

    this.background = new MulleSprite(this.game, 320, 240)
    this.background.setDirectorMember('02.DXR', pile.bg)
    this.game.add.existing(this.background)

    var leftPile = this.currentPile - 1
    if (leftPile < 1) leftPile = 6

    var rightPile = this.currentPile + 1
    if (rightPile > 6) rightPile = 1

    if (this.doorShop) this.doorShop.destroy()

    this.doorShop = new MulleButton(this.game, 320, 240, {
      imageDefault: ['02.DXR', pile.door],
      imageHover: ['02.DXR', pile.door + 1],
      soundDefault: '02e015v0',
      soundHover: '02e016v0',
      click: () => {
        this.game.mulle.activeCutscene = 71
        this.game.state.start('garage')
      }
    })
    this.doorShop.cursorHover = 'Click'
    this.doorShop.cursorDrag = 'MoveIn'
    this.game.add.existing(this.doorShop)

    if (this.arrowRight) this.arrowRight.destroy()

    this.arrowRight = new MulleButton(this.game, 320, 240, {
      imageDefault: ['02.DXR', pile.right],
      imageHover: ['02.DXR', pile.right + 1],
      soundHover: '02e011v0',
      click: () => {
        this.setPile(rightPile)
      }
    })
    this.game.add.existing(this.arrowRight)

    if (this.arrowLeft) this.arrowLeft.destroy()

    this.arrowLeft = new MulleButton(this.game, 320, 240, {
      imageDefault: ['02.DXR', pile.left],
      imageHover: ['02.DXR', pile.left + 1],
      soundHover: '02e011v0',
      click: () => {
        this.setPile(leftPile)
      }
    })

    this.game.add.existing(this.arrowLeft)

    const actor = this.pile_actors[this.currentPile]

    this.game.mulle.actors.mulle = new MulleJunkActor(this.game, actor['mulle']['pos'][0], actor['mulle']['pos'][1], this.currentPile > 3 )
    this.game.add.existing(this.game.mulle.actors.mulle)

    const mulle = this.game.mulle.actors.mulle
    this.mulleBody = new MulleSprite(this.game, mulle.x, mulle.y)
    this.mulleBody.setDirectorMember('02.DXR', num > 3 ? 210 : 209)
    this.game.add.existing(this.mulleBody)

    // Buffa stays between the background and the parts
    if (this.buffa) this.buffa.bringToTop()

    this.junkParts = this.game.add.group()
    const source = 'Pile' + num
    const parts = this.game.mulle.user.Junk[source]
    // PileBH.exitFrame: 10 frames back to the pile, then the part lands
    const slide = (part, to) => {
      part.input.draggable = false
      this.game.add.tween(part).to({ x: to.x, y: to.y }, 10 * 1000 / 12, Phaser.Easing.Linear.None, true)
        .onComplete.addOnce(() => {
          part.input.draggable = true
          if (!mulle.talkAudio) this.game.mulle.playAudio(part.sound_floor)
        })
    }
    const topSeq = () => Math.max(0, ...this.junkParts.children.map(p => p.seq || 0)) + 1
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
      const valid = RECTS[source].some(r => inRect(pointer.x, pointer.y, r)) &&
        checkPoint(this.game, pointer, part.part_id, num)
      if (!valid) slide(part, setPartPosition(this.game, source, part.part_id))
      else if (valid !== true) slide(part, valid)
      else if (!mulle.talkAudio) this.game.mulle.playAudio(part.sound_floor)
      if (valid) part.seq = topSeq()
    }
    sortedIds(parts).forEach((id, i) => {
      const pos = parts[id]
      const part = new MulleCarPart(this.game, id, pos.x, pos.y, true)
      part.seq = i + 1
      part.dropTargets = targets
      part.dropHandler = drop
      this.junkParts.addChild(part)
    })
    if (this.toolbox) this.toolbox.bringToTop()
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

    installBuffa(this, 303, 377)
    this.setPile(Number(this.game.mulle.user.myLastPile))
    installToolbox(this)

    this.game.mulle.addAudio('junk')
    this.idleTalk = this.game.time.events.loop(1000, () => {
      if (!this.toolbox.isShowing && !this.game.input.activePointer.isDown &&
          !this.game.mulle.actors.mulle.talkAudio && this.game.rnd.integerInRange(1, 21) === 1) this.chat()
    })
    //this.subtitles.load()
    this.subtitles.load('carparts')

    this.game.mulle.playAudio('02e010v0')

    /*
    var go_road = new MulleButton(this.game, 320, 240, {
      imageDefault: ['yard-sprites-0', '16'],
      click: () => {
        game.state.start('world')
      }
    })
    this.game.add.existing(go_road)
    */
  }

  shutdown () {
    console.log('junk shutdown')

    this.game.mulle.stopAudio('02e010v0')
    this.game.time.events.remove(this.idleTalk)

    this.savePile()
    this.game.mulle.actors.mulle = null
    super.shutdown()
  }

  render () {
    // if(this.rect) game.debug.geom(this.rect,'#0fffff');
  }
}

export default JunkState
