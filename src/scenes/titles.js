import MulleSprite from '../objects/sprite'
import MulleScene from './base'
import { clearSoundEnd } from '../objects/audio'
import { R } from '../engine/display'
import { puppetTransition, endTransition, inTransition } from '../util/transition'

// The studio logo of LBSTART.DXR, one list of [cast member, x, y] per score frame (12 per second), lowest channel first.
const LOGO_FRAMES = [[],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204],[28,321,193]],[[38,320,204],[29,321,172]],[[38,320,204],[37,228,73]],[[38,320,204],[30,294,169]],[[38,320,204],[31,297,188]],[[38,320,204],[32,292,204]],[[38,320,204],[33,288,204]],[[38,320,204],[34,286,217]],[[38,320,204],[35,285,225]],[[38,320,204],[36,283,224]],[[38,320,204],[39,281,224]],[[38,320,204],[40,291,224]],[[38,320,204],[41,303,225]],[[38,320,204],[42,313,225],[68,161,314]],[[38,320,204],[43,319,224],[67,174,307]],[[38,320,204],[44,321,223],[66,189,309]],[[38,320,204],[45,321,225],[65,198,309]],[[38,320,204],[46,321,225],[64,212,309]],[[38,320,204],[47,321,224],[63,225,309]],[[38,320,204],[48,321,223],[62,235,309]],[[38,320,204],[49,321,225],[61,268,309]],[[38,320,204],[50,323,225],[60,271,309]],[[38,320,204],[51,323,224],[59,282,302]],[[38,320,204],[52,345,223],[58,294,306]],[[38,320,204],[53,352,225],[57,311,305]],[[38,320,204],[56,315,305],[70,359,206]],[[38,320,204],[55,316,305],[71,348,193]],[[38,320,204],[54,316,304],[72,335,174]],[[69,316,225],[73,321,151]],[[69,316,225],[74,321,163]],[[69,316,225],[75,321,194]],[[69,316,225],[76,321,204]],[[69,316,225],[77,321,204]],[[69,316,225],[78,321,204]],[[69,316,225],[79,321,204]],[[69,316,225],[78,321,204]],[[69,316,225],[80,321,204]],[[69,316,225],[81,321,204]],[[69,316,225],[82,321,204]],[[69,316,225],[83,321,204]],[[69,316,225],[84,321,204]],[[69,316,225],[85,321,204]],[[69,316,225],[86,321,204]],[[69,316,225],[87,321,204]],[[69,316,225],[88,321,204]],[[69,316,225],[89,321,204]],[[69,316,225],[90,321,204]],[[69,316,225],[91,321,204]],[[69,316,225],[92,321,204]],[[69,316,225],[105,321,204]],[[69,316,225],[104,321,204]],[[69,316,225],[103,321,204]],[[69,316,225],[102,321,204]],[[69,316,225],[100,321,204]],[[69,316,225],[100,321,204],[97,314,373]],[[69,316,225],[100,321,204],[97,314,373]]]
// Score frames 17-55 of 12.DXR (label Eldmatch): a match is struck and lights the Eld logo. Same format as LOGO_FRAMES.
const MATCH_FRAMES = [[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[52,287,348]],[[53,279,347]],[[54,289,354]],[[55,294,351]],[[56,275,310]],[[58,347,251],[49,270,310],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,310],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[59,320,240]]]

const LOGO_SOUND = 'LBVINJ'
// Score positions of the farewell credits, members 42-48
const CREDIT_POSITIONS = [[321, 276], [319, 156], [321, 276], [321, 273], [330, 278], [320, 240], [320, 240]]

class TitleState extends MulleScene {
  show (movie, member, x, y) {
    const sprite = new MulleSprite(this, x, y)
    sprite.setDirectorMember(movie, member)
    this.add.existing(sprite)
    return sprite
  }

  finish () {
    this.clearTimers()
    this.game.mulle.goto('menu')
  }

  clearTimers () {
    if (this.frameTimer) this.frameTimer.remove(false)
    this.frameTimer = null
  }

  shutdown () {
    this.input.off('pointerdown', this.onDown, this)
    this.input.off('pointerdown', this.finish, this)
    this.clearTimers()
    this.prompt = null
    if (this.soundtrack) {
      clearSoundEnd(this.soundtrack)
      this.soundtrack.stop()
    }
  }
}

// No logo animation: this screen only exists because browsers block sound until the first click.
export class IntroState extends TitleState {
  preload () {
    this.load.pack('lbstart', 'assets/lbstart-pack.json')
  }

  create () {
    this.cameras.main.setBackgroundColor('#ffffff')
    this.input.on('pointerdown', this.onDown, this)
    this.showStartPrompt()
  }

  showStartPrompt () {
    const button = this.add.graphics()
    button.fillStyle(0x1f4f9a)
    button.fillRoundedRect(195, 212, 250, 56, 12)
    button.lineStyle(3, 0x4d8de0)
    button.strokeRoundedRect(195, 212, 250, 56, 12)
    const label = this.add.text(320, 240, 'Klik om te starten', {
      fontFamily: 'Arial',
      fontSize: '25px',
      fontStyle: 'bold',
      color: '#ffffff',
      resolution: R
    }).setOrigin(0.5)
    this.prompt = this.add.container(0, 0, [button, label])
  }

