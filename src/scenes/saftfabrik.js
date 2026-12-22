import DestinationState from './destination'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'

class SaftfabrikState extends DestinationState {
  preload () {
    super.preload()

    this.load.pack('saftfabrik', 'assets/saftfabrik-pack.json')
  }

  create () {
    super.create()

    this.DirResource = '87.DXR'

    this.game.mulle.addAudio('saftfabrik')

    this.car = null

    const user = this.game.mulle.user
    const done = user.Car.hasCache('#Lemonade') || user.isMissionCompleted(3)
    const hasTank = user.Car.hasPart(172)

    var background = new MulleSprite(this, 320, 240)
    background.setDirectorMember(this.DirResource, 208)
    this.add.existing(background)
    this.play('02e010v0')

    if (done || !hasTank) this.allowSkip()
    if (done) {
      this.car = new MulleBuildCar(this, 217, 335, null, true, true)
      const sitting = this.sitMulle(this.car)
      this.wait(14, () => sitting.talk('87d007v0', () => this.wait(1, () => {
        sitting.play('vink')
        this.wait(14, this.exit)
      })))
      return
    }
    if (hasTank) {
      user.Car.addCache('#Lemonade')
      user.save()
    }

    var mulle = new MulleActor(this, 496, 332, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle

    this.car = new MulleBuildCar(this, 217, 335, null, true, false)

    var garson = new MulleActor(this, 537, 218, 'garson')
    garson.talkAnimation = 'talk'
    garson.silenceAnimation = 'idle'
    this.add.existing(garson)
    this.game.mulle.actors.garson = garson

    this.standingMulle(mulle)
    this.waitLoop(garson, this.DirResource, [11, 45], [{ members: [18] }])

    const askForHelp = () => garson.talk('87d002v0', () => this.wait(8, () => {
      if (hasTank) {
        // jomenvisst
        mulle.talk('87d004v0', () => {
          var splash = new MulleSprite(this, 320, 241)
          splash.setDirectorMember(this.DirResource, 26)
          this.add.existing(splash)

          var f = []
          for (var i = 0; i < 4; i++) f.push([this.DirResource, 26 + i])
          splash.addAnimation('idle', f, 12, true)

          splash.play('idle')

          // splash sound
          this.play('87e001v0', () => {
            splash.destroy()

            // nu kör du bara rakt fram
            garson.talk('87d005v0', () => {
              // uppfattat
              mulle.talk('87d006v0', () => this.wait(12, this.exit))
            })
          })
        })
      } else {
        // nja
        mulle.talk('87d003v0', () => this.wait(24, this.exit))
      }
    }))

    // Without the tank the narrator introduces Frank first
    if (hasTank) askForHelp()
    else this.play('87d001v0', askForHelp)
  }

  shutdown () {
    super.shutdown()
    this.game.mulle.stopAudio('87e001v0')

    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.garson = null
  }
}

export default SaftfabrikState
