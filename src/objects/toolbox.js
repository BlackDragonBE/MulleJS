/**
 * MulleToolbox object
 * @module objects/toolbox
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import { pointerWorld } from '../engine/display'
import { coarsePointer } from '../input/tap'

const GRAB = 36

/**
 * Mulle actor, extension of mulle sprite + phaser sprite
 * @extends MulleSprite
 */
class MulleToolbox extends MulleSprite {
  constructor (scene, x, y) {
    super(scene, x, y)

    this.startX = x
    this.startY = y

    this.isShowing = false

    this.setDirectorMember('00.CXT', 97)

    if (coarsePointer) {
      // only a corner of the box shows: a finger gets more room up and to the left
      this.setInteractive(new Phaser.Geom.Rectangle(-GRAB, -GRAB, this.width + GRAB, this.height + GRAB), Phaser.Geom.Rectangle.Contains)
    } else this.setInteractive()


    // ToolBoxBH: slides 4 steps of 11 px at the movie rate
    this.max = 4
    this.step = 11
    this.counter = 0
    this.mode = 'in'
    this.checkForLeave = false
    this.trackRect = new Phaser.Geom.Rectangle(560, 400, 240, 250)

    this.on('pointerover', pointer => {
      // a finger opens the box at once; sliding out under it would move the box away
      if (pointer?.wasTouch) return
      if (this.isShowing) {
        if (this.mode === 'out') {
          this.mode = 'in'
          this.counter = this.max - this.counter
        }
        return
      }

      this.checkForLeave = true

      if (this.mode === 'in') {
        if (this.counter < 4) this.game.mulle.playAudio('00e040v0')
        this.mode = 'out'
        this.counter = this.max - this.counter
      }
    })

    // Opens the dialog, or closes the open one
    this.on('pointerup', () => {
      this.counter = 0
      this.mode = 'out'
      this.x = this.startX - this.max * this.step
      this.toggleToolbox()
    })

    this.slideTimer = scene.time.addEvent({ delay: 1000 / 12, loop: true, callback: () => this.tick() })
  }

  tick () {
    if (this.checkForLeave) {
      const pointer = pointerWorld(this.scene)

      if (!this.trackRect.contains(pointer.x, pointer.y)) {
        this.checkForLeave = false
        if (this.mode === 'out') {
          this.mode = 'in'
          this.counter = this.max - this.counter
        }
      }
    }

    if (this.counter) {
      this.counter--

      if (this.mode === 'in') this.x = this.startX - this.counter * this.step
      else this.x = this.startX - (this.max - this.counter) * this.step
    }
  }

  destroy (...args) {
    if (this.slideTimer) this.slideTimer.remove(false)
    this.slideTimer = null

    super.destroy(...args)
  }

  toggleToolbox () {
    this.isShowing = this.isShowing ? !this.hideToolbox() : this.showToolbox()
  }
}

export default MulleToolbox
