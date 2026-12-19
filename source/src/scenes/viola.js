import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'
import SubtitleLoader from '../objects/SubtitleLoader'

class ViolaState extends DestinationState {
  preload () {
    super.preload()
    this.game.load.pack('viola', 'assets/viola.json', null, this)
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
    const car = new MulleBuildCar(this.game, 446, 368, null, true, !gift)
    this.game.add.existing(car)
    if (!gift) {
      this.allowSkip()
      car.mulleSit.talk('89d007v0', () => this.exit())
      return
    }

    const tank = this.showPart(172, 3, 456)
    const buffa = new MulleActor(this.game, 358, 319, 'buffa')
    this.game.add.existing(buffa)
    buffa.animations.play('scratch1', 10, true)
    this.game.time.events.add(1600, () => buffa.animations.play('idle'))
    const window = this.member('89.DXR', 18, 245, 154)
    window.addAnimation('blink', [18, 19, 20].map(id => ['89.DXR', id]), 4, true).play()
    this.play('89d001v0', () => {
      this.play('89d003v0', () => new blinkThing(this.game, tank, () => this.wait(9, this.exit), this))
    })
  }
}

export default ViolaState
