'use strict'

export default {
  // The station is already painted into every map background; the object is only a hitbox.
  // Defining onCreate keeps the base class from playing the 'normal' sprite on top of it.
  onCreate () {},

  onEnterInner (car) {
    if (car.getQuickProperty('fuelconsumption') <= 0 && !car.gotElectricEngine) return
    car.setSpeed(0)
    car.Steering = 0
    car.programControl(true)
    car.fillErUp()
    this.scene.startRefill()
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
