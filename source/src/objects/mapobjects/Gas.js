'use strict'

export default {
  onCreate () {
    if (this.opt.Show) this.animationHelper.play('normal')
  },

  onEnterInner (car) {
    if (car.getQuickProperty('fuelconsumption') <= 0 && !car.gotElectricEngine) return
    car.setSpeed(0)
    car.Steering = 0
    car.programControl(true)
    car.fillErUp()
    this.playEffect(0)
    this.filling = true
  },

  onStep (car) {
    if (this.filling && !(this.effect && this.effect.isPlaying)) {
      this.filling = false
      car.programControl(false)
    }
  }
}
