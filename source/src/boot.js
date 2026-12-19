/**
 * BootState
 * @module boot
 */

import { installSettings } from './util/settings'
import { installCutsceneHold } from './util/cutscene'

class BootState extends Phaser.State {
  preload () {
    this.game.load.image('loading', 'loading.png')
  }

  create () {
    installSettings(this.game)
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

    if (this.game.mulle.networkEnabled) {
      this.game.mulle.net.connect()

      // launch on connect
      this.game.mulle.net.socket.addEventListener('open', (event) => {
        if (this.game.state.current === 'boot') {
          this.game.state.start('load')
        }
      })

      // inform on connection close
      this.game.mulle.net.socket.addEventListener('close', (event) => {
        if (this.game.state.current === 'boot') {
          alert('Server ej tillgänglig, multiplayer avstängt.')

          this.game.state.start('load')
        } else {
          alert('Anslutningen till servern avbröts.')
        }
      })

      // update state
      this.game.state.onStateChange.add((s) => {
        this.game.mulle.net.send({ scene: s })
      })
    } else {
      this.game.state.start('load')
    }
  }
}

export default BootState
