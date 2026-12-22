/**
 * Buffa in the garage (03 BuffaShopBH), the junk yard (00 BuffaBH) and the yard (04 BuffaYardBH)
 * @module objects/buffa
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from './sprite'

// Chart frame n is 00.CXT member 173 + n
const BASE = 173
const FPS = 12

// Actions of the anim charts. A number shows that frame for one tick, ['hold', frame, min, max] shows it for
// a random number of ticks and ['sound', ids] plays one of the sounds.
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const WALK = {
  walkRightStart: span(1, 8),
  walkRight: span(9, 16),
  walkRightStop: span(17, 20),
  walkLeftStart: span(21, 28),
  walkLeft: span(29, 36),
  walkLeftStop: span(37, 40)
}
const LIE = {
  getUp: [45, 45, 44, 44, 43, 43, 42, 42, 41, 41],
  sleep: [['hold', 46, 12, 18], 47, 47, 47, 47]
}
const SHRUG = [41, 41, 42, 42]
// BuffaAnimChart (00.CXT), used by the junk yard and the yard
const OUTDOOR = {
  ...WALK,
  ...LIE,
  hold: [20, 40],
  shrug: [...SHRUG, ...SHRUG, ...SHRUG, ...SHRUG],
  talk: [['sound', ['00e017v0', '00e018v0', '00e019v0']], 49, 50, 50, 49, 49, 49, 50, 50, ['hold', 49, 10, 20]],
  getDown: [41, 41, 42, 42, 42, 42, 43, 43, 44, 44, 45, 45],
  // #Wait: one shrug in the list is a bark
  barks: 1 / 11
}
// BuffaShopAnimChart (03.DXR)
const GARAGE = {
  ...LIE,
  hold: [30, 60],
  shrug: SHRUG,
  getDown: [41, 41, ['sound', ['00e031v0']], 42, 42, 42, 42, 43, 43, 44, 44, 45, 45],
  barks: 0
}

const BORDER_LEFT = 350
const BORDER_RIGHT = 550

export class Buffa extends MulleSprite {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x Sprite position of the score; walking moves it
   * @param {number} y
   * @param {'garage'|'junk'|'yard'} place
   */
  constructor (scene, x, y, place) {
    super(scene, x, y)
    this.place = place
    this.chart = place === 'garage' ? GARAGE : OUTDOOR
    this.okToGoLeft = false
    this.queue = []
    this.holdTicks = 0

    this.stand()
    this.tick()

    // the walk frames differ in size, so the hit area follows the frame
    this.setInteractive(new Phaser.Geom.Rectangle(), (area, px, py) => px >= 0 && py >= 0 && px < this.width && py < this.height)
    this.on('pointerup', this.click, this)

    this.timer = scene.time.addEvent({ delay: 1000 / FPS, loop: true, callback: this.tick, callbackScope: this })
  }

  /** Enter the #Wait mode: stand, then shrug or bark */
  stand () {
    this.mode = 'wait'
    this.queue = [['hold', 1, ...this.chart.hold]]
    this.holdTicks = 0
  }

  run (mode) {
    this.mode = mode
    this.queue = this.chart[mode].slice()
    this.holdTicks = 0
  }

  /** Run a mode that was chosen by a click or by chance, and show its first frame */
  start (mode) {
    if (mode === 'walkLeftStart') this.x -= 330
    this.run(mode)
    this.tick()
  }

  /** randomMove: the choices are walk right, walk left, the third one of the place, and lie down */
  randomMove (choices) {
    const rnd = this.game.rnd
    if (this.place === 'garage') return this.start('getDown')
    const moves = this.place === 'junk'
      ? [this.x < BORDER_RIGHT && 'walkRightStart', this.x > BORDER_LEFT && 'walkLeftStart', 'talk', 'getDown']
      : [!this.okToGoLeft && 'walkRightStart', this.okToGoLeft && 'walkLeftStart', 'getDown']
    this.start(rnd.pick(moves.slice(0, choices).filter(Boolean)))
  }

  click () {
    // the junk yard click never sends him to sleep
    if (this.mode === 'wait') this.randomMove(3)
    else if (this.mode === 'sleep') this.start('getUp')
  }

  /**
   * The player went to the next pile (PileBH.GoLeft / GoRight): Buffa walks in from that side
   * @param {number} way -1 left arrow, 1 right arrow
   */
  changePile (way) {
    this.x = way < 0 ? 500 : 140
    this.run(way < 0 ? 'walkLeftStart' : 'walkRightStart')
    this.tick()
  }

  /** on Stopped: what follows the action that just ended */
  stopped () {
    const rnd = this.game.rnd
    const more = () => this.place === 'junk' && rnd.integerInRange(1, 2) === 1
    switch (this.mode) {
      case 'wait': {
        const action = rnd.frac() < this.chart.barks ? this.chart.talk : this.chart.shrug
        this.queue = [...action, ['hold', 1, ...this.chart.hold]]
        break
      }
      case 'walkRightStart':
        this.run('walkRight')
        break
      case 'walkRight':
        if (more() && this.x < BORDER_RIGHT) {
          this.x += 80
          this.run('walkRight')
        } else {
          this.run('walkRightStop')
        }
        break
      case 'walkRightStop':
        this.okToGoLeft = true
        this.x += 200
        this.stand()
        break
      case 'walkLeftStart':
        this.run('walkLeft')
        break
      case 'walkLeft':
        if (more() && this.x > BORDER_LEFT) {
          this.x -= 80
          this.run('walkLeft')
        } else {
          this.run('walkLeftStop')
        }
        break
      case 'walkLeftStop':
        this.okToGoLeft = false
        this.x += 140
        this.stand()
        break
      case 'getDown':
        this.run('sleep')
        break
      case 'sleep':
        this.run(rnd.integerInRange(1, 30) === 1 ? 'getUp' : 'sleep')
        break
      default:
        this.stand()
    }
  }

  tick () {
    // while he waits, 1 in 100 ticks he does something else
    if (this.mode === 'wait' && this.timer && this.game.rnd.integerInRange(1, 100) === 1) {
      return this.randomMove(4)
    }

    if (this.holdTicks > 0) {
      this.holdTicks--
      return
    }

    for (;;) {
      if (!this.queue.length) this.stopped()
      const item = this.queue.shift()

      if (typeof item === 'number') return this.show(item)

      const [kind, value, min, max] = item
      if (kind === 'sound') {
        this.game.mulle.playAudio(this.game.rnd.pick(value), null, false)
      } else {
        this.holdTicks = this.game.rnd.integerInRange(min, max) - 1
        return this.show(value)
      }
    }
  }

  show (frame) {
    this.setDirectorMember('00.CXT', BASE + frame)
  }

  destroy (fromScene) {
    if (this.timer) this.timer.remove(false)
    this.timer = null

    super.destroy(fromScene)
  }
}

/**
 * @param {MulleScene} scene
 * @param {number} x
 * @param {number} y
 * @param {'garage'|'junk'|'yard'} place
 * @return {Buffa}
 */
export function installBuffa (scene, x, y, place) {
  const buffa = new Buffa(scene, x, y, place)
  scene.add.existing(buffa)
  scene.buffa = buffa
  return buffa
}
