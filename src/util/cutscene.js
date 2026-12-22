/**
 * Minimum display time for transition stills.
 * The original showed the still while the next movie loaded from disc.
 * Here the load takes about 200 ms, so the picture would only flash.
 * @module cutscene
 */

import Phaser from 'phaser'
import MulleSprite from '../objects/sprite'

export const MIN_MS = 1500

/**
 * A transition still as the original stage showed it: on black.
 * The stills are opaque in the original (ink copy). The atlas keys out the white of some, so a white sheet lies behind.
 * @param {Phaser.Scene} scene
 * @param {string|number} id Member of 00.CXT, or the name of a member of another movie
 */
export function drawStill (scene, id) {
  const { director } = scene.game.mulle
  const common = director.byFileNum.has('00.CXT_' + id) || director.byFileName.has('00.CXT_' + id)
  const still = new MulleSprite(scene, 320, 240)
  if (common) still.setDirectorMember('00.CXT', id)
  else still.setDirectorMember(id)
  const { x, y, width, height } = still.getBounds()
  return scene.add.container(0, 0, [
    scene.add.rectangle(0, 0, 640, 480, 0x000000).setOrigin(0),
    scene.add.rectangle(x, y, width, height, 0xffffff).setOrigin(0),
    still
  ]).setDepth(1e6)
}

export function installCutsceneHold (game) {
  const start = game.mulle.goto
  let holding = false
  let turn = 0 // the newest goto wins over one that waits for the background loader

  game.mulle.goto = (...args) => {
    const id = game.mulle.activeCutscene
    const current = game.mulle.sceneKey()
    const mine = ++turn
    const prefetch = game.scene.getScene('prefetch')
    if (!id || holding || !current || current === 'boot' || current === 'load') {
      const busy = prefetch.claim(args[0])
      if (!busy) return start(...args)
      busy.then(() => { if (mine === turn) start(...args) })
      return
    }

    holding = true
    // The scene keeps running during the hold, so it stops itself first. It returns the length of its sound.
    const scene = game.mulle.activeScene
    const soundMs = (scene.freeze && scene.freeze()) || 0
    drawStill(scene, id)

    // swallow input while the still is up
    scene.add.zone(0, 0, 640, 480).setOrigin(0).setInteractive()

    // The next scene loads while the still is up
    const hold = new Promise(resolve => setTimeout(resolve, Math.max(MIN_MS, soundMs)))
    Promise.all([hold, prefetch.fetch(args[0])]).then(() => {
      holding = false
      start(...args)
    })
  }
}
