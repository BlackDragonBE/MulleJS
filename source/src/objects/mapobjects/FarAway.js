'use strict'

export default {
  onEnterOuter () {
    this.game.mulle.awardMedal(this.def.SetWhenDone.Medals[0])
    this.onEnterOuter = null
  }
}
