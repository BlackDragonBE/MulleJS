import DestinationState from './destination'
import directorAnimation from '../util/directorAnimation'
import blinkThing from '../util/blinkThing'

const MOVIE = '83.DXR'
const FRAME = 1000 / 12

class TreeCarState extends DestinationState {
  preload () {
    super.preload()
    this.game.load.pack('roadtree', 'assets/roadtree.json', null, this)
    this.game.load.pack('awards', 'assets/awards.json', null, this)
    this.game.load.json('treeAnimations', 'assets/roadtree-animations.json')
  }

  create () {
    super.create()
    this.allowSkip()
    this.game.mulle.addAudio('roadtree')
    this.game.mulle.addAudio('awards')
    this.charts = this.game.cache.getJSON('treeAnimations')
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
    directorAnimation.addAnimation(driver, 'help', this.charts.HelpAnimChart.talk, 93, true).play()
    this.play('83d009v0', () => {
      driver.destroy()
      if (strong) this.pullTree()
      else this.weakCar()
    })
  }

  weakCar () {
    directorAnimation.addAnimation(this.rope, 'pull', this.charts.WeakCarAnimChart.Svag, 22, true).play()
    this.play('83e001v0', () => {
      this.rope.animations.stop('pull', true)
      this.speak(false)
    })
  }

  pullTree () {
    this.game.time.events.add(11 * FRAME, () => this.play('83e002v0'))
    this.game.time.events.add(41 * FRAME, () => {
      const pull = directorAnimation.addAnimation(this.rope, 'pull', [1, 2, 3, 4, 5, 5, 4, 4, 4, 5], 22)
      pull.onComplete.addOnce(() => {
        this.rope.destroy()
        this.tree.setDirectorMember(MOVIE, 28)
        this.game.add.tween(this.tree).to({ x: 700, y: 30 }, 44 * FRAME, Phaser.Easing.Quadratic.In, true)
        this.game.time.events.add(17 * FRAME, () => {
          this.driver = this.member(MOVIE, 13, 194, 221)
          this.game.time.events.add(10 * FRAME, () => this.driver.setDirectorMember(MOVIE, 14))
        })
        this.game.time.events.add(63 * FRAME, () => this.speak(true))
      })
      pull.play()
    })
  }

  speak (strong) {
    const buffa = this.member(MOVIE, 34, strong ? 637 : 642, 180)
    const sit = directorAnimation.addAnimation(buffa, 'sit', [1, 2, 3, 4, 5], 34)
    sit.onComplete.addOnce(() => {
      const mulle = this.member(MOVIE, 46, 573, strong ? 159 : 157)
      const chart = this.charts.SpegelAnimChart
      directorAnimation.addAnimation(mulle, 'talk', chart.Talk, 46, true).play()
      if (!strong) {
        this.play('83d003v0', () => this.exit())
        return
      }
      this.play('83d006v0', () => {
        directorAnimation.addAnimation(mulle, 'point', chart.Pek, 46, true).play()
        this.play('83d007v0', () => {
          mulle.animations.play('talk')
          this.play('83d008v0', () => {
            mulle.animations.stop()
            mulle.setDirectorMember(MOVIE, 46)
            if (this.part) new blinkThing(this.game, this.part, this.driveAway, this)
            else this.driveAway()
          })
        })
      })
    })
    sit.play()
  }

  driveAway () {
    this.driver.destroy()
    this.car.setDirectorMember(MOVIE, 3)
    this.play('83e004v0')
    this.game.add.tween(this.car).to({ x: 845, y: -50 }, 24 * FRAME, Phaser.Easing.Quadratic.In, true)
    this.game.time.events.add(41 * FRAME, this.exit, this)
  }
}

export default TreeCarState
