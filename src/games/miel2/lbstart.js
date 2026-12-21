// Publisher logo (LBstart.dxr): 72 frames, then go(1, "10"). The last logo frame stays until the jingle has ended;
// a click skips to the end (frame script 1: go("Leave")).
import { PlayheadScene } from './scene'
import { R } from 'engine/display'

const WAIT_FOR_SOUND_FRAME = 71 // BehaviorScript 95: go(the frame) while soundBusy(2)

export default class LogoScene extends PlayheadScene {
  constructor () {
    super('lbstart', 'LBstart', 'lbstart')
    this.movieFile = 'LBSTART.DXR'
  }

  create () {
    super.create()
    this.cameras.main.setBackgroundColor('#ffffff')
    this.input.on('pointerup', () => this.go('Leave'))
    // A browser keeps the sound locked until the first click, so the logo waits for it
    if (!this.sound.locked) return this.begin()
    const prompt = this.add.text(320, 240, 'Klik om te starten', {
      fontFamily: 'Arial', fontSize: '25px', fontStyle: 'bold', color: '#1f4f9a', resolution: R
    }).setOrigin(0.5)
    this.sound.once('unlocked', () => {
      prompt.destroy()
      this.begin()
    })
  }

  begin () {
    this.startPlayhead(1)
  }

  // The jingle is in the sound channel of the score (frame 1)
  onEnter (frame) {
    this.scoreSounds(frame)
  }

  // Frame 1 only holds the click script; the playhead runs through frames 2-70
  frameOp (frame) {
    return frame < WAIT_FOR_SOUND_FRAME ? 'next' : super.frameOp(frame)
  }

  loop () {
    if (this.score && this.labelFrames) super.loop()
  }

  onLeave () {
    this.game.mulle.goto('start')
  }
}
