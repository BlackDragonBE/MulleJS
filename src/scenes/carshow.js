'use strict'

import DestinationState from './destination'
import { puppetTransition } from '../util/transition'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'

class CarShowState extends DestinationState {
  preload () {
    super.preload()

    this.load.pack('awards', 'assets/awards-pack.json')

    this.load.pack('carshow', 'assets/carshow-pack.json')
    this.load.pack('carshow-medal', 'assets/carshow-medal-pack.json')
  }

  create () {
    super.create()

    this.game.mulle.addAudio('carshow')
    this.member('94.DXR', 200, 320, 240)

    var judge = new MulleActor(this, 155, 210, 'judge')
    judge.talkAnimation = 'talk'
    judge.silenceAnimation = 'idle'
    this.add.existing(judge)
    this.game.mulle.actors.judge = judge

    const score = this.member('94.DXR', 17, 177, 93)
    score.visible = false

    // The judge welcomes alone; then the car appears, then Mulle.
    var mulle = new MulleActor(this, 89, 337, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    mulle.visible = false
    this.add.existing(mulle)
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
        this.time.delayedCall(1, () => {
          score.visible = false
          mulle.play('idle')
          judge.playAnimation('lowerScore', {
            onComplete: () => {
              if (!medal) return this.exit()
              mulle.talk('94d009v0', () => {
                // The medal swaps between its two pictures while the pling sounds
                const award = this.member('94.DXR', 61, 600, 444)
                award.addAnimation('blink', [62, 62, 61, 61].map(id => ['94.DXR', id]), 12, true)
                award.play('blink')
                this.play('00e028v0', () => this.exit())
              })
            }
          })
        })
      })
    }

    // Mulle turns to the judge: front for 13 frames, then left
    mulle.addAnimation('turn', [...Array(13).fill(271), ...Array(4).fill(283)].map(id => ['00.CXT', id]), 12, false)

    judge.talk('94d003v0', () => {
      // The snapshot for the wipe is taken before the car is added
      puppetTransition(this, 'wipeLeft', 800)
      this.car = new MulleBuildCar(this, 321, 288, null, true, false)
      this.wait(13, () => {
        mulle.visible = true
        mulle.playAnimation('turn', { onComplete: () => judge.play('raiseScore') })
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
