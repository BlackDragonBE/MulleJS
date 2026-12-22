// Base scene of the boat game. One scene is one Director movie.
// It loads the atlas pack `m<movie>` and the score of the movie (data/score/<movie>.json), puts the sprites
// of a frame on the stage, and gives the Lingo-like calls the ported scripts use: setMember, setLoc, play.
import MulleScene from 'scenes/base'
import MulleSprite from 'objects/sprite'
import { MouseMaster, MouseObject } from './mouse'
import { findMember } from './members'
import SpriteAnim from './spriteanim'
import { stretchOf } from './stretch'
import { R } from 'engine/display'
import { puppetTransition, endTransition, inTransition } from 'util/transition'

const FPS = 12 // The tempo of most movies
const CURSOR_MEMBER = /^00b0(0[1-9]|10)v0$/

export default class MielScene extends MulleScene {
  /**
   * @param {string} key Scene key @param {string} movie Movie number, e.g. '03'
   * @param {string} group Atlas group of the movie; 'm<movie>' unless the movie has a name (showboat, lbstart)
   */
  constructor (key, movie, group = 'm' + movie) {
    super(key)
    this.movie = movie
    this.group = group
    this.movieFile = movie + '.DXR'
  }

  preload () {
    super.preload()
    this.load.pack(this.group, 'assets/' + this.group + '-pack.json')
    this.load.json('score' + this.movie, 'data/score/' + this.movie + '.json')
  }

  create () {
    super.create()
    this.score = this.cache.json.get('score' + this.movie)
    // Audio sprites of the movie, when it has sounds
    if (this.cache.json.has(this.group + '-audio')) this.game.mulle.addAudio(this.group)

    this.cameras.main.setBackgroundColor(0x000000)
    this.sprites = {}
    this.scoreChannels = new Set()
    this.mouseMaster = new MouseMaster(this)
    this.loopTime = 0
    this.effects = new Set()
    this.talking = false
    this.talkSound = null
    this.transitionSound = null
    this.frame = 1
    this.anims = new Map()
    this.mulleBH = null
  }

  // ----- sprite behaviors (SpriteAnimBH) -----

  /** Start the SpriteAnimBH behaviors of the score that run in a frame. The scene has no moving playhead: they run for as long as the scene stays. */
  startAnims (frame = 1) {
    this.frame = frame
    for (const row of this.score.anim.behaviors) {
      if (frame < row.f || frame > row.t || this.anims.has(row)) continue
      const anim = new SpriteAnim(this, row)
      this.anims.set(row, anim)
      anim.begin()
    }
  }

  /** The behavior of a sprite */
  animOf (sprite) {
    for (const anim of this.anims.values()) if (anim.sprite === sprite) return anim
    return null
  }

  /** exitFrame of all behaviors */
  tickAnims () {
    for (const anim of Array.from(this.anims.values())) anim.exitFrame()
  }

  endAnims () {
    // Before create() `this.anims` is still the animation state of Phaser, not our Map (a scene left while it loads)
    if (!(this.anims instanceof Map)) return
    for (const anim of this.anims.values()) anim.end()
    this.anims.clear()
  }

  /** `go(...)` of the behaviors. A scene without a moving playhead stays where it is; playhead scenes override it. */
  go () {}

  /** Play a sound; finished() tells when it has ended (a missing sound is finished at once). */
  playTimed (name, channel) {
    const snd = this.play(name, channel)
    if (!snd) return { snd: null, finished: () => true }
    const entry = this.game.mulle.audioIndex.get(name.toLowerCase())
    const map = entry.audio.spritemap[entry.id]
    const start = this.time.now
    const end = start + (map.end - map.start) * 1000
    let done = false
    snd.once('complete', () => { done = true })
    snd.once('stop', () => { done = true })
    return { snd, start, ms: end - start, cues: map.data.cue, finished: () => done || this.time.now >= end }
  }

  /**
   * A sound of the score (or another background sound). A looping member repeats until it is stopped; it does not
   * count for soundBusy(), which would otherwise never end.
   */
  playScoreSound (name) {
    const entry = this.game.mulle.audioIndex.get(name.toLowerCase())
    const map = entry && entry.audio.spritemap[entry.id]
    if (!map || !map.loop) return this.playTimed(name)
    const snd = this.game.mulle.playAudio(name, null, true, true)
    return { snd, start: this.time.now, cues: map.data.cue, finished: () => !snd.isPlaying }
  }

