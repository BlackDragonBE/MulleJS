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

    this.load.pack('mudcar', 'assets/mudcar-pack.json')
    this.dirResource = '82.DXR'
    this.load.json('JustDoIt_car', 'data/score/82.DXR_JustDoIt_4.json')
    this.load.json('JustDoIt_rope', 'data/score/82.DXR_JustDoIt_5.json')
    this.load.json('MudcarAnimations', 'data/82.DXR-animations.json')
  }

  driverAnimation () {
    const driverHead = DirectorHelper.sprite(this.game, 412, 216, this.dirResource, 26)
    this.driverHead = driverHead
    this.add.existing(driverHead)
    this.car_layer.add(driverHead)

    const frames = this.charts.HelpAnimChart.Actions.help
    directorAnimation.addAnimation(driverHead, 'help', frames, 26, true)
    directorAnimation.addAnimation(driverHead, 'suck', [1, 1, 1, 1, 1, 2, 3, 3, 3, 3, 3, 3, 3, 2], 26)
    // He sighs before he asks for help
    driverHead.playAnimation('suck', { onComplete: () => {
      driverHead.play('help')
      this.play('82d009v0', () => {
        if (this.strong) {
          driverHead.destroy()
          this.strongCar()
        } else {
          this.weakCar()
        }
      })
    } })
  }

  findPart () {
    const mulle = new MulleActor(this, 15, 254, 'mulleDefault')
    this.addBuffa(218, 244)
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle
    this.standingMulle(mulle)

    mulle.talk('82d006v0', () => {
      if (this.partSprite) new blinkThing(this, this.partSprite, () => this.wait(13, this.exit))
      else this.exit()
    })
  }

  addBuffa (x, y) {
    const buffa = new MulleActor(this, x, y, 'buffa')
    this.add.existing(buffa)
    this.buffaWait(buffa)
  }

  strongCar () {
    this.play('82e002v0', () => this.buffaEnterAnimation(-16, 239, this.findPart))

    let strongFrames = this.charts['StrongCarAnimChart']['Actions']['strong']
    directorAnimation.addAnimation(this.rope, 'strong', strongFrames, 34)
    this.rope.playAnimation('strong', { fps: 12, onComplete: () => this.pullCar() })
  }

  pullCar () {
    this.stuckCar.destroy()
    this.rope.destroy()

    const JustDoIt = this.cache.json.get('JustDoIt_car')
    const JustDoItAnimation = new movingAnimation(this, this.dirResource, JustDoIt)
    this.add.existing(JustDoItAnimation.sprite)
    JustDoItAnimation.play()

    const JustDoItRope = this.cache.json.get('JustDoIt_rope')
    const JustDoItRopeAnimation = new movingAnimation(this, this.dirResource, JustDoItRope)
    this.add.existing(JustDoItRopeAnimation.sprite)
    JustDoItRopeAnimation.play()
  }

  weakCar () {
    let weakFrames = this.charts['WeakCarAnimChart']['Actions']['Svag']
    directorAnimation.addAnimation(this.rope, 'weak', weakFrames, 34)

    this.rope.playAnimation('weak', { fps: 12, loop: true })
    this.driverHead.playAnimation('suck', { loop: true })
    this.play('82e001v0', () => {
      this.resetAnimation(this.rope)
      this.resetAnimation(this.driverHead)
      this.buffaEnterAnimation(-37, 218, this.cantDoIt)
    })
  }

  cantDoIt () {
    this.addBuffa(223, 225)
    const mulle = new MulleActor(this, 29, 256, 'mulleDefault')
    mulle.talkAnimation = 'talkRegular'
    mulle.silenceAnimation = 'idle'
    this.add.existing(mulle)
    this.game.mulle.actors.mulle = mulle
    this.standingMulle(mulle)
    mulle.talk('82d003v0', () => this.wait(14, this.exit))
  }

  buffaEnterAnimation (startX, y, next) {
    const sittFrames = this.charts['SittAnimChart']['Actions']['Sitt']
    const frames = sittFrames.map((cast, pos) => ({
      x: startX + 5 * pos,
      y,
      cast: 49 + cast
    }))

    this.buffaAnimation = new movingAnimation(this, this.dirResource, frames)
    this.add.existing(this.buffaAnimation.sprite)
    this.buffaAnimation.play(next, this)
  }

  moose () {
    const mooseFrames = this.charts['MooseAnimChart']['Actions']['Blink']
    const mooseSprite = DirectorHelper.sprite(this.game, 87, 155, this.dirResource, 18)
    this.add.existing(mooseSprite)
    directorAnimation.addAnimation(mooseSprite, 'blink', mooseFrames, 18)
    mooseSprite.playAnimation('blink', { fps: 12, loop: true })
  }

  create () {
    super.create()
    this.game.mulle.addAudio('mudcar')
    this.allowSkip()

    this.background_layer = this.add.container(0, 0)
    this.car_layer = this.add.container(0, 0)

    const background = DirectorHelper.sprite(this.game, 320, 240, this.dirResource, 1)
    this.add.existing(background)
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
    this.add.existing(this.stuckCar)
    this.car_layer.add(this.stuckCar)

    this.rope = DirectorHelper.sprite(this.game, 321, 248, this.dirResource, 34)
    this.add.existing(this.rope)
    this.car_layer.add(this.rope)
    this.charts = this.cache.json.get('MudcarAnimations')
    this.moose()

    this.driverAnimation()
  }

}

export default MudCarState