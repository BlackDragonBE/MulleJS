'use strict'

import Cows from './Cows'

export default Object.assign({}, Cows, {
  acceptsHorn (type) {
    return type === 5
  },

  onEnterInner (car) {
    this.game.mulle.stopMedalSound()
    if (car.protest) car.protest.stop()
    Cows.onEnterInner.call(this, car)
  }
})
