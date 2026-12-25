// Diploma (movie 08): a long paper with the name of the player, the name of the boat, the boat and its medals.
// The whole paper is shown at once, scaled down, on a wooden board; the original scrolls it in three steps (ScrollBH).
// Print opens the print dialog of the browser with the paper at full size.
// WhereFrom says which scene opened the diploma; closing it goes back there.
import MielScene from './scene'
import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import Boat from './boat'
import { drawBoatAt } from './boatview'
import { findMember } from './members'
import { R } from 'engine/display'

// Members of the medal pictures in 08.DXR, by medal number
const MEDAL_MEMBERS = [73, 75, 77, 78, 80, 79]
const PAPER = { x: 10, y: 2, w: 557, h: 806 }
const TOP = 410 // Stage y of the sprites of the paper (tempV of ScrollBH at nowAt 1)
const BOARD = { x: 293, y: 240, w: 587, h: 480 } // Left of the column with the buttons
const SHOWN = 468 / PAPER.h // Scale of the paper on the board
const TEXTURE = 'diplomaPaper'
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
    this.spriteList = { BoatStart: 2 }
    this.returnTo = mulle.whereFrom || '04'
    mulle.whereFrom = '08'
    this.strings = this.cache.json.get('strings08')['08.DXR']

    this.showFrame(1)
    // The boards of the chest under the paper
    this.setMember(1, '09b007v0').setPosition(BOARD.x, BOARD.y).setDisplaySize(BOARD.w, BOARD.h)
    // The paper is one piece; it is drawn into a texture below
    this.sheet = this.add.container(0, 0)
    this.sheet.add(this.add.rectangle(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 0xffffff).setOrigin(0).setDepth(0))
    for (const channel of [55, 56, 60, 61, 84, 85]) this.sheet.add(this.lingoSprite(channel).setY(TOP))
    // What the Lingo shows or hides itself, and the scroll arrows
    for (const channel of [58, 59, 63, 64, 65, 66, 67, 68, 78, 79, 82, 109, 119, 120]) this.setMember(channel, null)

    this.line(user.userName, 168, 26)
    this.line(this.strings[69], 198, 22)
    this.line(user.boat.name || ' ', 222, 34)
    this.drawBoat()
    this.drawMedals()
    this.sheet.sort('depth')
    this.showPaper()

    this.button(81, () => this.print())
    this.button(80, () => this.leave())
  }

  /** Draw the whole paper into one texture and put it on the board, smoothly scaled down */
  showPaper () {
    if (this.textures.exists(TEXTURE)) this.textures.remove(TEXTURE)
    this.paper = this.textures.addDynamicTexture(TEXTURE, PAPER.w * R, PAPER.h * R, false)
    this.paper.setFilter(Phaser.Textures.FilterMode.LINEAR) // before the draw: it empties a drawn texture
    this.paper.camera.setZoom(R).centerOn(PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2)
    this.paper.draw(this.sheet)
    this.paper.render()
    this.sheet.destroy()
    const w = PAPER.w * SHOWN
    const h = PAPER.h * SHOWN
    this.add.rectangle(BOARD.x + 4, BOARD.y + 4, w, h, 0x000000, 0.4).setDepth(54)
    this.add.image(BOARD.x, BOARD.y, TEXTURE).setDisplaySize(w, h).setDepth(55)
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

  padBack () {
    this.leave()
  }

  leave () {
    this.game.mulle.goto(SCENES[this.returnTo] || 'quay')
  }

  /** PrintBH: the whole paper goes to the print dialog of the browser, without the buttons */
  print () {
    this.play('SndMouseClick', 'OPEFFECT')
    this.paper.snapshot(image => {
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
      }
    })
  }

  shutdown () {
    super.shutdown()
    if (this.textures.exists(TEXTURE)) this.textures.remove(TEXTURE)
  }
}
