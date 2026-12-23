// Publisher logo (LBstart.dxr): 72 frames, then go(1, "10"). The last logo frame stays until the jingle has ended;
// a click skips to the end (frame script 1: go("Leave")). Frames 9 and 70 have a 3.2 s "dissolve pixels" transition
// (members 107 and 98), so that the logo keeps step with the jingle.
import { PlayheadScene } from './scene'
import { addStartPrompt, preloadStartPrompt } from '../../util/startPrompt'

const WAIT_FOR_SOUND_FRAME = 71 // BehaviorScript 95: go(the frame) while soundBusy(2)
const TRANSITIONS = { 9: ['dissolve', 3200], 70: ['dissolve', 3200] }

export default class LogoScene extends PlayheadScene {
  /** A film: it gets a skip button */
  get film () {
    return true
  }

  constructor () {
    super('lbstart', 'LBstart', 'lbstart')
    this.movieFile = 'LBSTART.DXR'
  }

  preload () {
    super.preload()
    preloadStartPrompt(this)
  }

  create () {
    super.create()
    this.cameras.main.setBackgroundColor('#ffffff')
    // A browser keeps the sound locked until the first click, so the logo waits for it
    const prompt = addStartPrompt(this, 220)
    this.input.once('pointerdown', () => {
      prompt.destroy(true)
      this.begin()
    })
  }

  begin () {
    // not in the same click that started the logo
    this.time.delayedCall(300, () => this.input.on('pointerdown', () => this.leave()))
    this.startPlayhead(1)
  }

  // The jingle is in the sound channel of the score (frame 1)
  onEnter (frame) {
    this.scoreSounds(frame)
  }

  transitionAt (frame) {
    return TRANSITIONS[frame]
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
