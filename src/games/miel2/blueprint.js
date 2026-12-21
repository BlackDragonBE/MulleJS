// Blueprint book (movie 15). The score supplies the page artwork and invisible click rectangles.
import MielScene from './scene'
import Boat from './boat'

// HullRuddBH properties from the score. RuddersDB is a membership list, not in drawing order.
const PAGES = [
  { size: 'Small', offset: 8, rudders: [842, 827, 825, 829], material: 'Wood', info: [236, 141], sound: 15, hullPic: 11, rudderPic: 15, hover: 48 },
  { size: 'Medium', offset: 4, rudders: [844, 846, 848, 850], material: 'Wood', info: [529, 144], sound: 19, hullPic: 40, rudderPic: 23, hover: 56 },
  { size: 'Large', offset: 0, rudders: [818, 820, 822, 824], material: 'Metal', info: [471, 341], sound: 3, hullPic: 44, rudderPic: 31, hover: 65 }
]
const pic = n => '15b' + String(n).padStart(3, '0') + 'v0'
const speech = n => '15d' + String(n).padStart(3, '0') + 'v0'

export default class BlueprintScene extends MielScene {
  constructor () {
    super('blueprint', '15')
  }

  create () {
    super.create()
    const { mulle } = this.game
    this.boat = new Boat(this.game)
    this.db = this.cache.json.get('DatacstDB')
    this.frameNumber = 0
    this.firstTime = mulle.firstTimeList.BluePrint
    mulle.firstTimeList.BluePrint = 0
    this.pages = PAGES.filter((page, i) => mulle.user.isInInventory('Blueprint' + (i + 1)))
    let page = null
    if (this.boat.hull) {
      if (mulle.gotNewHull) mulle.gotNewHull = 0
      else page = this.pages.find(p => p.size === this.boat.size)
    } else if (this.pages.length === 1 && this.pages[0] === PAGES[0]) page = PAGES[0]
    this.openPage(page)
  }

  openPage (page) {
    this.clearButtons()
    this.stopAllEffects()
    if (this.frameNumber) this.play('15e002v0')
    this.page = page
    this.frameNumber = this.score.labels[page ? page.size : 'MainMenu']
    for (const n of [4, 5, 6, 7, 8, 10, 22, 23, 24, 25]) this.setMember(n, 'Dummy')
    this.showFrame(this.frameNumber)
    this.pictureButton(2, () => this.exitBook())
    if (page) {
      for (const n of [4, 5]) this.shapeButton(n, () => this.openPage(null))
      for (let row = 0; row < 4; row++) {
        this.partButton(row, true)
        this.partButton(row, false)
        this.infoButton(row, page.sound + row)
      }
      this.showSelection()
    } else {
      for (const plan of this.pages) {
        const i = PAGES.indexOf(plan)
        const normal = pic(2 + 2 * i)
        this.setMember(4 + i, normal).setPosition(320, 240)
        this.pictureButton(4 + i, () => this.openPage(plan), {
          SP: 4 + i, enter: { Pic: pic(3 + 2 * i) }, Leave: { Pic: normal }
        })
        this.infoButton(i, 8 + i, plan.info)
      }
    }
    const { hull, rudder, parts, size } = this.boat
    if (page && hull && size !== page.size && parts.length > (rudder ? 2 : 1)) this.play('15d028v0')
    else if (this.firstTime) this.play(speech(page ? 14 - PAGES.indexOf(page) : 11))
  }

  clearButtons () {
    for (const button of this.mouseMaster.objects.slice()) button.kill()
    this.rollover = null
  }

  pictureButton (n, click, options) {
    const { left, top, right, bottom } = this.lingoSprite(n).getBounds()
    this.mouseObject(null, [[left, top, right, bottom]], n, { cursor: { rollOver: 'Click' }, click: { call: click }, ...options })
  }

  shapeButton (n, click, options) {
    const [, , , x, y, w, h] = this.score.sprites[n].find(([from, to]) => from <= this.frameNumber && this.frameNumber <= to)
    this.mouseObject(null, [[x, y, x + w, y + h]], n, { cursor: { rollOver: 'Click' }, click: { call: click }, ...options })
  }

  infoButton (i, sound, loc) {
    const icon = this.setMember(22 + i, pic(73))
    if (loc) icon.setPosition(...loc)
    this.shapeButton(27 + i, () => {
      this.stopAllEffects()
      this.setMember(22 + i, pic(74))
      this.play(speech(sound))
    }, { SP: 22 + i, enter: { Pic: pic(74) }, Leave: { Pic: pic(73) }, down: { Pic: pic(73) } })
  }

  partButton (row, isHull) {
    const n = (isHull ? 17 : 12) + row
    let hover = this.page.hover + (isHull ? 0 : 4) + row
    if (hover === 62 || hover === 63) hover++ // No member 15b062
    this.shapeButton(n, () => this.select(row, isHull), {
      enter: {
        call: () => {
          this.rollover = n
          if (!this.selected(row, isHull)) this.setMember(10, pic(hover)).setPosition(320, 240)
          else this.setMember(10, 'Dummy')
        }
      },
      Leave: { call: () => { if (this.rollover === n) this.setMember(10, 'Dummy') } }
    })
  }

  selected (row, isHull) {
    if (!isHull) return this.boat.rudder === this.page.rudders[row]
    const i = this.page.offset + row
    return this.boat.hull === this.db.WoodHullsDB[i] || this.boat.hull === this.db.MetalHullsDB[i]
  }

  showSelection () {
    for (const n of [7, 8, 10]) this.setMember(n, 'Dummy')
    for (let row = 0; row < 4; row++) {
      if (this.selected(row, true)) this.setMember(7, pic(this.page.hullPic + row)).setPosition(320, 240)
      if (this.selected(row, false)) this.setMember(8, pic(this.page.rudderPic + 2 * row)).setPosition(320, 240)
    }
  }

  select (row, isHull) {
    const { page, boat, db } = this
    const remove = this.selected(row, isHull)
    let { hull, rudder } = boat
    if (remove) {
      if (isHull) hull = null
      else rudder = null
    } else {
      // Selecting a different row moves the other component too. A new size starts with just the clicked part.
      const sameSize = !hull || boat.size === page.size
      const material = hull && sameSize ? boat.material : page.material
      const hulls = material === 'Wood' ? db.WoodHullsDB : db.MetalHullsDB
      hull = isHull || (sameSize && hull) ? hulls[page.offset + row] : null
      rudder = !isHull || (sameSize && rudder) ? page.rudders[row] : null
    }
    if (!boat.build(hull, rudder)) return
    this.showSelection()
    this.play(remove ? '15e004v0' : '15e001v0')
  }

  exitBook () {
    this.stopAllEffects()
    if (this.boat.parts.length && !this.boat.hull) {
      this.play('15d027v0')
      return
    }
    this.clearButtons()
    this.game.mulle.saveData()
    this.play('15e005v0')
    this.time.delayedCall(100, () => this.game.mulle.goto('shipyard'))
  }
}
