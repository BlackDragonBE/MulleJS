// Port of SpriteAnimBH (00.CXT, behavior script 25): the behavior that plays the sound and the animation of a
// sprite in the destination movies. The parameters of every instance come from the score (`anim.behaviors` in
// data/score/<movie>.json, decoded by iso/tools/score_behaviors.py), the frame lists from the AnimChart text
// members (`anim.charts`).
//
// syncTalk: the cue points of the sound (`cue: [[ms, "t" | "s"]]` in the audio sprite data) switch the sprite
// between the talk action (t) and the wait action (s), as spriteCuePassed does in the Lingo.
import { findMember } from './members'
import { random } from './junkview'

const sym = v => String(v).replace(/^#/, '').toLowerCase()

// The cue times come from 16-bit values: a sound longer than 32.7 s has negative times, which are 65536 too small.
export const cueTime = ms => (ms < 0 ? ms + 65536 : ms)

export default class SpriteAnim {
  /**
   * @param {object} scene destination scene (score, sprites, play, setMember, soundLength)
   * @param {object} row behavior row of the score: f, t, s (sprite) and the short parameter keys
   */
  constructor (scene, row) {
    this.scene = scene
    this.row = row
    this.sprite = row.s
    this.object = row.o ?? '#Custom'
    this.frameListMember = row.fl ?? ''
    this.movement = row.mv ?? '#Custom'
    this.customMovement = row.cm ?? ''
    this.firstFrame = row.ff ?? ''
    this.repeatIt = row.rp ?? 0
    this.soundMember = row.sn ?? ''
    this.autoSound = row.as ?? 1
    this.syncTalk = row.sy ?? 0
    this.cueIndex = 0
    this.waitForWhat = sym(row.wf ?? '#none')
    this.doWhat = sym(row.dw ?? '#GoNextFrame')
    this.movePathName = row.mp ?? ''
    this.toLoc = row.tl ?? ''
    this.nrOfSteps = row.ns ?? 0
    this.pathRelative = row.pr ?? 1
    this.active = row.ac ?? 1
    this.frameList = []
    this.soundList = []
    this.actionCounter = 0
    this.listLen = 0
    this.actionActive = 0
    this.pathActive = 0
    this.pathCounter = 0
    this.waitState = 'move'
    this.sound = null // { snd, end } of the sound of the sprite
    this.opSound = null
  }

  get sprites () { return this.scene.sprites }

  /** beginSprite */
  begin () {
    if (this.active) this.init()
  }

  /** endSprite */
  end () {
    this.stopSound(this.sound)
    this.sound = null
  }

  init () {
    const scene = this.scene
    if (sym(this.object) !== 'custom') this.frameListMember = sym(this.object)
    const sprite = scene.sprites[this.sprite]
    this.myLoc = sprite ? [sprite.x, sprite.y] : [0, 0]
    if (sym(this.movement) === 'custom') this.movement = sym(this.customMovement)
    else this.movement = sym(this.movement)
    this.setFirstFrame(sprite)
    this.waitState = 'move'
    const chart = scene.score.anim.charts[(this.frameListMember + 'AnimChart').toLowerCase()]
    this.allFrameLists = chart ? chart.actions : {}
    this.allPathLists = chart ? chart.paths : {}
    this.setAction(this.movement)
    this.showFrameNumber(this.frameList[0])
    this.setPath()
    this.playSound(this.soundMember)
    this.exitFrame()
  }

  // ----- calls of the scene scripts (sendSprite(SP, #setAnimChart ...), the behaviors MulleBH, BuffaBH, RadioBH) -----

  /** setAnimNormal: no talk sync, the end of the action sends #Stopped */
  setNormal () {
    this.repeatIt = 0
    this.syncTalk = 0
    this.waitForWhat = 'anim'
    this.doWhat = 'sendspriteme'
  }

  /** setAnimChart: take the action lists of another chart ("TalkToMe") and restart the action */
  setChart (name) {
    const chart = this.scene.score.anim.charts[(name + 'AnimChart').toLowerCase()]
    if (!chart) {
      console.warn('[miel2]', 'anim chart not found', name)
      return
    }
    this.allFrameLists = chart.actions
    this.allPathLists = chart.paths
    this.setAction(this.movement)
    this.showFrameNumber(this.frameList[0])
  }

  /** setAnimAction: the name is a Lingo symbol, any case */
  setAnimAction (name) {
    this.setAction(sym(name))
  }

  /** setAnimFirstFrame: '' counts from the member that the sprite shows now */
  setAnimFirstFrame (member) {
    this.firstFrame = member
    this.setFirstFrame(this.scene.sprites[this.sprite])
  }

  /** setAnimLoc */
  setLoc (x, y, relative = false) {
    this.myLoc = relative ? [this.myLoc[0] + x, this.myLoc[1] + y] : [x, y]
  }

  /** makeAnimSpeech: say the sound, talk until it ends, then #Stopped */
  makeSpeech (sound) {
    this.repeatIt = 1
    this.syncTalk = 1
    this.playSound(sound)
    this.waitForWhat = 'sound'
  }

  // `firstFrame` becomes the member number to count from: named, or the member the sprite shows now.
  setFirstFrame (sprite) {
    let frame
    if (this.firstFrame) {
      const e = findMember(this.scene.game, this.firstFrame, this.scene.movieFile)
      frame = e && e.frame
    } else {
      frame = sprite && sprite.frame
    }
    this.base = frame && frame.dirFile ? { file: frame.dirFile, num: frame.dirNum } : null
  }

  // `set the member of sprite to member (firstFrame + n - 1)`
  showFrameNumber (n) {
    if (!this.base || n === undefined) return
    const e = this.scene.game.mulle.director.byFileNum.get(this.base.file + '_' + (this.base.num + n - 1))
    const s = this.scene.sprites[this.sprite]
    if (e && s) s.setTexture(e.key, e.name).setVisible(true)
  }

  // ----- sound -----

  playSound (name, channel = 'EFFECT') {
    this.stopSound(this.sound)
    this.sound = null
    if (!name) return
    this.sound = this.scene.playTimed(name, channel)
    this.cueIndex = 0
  }

  // spriteCuePassed: the cues of the sound of this sprite that the sound has passed by now.
  // Every cue also goes to scene.cuePassed (the CuePassed handlers of the frame and sprite scripts).
  checkCues () {
    const s = this.sound
    if (!s || !s.cues || !(this.syncTalk || this.scene.cuePassed)) return
    const elapsed = this.scene.time.now - s.start
    while (this.cueIndex < s.cues.length) {
      const [ms, name] = s.cues[this.cueIndex]
      if (cueTime(ms) > elapsed) break
      this.cueIndex++
      if (s.finished()) continue
      if (this.scene.cuePassed) this.scene.cuePassed(this.sprite, this.cueIndex, String(name))
      if (!this.syncTalk) continue
      const cue = String(name).toLowerCase()
      if (cue === 't') {
        this.setAction('talk')
      } else if (cue === 's') {
        this.waitState = 'move'
        this.setAction('wait')
      }
    }
  }

  stopSound (s) {
    if (s && s.snd && s.snd.stop) s.snd.stop()
  }

  get soundFinished () {
    return !this.sound || this.sound.finished()
  }

  // ----- actions -----

  setAction (move) {
    this.movement = move
    if (move === 'still') this.playSound('')
    let tempFrameList
    if (move === 'wait') {
      const options = this.allFrameLists.wait || []
      if (this.waitState === 'move') {
        tempFrameList = options.length ? [options[0]] : []
        this.waitState = 'still'
      } else {
        const pick = options[options.length > 1 ? random(options.length - 1) : 0]
        tempFrameList = typeof pick === 'string' ? this.allFrameLists[sym(pick)] : [pick]
        this.waitState = 'move'
      }
    } else {
      tempFrameList = this.allFrameLists[move]
    }
    this.frameList = []
    this.soundList = []
    for (const item of tempFrameList || []) {
      if (Array.isArray(item)) {
        const kind = sym(item[0])
        if (kind === 'rndhold') {
          const count = item[2] + random(item[3] - item[2])
          for (let i = 0; i < count; i++) { this.frameList.push(item[1]); this.soundList.push(0) }
        } else if (kind === 'rndframe') {
          this.frameList.push(item[1][random(item[1].length) - 1])
          this.soundList.push(0)
        } else if (kind === 'sound') {
          const snd = item[1][random(item[1].length) - 1]
          this.soundList.push(typeof snd === 'string' ? snd : 0)
        }
        continue
      }
      this.frameList.push(item)
      this.soundList.push(0)
    }
    if (this.waitForWhat === 'anim' && this.doWhat !== 'sendspriteme' && this.movement !== 'wait') {
      this.frameList.push(1)
      this.soundList.push(0)
    }
    this.listLen = this.frameList.length
    this.actionCounter = 0
    this.actionActive = 1
  }

  setPath () {
    this.pathActive = 0
    this.pathCounter = 0
    const toLoc = this.parseLoc(this.toLoc)
    if (this.movePathName) {
      const path = this.allPathLists[this.movePathName.toLowerCase()] || []
      this.nrOfSteps = path.length
      this.movePath = path.map(p => this.pathRelative ? [p[0] + this.myLoc[0], p[1] + this.myLoc[1]] : p)
      this.pathActive = this.nrOfSteps ? 1 : 0
    } else if (toLoc) {
      const diff = this.pathRelative ? toLoc : [toLoc[0] - this.myLoc[0], toLoc[1] - this.myLoc[1]]
      const steps = this.nrOfSteps || 1
      this.nrOfSteps = steps
      this.movePath = []
      for (let n = 1; n <= steps; n++) {
        this.movePath.push([this.myLoc[0] + diff[0] / steps * n, this.myLoc[1] + diff[1] / steps * n])
      }
      this.pathActive = 1
    }
  }

  // "x,y" or "point(x, y)" or "[x, y]"
  parseLoc (text) {
    const m = String(text).match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/)
    return m ? [+m[1], +m[2]] : null
  }

  /** exitFrame */
  exitFrame () {
    if (!this.active) return
    const scene = this.scene
    this.checkCues()
    if (this.pathActive) {
      this.pathCounter++
      this.myLoc = this.movePath[this.pathCounter - 1]
      if (this.pathCounter >= this.nrOfSteps) {
        this.pathActive = 0
        if (this.waitForWhat === 'path') {
          this.doTheWhat()
          return
        }
      }
    }
    const sprite = scene.sprites[this.sprite]
    if (sprite) sprite.setPosition(this.myLoc[0], this.myLoc[1])
    if (this.actionActive) {
      this.actionCounter++
      if (this.autoSound) {
        const snd = this.soundList[this.actionCounter - 1]
        if (typeof snd === 'string') {
          this.stopSound(this.opSound)
          this.opSound = scene.playTimed(snd, 'OPEFFECT')
        }
      }
      this.showFrameNumber(this.frameList[this.actionCounter - 1])
      if (this.actionCounter >= this.listLen) {
        if (this.repeatIt || this.movement === 'wait') {
          this.setAction(this.movement)
        } else if (this.movement === 'still') {
          this.actionCounter = 0
        } else {
          this.actionActive = 0
          if (this.waitForWhat === 'anim') this.doTheWhat()
        }
      }
    }
    if (this.sound && this.waitForWhat === 'sound' && this.sound.finished()) this.doTheWhat()
  }

  doTheWhat () {
    if (this.doWhat === 'gonextframe') this.scene.go(this.scene.frame + 1)
    else if (this.doWhat === 'gonextmarker') this.scene.go('#next')
    else if (this.doWhat === 'sendspriteme' && this.onStopped) this.onStopped()
  }
}
