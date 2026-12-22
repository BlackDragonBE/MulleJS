import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import blinkThing from '../util/blinkThing'

class OceanState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('ocean', 'assets/ocean-pack.json')
  }

  create () {
    super.create()
    this.game.mulle.addAudio('ocean')
    this.member('93.DXR', 1, 320, 240)
    const fish = this.member('93.DXR', 18, 221, 212)
    const chart = [...Array(4).fill(18), ...Array(5).fill(19), ...Array(7).fill(20), ...Array(4).fill(19)]
    fish.addAnimation('blink', chart.map(id => ['93.DXR', id]), 12, true)
    fish.play('blink')
    new MulleBuildCar(this, 376, 360, null, true, false)
    this.play('93e001v0')
    if (!this.givePart(54)) {
      this.allowSkip()
      this.time.delayedCall(3000, () => this.play('93d001v0', () => this.wait(12, this.exit)))
      return
    }

    this.game.mulle.user.save()
    const part = this.showPart(54, 14, 469)
    this.play('93d001v0', () => this.wait(12, () => {
      this.play('93d003v0', () => this.wait(12, this.exit))
      new blinkThing(this, part)
    }))
  }
}

export default OceanState