  // ----- transitions -----

  /** The next goto shows this still (util/cutscene.js), with its sound */
  setTransition (picture, sound) {
    this.game.mulle.activeCutscene = picture
    this.transitionSound = sound
  }

  /**
   * Director: go(<label>) before go(1, <movie>). Sprite 119 of the label frame is the still.
   * Does nothing when the score has no still at that label.
   */
  setLabelTransition (label, sound) {
    const frame = this.score.labels[label]
    const span = this.score.sprites[119]?.find(([from, to]) => from <= frame && frame <= to)
    if (!span) return
    const [, name, num] = this.score.refs[span[2]]
    this.setTransition(name || num, sound ?? this.score.sounds.find(([from]) => from === frame)?.[2])
  }

  /** Director puppetTransition and the transition channel of the score, see util/transition */
  puppetTransition (type, ms) {
    puppetTransition(this, type, ms)
  }

  endTransition () {
    endTransition(this)
  }

  /** The hold of the still starts: the movie stops. Returns the length of the transition sound in ms. */
  freeze () {
    this.mouseMaster?.destroy()
    this.mouseMaster = null
    this.stopAll()
    return this.transitionSound ? this.playTimed(this.transitionSound).ms : 0
  }

  /** `set the member of sprite n to member (member(base) + k - 1)` */
  setMemberAt (n, base, k) {
    const e = findMember(this.game, base, this.movieFile)
    const f = e && e.frame
    if (!f || !f.dirFile) return null
    const t = this.game.mulle.director.byFileNum.get(f.dirFile + '_' + (f.dirNum + k - 1))
    if (!t) return null
    return this.lingoSprite(n).setTexture(t.key, t.name).setVisible(true)
  }

  // ----- stage -----

  /**
   * Show the sprites of a frame of the score: a frame number or a label. Sprites that the score had put
   * on the stage and that are not in this frame go away. Sprites that the Lingo sets (scripted) stay as they are.
   */
  showFrame (frame, keep = false) {
    if (typeof frame === 'string') frame = this.score.labels[frame]
    const { director } = this.game.mulle
    const shown = new Set()
    this.spanStart ??= {}
    for (const [channel, spans] of Object.entries(this.score.sprites)) {
      for (const [from, to, ref, x, y, w, h] of spans) {
        if (frame < from || frame > to) continue
        // keep: the playhead moves on inside a sprite span, so what the Lingo did to the sprite stays
        const same = keep && this.spanStart[channel] === from && this.scoreChannels.has(+channel)
        this.spanStart[channel] = from
        if (same) {
          shown.add(+channel)
          continue
        }
        const [file, name, num] = this.score.refs[ref]
        // The mouse cursor is a sprite of the movie; here it is a CSS cursor
        if (CURSOR_MEMBER.test(name)) continue
        // By number, as Director does: some members of a cast share a name
        const e = director.byFileNum.get(file + '_' + num) || director.byFileName.get(file + '_' + name)
        if (!e) continue
        const sprite = this.lingoSprite(+channel).setTexture(e.key, e.name).setPosition(x, y).setVisible(true)
        sprite.setScale(...stretchOf(e.frame, w, h))
        shown.add(+channel)
      }
    }
    for (const channel of this.scoreChannels) if (!shown.has(channel)) this.sprites[channel].setVisible(false)
    this.scoreChannels = shown
  }

  /** The sprite of a Lingo sprite number. It is hidden until it gets a member. */
  lingoSprite (n) {
    let s = this.sprites[n]
    if (!s) {
      s = this.sprites[n] = new MulleSprite(this, 0, 0)
      s.setDepth(n).setVisible(false)
      this.add.existing(s)
    }
    return s
  }

  /** `set the member of sprite n to member name`. 'Dummy' or an empty name hides the sprite. */
  setMember (n, name) {
    const s = this.lingoSprite(n)
    if (!name || name === 'Dummy') {
      s.setVisible(false)
      return s
    }
    const e = findMember(this.game, name, this.movieFile)
    if (!e) {
      console.error('[miel2]', 'member not found', name)
      s.setVisible(false)
      return s
    }
    s.setTexture(e.key, e.name).setScale(1).setVisible(true)
    return s
  }

