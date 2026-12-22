import DestinationState from './destination'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'

class StureStortandState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('sturestortand', 'assets/sturestortand-pack.json')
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
    const mulle = new MulleActor(this, 351, 234, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    mulle.setScale(-1, 1)
    this.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle
    new MulleBuildCar(this, 41, 301, null, true, false)
    const sture = new MulleActor(this, happy ? 289 : 285, happy ? 165 : 162, happy ? 'stureHappy' : 'stureSad')
    sture.talkAnimation = 'talk'
    sture.silenceAnimation = 'idle'
    this.add.existing(sture)
    this.game.mulle.actors.sture = sture
    this.standingMulle(mulle)
    this.waitLoop(sture, '88.DXR', [11, 45], [{ members: [happy ? 38 : 46] }])
    // The three children blink with the member after their still picture
    const child = (id, x, y) => this.waitLoop(this.member('88.DXR', id, x, y), '88.DXR', [11, 45], [{ members: [id + 1] }])

    if (!delivery) {
      this.allowSkip()
      if (!done) child(92, 441, 237)
      this.play('88d001v0', () => {
        if (done) return this.exit()
        this.wait(6, () => {
          sture.talk('88d002v0', () => {
            this.wait(11, () => mulle.talk('88d003v0', () => this.exit()))
          })
        })
      })
      return
    }

    this.givePart(162)
    user.addCompletedMission(3)
    child(96, 443, 240)
    child(100, 537, 263)
    const tube = this.member('88.DXR', 17, 304, 245)
    tube.addAnimation('fill', [17, 18, 19, 20, 21, 22, 23, 24].map(id => ['88.DXR', id]), 12, true)
    tube.play('fill')
    const part = this.showPart(162, 437, 417)
    this.wait(7, () => {
      sture.talk('88d005v0', () => {
        this.wait(7, () => {
          new blinkThing(this, part, () => {
            this.wait(4, () => {
              mulle.talk('88d006v0', () => this.wait(7, this.exit))
            })
          })
        })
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
