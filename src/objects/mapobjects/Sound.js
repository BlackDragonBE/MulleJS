'use strict'

export default {
  onEnterInner () {
    if (this.opt.Sound) this.game.mulle.playAudio(this.opt.Sound)
    this.onEnterInner = null
  }
}
