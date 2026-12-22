// The characters of the place scenes: ports of the behaviors MulleYardBH / MulleShipyBH / MulleQuayBH, BuffaBH,
// BuffaQuayBH, RadioBH and FiggeBH. Each one drives a SpriteAnim (spriteanim.js) of the score: it picks the action,
// and the SpriteAnim sends `Stopped` (`onStopped`) when the action ends. While a character talks, the scene is
// not "ok to talk" (`scene.talking`, the Lingo OKToTalk of gDir).
import { random } from './junkview'

/** Mulle: waits, scratches, and talks with his mouth. The quay Mulle sometimes goes for a pee. */
export class MulleBH {
  /** @param {string} chart 'Yard', 'ShipYard' or 'Quay' @param {boolean} pee the quay Mulle */
  constructor (scene, anim, chart, pee = false) {
    this.scene = scene
    this.anim = anim
    this.baseChart = chart
    this.chart = chart
    this.mode = 'wait'
    anim.onStopped = () => this.stopped()
    anim.setNormal()
    anim.setChart(chart)
    anim.setAnimAction('wait')
    this.launchPee = pee && random(500) === 1
    this.loopCounter = this.launchPee ? random(360) + 360 : 0
  }

  useChart (name) {
    this.chart = name
    this.anim.setChart(name)
  }

  /** The Lingo makeMulleTalk. False when Mulle is busy (the sound then does not play). */
  makeTalk (kind, sound) {
    const { anim } = this
    if (kind === 'PrioTalk') {
      if (this.mode !== 'wait' && this.mode !== 'talk') return false
      anim.playSound('')
    } else {
      if (this.mode !== 'wait') return false
      if (kind === 'InfoTalk' || random(2) !== 1) this.useChart('TalkToMe')
    }
    this.mode = 'talk'
    anim.makeSpeech(sound)
    anim.setAnimAction(this.mode)
    return true
  }

  stopped () {
    const { anim, scene } = this
    if (this.mode === 'talk' || this.mode === 'gopee') {
      if (this.chart !== this.baseChart) this.useChart(this.baseChart)
      anim.setNormal()
      if (this.mode === 'gopee') {
        anim.setLoc(557, 327)
        anim.setAnimFirstFrame('00a001v0')
      }
      scene.talking = false
    }
    this.mode = 'wait'
    anim.setAnimAction(this.mode)
  }

  exitFrame () {
    if (!this.launchPee) return
    if (this.loopCounter > 0) {
      this.loopCounter--
      return
    }
    if (this.mode !== 'wait') return
    const { anim } = this
    this.launchPee = false
    anim.setAnimFirstFrame('04a002v0')
    if (this.chart !== this.baseChart) this.useChart(this.baseChart)
    anim.setNormal()
    this.mode = 'gopee'
    this.scene.talking = true
    anim.setLoc(320, 240)
    anim.setAnimAction(this.mode)
  }
}

/** Buffa the dog. In the shipyard he walks and talks (BuffaBH), on the quay he lies down and sleeps (BuffaQuayBH). */
export class BuffaBH {
  constructor (scene, anim, walks) {
    this.scene = scene
    this.anim = anim
    this.walks = walks
    this.mode = 'wait'
    this.leftBorder = walks ? 450 : 350
    this.rightBorder = walks ? 500 : 550
    anim.onStopped = () => this.stopped()
    anim.setNormal()
    if (walks) anim.setChart('Buffa')
    // The click area is the sprite of Buffa, wherever he walks. The layer is below every other object, so that
    // dragging parts and the buttons of the scene come first.
    this.sprite = scene.sprites[anim.sprite]
    this.mouse = scene.mouseObject(null, [this.bounds()], -1, { click: { call: () => this.mouseUp() } })
  }

  get x () { return this.anim.myLoc[0] }

  bounds () {
    const b = this.sprite.getBounds()
    return [b.left, b.top, b.right, b.bottom]
  }

  /** Click on Buffa: he moves when he waits, and wakes up when he sleeps */
  mouseUp () {
    if (this.mode === 'wait') {
      this.randomMove(this.walks ? 3 : 1)
    } else if (this.mode === 'sleep') {
      this.mode = 'getup'
      this.anim.setAnimAction(this.mode)
    }
  }

  exitFrame () {
    this.mouse.areas[0] = this.bounds()
    if (this.mode === 'wait' && random(100) === 1) this.randomMove(this.walks ? 4 : 1)
  }

