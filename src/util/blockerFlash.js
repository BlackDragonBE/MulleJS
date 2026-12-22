/**
 * Show which parts are in the way of another part (not in the original games, used by miel1 and miel2)
 * @module util/blockerFlash
 */
import Phaser from 'phaser'

/**
 * Flash the blockers solid red and make the held part see-through, until the returned function is called
 * @param {Phaser.Scene} scene
 * @param {Phaser.GameObjects.Sprite[]} blockers Sprites of the parts in the way
 * @param {Phaser.GameObjects.Sprite[]} held Sprites of the part the player is holding, often on top of the blockers
 * @return {function(): void} Restore the sprites
 */
export function flashBlockers (scene, blockers, held) {
  let red = false
  const flash = () => {
    red = !red
    for (const s of blockers) {
      if (red) s.setTint(0xff2020).setTintMode(Phaser.TintModes.FILL)
      else s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
    }
  }
  flash()
  for (const s of held) s.alpha = 0.4
  const timer = scene.time.addEvent({ delay: 350, loop: true, callback: flash })

  return () => {
    timer.remove(false)
    for (const s of blockers) if (s.active) s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
    for (const s of held) if (s.active) s.alpha = 1
  }
}
