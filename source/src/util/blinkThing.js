class blinkThing {
  /**
   *
   * @param {Phaser.Scene} scene
   * @param {Phaser.GameObjects.Sprite} sprite Sprite to blink
   * @param {function} callback - The callback that will be called when the blink ends.
   * @param {object} callbackContext - The context in which the callback will be called.
   */
  constructor (scene, sprite, callback = undefined, callbackContext = this) {
    this.scene = scene
    this.game = scene.game
    this.callback = callback
    this.callbackContext = callbackContext
    this.sound = this.game.mulle.playAudio('00e028v0')
    this.sprite = sprite

    this.blinkSprite()
  }

  blinkSprite (frequency = 2) {
    // 12 fps, 2 blink per frame, 6 blink per second
    const delay = (1000 / 12) * frequency
    this.toggleSprite(delay)
  }

  toggleSprite (delay) {
    this.sprite.visible = !this.sprite.visible
    if (this.sound.isPlaying) { this.scene.time.delayedCall(delay, this.toggleSprite, [delay], this) } else {
      this.sprite.destroy()
      if (this.callback !== undefined) { this.callback.apply(this.callbackContext) }
    }
  }
}

export default blinkThing
