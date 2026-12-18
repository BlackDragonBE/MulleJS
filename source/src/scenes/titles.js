import MulleSprite from '../objects/sprite'

class TitleState extends Phaser.State {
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
    this.finish()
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
  }

  create () {
    const game = this.game
    game.mulle.addAudio('farewell')
    this.show('12.DXR', 41, 320, 240)
    const credits = this.show('12.DXR', 42, 320, 28)
    credits.pivot.y = 0
    let member = 42
    this.frameTimer = game.time.events.repeat(3000, 6, () => {
      credits.setDirectorMember('12.DXR', ++member)
      credits.pivot.y = 0
    })
    this.soundtrack = game.mulle.playAudio('12e001v0')
    game.input.onDown.addOnce(this.finish, this)
    this.exitTimer = game.time.events.add(21000, this.finish, this)
  }

  finish () {
    this.clearTimers()
    this.game.input.onDown.remove(this.finish, this)
    if (this.soundtrack) this.soundtrack.stop()
    this.soundtrack = this.game.mulle.playAudio('12e002v0')
    this.game.time.events.add(1450, () => super.finish())
  }
}
