/* global Phaser */
import MulleState from './base'
import DirectorHelper from '../objects/DirectorHelper'
import MulleBuildCar from '../objects/buildcar'
import { medalImage } from '../util/medals'

const MOVIE = '08.DXR'
const STEP = Math.floor((812 - 300) / 3)

class DiplomaState extends MulleState {
  init (previous) {
    this.previousState = previous
  }

  preload () {
    super.preload()
    this.game.load.pack('diploma', 'assets/diploma.json', null, this)
    this.load.json('diplomaStrings', 'assets/diploma-strings.json')
  }

  create () {
    super.create()
    const user = this.game.mulle.user
    const strings = this.game.cache.getJSON('diplomaStrings')[MOVIE]
    this.sheet = this.game.add.group()
    const paper = this.add.graphics(0, 0, this.sheet)
    paper.beginFill(0xffffff)
    paper.drawRect(0, 0, 587, 812)
    paper.endFill()
    this.sheet.add(DirectorHelper.sprite(this.game, 14, 2, MOVIE, 71, false, false))
    this.sheet.add(DirectorHelper.sprite(this.game, 14, 2, MOVIE, 39, false, false))
    this.sheet.add(DirectorHelper.sprite(this.game, 570, 2, MOVIE, 40, false, false))
    this.sheet.add(DirectorHelper.sprite(this.game, 14, 756, MOVIE, 70, false, false))

    this.centerText(user.UserId, 178, 38)
    this.centerText(strings[69] || 'voor de auto', 214, 24)
    this.centerText(user.Car.Name || ' ', 249, 38)

    const car = new MulleBuildCar(this.game, 0, 0, null, true)
    this.sheet.add(car)
    const bounds = car.getLocalBounds()
    const scale = Math.min(1, 508 / bounds.width, 336 / bounds.height)
    car.scale.set(scale)
    car.x = 293 - (bounds.x + bounds.width / 2) * scale
    car.y = 444 - (bounds.y + bounds.height / 2) * scale

    for (let id = 1; id <= 6; id++) {
      if (!user.Car.hasMedal(id)) continue
      const x = 70 + 90 * (id - 1)
      const image = medalImage(this.game, MOVIE, id)
      const icon = new Phaser.Sprite(this.game, x, 654, image.key, image.name)
      icon.anchor.set(0.5)
      icon.width = icon.height = 60
      this.sheet.add(icon)
      const caption = new Phaser.Text(this.game, x, 694, strings[80 + id], {
        font: '13px Times New Roman', align: 'center', wordWrap: true, wordWrapWidth: 86
      })
      caption.anchor.set(0.5, 0)
      this.sheet.add(caption)
    }

    this.game.add.existing(DirectorHelper.sprite(this.game, 614, 240, MOVIE, 15))
    const button = (y, member, callback) => {
      const control = DirectorHelper.button(this.game, 612, y, callback, this, MOVIE, member, member)
      control.anchor.set(0.5)
      this.game.add.existing(control)
    }
    button(20, 17, () => { this.sheet.y = Math.min(0, this.sheet.y + STEP) })
    button(186, 18, () => { this.sheet.y = Math.max(-2 * STEP, this.sheet.y - STEP) })
    button(378, 67, this.print)
    button(441, 68, () => this.game.state.start(this.previousState))
  }

  centerText (text, y, size) {
    const label = new Phaser.Text(this.game, 293, y, text, { font: `${size}px Arial` })
    label.anchor.set(0.5)
    if (label.width > 520) label.scale.set(520 / label.width)
    this.sheet.add(label)
  }

  print () {
    // Capture the entire document, without the scroll controls or viewport crop.
    const texture = this.sheet.generateTexture(this.game.resolution)
    const canvas = texture.getCanvas()
    const style = document.createElement('style')
    canvas.id = 'diploma-print'
    style.textContent = `
      #diploma-print { display: none }
      @media print {
        @page { size: portrait; margin: 10mm }
        html, body { display: block !important; height: auto !important; margin: 0; background: white !important }
        body > :not(#diploma-print) { display: none !important }
        #diploma-print { display: block !important; width: auto; height: auto; max-width: 100%; max-height: 96vh; margin: auto }
      }`
    document.head.appendChild(style)
    document.body.appendChild(canvas)
    try {
      window.print()
    } finally {
      canvas.remove()
      style.remove()
      texture.destroy(true)
    }
  }
}

export default DiplomaState
