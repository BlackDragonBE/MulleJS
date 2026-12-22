/**
 * Director transitions: puppetTransition and the transition channel of the score
 * @module util/transition
 */
import { R } from '../engine/display'

const running = new WeakMap() // scene -> function that ends its transition

/** Whether a transition of the scene is still running (a Director transition holds the playhead) */
export function inTransition (scene) {
  return running.has(scene)
}

export function endTransition (scene) {
  running.get(scene)?.()
}

/**
 * The stage as it is now goes away over `ms`, and what is drawn from here on comes up under it.
 * 'wipeRight' and 'wipeLeft' move the edge that way, 'dissolve' fades.
 * @param {Phaser.Scene} scene
 * @param {'wipeRight'|'wipeLeft'|'dissolve'} type
 * @param {number} ms
 */
export function puppetTransition (scene, type, ms) {
  endTransition(scene)
  const key = 'transition-' + scene.sys.settings.key
  const texture = scene.textures.addDynamicTexture(key, 640 * R, 480 * R, false)
  texture.camera.setZoom(R).centerOn(320, 240)
  texture.fill(scene.cameras.main.backgroundColor.color)
  scene.children.depthSort()
  texture.draw(scene.children.list.filter(o => o.visible))
  texture.render()
  const image = scene.add.image(0, 0, key).setOrigin(0).setScale(1 / R).setDepth(1e5)
  const { width, height } = image
  const tween = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: ms,
    onUpdate: tween => {
      const p = tween.getValue()
      if (type === 'dissolve') image.setAlpha(1 - p)
      else image.setCrop(type === 'wipeRight' ? width * p : 0, 0, width * (1 - p), height)
    },
    onComplete: () => end()
  })
  const end = () => {
    running.delete(scene)
    scene.events.off('shutdown', end)
    tween.remove()
    image.destroy()
    scene.textures.remove(key)
  }
  running.set(scene, end)
  scene.events.once('shutdown', end)
}
