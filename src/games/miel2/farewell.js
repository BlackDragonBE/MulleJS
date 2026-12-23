// Farewell (movie 13): the quit screen. Pictures follow each other with a sound on every other frame and a
// wait of 7, 3 or 1 seconds (frame scripts 10, 31, 32). A click goes on to the next frame, a double click jumps to
// label Eldmatch (the match logo). Clicks stop counting once the frame script 9 has run (frame 21).
// The frames 2-19 come in with a 400 ms "wipe left" transition (member 6).
// The original quits the projector; in the browser the game starts over at the start scene.
import { PlayheadScene } from './scene'

const SOUND_SCRIPT = 4 // puppetSound(2, "04e004v0") on exitFrame
const ALREADY_DONE_SCRIPT = 9 // sets gAlreadyDone
const WAIT_SECONDS = { 10: 7, 31: 3, 32: 1 } // `go(the frame)` until the ticks have passed
const DOUBLE_CLICK_MS = 500

export default class FarewellScene extends PlayheadScene {
  /** A film: it gets a skip button */
  get film () {
    return true
  }

  constructor () {
    super('farewell', '13')
  }

  create () {
    super.create()
    this.alreadyDone = false
    this.lastClick = -Infinity
    this.input.on('pointerup', () => this.click())
    this.startPlayhead(1)
  }

  transitionAt (frame) {
    if (frame >= 2 && frame <= 19) return ['wipeLeft', 400]
  }

  // The sound channel of the score: the speech starts at frame 1, the jingle at the match (Eldmatch)
  onEnter (frame) {
    this.scoreSounds(frame)
    const script = this.scriptAt(frame)
    // beginSprite of the wait scripts. Their spans are one frame long (59 and 60 have one each).
    if (script && WAIT_SECONDS[script[2]]) this.holdUntil = this.time.now + WAIT_SECONDS[script[2]] * 1000
  }

  /** MovieScript mouseUp */
  click () {
    if (this.alreadyDone || this.left) return
    const now = this.time.now
    const double = now - this.lastClick <= DOUBLE_CLICK_MS
    this.lastClick = now
    // The first click of a double click may still be waiting for the next tick: the match wins
    if (double) this.pendingGo = null
    this.go(double ? 'Eldmatch' : this.frame + 1)
  }

  frameOp (frame) {
    const script = this.scriptAt(frame)
    if (!script) return 'next'
    if (WAIT_SECONDS[script[2]]) return 'wait'
    if (script[2] === SOUND_SCRIPT) return 'sound'
    if (script[2] === ALREADY_DONE_SCRIPT) return 'done'
    return 'next'
  }

  scriptOp (kind) {
    switch (kind) {
      case 'wait': return this.time.now < this.holdUntil ? this.frame : this.frame + 1
      case 'sound':
        this.play('04e004v0')
        return this.frame + 1
      case 'done':
        this.alreadyDone = true
        return this.frame + 1
    }
  }

  onLeave () {
    this.game.mulle.goto('start')
  }
}
