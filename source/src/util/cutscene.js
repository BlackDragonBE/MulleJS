/**
 * Minimum display time for transition stills.
 * The original showed the still while the next movie loaded from disc.
 * Here the load takes about 200 ms, so the picture would only flash.
 * @module cutscene
 */

import Phaser from 'phaser'
import MulleSprite from '../objects/sprite'

const MIN_MS = 1500

export function installCutsceneHold (game) {
  const start = game.mulle.goto
  let holding = false

  game.mulle.goto = (...args) => {
    const id = game.mulle.activeCutscene
    const current = game.mulle.sceneKey()
    if (!id || holding || !current || current === 'boot' || current === 'load') {
      return start(...args)
    }

    holding = true
    // The world scene keeps running during the hold, so stop the car first
    const scene = game.mulle.activeScene
    if (scene && scene.freeze) scene.freeze()
    const still = new MulleSprite(scene, 320, 240)
    still.setDirectorMember('00.CXT', id)
    scene.add.existing(still)

    // swallow input while the still is up
    scene.add.zone(0, 0, 640, 480).setOrigin(0).setInteractive()

    setTimeout(() => {
      holding = false
      start(...args)
    }, MIN_MS)
  }
}
