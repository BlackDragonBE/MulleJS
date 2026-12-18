import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'

class StureStortandState extends DestinationState {
  preload () {
    super.preload()
    this.game.load.pack('sturestortand', 'assets/sturestortand.json', null, this)
  }

  create () {
    super.create()
    this.game.mulle.addAudio('sturestortand')
    const user = this.game.mulle.user
    const done = user.isMissionCompleted(3) || user.hasPart(162)
    const delivery = !done && user.Car.hasCache('#Lemonade')
    const happy = done || delivery
    this.member('88.DXR', happy ? 32 : 40, 320, 240)
    this.play('88e001v0')
    const mulle = new MulleActor(this.game, 351, 234, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    mulle.scale.x = -1
    this.game.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle
    this.game.add.existing(new MulleBuildCar(this.game, 41, 301, null, true, false))
    const sture = new MulleActor(this.game, happy ? 289 : 285, happy ? 165 : 162, happy ? 'stureHappy' : 'stureSad')
    sture.talkAnimation = 'talk'
    sture.silenceAnimation = 'idle'
    this.game.add.existing(sture)
    this.game.mulle.actors.sture = sture

    if (!delivery) {
      this.allowSkip()
      this.play('88d001v0', () => {
        if (done) return this.exit()
        sture.talk('88d002v0', () => {
          mulle.talk('88d003v0', () => this.game.time.events.add(1000, this.exit, this))
        })
      })
      return
    }

    this.givePart(162)
    user.addCompletedMission(3)
    const tube = this.member('88.DXR', 17, 304, 245)
    tube.addAnimation('fill', [17, 18, 19, 20, 21, 22, 23].map(id => ['88.DXR', id]), 5, true).play()
    const part = this.showPart(162, 437, 417)
    sture.talk('88d005v0', () => {
      new blinkThing(this.game, part, () => {
        mulle.talk('88d006v0', () => this.game.time.events.add(1000, this.exit, this))
      })
    })
  }

  shutdown () {
    super.shutdown()
    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.sture = null
  }
}

export default StureStortandState
