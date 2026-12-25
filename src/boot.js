/**
 * BootState
 * @module boot
 */

import Phaser from 'phaser'
import MulleScene from './scenes/base'
import { installSettings } from './util/settings'
import { installCutsceneHold } from './util/cutscene'
import { installDebugPanel } from './util/debugPanel'
import { installCheatsPanel } from './util/cheatsPanel'
import config from 'games/index'
import { isDirect } from './util/resume'
import { preloadStartPrompt } from './util/startPrompt'

class BootState extends MulleScene {
  early = true

  preload () {
    this.load.image('loading', 'loading.png')
    if (!isDirect()) preloadStartPrompt(this)
  }

  create () {
    const seed = new URLSearchParams(location.search).get('seed')
    if (seed !== null) Phaser.Math.RND.sow([seed])
    installSettings(this.game)
    if (config.devTools) {
      installDebugPanel(this.game)
      installCheatsPanel(this.game)
    }
    installCutsceneHold(this.game)
    // Publish the canvas scale so DOM overlays (name/file inputs) track it
    const updateScale = () => {
      const canvas = this.game.canvas
      const player = document.getElementById('player')
      if (canvas && player) player.style.setProperty('--s', canvas.getBoundingClientRect().width / 640)
    }
    this.scale.on('resize', updateScale)
    window.addEventListener('resize', () => setTimeout(updateScale, 50))
    updateScale()

    this.game.mulle.goto('load')
  }
}

export default BootState
