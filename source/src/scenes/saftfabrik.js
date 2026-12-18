import DestinationState from './destination'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'

class SaftfabrikState extends DestinationState {
  preload () {
    super.preload()

    this.game.load.pack('saftfabrik', 'assets/saftfabrik.json', null, this)
  }

  create () {
    super.create()

    this.DirResource = '87.DXR'

    this.game.mulle.addAudio('saftfabrik')

    this.car = null

    const user = this.game.mulle.user
    const done = user.Car.hasCache('#Lemonade') || user.isMissionCompleted(3)
    const hasTank = user.Car.hasPart(172)

    var background = new MulleSprite(this.game, 320, 240)
    background.setDirectorMember(this.DirResource, 208)
    this.game.add.existing(background)

    if (done || !hasTank) this.allowSkip()
    if (done) {
      this.car = new MulleBuildCar(this.game, 217, 335, null, true, true)
      this.game.add.existing(this.car)
      this.car.mulleSit.talk('87d007v0', () => this.exit())
      return
    }
    if (hasTank) {
      user.Car.addCache('#Lemonade')
      user.save()
    }

    var mulle = new MulleActor(this.game, 496, 332, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.game.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle

    this.car = new MulleBuildCar(this.game, 217, 335, null, true, false)
    this.game.add.existing(this.car)

    var garson = new MulleActor(this.game, 537, 218, 'garson')
    garson.talkAnimation = 'talk'
    garson.silenceAnimation = 'idle'
    this.game.add.existing(garson)
    this.game.mulle.actors.garson = garson

    garson.talk('87d002v0', () => {
      if (hasTank) {
        // jomenvisst
        mulle.talk('87d004v0', () => {
          var splash = new MulleSprite(this.game, 320, 241)
          splash.setDirectorMember(this.DirResource, 26)
          this.game.add.existing(splash)

          var f = []
          for (var i = 0; i < 4; i++) f.push([this.DirResource, 26 + i])
          splash.addAnimation('idle', f, 5, true)

          splash.animations.play('idle')

          // splash sound
          this.game.mulle.playAudio('87e001v0', () => {
            splash.destroy()

            // nu kör du bara rakt fram
            garson.talk('87d005v0', () => {
              // uppfattat
              mulle.talk('87d006v0', () => {
                game.time.events.add(Phaser.Timer.SECOND * 1, () => {
                  this.game.state.start('world')
                })
              })
            })
          })
        })
      } else {
        // nja
        mulle.talk('87d003v0', () => {
          game.time.events.add(Phaser.Timer.SECOND * 1, () => {
            this.game.state.start('world')
          })
        })
      }
    })

  }

  shutdown () {
    super.shutdown()
    this.game.mulle.stopAudio('87e001v0')

    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.garson = null
  }
}

export default SaftfabrikState
