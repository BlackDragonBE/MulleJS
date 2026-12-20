import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'
import SubtitleLoader from '../objects/SubtitleLoader'

class ViolaState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('viola', 'assets/viola-pack.json')
    this.subtitles = new SubtitleLoader(this.game, 'viola', ['english'])
    this.subtitles.preload()
  }

  create () {
    super.create()
    this.game.mulle.addAudio('viola')
    this.subtitles.load()
    const gift = this.givePart(172)
    this.game.mulle.user.addCompletedMission(7)
    this.play('89e001v0')
    this.member('89.DXR', 1, 320, 240)
    const car = new MulleBuildCar(this, 446, 368, null, true, !gift)
    if (!gift) {
      this.allowSkip()
      car.mulleSit.talk('89d007v0', () => this.exit())
      return
    }

    const tank = this.showPart(172, 3, 456)
    const buffa = new MulleActor(this, 358, 319, 'buffa')
    this.add.existing(buffa)
    buffa.playAnimation('scratch1', { fps: 10, loop: true })
    this.time.delayedCall(1600, () => buffa.play('idle'))
    const window = this.member('89.DXR', 18, 245, 154)
    window.addAnimation('blink', [18, 19, 20].map(id => ['89.DXR', id]), 4, true)
    window.play('blink')
    this.play('89d001v0', () => {
      this.play('89d003v0', () => new blinkThing(this, tank, () => this.wait(9, this.exit), this))
    })
  }
}

export default ViolaState