  setLoc (n, x, y) {
    return this.lingoSprite(n).setPosition(x, y)
  }

  /** Lingo number of the sprite of a spriteList name */
  sp (name) {
    return this.spriteList[name]
  }

  // ----- mouse -----

  /** Make a mouse object. areas: [l, t, r, b] rects. */
  mouseObject (report, areas, layer, options) {
    return new MouseObject(this.mouseMaster, report, areas, layer, options)
  }

  // ----- sound -----

  /**
   * Play a sound. Channels: 'BG' repeats, the others play once. Effects are tracked for soundBusy().
   * @return {Phaser.Sound.BaseSound|false}
   */
  play (name, channel = 'EFFECT') {
    // Some sounds are in movies that are not ported yet
    if (!this.game.mulle.audioIndex.has(name.toLowerCase())) return false
    // Voice clips (NNdNNNvN) are subtitled from site2/data/subtitles/dutch/all.json, as in miel1
    const snd = this.game.mulle.playAudio(name, null, channel !== 'BG', channel === 'BG')
    if (snd && channel !== 'BG') {
      this.effects.add(snd)
      snd.once('complete', () => this.effects.delete(snd))
      snd.once('stop', () => this.effects.delete(snd))
    }
    return snd
  }

  soundBusy () {
    for (const s of this.effects) if (s.isPlaying) return true
    return false
  }

  stopSound (snd) {
    if (snd && snd.stop) snd.stop()
  }

  stopAllEffects () {
    for (const s of Array.from(this.effects)) s.stop()
    this.effects.clear()
  }

  stopAll () {
    this.game.sound.stopAll()
    // A scene that is left while it still loads has no effects set yet
    if (this.effects) this.effects.clear()
  }

  // ----- Mulle talks -----

  get okToTalk () {
    return !this.talking
  }

  /**
   * Mulle says a sound. 'PrioTalk' breaks off what he says; 'NormalTalk' and 'InfoTalk' wait their turn.
   * With a Mulle sprite (`mulleBH`) his mouth moves; the other scenes only play the sound.
   */
  makeMulleTalk (sound, kind = 'PrioTalk') {
    const bh = this.mulleBH
    if (bh) {
      if (!this.game.mulle.audioIndex.has(sound.toLowerCase())) return false
      if (!bh.makeTalk(kind, sound)) return false
      this.talking = true
      return true
    }
    if (this.talking) {
      if (kind !== 'PrioTalk') return false
      this.stopAllEffects()
    }
    const snd = this.play(sound, 'PrioTalk')
    if (!snd) return false
    this.talking = true
    this.talkSound = snd
    const done = () => { if (this.talkSound === snd) { this.talking = false; this.talkSound = null } }
    snd.once('complete', done)
    snd.once('stop', done)
    return true
  }

  // ----- loops -----

  update (_time, delta) {
    if (!this.mouseMaster) return
    this.mouseMaster.update()
    this.loopTime += delta
    const ms = 1000 / this.fps
    while (this.loopTime >= ms) {
      this.loopTime -= ms
      this.loop()
    }
  }

  /** The tempo of the movie */
  get fps () { return FPS }

  /** The Dir `loop` handler: runs `fps` times a second */
  loop () {}

  shutdown () {
    this.endTransition()
    this.endAnims()
    this.stopAll()
    if (this.mouseMaster) this.mouseMaster.destroy()
    this.mouseMaster = null
  }
}

// A movie that runs like Director: the playhead moves one frame per tick (12 a second). The SpriteAnimBH behaviors of
// the score play the sounds and animations and move the playhead when they end; the frame scripts
// (`frameScripts[].op` in the score) hold, jump or leave. A watchdog moves a frame that holds too long.
const HOLD_LIMIT = 12 * 25 // ticks

export class PlayheadScene extends MielScene {
  /** Start the playhead at a frame (number or label). Call it at the end of create(). */
  startPlayhead (start) {
    this.left = false
    this.pendingGo = null
    this.stuck = 0
    this.channelSounds = new Map() // span of the score -> the sound that plays for it
    this.labelFrames = Object.values(this.score.labels).sort((a, b) => a - b)
    this.enter(typeof start === 'number' ? start : this.frameOf(start))
  }

