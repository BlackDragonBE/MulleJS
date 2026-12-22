/**
 * MulleScene base scene
 * @module MulleScene
 */
'use strict'

import Phaser from 'phaser'
import { drawStill } from '../util/cutscene'
import { drawLoadBar } from '../util/loadbar'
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

  /** Asset packs that the scene needs (assets/<name>-pack.json). Scenes set `packs`. */
  packList () {
    return this.packs || []
  }

  preload () {
    for (const pack of this.packList()) this.load.pack(pack, 'assets/' + pack + '-pack.json')

    if (this.game.mulle.activeCutscene) {
      console.log('cutscene', this.scene.key, this.game.mulle.activeCutscene)

      this.cutscene = drawStill(this, this.game.mulle.activeCutscene)

      this.progress = this.add.graphics().setDepth(1e6)
      this.load.on('progress', this.drawProgress, this)
      this.drawProgress(0)
    }
  }

  drawProgress (p) {
    if (this.progress) drawLoadBar(this.progress, p)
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

    this.game.scene.getScene('prefetch').ahead(this)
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
