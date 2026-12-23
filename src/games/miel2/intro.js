// Intro film (movie 12): 584 frames, 18 chapters, told by one long sound. The sound carries 19 cue points; each
// frame script holds the playhead (go(the frame)) and CuePassed in the movie script goes on to the next marker.
// A click or Return ends the film. It ends in the shipyard (01).
import { PlayheadScene } from './scene'

const WRAP = 65536 // the cue times are 16-bit numbers that wrap around in the cast data
const NARRATION = 'sound' // the sound channel of the score starts it at frame 7
const LAST_SCRIPT = 3 // BehaviorScript 3: sound stop 1, go(1, "01.dir")

/** Cue times in milliseconds, in order. The cast data stores them as signed 16-bit values. */
export function cueTimes (cues) {
  const times = []
  let last = 0
  for (const [ms] of cues) {
    let t = ms
    while (t < last) t += WRAP
    times.push(t)
    last = t
  }
  return times
}

export default class IntroScene extends PlayheadScene {
  /** A film: it gets a skip button */
  get film () {
    return true
  }

  constructor () {
    super('intro', '12')
  }

  create () {
    super.create()
    const entry = this.game.mulle.audioIndex.get(NARRATION)
    this.cues = entry ? cueTimes(entry.audio.spritemap[entry.id].data.cue) : []
    this.cueNumber = 0
    this.startedAt = null
    this.input.on('pointerup', () => this.leave())
    this.input.keyboard.on('keydown-ENTER', () => this.leave())
    this.startPlayhead(1)
  }

  /** The frame script of the last frame ends the film; the others hold or go on. */
  frameOp (frame) {
    const script = this.scriptAt(frame)
    return script && script[2] === LAST_SCRIPT ? 'leave' : super.frameOp(frame)
  }

  onEnter (frame) {
    if (this.scoreSounds(frame).length) this.startedAt = this.time.now
  }

  loop () {
    // CuePassed: go(marker(1)) goes to the first marker after the playhead
    const elapsed = this.time.now - this.startedAt
    while (this.startedAt !== null && this.cueNumber < this.cues.length && elapsed >= this.cues[this.cueNumber]) {
      this.cueNumber++
      this.go('#next')
    }
    super.loop()
  }

  onLeave () {
    this.game.mulle.goto('shipyard')
  }
}
