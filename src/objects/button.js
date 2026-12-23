/**
 * Button extension
 * @module objects/button
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import { coarsePointer, TOUCH_AREA } from 'input/tap'

/**
 * Mulle button: a sprite with a default and a hover image
 * @extends MulleSprite
 */
class MulleButton extends MulleSprite {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {{imageDefault: array, imageHover: array, soundDefault: string, soundHover: string, click: function}} opt
   */
  constructor (scene, x, y, opt) {
    super(scene, x, y)

    this.opt = opt

    if (this.opt.imageDefault) {
      this.setDirectorMember(this.opt.imageDefault[0], this.opt.imageDefault[1])
      // The hit area stays the size of the default image. The hover image can be smaller
      // (an open door), and a hit area that followed it would make the button flicker.
      // on a touch screen a small button answers in a wider area
      const gx = coarsePointer ? Math.max(0, TOUCH_AREA - this.width) / 2 : 0
      const gy = coarsePointer ? Math.max(0, TOUCH_AREA - this.height) / 2 : 0
      this.hit = { w: this.width + 2 * gx, h: this.height + 2 * gy, ox: this.displayOriginX + gx, oy: this.displayOriginY + gy }
      this.setInteractive(new Phaser.Geom.Rectangle(-gx, -gy, this.hit.w, this.hit.h), Phaser.Geom.Rectangle.Contains)
      this.hit.rect = this.input.hitArea
    }

    this.on('pointerover', this.onInputOverHandler, this)
    this.on('pointerout', this.onInputOutHandler, this)
    this.on('pointerup', this.onInputUpHandler, this)

    this.cursor = 'Click'
  }

  /**
   * Create a button without a texture
   * @param {Phaser.Scene} scene
   * @param {int} x Left
   * @param {int} y Top
   * @param {int} w Width
   * @param {int} h Height
   * @param opt Options
   */
  static fromRectangle (scene, x, y, w, h, opt) {
    const button = new MulleButton(scene, x, y, opt)
    button.setOrigin(0)
    button.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains)
    return button
  }

  setFrame (frame, updateSize, updateOrigin) {
    super.setFrame(frame, updateSize, updateOrigin)
    this.fixHitArea()
    return this
  }

  /**
   * Keep the hit area on the default image after the frame (and its origin) changed
   */
  fixHitArea () {
    // a scene that set its own hit area keeps it
    if (!this.hit || !this.input || this.input.hitArea !== this.hit.rect) return
    const r = this.hit.rect
    r.x = this.displayOriginX - this.hit.ox
    r.y = this.displayOriginY - this.hit.oy
  }

  onInputOverHandler () {
    if (this.cursor) this.game.mulle.cursor.current = this.cursor

    if (this.opt.imageHover) {
      this.setDirectorMember(this.opt.imageHover[0], this.opt.imageHover[1])
    }

    if (this.opt.soundHover) this.game.mulle.playAudio(this.opt.soundHover)
  }

  onInputOutHandler () {
    this.game.mulle.cursor.current = null

    if (this.opt.imageDefault) {
      this.setDirectorMember(this.opt.imageDefault[0], this.opt.imageDefault[1])
    }

    if (this.opt.soundDefault) this.game.mulle.playAudio(this.opt.soundDefault)
  }

  onInputUpHandler () {
    this.opt.click()
  }

  /**
   * Hide the button and stop it from taking input
   */
  hide () {
    this.setVisible(false)
    if (this.input) this.input.enabled = false
  }

  /**
   * Show the button and let it take input again
   */
  show () {
    this.setVisible(true)
    if (this.input) this.input.enabled = true
  }
}

export default MulleButton
