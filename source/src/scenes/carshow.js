'use strict'

import DestinationState from './destination'
import blinkThing from '../util/blinkThing'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'

class CarShowState extends DestinationState {
  preload () {
    super.preload()

    this.game.load.pack('awards', 'assets/awards.json', null, this)

    this.game.load.pack('carshow', 'assets/carshow.json', null, this)
  }

  create () {
    super.create()

    this.game.mulle.addAudio('carshow')
    this.member('94.DXR', 200, 320, 240)

    var judge = new MulleActor(this.game, 155, 210, 'judge')
    judge.talkAnimation = 'talk'
    judge.silenceAnimation = 'idle'
    this.game.add.existing(judge)
    this.game.mulle.actors.judge = judge

    const score = this.member('94.DXR', 17, 177, 93)
    score.visible = false

    // Frame 2 shows only the judge; the car appears at frame 6, Mulle at frame 9.
    var mulle = new MulleActor(this.game, 89, 337, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    mulle.visible = false
    this.game.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle

    this.play('94e001v0')

    const user = this.game.mulle.user
    user.Car.addCache('#Exhibition')
    if (!user.addCompletedMission(2)) user.save()
    const funnyFactor = user.Car.getProperty('funnyfactor', 0)
    const medal = funnyFactor > 8 && user.addMedal(4)

    var rating

    if (funnyFactor < 2) {
      rating = 1
    } else if (funnyFactor < 3) {
      rating = 2
    } else if (funnyFactor < 5) {
      rating = 3
    } else if (funnyFactor < 7) {
      rating = 4
    } else {
      rating = 5
    }

    // 94d003v0 - welcome
    // 94d004v0 - 5
    // 94d005v0 - 4
    // 94d006v0 - 3
    // 94d007v0 - 2
    // 94d008v0 - 1
    // 94d009v0 - medalj

    var scoreTalk = { 1: '94d008v0', 2: '94d007v0', 3: '94d006v0', 4: '94d005v0', 5: '94d004v0' }

    judge.displayScore = () => {
      judge.talkAnimation = 'talkScore'
      score.setDirectorMember('94.DXR', 16 + rating)
      score.visible = true
      judge.talk(scoreTalk[rating], () => {
        this.game.time.events.add(1, () => {
          score.visible = false
          mulle.animations.play('idle')
          judge.animations.play('lowerScore').onComplete.addOnce(() => {
            if (!medal) return this.exit()
            mulle.talk('94d009v0', () => {
              const award = this.member('94.DXR', 61, 600, 444)
              new blinkThing(this.game, award, this.exit, this)
            })
          })
        })
      })
    }

    const welcome = () => {
      judge.talk('94d003v0', () => {
        this.game.time.events.add(500, () => {
          // Mulle looks at the judge only while the score is lifted and judged.
          mulle.animations.play('lookLeft')
          judge.animations.play('raiseScore')
        })
      })
    }

    this.wait(4, () => {
      this.car = new MulleBuildCar(this.game, 321, 288, null, true, false)
      this.game.add.existing(this.car)
      this.wait(3, () => {
        mulle.visible = true
        mulle.animations.play('idle')
        mulle.talk('94d002v0', welcome)
      })
    })
  }

  shutdown () {
    super.shutdown()

    this.game.mulle.actors.mulle = null
    this.game.mulle.actors.judge = null
  }
}

export default CarShowState
