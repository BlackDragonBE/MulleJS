'use strict'

export default {
  onCreate () {
    this.animationHelper.play(this.animationHelper.lists)
  },

  onEnterInner (car) {
    car.setSpeed(0)
    car.stepback(2)
  }
}
