import MulleSprite from '../objects/sprite'
import MulleScene from './base'

// The studio logo of LBSTART.DXR, one list of [cast member, x, y] per score frame (12 per second), lowest channel first.
const LOGO_FRAMES = [[],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[101,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204]],[[38,320,204],[28,321,193]],[[38,320,204],[29,321,172]],[[38,320,204],[37,228,73]],[[38,320,204],[30,294,169]],[[38,320,204],[31,297,188]],[[38,320,204],[32,292,204]],[[38,320,204],[33,288,204]],[[38,320,204],[34,286,217]],[[38,320,204],[35,285,225]],[[38,320,204],[36,283,224]],[[38,320,204],[39,281,224]],[[38,320,204],[40,291,224]],[[38,320,204],[41,303,225]],[[38,320,204],[42,313,225],[68,161,314]],[[38,320,204],[43,319,224],[67,174,307]],[[38,320,204],[44,321,223],[66,189,309]],[[38,320,204],[45,321,225],[65,198,309]],[[38,320,204],[46,321,225],[64,212,309]],[[38,320,204],[47,321,224],[63,225,309]],[[38,320,204],[48,321,223],[62,235,309]],[[38,320,204],[49,321,225],[61,268,309]],[[38,320,204],[50,323,225],[60,271,309]],[[38,320,204],[51,323,224],[59,282,302]],[[38,320,204],[52,345,223],[58,294,306]],[[38,320,204],[53,352,225],[57,311,305]],[[38,320,204],[56,315,305],[70,359,206]],[[38,320,204],[55,316,305],[71,348,193]],[[38,320,204],[54,316,304],[72,335,174]],[[69,316,225],[73,321,151]],[[69,316,225],[74,321,163]],[[69,316,225],[75,321,194]],[[69,316,225],[76,321,204]],[[69,316,225],[77,321,204]],[[69,316,225],[78,321,204]],[[69,316,225],[79,321,204]],[[69,316,225],[78,321,204]],[[69,316,225],[80,321,204]],[[69,316,225],[81,321,204]],[[69,316,225],[82,321,204]],[[69,316,225],[83,321,204]],[[69,316,225],[84,321,204]],[[69,316,225],[85,321,204]],[[69,316,225],[86,321,204]],[[69,316,225],[87,321,204]],[[69,316,225],[88,321,204]],[[69,316,225],[89,321,204]],[[69,316,225],[90,321,204]],[[69,316,225],[91,321,204]],[[69,316,225],[92,321,204]],[[69,316,225],[105,321,204]],[[69,316,225],[104,321,204]],[[69,316,225],[103,321,204]],[[69,316,225],[102,321,204]],[[69,316,225],[100,321,204]],[[69,316,225],[100,321,204],[97,314,373]],[[69,316,225],[100,321,204],[97,314,373]]]
// Score frames 17-55 of 12.DXR (label Eldmatch): a match is struck and lights the Eld logo. Same format as LOGO_FRAMES.
const MATCH_FRAMES = [[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[51,286,326]],[[52,287,348]],[[53,279,347]],[[54,289,354]],[[55,294,351]],[[56,275,310]],[[58,347,251],[49,270,310],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,310],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[49,270,309],[57,275,364]],[[58,347,251],[56,275,310]],[[58,347,251],[50,269,308],[57,275,364]],[[58,347,251],[56,275,310]],[[59,320,240]]]

const LOGO_SOUND = 'LBVINJ'

class TitleState extends MulleScene {
  show (movie, member, x, y) {
    const sprite = new MulleSprite(this.game, x, y)
    sprite.setDirectorMember(movie, member)
    this.game.add.existing(sprite)
    return sprite
  }

  finish () {
    this.clearTimers()
    this.game.state.start('menu')
  }

  clearTimers () {
    if (this.frameTimer) this.game.time.events.remove(this.frameTimer)
    if (this.exitTimer) this.game.time.events.remove(this.exitTimer)
    this.frameTimer = this.exitTimer = null
  }

  shutdown () {
    if (this.onDown) this.game.input.onDown.remove(this.onDown, this)
    if (this.finish) this.game.input.onDown.remove(this.finish, this)
    this.clearTimers()
    if (this.prompt) {
      this.prompt.destroy(true)
      this.prompt = null
    }
    if (this.soundtrack) this.soundtrack.stop()
  }
}

// No logo animation: this screen only exists because browsers block sound until the first click.
export class IntroState extends TitleState {
  preload () {
    this.game.load.pack('lbstart', 'assets/lbstart.json')
  }

  create () {
    this.game.stage.backgroundColor = '#ffffff'
    this.game.input.onDown.add(this.onDown, this)
    this.showStartPrompt()
  }

