/**
 * MulleState base state
 * @module MulleState
 */
'use strict'

import MulleSprite from '../objects/sprite'

/**
 * MulleState, extension of phaser state
 * @extends Phaser.State
 */
class MulleState extends Phaser.State {
  preload () {
    if (this.game.mulle.activeCutscene) {
      console.log('cutscene', this.key, this.game.mulle.activeCutscene)

      this.cutscene = new MulleSprite(this.game, 320, 240)
      this.cutscene.setDirectorMember('00.CXT', this.game.mulle.activeCutscene)
      this.game.add.existing(this.cutscene)

      this.progress = this.game.add.graphics(0, 0)
    }
  }

  loadRender () {
    if (this.progress) {
      var p = this.game.load.progressFloat / 100

      this.progress.clear()

      this.progress.beginFill('0x333333', 1)
      this.progress.drawRect(640 / 2 - 150, 400, 300, 32)
      this.progress.endFill()

      this.progress.beginFill('0x65C265', 1)
      this.progress.drawRect(640 / 2 - 150, 400, p * 300, 32)
      this.progress.endFill()

      this.progress.beginFill('0x65C265', 1)
    }
  }

  /*
  loadUpdate() {
    console.log('loadUpdate', this.key)
  }
  */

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
  }
}

export default MulleState
