'use strict'

export default {
  onCreate (car) {
    const type = this.game.mulle.user.Car.getProperty('horntype', 0)
    this.horn = car.hornSounds[type - 1]
    this.allowed = this.acceptsHorn(type)
    this.animationHelper.play('normal')
  },

  acceptsHorn (type) {
    return type > 0
  },

  onEnterOuter () {
    this.ambient = this.game.mulle.playAudio(this.def.Sounds[1])
  },

  onExitOuter () {
    if (this.ambient) this.ambient.stop()
    this.ambient = null
  },

  onDestroy () {
    this.onExitOuter()
  },

  onEnterInner (car) {
    if (this.allowed) {
      this.animationHelper.play('Parting', 'Outer')
      this.game.mulle.playAudio(this.horn)
    } else {
      this.playEffect(0)
      car.setSpeed(0)
      car.stepback(2)
      this.enteredInner = false
    }
  },

  onExitInner () {
    if (this.allowed) this.animationHelper.play('Gathering', 'normal')
  }
}