  onDown () {
    this.input.off('pointerdown', this.onDown, this)
    this.prompt.destroy(true)
    this.prompt = null
    this.playLogo()
  }

  // Score frames 1-71. The last frame stays while the sound is busy. A click skips the logo.
  playLogo () {
    const game = this.game
    game.mulle.addAudio('lbstart')
    this.soundtrack = game.mulle.playAudio(LOGO_SOUND)
    this.logo = this.add.container(0, 0)
    this.logoFrame = -1
    // not in the same click that started the logo
    this.time.delayedCall(300, () => this.input.on('pointerdown', this.finish, this))
    this.logoTimer = this.time.addEvent({ delay: 1000 / 12, loop: true, callback: this.showLogoFrame, callbackScope: this })
    this.showLogoFrame()
  }

  showLogoFrame () {
    // a transition holds the playhead
    if (inTransition(this)) return
    if (this.logoFrame === LOGO_FRAMES.length - 1) {
      if (!this.soundtrack?.isPlaying) this.finish()
      return
    }
    // score frames 9 and 70
    if (this.logoFrame === 7 || this.logoFrame === 68) puppetTransition(this, 'dissolve', 3200)
    this.logo.removeAll(true)
    for (const [member, x, y] of LOGO_FRAMES[++this.logoFrame]) {
      const sprite = new MulleSprite(this, x, y)
      sprite.setDirectorMember('LBSTART.DXR', member)
      this.add.existing(sprite)
      this.logo.add(sprite)
    }
  }

  finish () {
    if (this.soundtrack) {
      this.soundtrack.stop()
      this.soundtrack = null
    }
    if (this.logoTimer) this.logoTimer.remove(false)
    this.logoTimer = null
    super.finish()
  }
}

export class FarewellState extends TitleState {
  preload () {
    if (this.game.mulle.user) this.game.mulle.user.save()
    this.load.pack('farewell', 'assets/farewell-pack.json')
    this.load.pack('farewellEnd', 'assets/farewellEnd-pack.json')
    this.load.pack('farewellMatch', 'assets/farewellMatch-pack.json')
  }

  create () {
    const game = this.game
    game.mulle.addAudio('farewell')
    game.mulle.addAudio('farewellMatch')
    // Score ch2: member 5, a 634x92 shape at (4,5) under the picture. Its white fills the top of the screen.
    this.add.rectangle(4, 5, 634, 92, 0xffffff).setOrigin(0, 0)
    this.show('12.DXR', 41, 321, 290)
    this.credit = this.show('12.DXR', 42, 320, 240).setVisible(false)
    this.frame = 1
    this.frameTimer = this.time.delayedCall(1000, this.creditFrame, [2], this)
    this.soundtrack = game.mulle.playAudio('12e001v0')
    // One click goes to the next score frame, two clicks within 500 ms jump to the match
    let lastClick = -Infinity
    this.onDown = () => {
      const now = game.loop.time
      const double = now - lastClick <= 500
      lastClick = now
      if (double) this.finish()
      else this.creditFrame(this.frame + 1)
    }
    this.input.on('pointerdown', this.onDown, this)
  }

  // Score frames 2-15: each comes in with a wipe. The even frames are empty, the odd frame after each of
  // them brings the next credit and waits 7 seconds.
  creditFrame (frame) {
    // frame script 4, on leaving an even frame
    if (this.frame % 2 === 0) this.game.mulle.playAudio('12e002v0')
    if (frame > 15) return this.finish()
    this.frameTimer.remove(false)
    this.frame = frame
    puppetTransition(this, 'wipeRight', 500)
    const odd = frame % 2 === 1
    this.credit.setVisible(odd)
    if (odd) {
      const index = (frame - 3) / 2
      this.credit.setDirectorMember('12.DXR', 42 + index)
      this.credit.setPosition(...CREDIT_POSITIONS[index])
    }
    this.frameTimer = this.time.delayedCall(odd ? 7500 : 500, this.creditFrame, [frame + 1], this)
  }

  // Replace everything on the screen with the next picture
  clearScreen () {
    this.children.list.slice().forEach(child => child.destroy())
  }

  finish () {
    this.clearTimers()
    this.input.off('pointerdown', this.onDown, this)
    if (this.soundtrack) this.soundtrack.stop()
    endTransition(this)
    this.soundtrack = null
    this.matchFrame = 0
    this.showMatchFrame()
  }

  showMatchFrame () {
    if (this.matchFrame === MATCH_FRAMES.length) return super.finish()
    this.clearScreen()
    // score frame 19
    if (this.matchFrame === 2) this.soundtrack = this.game.mulle.playAudio('12e003v0')
    for (const [member, x, y] of MATCH_FRAMES[this.matchFrame++]) this.show('12.DXR', member, x, y)
    // the last two frames (54 and 55) have a tempo wait
    const left = MATCH_FRAMES.length - this.matchFrame
    const delay = left === 1 ? 2000 : left === 0 ? 1000 : 1000 / 12
    this.frameTimer = this.time.delayedCall(delay, this.showMatchFrame, [], this)
  }
}
