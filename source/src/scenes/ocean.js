import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import blinkThing from '../util/blinkThing'

class OceanState extends DestinationState {
  preload () {
    super.preload()
    this.game.load.pack('ocean', 'assets/ocean.json', null, this)
  }

  create () {
    super.create()
    this.game.mulle.addAudio('ocean')
    this.member('93.DXR', 1, 320, 240)
    const fish = this.member('93.DXR', 18, 221, 212)
    fish.addAnimation('blink', [18, 19, 20].map(id => ['93.DXR', id]), 4, true).play()
    this.game.add.existing(new MulleBuildCar(this.game, 376, 360, null, true, true))
    this.play('93e001v0')
    if (!this.givePart(54)) {
      this.allowSkip()
      this.game.time.events.add(3000, () => this.play('93d001v0', () => this.leave()))
      return
    }

    this.game.mulle.user.save()
    const part = this.showPart(54, 14, 469)
    this.play('93d001v0', () => {
      this.game.time.events.add(1000, () => {
        this.play('93d003v0', () => this.leave())
        new blinkThing(this.game, part)
      })
    })
  }

  leave () {
    this.game.time.events.add(1000, this.exit, this)
  }
}

export default OceanState
