/**
 * Button extension
 * @module objects/button
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'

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
      this.setInteractive()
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

  onInputOverHandler () {
    if (this.cursor) this.game.mulle.cursor.current = this.cursor

    if (this.opt.imageHover) this.setDirectorMember(this.opt.imageHover[0], this.opt.imageHover[1])

    if (this.opt.soundHover) this.game.mulle.playAudio(this.opt.soundHover)
  }

  onInputOutHandler () {
    this.game.mulle.cursor.current = null

    if (this.opt.imageDefault) this.setDirectorMember(this.opt.imageDefault[0], this.opt.imageDefault[1])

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
