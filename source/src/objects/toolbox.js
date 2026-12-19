/**
 * MulleToolbox object
 * @module objects/toolbox
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'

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

    this.setInteractive()

    // this.input.useHandCursor = true;

    // ToolBoxBH: slides 4 steps of 11 px at the movie rate
    this.max = 4
    this.step = 11
    this.counter = 0
    this.mode = 'in'
    this.checkForLeave = false
    this.trackRect = new Phaser.Geom.Rectangle(560, 400, 240, 250)

    this.on('pointerover', () => {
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

    this.on('pointerup', () => {
      if (this.isShowing) return

      this.counter = 0
      this.mode = 'out'
      this.x = this.startX - this.max * this.step
      this.toggleToolbox()
    })

    this.slideTimer = scene.time.addEvent({ delay: 1000 / 12, loop: true, callback: () => this.tick() })
  }

  tick () {
    if (this.checkForLeave) {
      const pointer = this.scene.input.activePointer

      if (!this.trackRect.contains(pointer.worldX, pointer.worldY)) {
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
