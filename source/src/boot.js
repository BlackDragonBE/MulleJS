/**
 * BootState
 * @module boot
 */

import { installSettings } from './util/settings'
import { installCutsceneHold } from './util/cutscene'
import { installDebugPanel } from './util/debugPanel'

class BootState extends Phaser.State {
  preload () {
    this.game.load.image('loading', 'loading.png')
  }

  create () {
    const seed = new URLSearchParams(location.search).get('seed')
    if (seed !== null) this.game.rnd.sow([seed])
    installSettings(this.game)
    installDebugPanel(this.game)
    installCutsceneHold(this.game)
    // Fullscreen the container, not the canvas, so the DOM text fields stay visible
    this.game.scale.fullScreenTarget = document.getElementById('stage')
    this.game.scale.fullScreenScaleMode = Phaser.ScaleManager.SHOW_ALL

    this.game.scale.scaleMode = Phaser.ScaleManager.SHOW_ALL
    this.game.scale.refresh()

    // Publish the canvas scale so DOM overlays (name/file inputs) track it
    const updateScale = () => {
      const canvas = this.game.canvas
      const player = document.getElementById('player')
      if (canvas && player) player.style.setProperty('--s', canvas.getBoundingClientRect().width / 640)
    }
    this.game.scale.onSizeChange.add(updateScale)
    window.addEventListener('resize', () => setTimeout(updateScale, 50))
    updateScale()

    this.game.state.start('load')
  }
}

export default BootState
