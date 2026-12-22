import DestinationState from './destination'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'

class SolhemState extends DestinationState {
  preload () {
    super.preload()

    this.load.pack('solhem', 'assets/solhem-pack.json')
  }

  create () {
    super.create()

    this.DirResource = '86.DXR'

    this.game.mulle.addAudio('solhem')

    this.car = null

    var background = new MulleSprite(this, 320, 240)
    background.setDirectorMember(this.DirResource, 1)
    this.add.existing(background)

    var hasLadder = this.game.mulle.user.Car.hasPart(173)

    const done = this.game.mulle.user.hasStuff('#FerryTicket')
    if (done || !hasLadder) this.allowSkip()
    else {
      this.game.mulle.user.addStuff('#FerryTicket')
      this.game.mulle.user.addCompletedMission(5)
    }

    if (!done) {
      var car = new MulleBuildCar(this, 257, 344, null, true, false)

      var mulle = new MulleActor(this, 350, 398, 'mulleDefault')
      mulle.play('idle')
      mulle.talkAnimation = 'talkRegular'
      mulle.silenceAnimation = 'idle'
      this.add.existing(mulle)
      this.game.mulle.actors.mulle = mulle

      var miaBody = new MulleActor(this, 277, 246, 'miaBody')
      miaBody.play('idle')
      miaBody.talkAnimation = 'talk'
      miaBody.silenceAnimation = 'idle'
      this.add.existing(miaBody)
      this.game.mulle.actors.miaBody = miaBody

      var miaHead = new MulleActor(this, 535, 336, 'miaHead')
      miaHead.play('idle')
      miaHead.talkAnimation = 'talk'
      miaHead.silenceAnimation = 'idle'
      this.add.existing(miaHead)
      this.game.mulle.actors.miaHead = miaHead

      var cat = new MulleActor(this, 278, 240, 'cat')
      cat.play('idle')
      this.add.existing(cat)
      this.game.mulle.actors.cat = cat

      this.waitLoop(miaHead, this.DirResource, [11, 45], [{ members: [67] }])
      this.standingMulle(mulle)
      this.waitLoop(cat, this.DirResource, [11, 45], [{
        members: [51, 52, 53, 53, 53, 53, 54, 54, 54, 53, 53, 51],
        sounds: ['86e001v0', '86e002v0', '86e003v0']
      }])

      // åh vad bra att du kom mulle
      const askForHelp = () => miaHead.talk('86d002v0', () => {
        if (hasLadder) {
          mulle.talk('86d004v0', () => {
            var ladder = new MulleSprite(this, 0, 0)
            ladder.setDirectorMember(this.DirResource, 3)
            ladder.sortIndex = 12
            car.addChild(ladder)
            car.list.filter(c => c.partId === 173).forEach(c => c.destroy())
            car.sortLayers()

            this.sfx('86e004v0')
            cat.playAnimation('jump1', { onComplete: () => {
              miaBody.setPosition(278, 240)
              miaHead.setPosition(528, 337)

              miaBody.play('catchIntro')

              miaHead.visible = false

              cat.playAnimation('jump2', { onComplete: () => {
                cat.visible = false

                miaBody.playAnimation('catchEnd', { onComplete: () => {
                  miaHead.play('idleCat')
                  miaHead.visible = true

                  miaHead.talkAnimation = 'talkCat'
                  miaHead.silenceAnimation = 'idleCat'

                  // färja
                  new blinkThing(this, this.member(this.DirResource, 21, 424, 443))
                  miaHead.talk('86d005v0', () => {
                    miaHead.visible = false
                    // man tackar
                    mulle.talk('86d006v0', () => this.wait(14, this.exit))
                  })
                } })
              } })
            } })
          })
        } else {
          mulle.talk('86d003v0', () => {
            miaHead.visible = false
            this.wait(14, this.exit)
          })
        }
      })

      // Without the ladder the narrator introduces Mia first
      if (hasLadder) askForHelp()
      else this.play('86d001v0', askForHelp)
    } else {
      var car = new MulleBuildCar(this, 257, 344, null, true, true)

      const miaBody = new MulleActor(this, 277, 246, 'miaBody')
      miaBody.play('idle')
      this.add.existing(miaBody)
      const miaHead = new MulleActor(this, 535, 336, 'miaHead')
      miaHead.play('idle')
      this.add.existing(miaHead)
      this.waitLoop(miaHead, this.DirResource, [11, 45], [{ members: [67] }])

      this.sitMulle(car).talk('86d007v0', () => this.wait(14, this.exit))
    }

    this.game.mulle.playAudio('86e005v0')
  }

  shutdown () {
    super.shutdown()

    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.miaHead = null
    this.game.mulle.actors.miaBody = null
    this.game.mulle.actors.cat = null

    this.game.mulle.stopAudio('86e005v0')
  }
}

export default SolhemState
