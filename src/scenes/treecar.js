import DestinationState from './destination'
import directorAnimation from '../util/directorAnimation'
import blinkThing from '../util/blinkThing'

const MOVIE = '83.DXR'
const FRAME = 1000 / 12

// Score positions of 83.DXR: the tree on channel 5 (frames 92-135) and the car on channel 3 (frames 184-207).
const TREE_PATH = [[320, 240], [322, 239], [324, 238], [326, 237], [328, 235], [332, 234], [335, 232], [339, 229], [344, 227], [349, 224], [356, 220], [363, 216], [372, 212], [383, 207], [395, 202], [409, 196], [425, 188], [442, 181], [445, 180], [448, 179], [450, 177], [453, 176], [455, 175], [458, 174], [460, 173], [463, 172], [465, 171], [474, 166], [483, 162], [490, 159], [497, 155], [502, 152], [507, 150], [512, 147], [516, 145], [520, 144], [523, 142], [526, 141], [528, 139], [530, 138], [532, 137], [534, 136], [536, 136], [537, 135]]
const CAR_PATH = [[188, 302], [192, 300], [197, 297], [204, 293], [214, 288], [228, 280], [248, 269], [276, 255], [307, 239], [338, 223], [370, 207], [401, 192], [441, 173], [482, 154], [522, 135], [563, 116], [603, 97], [644, 78], [684, 59], [725, 40], [765, 21], [806, 3], [846, -16], [887, -35]]

class TreeCarState extends DestinationState {
  preload () {
    super.preload()
    this.load.pack('roadtree', 'assets/roadtree-pack.json')
    this.load.pack('awards', 'assets/awards-pack.json')
    this.load.json('treeAnimations', 'assets/roadtree-animations.json')
  }

  create () {
    super.create()
    this.allowSkip()
    this.game.mulle.addAudio('roadtree')
    this.game.mulle.addAudio('awards')
    this.charts = this.cache.json.get('treeAnimations')
    const user = this.game.mulle.user
    const strong = user.Car.getProperty('strength') > 3
    this.member(MOVIE, 1, 320, 240)
    this.car = this.member(MOVIE, 2, strong ? 188 : 163, strong ? 302 : 309)
    if (strong) {
      const id = user.getRandomPart()
      this.part = this.givePart(id) ? this.showPart(id, 312, 107) : null
      user.Car.addCache('#TreeInRoad')
      user.save()
    }
    this.tree = this.member(MOVIE, 27, 320, 240)
    this.rope = this.member(MOVIE, 22, 320, 240)
    const driver = this.member(MOVIE, 93, strong ? 194 : 169, strong ? 221 : 228)
    directorAnimation.addAnimation(driver, 'help', this.charts.HelpAnimChart.talk, 93, true)
    driver.play('help')
    this.play('83d009v0', () => {
      driver.destroy()
      if (strong) this.pullTree()
      else this.weakCar()
    })
  }

  weakCar () {
    directorAnimation.addAnimation(this.rope, 'pull', this.charts.WeakCarAnimChart.Svag, 22, true)
    this.rope.play('pull')
    this.play('83e001v0', () => {
      this.resetAnimation(this.rope)
      this.wait(12, () => this.speak(false))
    })
  }

  pullTree () {
    this.time.delayedCall(11 * FRAME, () => this.play('83e002v0'))
    this.time.delayedCall(41 * FRAME, () => {
      directorAnimation.addAnimation(this.rope, 'pull', [1, 2, 3, 4, 5, 5, 4, 4, 4, 5], 22)
      this.rope.playAnimation('pull', { onComplete: () => {
        this.rope.destroy()
        this.tree.setDirectorMember(MOVIE, 28)
        this.replay(this.tree, TREE_PATH)
        this.time.delayedCall(TREE_PATH.length * FRAME, () => { this.tree.visible = false })
        // Driver: frames 109-119 of the score; hidden on 113-115 and 118.
        this.time.delayedCall(17 * FRAME, () => { this.driver = this.member(MOVIE, 13, 194, 221) })
        this.time.delayedCall(21 * FRAME, () => { this.driver.visible = false })
        this.time.delayedCall(24 * FRAME, () => { this.driver.visible = true })
        this.time.delayedCall(26 * FRAME, () => { this.driver.visible = false })
        this.time.delayedCall(27 * FRAME, () => {
          this.driver.visible = true
          this.driver.setDirectorMember(MOVIE, 14)
        })
        this.time.delayedCall(63 * FRAME, () => this.speak(true))
      } })
    })
  }

  speak (strong) {
    const buffa = this.member(MOVIE, 34, strong ? 637 : 642, 180)
    directorAnimation.addAnimation(buffa, 'sit', [1, 2, 3, 4, 5], 34)
    buffa.play('sit')
    // Mulle slides into the mirror while Buffa sits up
    const mulle = this.member(MOVIE, 46, 573, strong ? 159 : 157)
    const chart = this.charts.SpegelAnimChart
    directorAnimation.addAnimation(mulle, 'in', [37, 38, 39, 40, 41, 42, 43, 44, 45, 46], 46)
    directorAnimation.addAnimation(mulle, 'talk', chart.Talk, 46, true)
    mulle.playAnimation('in', { onComplete: () => {
      mulle.play('talk')
      if (!strong) {
        this.play('83d003v0', () => this.wait(14, this.exit))
        return
      }
      this.play('83d006v0', () => {
        directorAnimation.addAnimation(mulle, 'point', chart.Pek, 46, true)
        mulle.play('point')
        this.play('83d007v0', () => {
          mulle.play('talk')
          this.play('83d008v0', () => {
            mulle.stop()
            mulle.setDirectorMember(MOVIE, 46)
            if (this.part) new blinkThing(this, this.part, this.driveAway, this)
            else this.driveAway()
          })
        })
      })
    } })
  }

  /** Set the sprite to each score position, one per movie frame */
  replay (sprite, path) {
    path.forEach(([x, y], i) => {
      this.time.delayedCall(i * FRAME, () => sprite.setPosition(x, y))
    })
  }

  driveAway () {
    // 15 free frames between the Pling blink and Bilstart
    this.time.delayedCall(15 * FRAME, () => {
      this.driver.destroy()
      this.car.setDirectorMember(MOVIE, 3)
      this.play('83e004v0')
      this.replay(this.car, CAR_PATH)
      this.time.delayedCall(41 * FRAME, this.exit, [], this)
    })
  }
}

export default TreeCarState
