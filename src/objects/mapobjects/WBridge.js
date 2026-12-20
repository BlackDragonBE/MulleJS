'use strict'

export default {
  onEnterOuter (car) {
    car.saveData(1)
    if (this.broken) {
      car.setSpeed(0)
      car.restoreData()
    }
  },

  onEnterInner (car) {
    if (this.broken) return
    if (this.game.mulle.user.Car.getProperty('weight') < 20) {
      this.game.mulle.awardMedal(6)
      return
    }
    this.broken = true
    this.splashTick = 0
    car.programControl(true)
    car.setSpeed(0)
    this.wasSoundOn = car.soundOn
    car.soundOn = false
    car.stopAudio()
    this.game.mulle.playAudio(this.def.Sounds[0])
  },

  onStep (car) {
    if (this.splashTick == null) return
    // doubleFrames holds the first member of each pair for seven ticks.
    const tick = this.splashTick++
    if (tick === 8) car.visible = false
    const index = Math.floor(tick / 8) * 2 + (tick % 8 === 7 ? 1 : 0)
    const frames = this.animationHelper.lists
    if (index < frames.Splash.length) {
      this.animationHelper.show(frames.Splash[index])
      return
    }
    this.splashTick = null
    this.animationHelper.play('Gone')
    this.game.mulle.playAudio(this.def.Sounds[1])
    car.restoreData()
    car.visible = true
    car.programControl(false)
    car.soundOn = this.wasSoundOn
  }
}
