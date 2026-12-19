/**
 * Minimum display time for transition stills.
 * The original showed the still while the next movie loaded from disc.
 * Here the load takes about 200 ms, so the picture would only flash.
 * @module cutscene
 */

import MulleSprite from '../objects/sprite'

const MIN_MS = 1500

export function installCutsceneHold (game) {
  const start = game.state.start.bind(game.state)
  let holding = false

  game.state.start = (...args) => {
    const id = game.mulle.activeCutscene
    const current = game.state.current
    if (!id || holding || !current || current === 'boot' || current === 'load') {
      return start(...args)
    }

    holding = true
    // The world scene keeps running during the hold, so stop the car first
    const scene = game.state.getCurrentState()
    if (scene && scene.freeze) scene.freeze()
    const still = new MulleSprite(game, 320, 240)
    still.setDirectorMember('00.CXT', id)
    game.add.existing(still)

    // swallow input while the still is up
    const blocker = game.add.sprite(0, 0)
    blocker.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
    blocker.inputEnabled = true

    setTimeout(() => {
      holding = false
      start(...args)
    }, MIN_MS)
  }
}
