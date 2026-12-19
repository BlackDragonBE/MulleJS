import Phaser from 'phaser'
'use strict'

export default {
  onCreate () {
    this.animationHelper.play('normal')
    this.ticket = this.game.mulle.user.hasStuff(this.def.CheckFor.UserStuff[0])
    this.startDock = new Phaser.Math.Vector2(this.x, this.y)
    this.endDock = new Phaser.Math.Vector2(this.opt.EndLoc.x, this.opt.EndLoc.y)
    // 5 px per step; the step counter overshoots one step past EndLoc before docking
    const length = this.startDock.distance(this.endDock)
    this.stepX = (this.endDock.x - this.startDock.x) * 5 / length
    this.stepY = (this.endDock.y - this.startDock.y) * 5 / length
    this.duration = Math.round(length / 5) + 1
    this.progress = this.game.rnd.integerInRange(2, this.duration - 1)
    this.travel = this.game.rnd.pick([-1, 1])
    this.wait = 0
    this.carPoint = new Phaser.Math.Vector2()
    this.moveFerry()
  },

  moveFerry () {
    this.x = this.startDock.x + this.stepX * this.progress
    this.y = this.startDock.y + this.stepY * this.progress
    this.inner.x = this.outer.x = this.x
    this.inner.y = this.outer.y = this.y
  },

  onStep (car) {
    if (!this.wait) {
      this.progress += this.travel
      this.moveFerry()
      if (this.onBoard) car.setCoordinate(this)
      if (this.progress !== 0 && this.progress !== this.duration) return
      this.travel = -this.travel
      this.wait = 15
      this.departed = false
      if (this.onBoard) this.beginTransfer(car, true)
      return
    }
    this.wait--
    if (!this.onBoard && !this.departed && car.showPosition().distance(this) < this.InnerRadius) {
      if (!this.ticket) {
        this.playEffect(0)
        return
      }
      this.wait = 15
      this.beginTransfer(car, false)
    }
    if (this.transfer == null) return
    const t = ++this.transfer / 10
    this.carPoint.set(this.origin.x + this.dx * t, this.origin.y + this.dy * t)
    car.setCoordinate(this.carPoint)
    // Boarding runs 11 ticks (11/10 of the distance to the ferry); leaving runs 10
    if (this.transfer < (this.leaving ? 10 : 11)) return
    this.transfer = null
    if (this.leaving) {
      this.stopFerrySound()
      car.programControl(false)
      this.onBoard = false
      this.departed = true
    } else {
      this.game.mulle.playAudio(this.def.Sounds[1])
      this.ferrySound = this.game.mulle.playAudio(this.def.Sounds[2])
      car.setDirection(this.directionTo(this, this.travel > 0 ? this.endDock : this.startDock))
    }
  },

  beginTransfer (car, leaving) {
    this.leaving = leaving
    this.onBoard = true
    this.origin = new Phaser.Math.Vector2(car.x, car.y)
    this.transfer = 0
    if (leaving) {
      // Ten half-speed steps continue onto land, away from the destination dock.
      this.dx = -this.stepX * this.travel * 10 / 2
      this.dy = -this.stepY * this.travel * 10 / 2
    } else {
      car.setSpeed(0)
      car.programControl(true, true)
      car.setDirection(this.directionTo(car, this))
      this.dx = this.x - car.x
      this.dy = this.y - car.y
    }
  },

  stopFerrySound () {
    if (this.ferrySound) this.ferrySound.stop()
    this.ferrySound = null
  },

  onDestroy () {
    this.stopFerrySound()
  }
}
