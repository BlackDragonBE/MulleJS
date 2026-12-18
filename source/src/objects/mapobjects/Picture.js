'use strict'

export default {
  onCreate () {
    this.animationHelper.play(this.opt.FrameList || 'normal')
  }
}
