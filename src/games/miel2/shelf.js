// Shelf (movie 02): one of six shelves with parts. The arrows go to the next shelf. `mulle.enterShelf` says which one.
import PlaceScene from './place'
import { coarsePointer } from 'input/tap'
import { random } from './junkview'

export default class ShelfScene extends PlaceScene {
  constructor () {
    super('shelf', '02')
  }

  create () {
    super.create()
    const { mulle } = this.game
    const where = mulle.enterShelf

    this.setupPlace({
      where,
      firstKey: 'Shelf',
      spriteList: { Sky: 1, ShelfNr: 3, JunkStart: 6, ToolBox: 87, DragPart: 90, dialog: 95, DialogOverlay: 96 },
      firstDialogs: ['02d002v0', '02d003v0'],
      genDialogs: ['02d004v0', '00d001v0', '00d002v0', '00d003v0', '00d004v0', '00d005v0']
    })
    this.firstInOrder = true
    this.loopCounter = this.firstTime ? 12 : 120 + random(360)

    this.showFrame('NewShelf')
    this.startToolBox()

    this.mouseObject(null, [[111, 24, 137, 94]], 303, { cursor: { rollOver: 'Standard' } })
    this.placeObject([48, 0, 137, 287], 301, 'Quay', 'quay', { rollOver: 'GoForward', DragRollover: 'DropForward' })
    this.placeObject([0, 313, 137, 480], 302, 'Yard', 'yard', { rollOver: 'GoLeft', DragRollover: 'DropLeft' })

    this.setSky()
    this.arrows = []
    this.showShelf()
  }

  /** The number, the arrows and the parts of the shelf `mulle.enterShelf` */
  showShelf () {
    this.where = this.game.mulle.enterShelf
    this.currentShelf = +this.where.slice(5)
    // Shelf pictures 02b002v0 to 02b007v0
    this.setMember(this.sp('ShelfNr'), '02b00' + (this.currentShelf + 1) + 'v0').setPosition(320, 240)

    for (const obj of this.arrows) obj.kill()
    const arrow = (rect, layer, where) => this.mouseObject(this, [rect], layer, {
      cursor: { rollOver: 'Clickable' }, click: { sound: '02e003v0' }, dragToWhere: where, report: 1
    })
    this.arrows = []
    // on a touch screen the two arrows share the room around them
    const up = coarsePointer ? [92, 0, 156, 58] : [111, 24, 137, 50]
    const down = coarsePointer ? [92, 59, 156, 117] : [111, 67, 137, 94]
    if (this.currentShelf <= 5) this.arrows.push(arrow(up, 305, 'UpShelf'))
    if (this.currentShelf >= 2) this.arrows.push(arrow(down, 304, 'DownShelf'))

    this.junk?.kill()
    this.startJunk()
  }

  padPage (direction) {
    const n = this.currentShelf + direction
    if (n >= 1 && n <= 6 && !this.drag) this.newShelf(n)
  }

  mouse (obj, what) {
    if (what !== 'click') return
    if (obj.dragToWhere === 'DownShelf') this.newShelf(this.currentShelf - 1)
    else if (obj.dragToWhere === 'UpShelf') this.newShelf(this.currentShelf + 1)
  }

  /** Drawn in place, not restarted, so that the sound of the arrow and what Mulle says play on */
  newShelf (n) {
    this.game.mulle.enterShelf = 'Shelf' + n
    this.firstTime = false
    this.loopCounter = 120 + random(360)
    this.showShelf()
  }
}
