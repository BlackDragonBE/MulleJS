'use strict'

export default {
  onCreate () {
    this.bridgeFrame = 0
    this.opening = 1
    this.wait = 0
    this.animationHelper.show(this.def.FrameList.normal[0])
  },

  onEnterInner (car) {
    car.saveData(1)
  },

  onStep (car) {
    // Only the 17-tick dwell at the lowered end allows traffic.
    if (this.enteredInner && !(this.wait && this.opening === 1)) {
      car.restoreData()
      car.setSpeed(0)
    }
    if (this.wait) {
      this.wait--
      return
    }
    const frames = this.def.FrameList.normal
    this.bridgeFrame += this.opening
    if (this.bridgeFrame < 0) {
      if (this.enteredOuter) this.game.mulle.playAudio(this.def.Sounds[0])
      this.bridgeFrame = 0
      this.wait = 17
      this.opening = 1
    } else if (this.bridgeFrame === frames.length - 1) {
      this.wait = 10
      this.opening = -1
    }
    this.animationHelper.show(frames[this.bridgeFrame])
  }
}
