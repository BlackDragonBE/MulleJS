/**
 * MulleScene base scene
 * @module MulleScene
 */
'use strict'

import Phaser from 'phaser'
import { drawStill } from '../util/cutscene'
import { drawLoadBar } from '../util/loadbar'
import { R } from '../engine/display'
import { lowMemory, loadPack, unloadAtlases } from '../engine/memory'
import { reloadForPlayer } from '../util/resume'
import config from '../games/index'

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
    this.load.off('loaderror', this.loadFailed, this).on('loaderror', this.loadFailed, this)
  }

  /** The loader gave up on a file, after its own retries */
  loadFailed () {
    this.game.mulle.input.block('Een deel van het spel kon niet laden. Controleer je internetverbinding.',
      'Opnieuw proberen', () => reloadForPlayer(this.game))
  }

  /** Asset packs that the scene needs (assets/<name>-pack.json). Scenes set `packs`. */
  packList () {
    return [...(this.early ? [] : config.latePacks), ...(this.packs || [])]
  }

  preload () {
    // The scene before has stopped, so its pictures can go. init() is too early: scenes set up their pack list there.
    if (lowMemory) unloadAtlases(this.game, this)

    for (const pack of this.packList()) loadPack(this.load, pack)

    if (this.game.mulle.activeCutscene) {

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
      this.cutscene.destroy()
      this.game.mulle.activeCutscene = null

      this.progress.destroy()
      this.cutscene = null
      this.progress = null
    }

    if (!this.early) for (const pack of config.latePacks) this.game.mulle.addAudio(pack)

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

  /** True while the player drives or sails: the touch buttons show */
  get driving () {
    return false
  }

  /** Put what the scene shows into the save data. Called when the page is hidden; shutdown() does it too. */
  saveState () {}

  shutdown () {}
}

export default MulleScene