  randomMove (maxRnd) {
    for (;;) {
      let mode = null
      switch (random(maxRnd)) {
        case 1:
          if (!this.walks) mode = 'getdown'
          else if (this.x < this.rightBorder) mode = 'walkrightstart'
          break
        case 2:
          if (this.x > this.leftBorder) {
            mode = 'walkleftstart'
            this.anim.setLoc(-330, 0, true)
          }
          break
        case 3: mode = 'talk'; break
        case 4: mode = 'getdown'; break
      }
      if (mode) {
        this.mode = mode
        break
      }
    }
    this.anim.setAnimAction(this.mode)
  }

  stopped () {
    const { anim } = this
    let next
    switch (this.mode) {
      case 'walkrightstart': next = 'walkright'; break
      case 'walkright':
        if (random(2) > 1 || this.x >= this.rightBorder) {
          next = 'walkrightstop'
        } else {
          anim.setLoc(80, 0, true)
          next = 'walkright'
        }
        break
      case 'walkrightstop':
        anim.setLoc(200, 0, true)
        next = 'wait'
        break
      case 'walkleftstart': next = 'walkleft'; break
      case 'walkleft':
        if (random(2) > 1 || this.x <= this.leftBorder) {
          next = 'walkleftstop'
        } else {
          anim.setLoc(-80, 0, true)
          next = 'walkleft'
        }
        break
      case 'walkleftstop':
        next = 'wait'
        anim.setLoc(140, 0, true)
        break
      case 'getdown': next = 'sleep'; break
      case 'sleep': next = random(30) === 1 ? 'getup' : 'sleep'; break
      default: next = 'wait'
    }
    this.mode = next
    anim.setAnimAction(next)
  }
}

/** The small radio on the quay: the mouth moves while it speaks */
export class RadioBH {
  constructor (scene, anim) {
    this.scene = scene
    this.anim = anim
    this.mode = 'still'
    anim.onStopped = () => this.stopped()
    anim.setNormal()
    anim.setChart('RadioTalk')
    anim.setAnimAction('still')
  }

  exitFrame () {}

  /** @return {boolean} false when the radio is busy or the sound is missing */
  makeTalk (sound) {
    if (this.mode !== 'still' || !this.scene.game.mulle.audioIndex.has(sound.toLowerCase())) return false
    this.scene.talking = true
    this.mode = 'talk'
    this.anim.makeSpeech(sound)
    this.anim.setAnimAction(this.mode)
    return true
  }

  stopped () {
    if (this.mode === 'talk') {
      this.anim.setNormal()
      this.scene.talking = false
    }
    this.mode = 'still'
    this.anim.setAnimAction(this.mode)
  }
}

// The frames of the launch: [frame] shows a member of the strip 04a001v0, an object adds a sound
const FIGGE_FRAMES = []
FIGGE_FRAMES.push({ opSound: '04e998v0' })
for (let i = 0; i < 17; i++) FIGGE_FRAMES.push(1, 1, 2, 2)
FIGGE_FRAMES.push({ sound: '04d055v0', frame: 1 }, 1)
FIGGE_FRAMES.push(2, 2, 3, 3, 4, 4, 5, 5, 4, 4, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1)
for (let i = 0; i < 25; i++) FIGGE_FRAMES.push(2, 2, 1, 1)

/** Figge sails by now and then (one visit in 500), with the sound of an engine, and says something */
export class FiggeBH {
  constructor (scene, sprite) {
    this.scene = scene
    this.sprite = sprite
    this.active = random(500) === 1
    this.pos = 0
    this.x = -160
    this.loopCounter = random(360) + 360
    this.opSound = null
    this.resetTalk = false
  }

  exitFrame () {
    if (!this.active) return
    const { scene } = this
    if (this.loopCounter > 0) {
      this.loopCounter--
      return
    }
    if (this.pos >= FIGGE_FRAMES.length) {
      this.active = false
      scene.setMember(this.sprite, 'Dummy')
      if (this.opSound && this.opSound.snd) this.opSound.snd.stop()
      if (this.resetTalk) scene.talking = false
      return
    }
    const item = FIGGE_FRAMES[this.pos++]
    let frame = item
    if (typeof item === 'object') {
      if (item.sound && !scene.talking) {
        scene.talking = true
        this.resetTalk = true
        scene.play(item.sound, 'EFFECT')
      }
      // A looping member: the engine runs until Figge is gone
      if (item.opSound) this.opSound = scene.playScoreSound(item.opSound)
      frame = item.frame
    }
    if (frame !== undefined) {
      if (scene.setMemberAt(this.sprite, '04a001v0', frame)) scene.setLoc(this.sprite, this.x, 240)
      this.x += 4
    }
  }
}
