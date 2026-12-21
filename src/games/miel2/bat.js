// Port of BatBH (movie 86, behavior script 67): a bat that now and then flies across the screen at the top.
// It sits far off stage until a 1 in 200 chance (once per frame) sends it right or left, flapping its wings.
import { random } from './junkview'

const MEMBERS = ['86a002v0', '86a002v1'] // left flying, right flying; the wing position (0-4) is added to the name

export default class Bat {
  /** @param {object} scene PlayheadScene @param {number} sprite Lingo sprite number */
  constructor (scene, sprite) {
    this.scene = scene
    this.sprite = sprite
    this.mode = 'still'
    this.alterFlap = 1
    this.altitude = 3
    this.flapMod = 0
    // The Lingo leaves these void, which compares as 0
    this.topPoint = 0
    this.lowPoint = 0
    scene.lingoSprite(sprite).setPosition(5000, 5000)
  }

  exitFrame () {
    if (this.mode === 'still') {
      if (random(200) === 1) this.randomMove(2)
      return
    }
    const right = this.mode === 'flyRight'
    this.point = [this.point[0] + (right ? 15 : -15), this.point[1] + (right ? this.altitude : -this.altitude)]
    this.scene.lingoSprite(this.sprite).setPosition(this.point[0], this.point[1])
    this.flap()
    if (right ? this.point[0] >= this.end : this.point[0] <= this.end) this.mode = 'still'
    if (this.point[1] <= this.topPoint) {
      this.lowPoint = 150 + random(right ? 50 : 30)
      this.altitude *= -1
    }
    if (this.point[1] >= this.lowPoint) {
      this.topPoint = 10 + random(50)
      this.altitude *= -1
    }
  }

  flap () {
    this.flapMod += this.alterFlap
    if (this.flapMod >= 4) this.alterFlap *= -1
    if (this.flapMod <= 0) this.alterFlap *= -1
    this.scene.setMember(this.sprite, this.member + this.flapMod)
  }

  randomMove (maxRnd) {
    if (this.mode !== 'still') return
    if (random(maxRnd) === 1) {
      this.mode = 'flyRight'
      this.member = MEMBERS[1]
      this.point = [-40, 40]
      this.end = 680
    } else {
      this.mode = 'flyLeft'
      this.member = MEMBERS[0]
      this.point = [680, 40]
      this.end = -40
    }
    this.scene.setMember(this.sprite, this.member + 0)
  }
}