  unlockAudio () {
    const sound = this.game.sound
    if (!sound) return
    if (typeof sound.unlock === 'function') sound.unlock()
    if (typeof sound.resumeWebAudioIfSuspended === 'function') sound.resumeWebAudioIfSuspended()
  }

  showStartPrompt () {
    const group = this.game.add.group()
    const button = this.game.add.graphics(0, 0, group)
    button.lineStyle(3, 0x4d8de0)
    button.beginFill(0x1f4f9a)
    button.drawRoundedRect(195, 212, 250, 56, 12)
    button.endFill()
    const label = this.game.add.text(320, 240, 'Klik om te starten', {
      font: 'bold 25px Arial',
      fill: '#ffffff'
    }, group)
    label.anchor.set(0.5)
    this.prompt = group
  }

  onDown () {
    this.unlockAudio()
    this.game.input.onDown.remove(this.onDown, this)
    this.prompt.destroy(true)
    this.prompt = null
    this.playLogo()
  }

  // Score frames 1-71. The last frame stays until the sound ends. A click skips the logo.
  playLogo () {
    const game = this.game
    game.mulle.addAudio('lbstart')
    this.soundtrack = game.mulle.playAudio(LOGO_SOUND, () => this.finish())
    // no sound (it failed to load): show the logo a little longer than the animation
    if (!this.soundtrack) this.exitTimer = game.time.events.add(8000, () => this.finish())
    this.logo = game.add.group()
    this.logoFrame = -1
    // not in the same click that started the logo
    game.time.events.add(300, () => game.input.onDown.add(this.finish, this))
    this.logoTimer = game.time.events.loop(1000 / 12, () => this.showLogoFrame())
    this.showLogoFrame()
  }

  showLogoFrame () {
    if (this.logoFrame === LOGO_FRAMES.length - 1) return
    this.logo.removeAll(true)
    for (const [member, x, y] of LOGO_FRAMES[++this.logoFrame]) {
      const sprite = new MulleSprite(this.game, x, y)
      sprite.setDirectorMember('LBSTART.DXR', member)
      this.logo.add(sprite)
    }
  }

  finish () {
    if (this.soundtrack) {
      this.soundtrack.onStop.removeAll()
      this.soundtrack.stop()
      this.soundtrack = null
    }
    if (this.logoTimer) this.game.time.events.remove(this.logoTimer)
    this.logoTimer = null
    super.finish()
  }

  shutdown () {
    super.shutdown()
    this.game.stage.backgroundColor = '#000000'
  }
}

export class FarewellState extends TitleState {
  preload () {
    if (this.game.mulle.user) this.game.mulle.user.save()
    this.game.load.pack('farewell', 'assets/farewell.json')
    this.game.load.pack('farewellEnd', 'assets/farewellEnd.json')
  }

  create () {
    const game = this.game
    game.mulle.addAudio('farewell')
    this.show('12.DXR', 41, 321, 290)
    // Score positions of credit members 42-48
    const positions = [[321, 276], [319, 156], [321, 276], [321, 273], [330, 278], [320, 240], [320, 240]]
    let index = 0
    const credits = this.show('12.DXR', 42, ...positions[0])
    const next = () => {
      if (index >= positions.length - 1) return false
      index++
      credits.setDirectorMember('12.DXR', 42 + index)
      credits.position.set(...positions[index])
      return true
    }
    this.frameTimer = game.time.events.repeat(3000, 6, next)
    this.soundtrack = game.mulle.playAudio('12e001v0')
    // One click shows the next credit, two clicks within 500 ms jump to the match
    let lastClick = -Infinity
    this.onDown = () => {
      const now = game.time.now
      const double = now - lastClick <= 500
      lastClick = now
      if (double || !next()) this.finish()
    }
    game.input.onDown.add(this.onDown, this)
    this.exitTimer = game.time.events.add(21000, this.finish, this)
  }

  finish () {
    this.clearTimers()
    this.game.input.onDown.remove(this.onDown, this)
    if (this.soundtrack) this.soundtrack.stop()
    this.world.removeAll(true)
    this.soundtrack = this.game.mulle.playAudio('12e002v0')
    this.matchFrame = 0
    this.showMatchFrame()
    this.frameTimer = this.game.time.events.loop(1000 / 12, () => this.showMatchFrame())
  }

  showMatchFrame () {
    if (this.matchFrame === MATCH_FRAMES.length) {
      this.clearTimers()
      this.exitTimer = this.game.time.events.add(500, () => super.finish())
      return
    }
    this.world.removeAll(true)
    for (const [member, x, y] of MATCH_FRAMES[this.matchFrame++]) this.show('12.DXR', member, x, y)
  }
}
