// Show boat (showboat.dxr): a film about how to sail, motor or row, shown once for each type of power the boat can
// use. The quay opens it with the list of types that were never driven (`leavingForWhichDrivingMovie` of 00.CXT) and
// the movie goes on to the sea (05) when the list is empty.
//
// Each type has a label (Sail, MOTOR, Oar). A kick_sound frame script starts the next narration (ShowBOAT_NN), the
// cue scripts wait for a time inside it, the KLICK script plays a key click, and the check script after a type goes
// on to the next type of the list. Mouse down leaves the film. The sound channels of the score are empty: every
// sound is started by Lingo (puppetSound in kick_sound and KLICK), so no sound starts from `score.sounds`.
import { PlayheadScene } from './scene'
import { possibleTypes } from './motion'

/** Types of power that the boat has and that the player has not driven yet, in the order of `findPossiblePowers` */
export function undrivenTypes (user, properties) {
  const times = user.lookUpInventory('DrivenTimes') ?? {}
  return possibleTypes(properties).filter(type => !(times[type] >= 1))
}

// The text field "CuePoints" of the movie (member 9): the cue points in milliseconds of narration 1 to 7
const CUE_POINTS = [[], [19000, 22000], [13500], [5000], [5000], [500], [6500, 13000]]
const TYPE_NAMES = { sail: 'Sail', motor: 'Motor', oar: 'Oar' }
const TEMPO_FRAME = 27 // the score sets the tempo to 5 frames a second here
const TEMPO = { start: 12, slow: 5 }

// Member numbers of the frame scripts
const SCRIPT = { snd_wait: 3, kick_sound: 5, cue_wait: 7, klick: 10, cue_loop: 16, check: 18, delete_type: 19 }
const KIND = Object.fromEntries(Object.entries(SCRIPT).map(([kind, member]) => [member, kind]))
const CUE_LOOP_BACK = 7 // cue_loop goes back 7 frames

export default class ShowBoatScene extends PlayheadScene {
  /** A film: it gets a skip button */
  get film () {
    return true
  }

  constructor () {
    super('showboat', 'showboat', 'showboat')
    this.movieFile = 'SHOWBOAT.DXR'
  }

  /** arg: the list of types to show, as `gTmpShowDriving` */
  init (data = {}) {
    super.init(data)
    this.types = Array.isArray(data.arg) ? data.arg.slice() : []
  }

  create () {
    super.create()
    this.kickFrames = this.score.frameScripts.filter(s => s[2] === SCRIPT.kick_sound).map(s => s[0])
    this.soundCounter = 0
    this.cueNumber = 1
    this.cues = []
    this.voice = null
    this.timerStart = 0
    this.tempo = TEMPO.start
    this.tempoCarry = 0
    this.input.on('pointerdown', () => this.leave())
    this.startPlayhead(this.types.length ? this.frameOf(this.types[0]) : 1)
  }

  /** The movie runs at 12 frames a second until the tempo change of frame 27 */
  loop () {
    this.tempoCarry += this.tempo / 12
    if (this.tempoCarry < 1) return
    this.tempoCarry -= 1
    super.loop()
  }

  /** enterFrame of the DeleteType script, and the tempo channel */
  onEnter (frame) {
    if (frame === TEMPO_FRAME) this.tempo = TEMPO.slow
    const script = this.scriptAt(frame)
    if (script && script[0] === frame && KIND[script[2]] === 'delete_type') this.deleteType(frame)
  }

  /** resetSoundCounter(), then the type of this label is marked as shown and counted as driven */
  deleteType (frame) {
    this.soundCounter = this.kickFrames.filter(f => f < frame).length
    const label = Object.keys(this.score.labels).filter(l => this.score.labels[l] <= frame)
      .sort((a, b) => this.score.labels[b] - this.score.labels[a])[0]
    const type = TYPE_NAMES[label.toLowerCase()]
    this.types = this.types.filter(t => t.toLowerCase() !== label.toLowerCase())
    const user = this.game.mulle.user
    const times = user.lookUpInventory('DrivenTimes') ?? { Motor: 0, Sail: 0, Oar: 0 }
    times[type] = (times[type] ?? 0) + 1
    user.setInInventory('DrivenTimes', times)
  }

  frameOp (frame) {
    const script = this.scriptAt(frame)
    return script && KIND[script[2]] ? KIND[script[2]] : 'next'
  }

  /** Milliseconds since the timer was started by kick_sound (`the timer`) */
  timer () {
    return this.time.now - this.timerStart
  }

  /** `getAt(gCueList, gCueCounter)`; a cue that the list does not have never holds the playhead */
  cuePassed () {
    const cue = this.cues[this.cueNumber - 1]
    return cue === undefined || this.timer() >= cue
  }

  soundBusy1 () {
    return !!this.voice && !this.voice.finished()
  }

  scriptOp (kind) {
    const frame = this.frame
    switch (kind) {
      case 'kick_sound': {
        this.soundCounter++
        this.voice = this.playTimed('ShowBOAT_' + String(this.soundCounter).padStart(2, '0'))
        this.cues = CUE_POINTS[this.soundCounter - 1] ?? []
        this.cueNumber = 1
        this.timerStart = this.time.now
        return frame + 1
      }
      case 'snd_wait':
        return this.soundBusy1() ? frame : frame + 1
      case 'cue_wait':
      case 'cue_loop': {
        if (!this.cuePassed()) return kind === 'cue_wait' ? frame : frame - CUE_LOOP_BACK
        this.cueNumber++
        return frame + 1
      }
      case 'klick':
        this.play('SndMouseClick', 'OPEFFECT')
        return frame + 1
      case 'check':
        // Xsnd_wait_ANDCHECK: when the narration ends, the next type of the list or the sea
        if (this.soundBusy1()) return frame
        if (this.types.length) return this.frameOf(this.types[0])
        this.leave()
        return frame
      default:
        return frame + 1
    }
  }

  onLeave () {
    this.game.mulle.goto('world')
  }
}
