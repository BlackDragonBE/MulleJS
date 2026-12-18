import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import blinkThing from '../util/blinkThing'

class RoadThingState extends DestinationState {
  preload () {
    super.preload()
    this.game.load.pack('roadthing', 'assets/roadthing.json', null, this)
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
    const car = new MulleBuildCar(this.game, 368, 240, null, true, true)
    this.game.add.existing(car)
    const part = this.showPart(id, 150, 400)
    car.mulleSit.talk('84d001v0', () => new blinkThing(this.game, part, this.exit, this))
  }
}

export default RoadThingState
