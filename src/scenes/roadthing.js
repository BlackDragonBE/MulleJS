import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import blinkThing from '../util/blinkThing'

class RoadThingState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('roadthing', 'assets/roadthing-pack.json')
  }

  create () {
    super.create()
    const { user, SetWhenDone } = this.game.mulle
    const reward = SetWhenDone || { Cache: ['#RoadThing1'], Parts: [287, '#Random'] }
    const candidate = reward.Parts.find(id => id === '#Random' || !user.hasPart(id))
    const id = candidate === '#Random' ? user.getRandomPart() : candidate
    if (!this.givePart(id)) return this.exit()
    user.Car.addCache(reward.Cache[0])
    user.save()

    this.allowSkip()
    this.game.mulle.addAudio('roadthing')
    this.member('84.DXR', 25, 320, 240)
    const car = new MulleBuildCar(this, 340, 259, null, true, true)
    const part = this.showPart(id, 99, 457)
    this.sitMulle(car).talk('84d001v0', () => this.wait(14, () => new blinkThing(this, part, this.exit, this)))
  }
}

export default RoadThingState
