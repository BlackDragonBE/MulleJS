import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'

class LuddelabbState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('luddelabb', 'assets/luddelabb-pack.json')
  }

  create () {
    super.create()
    this.game.mulle.addAudio('luddelabb')
    const gift = this.givePart(99)
    this.game.mulle.user.addCompletedMission(6)
    this.member('91.DXR', 1, 320, 240)
    this.play('91e001v0')
    const car = new MulleBuildCar(this, 524, 414, null, true, !gift)
    if (!gift) {
      this.allowSkip()
      this.sitMulle(car).talk('91d007v0', () => this.wait(14, this.exit))
      return
    }

    const part = this.showPart(99, 372, 368)
    const buffa = new MulleActor(this, 432, 355, 'buffa')
    this.add.existing(buffa)
    this.buffaWait(buffa)
    this.play('91d001v0', () => {
      this.play('91d003v0', () => new blinkThing(this, part, () => this.wait(9, this.exit), this))
    })
  }
}

export default LuddelabbState
