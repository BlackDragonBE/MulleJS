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

    this.load.pack('dorisdigital', 'assets/dorisdigital-pack.json')
  }

  create () {
    super.create()
    this.DirResource = '90.DXR'

    this.game.mulle.addAudio('dorisdigital')

    const background = new MulleSprite(this, 320, 240)
    background.setDirectorMember(this.DirResource, 1)
    this.add.existing(background)

    const bgSnd = this.game.mulle.playAudio('90e001v0')
    if (bgSnd) this.sounds.push({ sound: bgSnd, off: null })

    const user = this.game.mulle.user
    const rewarded = !user.hasPart(306) && user.addPart('yard', 306, null, true)
    if (!user.addCompletedMission(4) && rewarded) user.save()
    if (rewarded) {
      this.car = new MulleBuildCar(this, 446, 368, null, true, false)

      const part = this.showPart(306, 82, 373)

      const buffa = new MulleActor(this, 275, 327, 'buffa')
      this.add.existing(buffa)
      this.game.mulle.actors.buffa = buffa
      this.buffaWait(buffa)

      // The game screen shows only while the narrator introduces the game.
      const gameBlink = new MulleSprite(this, 320, 240)
      gameBlink.setDirectorMember(this.DirResource, 18)
      this.add.existing(gameBlink)
      gameBlink.addAnimation('game', [['90.DXR', 18], ['90.DXR', 19]], 12, true)
      gameBlink.play('game')

      // narrator
      this.play('90d001v0', () => {
        gameBlink.destroy()
        // After game
        this.play('90d003v0', () => {
          new blinkThing(this, part, () => this.wait(3, this.exit), this)
        })
      })
    } else { // Revisit
      this.allowSkip()
      this.car = new MulleBuildCar(this, 446, 368, null, true, true)
      this.sitMulle(this.car)
      this.play('90d007v0', () => this.wait(14, this.exit))
    }
  }
}
export default DorisDigitalState
