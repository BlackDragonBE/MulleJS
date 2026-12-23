import MulleScene from './base'
import DirectorHelper from '../objects/DirectorHelper'
import MulleBuildCar from '../objects/buildcar'
import MulleSprite from '../objects/sprite'
import { medalImage } from '../util/medals'
import { R } from '../engine/display'

const MOVIE = '08.DXR'
const STEP = Math.floor((812 - 300) / 3)

class DiplomaState extends MulleScene {
  packs = ['diploma']

  init (data) {
    super.init(data)
    this.previousState = data.arg
  }

  preload () {
    super.preload()
    this.load.json('diplomaStrings', 'assets/diploma-strings.json')
  }

  create () {
    super.create()
    const user = this.game.mulle.user
    const strings = this.cache.json.get('diplomaStrings')[MOVIE]
    this.sheet = this.add.container(0, 0)
    const paper = this.add.graphics()
    paper.fillStyle(0xffffff)
    paper.fillRect(0, 0, 587, 812)
    this.sheet.add(paper)
    this.addToSheet(DirectorHelper.sprite(this.game, 14, 2, MOVIE, 71, false, false))
    this.addToSheet(DirectorHelper.sprite(this.game, 14, 2, MOVIE, 39, false, false))
    this.addToSheet(DirectorHelper.sprite(this.game, 570, 2, MOVIE, 40, false, false))
    this.addToSheet(DirectorHelper.sprite(this.game, 14, 756, MOVIE, 70, false, false))

    this.centerText(user.UserId, 178, 38)
    this.centerText(strings[69] || 'voor de auto', 214, 24)
    this.centerText(user.Car.Name || ' ', 249, 38)

    this.sheet.add(new MulleBuildCar(this, 285, 478, null, true))

    for (let id = 1; id <= 6; id++) {
      if (!user.Car.hasMedal(id)) continue
      const x = 70 + 90 * (id - 1)
      const image = medalImage(this.game, MOVIE, id)
      const icon = new MulleSprite(this, x, 669, image.key, image.name)
      icon.setOrigin(0.5)
      this.addToSheet(icon)
      const caption = this.add.text(x, 709, strings[80 + id], {
        fontFamily: 'Times New Roman',
        fontSize: '13px',
        color: '#000000',
        align: 'center',
        wordWrap: { width: 86 },
        resolution: R
      })
      caption.setOrigin(0.5, 0)
      this.sheet.add(caption)
    }

    this.add.existing(DirectorHelper.sprite(this.game, 614, 240, MOVIE, 15))
    const button = (y, member, callback) => {
      const control = DirectorHelper.button(this.game, 612, y, callback, this, MOVIE, member, member)
      control.setOrigin(0.5)
      this.add.existing(control)
    }
    button(20, 17, () => { this.sheet.y = Math.min(0, this.sheet.y + STEP) })
    button(186, 18, () => { this.sheet.y = Math.max(-2 * STEP, this.sheet.y - STEP) })
    button(378, 67, () => {
      this.game.mulle.playAudio('SndMouseClick', null, false)
      this.print()
    })
    button(441, 68, () => {
      this.game.mulle.playAudio('SndMouseClick', null, false)
      this.game.mulle.activeCutscene = '00b022v0'
      this.game.mulle.goto(this.previousState)
    })
  }

  padBack () {
    this.game.mulle.activeCutscene = '00b022v0'
    this.game.mulle.goto(this.previousState)
  }

  padPage (direction) {
    this.sheet.y = Math.max(-2 * STEP, Math.min(0, this.sheet.y - direction * STEP))
  }

  addToSheet (object) {
    this.add.existing(object)
    this.sheet.add(object)
  }

  centerText (text, y, size) {
    const label = this.add.text(293, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#000000', resolution: R })
    label.setOrigin(0.5)
    if (label.width > 520) label.setScale(520 / label.width)
    this.sheet.add(label)
  }

  print () {
    // Capture the entire document, without the scroll controls or viewport crop.
    const key = 'diplomaPrint'
    const texture = this.textures.addDynamicTexture(key, 587 * R, 812 * R, false)
    texture.camera.setZoom(R).centerOn(587 / 2, 812 / 2)
    const scrolled = this.sheet.y
    this.sheet.y = 0
    texture.draw(this.sheet)
    texture.render()
    this.sheet.y = scrolled
    texture.snapshot(image => {
      const style = document.createElement('style')
      image.id = 'diploma-print'
      style.textContent = `
        #diploma-print { display: none }
        @media print {
          @page { size: portrait; margin: 10mm }
          html, body { display: block !important; height: auto !important; margin: 0; background: white !important }
          body > :not(#diploma-print) { display: none !important }
          #diploma-print { display: block !important; width: auto; height: auto; max-width: 100%; max-height: 96vh; margin: auto }
        }`
      document.head.appendChild(style)
      document.body.appendChild(image)
      try {
        window.print()
      } finally {
        image.remove()
        style.remove()
        this.textures.remove(key)
      }
    })
  }
}

export default DiplomaState
