// Diploma (movie 08): a long paper with the name of the player, the name of the boat, the boat and its medals.
// The paper scrolls in three steps (ScrollBH). Print draws the whole paper and opens the print dialog of the browser.
// WhereFrom says which scene opened the diploma; closing it goes back there.
import MielScene from './scene'
import MulleSprite from 'objects/sprite'
import Boat from './boat'
import { drawBoatAt } from './boatview'
import { findMember } from './members'
import { R } from 'engine/display'

// Members of the medal pictures in 08.DXR, by medal number
const MEDAL_MEMBERS = [73, 75, 77, 78, 80, 79]
const PAPER = { x: 10, y: 2, w: 557, h: 806 }
const TOP = 410 // Where the paper sits before it scrolls (tempV of ScrollBH at nowAt 1)
const STEP = Math.trunc((812 - 300) / 3)
const SCENES = { '01': 'shipyard', '02': 'shelf', '03': 'yard', '04': 'quay', '05': 'world' }
const CURSOR = { rollOver: 'Clickable' }
const FONT = '"Times New Roman", Times, serif'

const bounds = sprite => {
  const { left, top, right, bottom } = sprite.getBounds()
  return [left, top, right, bottom]
}

export default class DiplomaScene extends MielScene {
  constructor () {
    super('diploma', '08')
  }

  preload () {
    super.preload()
    this.load.json('strings08', 'assets/m08-strings.json')
  }

  create () {
    super.create()
    const { mulle } = this.game
    const { user } = mulle
    this.spriteList = { BoatStart: 2, ToBeCaptured: 82, Scroller: 110 }
    this.returnTo = mulle.whereFrom || '04'
    mulle.whereFrom = '08'
    this.nowAt = 1
    this.strings = this.cache.json.get('strings08')['08.DXR']

    this.add.rectangle(0, -9, 587, 503, 0x000000).setOrigin(0).setDepth(1)
    this.showFrame(1)
    // The paper is one piece that moves; the Lingo moves each of its sprites by the same step
    this.sheet = this.add.container(0, 0).setDepth(54)
    this.sheet.add(this.add.rectangle(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 0xffffff).setOrigin(0).setDepth(0))
    // Some members share a name (08b009v0 is there three times); the score names the right one by its number
    const { director } = this.game.mulle
    for (const channel of [55, 56, 60, 61, 84, 85]) {
      const [file, , num] = this.score.refs[this.score.sprites[channel][0][2]]
      const e = director.byFileNum.get(file + '_' + num)
      this.sheet.add(this.lingoSprite(channel).setTexture(e.key, e.name).setY(TOP))
    }
    // What the Lingo shows or hides itself
    for (const channel of [58, 59, 63, 64, 65, 66, 67, 68, 82, 109, 119, 120]) this.setMember(channel, null)

    this.line(user.userName, 170, 18)
    this.line(this.strings[69], 191, 15)
    this.line(user.boat.name || ' ', 211, 20)
    this.drawBoat()
    this.drawMedals()
    this.sheet.sort('depth')

    this.button(78, () => this.scroll(-1))
    this.button(79, () => this.scroll(1))
    this.button(81, () => this.print())
    this.button(80, () => this.leave())
  }

  button (channel, click) {
    this.mouseObject(null, [bounds(this.lingoSprite(channel))], 500, { cursor: CURSOR, click: { call: click } })
  }

  /** A line of text in the middle of the paper */
  line (text, y, size) {
    const label = this.add.text(289, y, text, { fontFamily: FONT, fontSize: size + 'px', color: '#000000', resolution: R })
    label.setOrigin(0.5, 0).setDepth(58)
    if (label.width > 520) label.setScale(520 / label.width)
    this.sheet.add(label)
  }

  /** Dir.init: the boat is centred on its hull */
  drawBoat () {
    const boat = new Boat(this.game)
    let x = 290
    if (boat.hull) {
      const part = this.game.mulle.getPart(boat.hull)
      const { frame } = findMember(this.game, part.UseView)
      x = 290 - Math.trunc((frame.width / 2 - frame.pivotX * frame.width) * 0.75)
    }
    drawBoatAt(this, boat, x, TOP + 60, 0.75)
    for (const sprite of this.boatSprites) this.sheet.add(sprite)
  }

  drawMedals () {
    const { director } = this.game.mulle
    for (const id of this.game.mulle.user.boat.medals) {
      const x = 65 + 90 * (id - 1)
      const e = director.byFileNum.get('08.DXR_' + MEDAL_MEMBERS[id - 1])
      this.sheet.add(this.add.existing(new MulleSprite(this, x, TOP + 259, e.key, e.name).setDepth(62 + id)))
      // A caption without a line break (Lange-afstands-medaille) is too wide for its medal: break after the last hyphen
      const caption = this.strings[80 + id]
      const text = this.add.text(x, TOP + 299, caption.includes('\n') ? caption : caption.replace(/-(?=[^-]*$)/, '-\n'), {
        fontFamily: FONT, fontSize: '13px', color: '#000000', align: 'center', wordWrap: { width: 86 }, resolution: R
      })
      if (text.width > 90) text.setScale(90 / text.width)
      this.sheet.add(text.setOrigin(0.5, 0).setDepth(68 + id))
    }
  }

  /** ScrollBH.scroll */
  scroll (direction) {
    const next = this.nowAt + direction
    if (next < 1 || next > 3) return
    this.nowAt = next
    this.sheet.y = -(next - 1) * STEP
  }

  leave () {
    this.play('SndMouseClick', 'OPEFFECT')
    this.game.mulle.goto(SCENES[this.returnTo] || 'quay')
  }

  /** PrintBH: the whole paper goes to the print dialog of the browser, without the buttons */
  print () {
    this.play('SndMouseClick', 'OPEFFECT')
    const key = 'diplomaPrint'
    const texture = this.textures.addDynamicTexture(key, PAPER.w * R, PAPER.h * R, false)
    texture.camera.setZoom(R).centerOn(PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2)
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
