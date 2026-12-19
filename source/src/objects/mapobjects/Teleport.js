'use strict'

export default {
  onStep (car) {
    if (!this.enteredInner) return
    const border = this.opt.WhichBorder
    const { x, y } = car.showPosition()
    if ((border === 1 && x > 611) || (border === 2 && y > 375) ||
        (border === 3 && x < 29) || (border === 4 && y < 29)) {
      if (this.opt.ToWorld && this.opt.ToWorld !== car.scene.activeWorld.WorldId) car.scene.loadWorld(this.opt.ToWorld)
      car.scene.changeMap(this.opt.ToMap, true)
      car.setCoordinate(this.opt.ToLoc)
    }
  }
}
