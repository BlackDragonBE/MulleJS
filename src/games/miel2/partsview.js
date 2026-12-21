// Parts viewer of the boat game (miel2). A development tool: it shows every part that has a picture,
// straight from site2/data and the `parts` atlases. It checks that the data, the atlases and the
// audio sprites of the game load together. Click a part to see its data and hear its description.
// Keys: left and right arrow change the page.
import MulleScene from 'scenes/base'
import MulleSprite from 'objects/sprite'

const MOVIE = 'CDDATA.CXT'
const COLS = 8
const ROWS = 5
const CELL_W = 76
const CELL_H = 70
const X0 = 16
const Y0 = 40
const FONT = { fontFamily: 'Arial', fontSize: '12px', color: '#ffffff' }

class PartsViewState extends MulleScene {
  create () {
    super.create()

    const { mulle } = this.game
    this.cameras.main.setBackgroundColor(0x24304a)

    // Picture of a part: junk pile view, else use view, else shelf view
    this.parts = Object.values(mulle.PartsDB)
      .map(part => ({ part, view: part.junkView || part.UseView || part.shelfView || '' }))
      .filter(p => p.view)
      .sort((a, b) => a.part.partId - b.part.partId)
    this.pages = Math.max(1, Math.ceil(this.parts.length / (COLS * ROWS)))
    this.page = 0

    this.title = this.add.text(X0, 12, '', FONT)
    this.info = this.add.text(X0, 400, '', { ...FONT, wordWrap: { width: 608 } })
    this.cells = []

    this.input.keyboard.on('keydown-RIGHT', () => this.showPage(this.page + 1))
    this.input.keyboard.on('keydown-LEFT', () => this.showPage(this.page - 1))
    for (const [label, x, step] of [['<', 560, -1], ['>', 600, 1]]) {
      this.add.text(x, 8, label, { ...FONT, fontSize: '20px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.showPage(this.page + step))
    }

    this.showPage(0)
  }

  /** Frame of a Director member of CDDATA.CXT, or undefined when the atlases have none */
  frameOf (name) {
    return this.game.mulle.director.byFileName.get(MOVIE + '_' + name)
  }

  showPage (page) {
    this.page = (page + this.pages) % this.pages
    for (const c of this.cells) c.destroy()
    this.cells = []

    const first = this.page * COLS * ROWS
    let missing = 0
    this.parts.slice(first, first + COLS * ROWS).forEach(({ part, view }, i) => {
      const cx = X0 + (i % COLS) * CELL_W + CELL_W / 2
      const cy = Y0 + Math.floor(i / COLS) * CELL_H + CELL_H / 2 - 6

      if (this.frameOf(view)) {
        const sprite = new MulleSprite(this, cx, cy)
        sprite.setDirectorMember(MOVIE, view)
        sprite.setOrigin(0.5)
        sprite.setScale(Math.min((CELL_W - 6) / sprite.width, (CELL_H - 18) / sprite.height, 1))
        sprite.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.select(part, view))
        this.add.existing(sprite)
        this.cells.push(sprite)
      } else {
        missing++
        this.cells.push(this.add.text(cx, cy, '?', { ...FONT, color: '#ff6060' }).setOrigin(0.5))
      }
      this.cells.push(this.add.text(cx, cy + CELL_H / 2 - 6, String(part.partId), { ...FONT, fontSize: '10px' }).setOrigin(0.5, 0))
    })

    this.title.setText(`Parts ${first + 1}-${Math.min(first + COLS * ROWS, this.parts.length)} of ${this.parts.length}   page ${this.page + 1}/${this.pages}   no picture: ${missing}`)
  }

  select (part, view) {
    const props = Object.entries(part.properties).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(' ')
    this.info.setText([
      `Part ${part.partId}   master ${part.master}   shown: ${view}   offset ${part.offset.x},${part.offset.y}`,
      `junk ${part.junkView || '-'}   use ${part.UseView || '-'}   shelf ${part.shelfView || '-'}   sound ${part.description || '-'}`,
      `requires ${JSON.stringify(part.Requires)}   covers ${JSON.stringify(part.Covers)}`,
      props || 'no properties'
    ])
    if (part.description) this.game.mulle.playAudio(part.description, null, false)
  }
}

export default PartsViewState
