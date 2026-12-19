import DestinationState from './destination'
import DirectorHelper from '../objects/DirectorHelper'
import directorAnimation from '../util/directorAnimation'
import movingAnimation from '../util/movingAnimation'
import blinkThing from '../util/blinkThing'
import MulleActor from '../objects/actor'

/**
 * Car stuck in mud
 * 82.DXR
 */
class MudCarState extends DestinationState {
  preload () {
    super.preload()

    this.game.load.pack('mudcar', 'assets/mudcar.json', null, this)
    this.dirResource = '82.DXR'
    this.game.load.json('JustDoIt_car', 'data/score/82.DXR_JustDoIt_4.json')
    this.game.load.json('JustDoIt_rope', 'data/score/82.DXR_JustDoIt_5.json')
    this.game.load.json('MudcarAnimations', 'data/82.DXR-animations.json')
  }

  driverAnimation () {
    const driverHead = DirectorHelper.sprite(this.game, 412, 216, this.dirResource, 26)
    this.driverHead = driverHead
    this.car_layer.add(driverHead)

    const frames = this.animations.HelpAnimChart.Actions.help
    directorAnimation.addAnimation(driverHead, 'help', frames, 26, true)
    driverHead.animations.play('help')
    this.play('82d009v0', () => {
      if (this.strong) {
        driverHead.destroy()
        this.strongCar()
      } else {
        // The driver stays on his still frame during the weak pull.
        driverHead.animations.stop()
        driverHead.setDirectorMember(this.dirResource, 26)
        this.weakCar()
      }
    })
  }

  findPart () {
    const mulle = new MulleActor(this.game, 15, 254, 'mulleDefault')
    const buffa = DirectorHelper.sprite(this.game, 218, 244, this.dirResource, 57)
    this.game.add.existing(buffa)

    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.game.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle

    this.game.mulle.actors.mulle.talk('82d006v0', () => {
      if (this.partSprite) new blinkThing(this.game, this.partSprite, this.exit, this)
      else this.exit()
    })
  }

  strongCar () {
    this.play('82e002v0', () => this.buffaEnterAnimation(-16, 239, this.findPart))

    let strongFrames = this.animations['StrongCarAnimChart']['Actions']['strong']
    const strongAnimation = directorAnimation.addAnimation(this.rope, 'strong', strongFrames, 34)
    strongAnimation.onComplete.add(this.pullCar, this)
    this.rope.animations.play('strong', 12)
  }

  pullCar () {
    this.stuckCar.destroy()
    this.rope.destroy()

    const JustDoIt = this.game.cache.getJSON('JustDoIt_car')
    const JustDoItAnimation = new movingAnimation(this.game, this.dirResource, JustDoIt)
    this.game.add.existing(JustDoItAnimation.sprite)
    JustDoItAnimation.play()

    const JustDoItRope = this.game.cache.getJSON('JustDoIt_rope')
    const JustDoItRopeAnimation = new movingAnimation(this.game, this.dirResource, JustDoItRope)
    this.game.add.existing(JustDoItRopeAnimation.sprite)
    JustDoItRopeAnimation.play()
  }

  weakCar () {
    let weakFrames = this.animations['WeakCarAnimChart']['Actions']['Svag']
    directorAnimation.addAnimation(this.rope, 'weak', weakFrames, 34)

    this.rope.animations.play('weak', 12, true)
    this.play('82e001v0', () => {
      this.rope.animations.stop('weak', true)
      this.buffaEnterAnimation(-37, 218, this.cantDoIt)
    })
  }

  cantDoIt () {
    this.game.add.existing(DirectorHelper.sprite(this.game, 223, 225, this.dirResource, 57))
    const mulle = new MulleActor(this.game, 29, 256, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.game.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle
    mulle.talk('82d003v0', () => this.exit())
  }

  buffaEnterAnimation (startX, y, next) {
    const sittFrames = this.animations['SittAnimChart']['Actions']['Sitt']
    const frames = sittFrames.map((cast, pos) => ({
      x: startX + 5 * pos,
      y,
      cast: 49 + cast
    }))

    this.buffaAnimation = new movingAnimation(this.game, this.dirResource, frames)
    this.game.add.existing(this.buffaAnimation.sprite)
    this.buffaAnimation.play(next, this)
  }

  moose () {
    const mooseFrames = this.animations['MooseAnimChart']['Actions']['Blink']
    const mooseSprite = DirectorHelper.sprite(this.game, 87, 155, this.dirResource, 18)
    this.game.add.existing(mooseSprite)
    directorAnimation.addAnimation(mooseSprite, 'blink', mooseFrames, 18)
    mooseSprite.animations.play('blink', 12, true, false)
  }

  create () {
    super.create()
    this.game.mulle.addAudio('mudcar')
    this.allowSkip()

    this.background_layer = this.game.add.group()
    this.car_layer = this.game.add.group()

    const background = DirectorHelper.sprite(this.game, 320, 240, this.dirResource, 1)
    this.background_layer.add(background)

    const user = this.game.mulle.user
    user.Car.addCache('#MudCar')
    this.strong = user.Car.getProperty('strength') > 4
    this.partSprite = null
    if (this.strong) {
      user.Car.addCache('#RescuedMudCar')
      const id = user.getRandomPart()
      if (this.givePart(id)) {
        this.partSprite = this.showPart(id, 412, 326)
        this.background_layer.add(this.partSprite)
      }
    }
    user.save()

    this.stuckCar = DirectorHelper.sprite(this.game, 389, 279, this.dirResource, 43)
    this.car_layer.add(this.stuckCar)

    this.rope = DirectorHelper.sprite(this.game, 321, 248, this.dirResource, 34)
    this.car_layer.add(this.rope)
    this.animations = this.game.cache.getJSON('MudcarAnimations')
    this.moose()

    this.driverAnimation()
  }

}

export default MudCarState