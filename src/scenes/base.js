/**
 * MulleScene base scene
 * @module MulleScene
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from '../objects/sprite'
import { R } from '../engine/display'

/**
 * MulleScene, extension of phaser scene
 * @extends Phaser.Scene
 */
class MulleScene extends Phaser.Scene {
  get game () {
    return this.sys.game
  }

  // Phaser's plugin manager assigns `scene.game`. The unbundled dev build (strict mode) throws on a getter without a setter.
  set game (_) {}

  /**
   * @param {{arg: *}} data Argument passed through game.mulle.goto(key, arg)
   */
  init (data = {}) {
    this.game.mulle.activeScene = this
    this.shutDown = false
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.runShutdown, this)
    this.cameras.main.setZoom(R).centerOn(320, 240)
  }

  preload () {
    if (this.game.mulle.activeCutscene) {
      console.log('cutscene', this.scene.key, this.game.mulle.activeCutscene)

      this.cutscene = new MulleSprite(this, 320, 240)
      this.cutscene.setDirectorMember('00.CXT', this.game.mulle.activeCutscene)
      this.add.existing(this.cutscene)

      this.progress = this.add.graphics()
      this.load.on('progress', this.drawProgress, this)
    }
  }

  drawProgress (p) {
    if (!this.progress) return

    this.progress.clear()

    this.progress.fillStyle(0x333333, 1)
    this.progress.fillRect(640 / 2 - 150, 400, 300, 32)

    this.progress.fillStyle(0x65C265, 1)
    this.progress.fillRect(640 / 2 - 150, 400, p * 300, 32)
  }

  create () {
    if (this.cutscene) {
      console.log('destroy cutscene')
      this.cutscene.destroy()
      this.game.mulle.activeCutscene = null

      this.progress.destroy()
      this.cutscene = null
      this.progress = null
    }

    this.game.mulle.cursor.reset()
  }

  /**
   * Run shutdown() once. game.mulle.goto() calls it before the scene stops, because the engine
   * destroys the scene's display objects before its SHUTDOWN event listeners run.
   */
  runShutdown () {
    if (this.shutDown) return
    this.shutDown = true
    this.shutdown()
  }

  shutdown () {}
}

export default MulleScene
