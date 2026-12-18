'use strict'

export default {
  onEnterOuter (car) {
    car.saveData(1)
  },

  onEnterInner (car) {
    const big = this.opt.HillType === '#BigHill'
    if (!this.game.mulle.user.Car.criteria[big ? 'BigHill' : 'SmallHill']) {
      this.playEffect(big ? 0 : 1)
      car.restoreData()
      car.setSpeed(0)
    } else if (big) {
      this.game.mulle.awardMedal(this.def.SetWhenDone.Medals[0])
    }
  }
}
