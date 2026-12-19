import DestinationState from './destination'

import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleActor from '../objects/actor'
import blinkThing from '../util/blinkThing'

/*
 * 90e001v0: Game sound
 * 90d001v0: Doris intro by narrator
 * 90d003v0: After the game
 * 90d007v0: Revisit
 */

class DorisDigitalState extends DestinationState {
  preload () {
    super.preload()

    this.game.load.pack('dorisdigital', 'assets/dorisdigital.json', null, this)
  }

  create () {
    super.create()
    this.DirResource = '90.DXR'

    this.game.mulle.addAudio('dorisdigital')

    const background = new MulleSprite(this.game, 320, 240)
    background.setDirectorMember(this.DirResource, 1)
    this.game.add.existing(background)

    const bgSnd = this.game.mulle.playAudio('90e001v0')
    if (bgSnd) this.sounds.push({ sound: bgSnd, next: null })

    const user = this.game.mulle.user
    const rewarded = !user.hasPart(306) && user.addPart('yard', 306, null, true)
    if (!user.addCompletedMission(4) && rewarded) user.save()
    if (rewarded) {
      this.car = new MulleBuildCar(this.game, 446, 368, null, true, false)
      this.game.add.existing(this.car)

      const part = this.showPart(306, 82, 373)

      const buffa = new MulleActor(this.game, 275, 327, 'buffa')
      buffa.animations.play('idle')
      this.game.add.existing(buffa)
      this.game.mulle.actors.buffa = buffa

      // The game screen shows only while the narrator introduces the game.
      const gameBlink = new MulleSprite(this.game, 320, 240)
      gameBlink.setDirectorMember(this.DirResource, 18)
      this.game.add.existing(gameBlink)
      gameBlink.addAnimation('game', [['90.DXR', 18], ['90.DXR', 19]], 12, true)
      gameBlink.play('game')

      // narrator
      this.play('90d001v0', () => {
        gameBlink.destroy()
        // After game
        this.play('90d003v0', () => {
          new blinkThing(this.game, part, () => this.wait(3, this.exit), this)
        })
      })
    } else { // Revisit
      this.allowSkip()
      this.car = new MulleBuildCar(this.game, 446, 368, null, true, true)
      this.game.add.existing(this.car)
      this.play('90d007v0', () => this.exit())
    }
  }
}
export default DorisDigitalState
