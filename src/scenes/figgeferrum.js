import DestinationState from './destination'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'
import SubtitleLoader from '../objects/SubtitleLoader'

class FiggeFerrumState extends DestinationState {
  packs = ['figgeferrum']

  preload () {
    super.preload()
    this.subtitles = new SubtitleLoader(this.game, 'figgeferrum', ['english', 'swedish'])
    this.subtitles.preload()
  }

  create () {
    super.create()

    this.game.mulle.addAudio('figgeferrum')
    this.subtitles.load()

    this.car = null

    var background = new MulleSprite(this, 320, 240)
    background.setDirectorMember('92.DXR', 1)
    this.add.existing(background)

    const { user, lastSession } = this.game.mulle
    user.setVisited(92)
    const hasDog = user.Car.hasCache('#Dog')
    const isDone = !hasDog && user.isMissionCompleted(1)
    if (hasDog) {
      user.Car.removeCache('#Dog')
      user.Car.addCache('#ExtraTank', 20)
      // 92 Dir: #fuel = #Full. Without a matching tank size the driving scene keeps the fresh car, full of fuel and electricity.
      if (lastSession) lastSession.carMaxFuel = null
      user.addCompletedMission(1)
    } else this.allowSkip()

    this.game.mulle.playAudio('92e002v0')

    if (isDone) {
      // 92d007v0 - mulle intro talk, said by the driver sitting in the car
      this.car = new MulleBuildCar(this, 448, 333, null, true, true)
      const sitting = this.sitMulle(this.car)
      sitting.playAnimation('lookfront', { onComplete: () => sitting.talk('92d007v0', () => this.wait(1, () => {
        sitting.play('vink')
        this.wait(14, this.exit)
      })) })
      return
    }

    var mulle = new MulleActor(this, 95, 300, 'mulleDefault')
    mulle.play('idle')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle

    var buffa = new MulleActor(this, 271, 347, 'buffa')
    buffa.play('idle')
    this.add.existing(buffa)
    this.game.mulle.actors.buffa = buffa

    this.car = new MulleBuildCar(this, 448, 333, null, true, false)

    var figgeBody = new MulleSprite(this, 102, 292)
    figgeBody.setDirectorMember('92.DXR', 16)
    this.add.existing(figgeBody)

    var figgeHead = new MulleActor(this, 102, 292, 'figge')
    this.add.existing(figgeHead)
    this.game.mulle.actors.figge = figgeHead

    this.standingMulle(mulle)
    this.buffaWait(buffa)
    this.waitLoop(figgeHead, '92.DXR', [10, 44], [{ members: [22] }])

    // 92d002v0 - nu har en salka sprungit
    const askForHelp = () => figgeHead.talk('92d002v0', () => {
      if (hasDog) {
        // 92d004v0 - jo visst
        mulle.talk('92d004v0', () => {
          var salka = new MulleActor(this, 200, 363, 'salkaLeft')
          salka.play('idle')
          this.add.existing(salka)

          this.wait(8, () => {
            // 92d005v0 - tack du mulle
            figgeHead.talk('92d005v0', () => {
              this.wait(10, () => {
                var gas = new MulleSprite(this, 168, 413)
                gas.setDirectorMember('92.DXR', 11)
                this.add.existing(gas)
                new blinkThing(this, gas, () => {
                  this.wait(4, () => {
                    // 92d006v0 - tack ska du ha
                    mulle.talk('92d006v0', () => this.wait(8, this.exit))
                  })
                }, this)
              })
            })
          })
        })
      } else {
        // 92d003v0 - nää int har jag sett din hund
        mulle.talk('92d003v0', () => this.wait(13, this.exit))
      }
    })

    // Without the dog the narrator introduces Figge first
    if (hasDog) askForHelp()
    else this.play('92d001v0', askForHelp)
  }

  shutdown () {
    super.shutdown()
    this.game.mulle.stopAudio('92e002v0')

    this.game.mulle.actors.figge = null
    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.buffa = null
  }
}

export default FiggeFerrumState
