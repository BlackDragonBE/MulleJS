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
    fish.addAnimation('blink', [18, 19, 20].map(id => ['93.DXR', id]), 4, true)
    fish.play('blink')
    new MulleBuildCar(this, 376, 360, null, true, false)
    this.play('93e001v0')
    if (!this.givePart(54)) {
      this.allowSkip()
      this.time.delayedCall(3000, () => this.play('93d001v0', () => this.leave()))
      return
    }

    this.game.mulle.user.save()
    const part = this.showPart(54, 14, 469)
    this.play('93d001v0', () => {
      this.play('93d003v0', () => this.leave())
      new blinkThing(this, part)
    })
  }

  leave () {
    this.wait(2, this.exit)
  }
}

export default OceanState
