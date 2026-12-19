import Phaser from 'phaser'
'use strict'

export default {
  onStep (car) {
    if (!this.enteredInner) return
    const border = this.opt.WhichBorder
    const { x, y } = car.showPosition()
    if ((border === 1 && x > 611) || (border === 2 && y > 375) ||
        (border === 3 && x < 29) || (border === 4 && y < 29)) {
      const target = Phaser.Point.parse(this.opt.ToLoc)
      if (this.opt.ToWorld && this.opt.ToWorld !== car.state.activeWorld.WorldId) car.state.loadWorld(this.opt.ToWorld)
      car.state.changeMap(this.opt.ToMap, true)
      car.setCoordinate(target)
    }
  }
}