  /** Frame number of a label. Director's go() ignores case. */
  frameOf (label) {
    const labels = this.score.labels
    if (label !== undefined && labels[label] !== undefined) return labels[label]
    const lower = String(label).toLowerCase()
    for (const [name, frame] of Object.entries(labels)) {
      if (name.toLowerCase() === lower) return frame
    }
    console.warn('[miel2]', 'label not found', label, 'in', this.movie)
    return labels.start ?? 1
  }

  /** `go(frame)`, `go("label")` or `go(#next)`. The first call of a frame wins; the sprites call before the frame script. */
  go (target) {
    if (this.pendingGo !== null) return
    if (target === '#next') {
      target = this.labelFrames.find(f => f > this.frame) ?? this.frame + 1
    } else if (typeof target === 'string') {
      target = this.frameOf(target)
    }
    this.pendingGo = target
  }

  /** The playhead arrives at a frame: sprites change, behaviors start and stop. */
  enter (frame) {
    this.frame = frame
    this.stuck = 0
    const transition = this.transitionAt(frame)
    if (transition) this.puppetTransition(...transition)
    this.showFrame(frame, true)
    for (const [row, anim] of this.anims) {
      if (frame < row.f || frame > row.t) {
        anim.end()
        this.anims.delete(row)
      }
    }
    for (const row of this.score.anim.behaviors) {
      if (frame < row.f || frame > row.t || this.anims.has(row)) continue
      const anim = new SpriteAnim(this, row)
      this.anims.set(row, anim)
      anim.begin()
    }
    this.onEnter(frame)
  }

  /** Hook: [type, ms] of the transition channel of the score in a frame, see puppetTransition */
  transitionAt (_frame) {}

  /**
   * The sound channels of the score: a sound starts when the playhead comes into its frames from outside and stops
   * when it leaves them. Returns the sounds that start.
   */
  scoreSounds (frame) {
    for (const [span, sound] of this.channelSounds) {
      if (frame >= span[0] && frame <= span[1]) continue
      this.stopSound(sound.snd)
      this.channelSounds.delete(span)
    }
    const started = []
    for (const span of this.score.sounds) {
      if (frame < span[0] || frame > span[1] || this.channelSounds.has(span)) continue
      const sound = this.playScoreSound(span[2])
      this.channelSounds.set(span, sound)
      started.push(sound)
    }
    return started
  }

  /** Hook: what the scene does when the playhead arrives (the beginSprite of its own scripts) */
  onEnter (_frame) {}

  /** What the frame script of a frame does on exitFrame */
  frameOp (frame) {
    let op = 'next'
    for (const script of this.score.frameScripts) {
      if (script[0] > frame) break
      op = script[4]
    }
    return op
  }

  /** The frame script entry [frame, castLib, member, name, op] that runs in a frame, or null */
  scriptAt (frame) {
    let found = null
    for (const script of this.score.frameScripts) {
      if (script[0] > frame) break
      found = script
    }
    return found && found[2] ? found : null
  }

  /** Hook: a frame script op that the base does not know. Return the next frame or undefined. */
  scriptOp (_kind, _op) {}

  /** The frame that the frame script of the current frame goes to */
  scriptTarget () {
    const op = this.frameOp(this.frame)
    const kind = Array.isArray(op) ? op[0] : op
    switch (kind) {
      case 'hold': return this.frame
      case 'go': return this.frameOf(op[1])
      case 'leave': this.leave(); return this.frame
      case 'soundbusy': return this.soundBusy() ? this.frame : this.frame + 1
      case 'next': return this.frame + 1
      default: return this.scriptOp(kind, op) ?? this.frame + 1
    }
  }

  loop () {
    // A Director transition holds the playhead
    if (this.left || inTransition(this)) return
    this.tickAnims()
    let target = this.pendingGo
    if (target === null) target = this.scriptTarget()
    if (this.left) return
    this.pendingGo = null
    // A frame that waits for a long sound (the story of movie 80 lasts 78 s) is not stuck
    if (target === this.frame && ++this.stuck > HOLD_LIMIT && !this.soundBusy()) target = this.frame + 1
    if (target > this.score.frames) return this.leave()
    if (target !== this.frame) this.enter(target)
  }

  /** The movie ends. Subclasses go on to the next scene in onLeave(). */
  leave () {
    if (this.left) return
    this.left = true
    this.endAnims()
    this.onLeave()
  }

  onLeave () {}
}
