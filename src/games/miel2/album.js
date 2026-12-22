// Album (movie 06): the photo album. The camera of the quay saves the boat of the player in one of 12 slots,
// the photo book loads a saved boat again. A saved boat is {parts, name, medals}, kept in `user.saves` like the
// Saves of the Lingo User. The original also opens a file dialog (movie 14); the slots replace it.
import MielScene from './scene'
import Boat from './boat'
import { drawBoatAt } from './boatview'

export const MEDAL_PICTURES = ['00n001v0', '00n003v0', '00n005v0', '00n006v0', '00n008v0', '00n007v0']

const SLOTS = 12
const SP = { PhotoBG: 2, BoatStart: 3, BottomOverlay: 56, LeftOverlay: 57, Flerp: 61, SlotStart: 62, MedalsStart: 75, GoBack: 85, LoadBoat: 93, Dialogue: 114, DialogueButton: 113 }
const NAME = { x: 218, y: 436, maxWidth: 180 }
// Sprite 87, an invisible shape over the page: PasteCarBH when saving, LoadCarBH when loading
const PAGE = [62, 46, 538, 396]
const FONT = { fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#3b2a14' }
const CURSOR = { rollOver: 'Clickable' }

const bounds = (sprite, extend = 0) => {
  const { left, top, right, bottom } = sprite.getBounds()
  return [left - extend, top - extend, right + extend, bottom + extend]
}

export default class AlbumScene extends MielScene {
  constructor () {
    super('album', '06')
  }

  /** @param {{arg: string}} data arg is the frame label: 'Save' (camera) or 'Load' (photo book) */
  init (data) {
    super.init(data)
    this.mode = data && data.arg === 'Save' ? 'save' : 'load'
  }

  create () {
    super.create()
    const { mulle } = this.game
    this.user = mulle.user
    this.spriteList = SP
    this.chosen = 0
    this.occupied = false
    this.changedName = false
    this.boatPasted = false
    this.currentBoatSlot = null
    this.typed = ''
    this.editable = false
    this.pasteObjects = []
    this.dialogue = null

    this.showFrame(this.mode === 'save' ? 'Save' : 'Load')
    // The button of the file dialog has no use: the slots replace the file
    this.setMember(SP.DialogueButton, null)

    this.nameText = this.add.text(NAME.x, NAME.y, '', FONT).setDepth(90)
    this.caret = this.add.text(NAME.x, NAME.y, '|', FONT).setDepth(90).setVisible(false)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.caret.setVisible(this.editable && !this.caret.visible) })
    this.input.keyboard.on('keydown', e => this.key(e))

    this.mouseObject(null, [bounds(this.lingoSprite(SP.GoBack))], 500, { cursor: CURSOR, click: { call: () => this.leave() } })
    this.slotAreas()
    if (this.mode === 'save') {
      this.play('06e002v0', 'OPEFFECT')
      this.play('06d001v0')
      this.pasteObjects = [
        this.mouseObject(null, [bounds(this.lingoSprite(SP.PhotoBG))], 500, { cursor: CURSOR, click: { call: () => this.paste() } }),
        this.mouseObject(null, [PAGE], 400, { cursor: CURSOR, click: { call: () => this.paste() } })
      ]
    } else {
      this.play(this.user.saves.some(Boolean) ? '07d001v0' : '07d003v0')
      // The arrow "Ophalen" shows when a saved boat is chosen
      this.setMember(SP.LoadBoat, '07b004v0').setPosition(76, 402).setVisible(false)
      this.loadObjects = [
        this.mouseObject(null, [[22, 354, 130, 451]], 500, { cursor: CURSOR, click: { call: () => this.loadBoat() } }),
        this.mouseObject(null, [PAGE], 400, { cursor: CURSOR, click: { call: () => this.loadBoat() } })
      ]
    }

    this.findFirstFree()
    this.selectSlot(this.firstFree)
  }

  // ----- slots -----

  /** The boat of a slot, or null */
  slot (n) {
    return this.user.saves[n - 1] || null
  }

  /** A click on the tab of a slot: the rectangle is the picture of the tab, 20 pixels wider */
  slotAreas () {
    for (let n = 1; n <= SLOTS; n++) {
      const area = bounds(this.lingoSprite(SP.SlotStart + n - 1), 20)
      this.mouseObject(null, [area], 500, { cursor: CURSOR, click: { call: () => this.selectSlot(n) } })
    }
  }

  /** Tabs of boats that are saved look filled. The first free slot is where a new boat goes. */
  findFirstFree () {
    const { saves } = this.user
    this.firstFree = 0
    saves.forEach((boat, i) => {
      if (boat) this.setMemberAt(SP.SlotStart + i, '06n002v0', i + 1)
      else if (!this.firstFree) this.firstFree = i + 1
    })
    if (this.mode === 'load') this.firstFree = 1
    else if (!this.firstFree) this.firstFree = saves.length < SLOTS ? saves.length + 1 : 1
  }

  /** ShowSavedCarBH.clicked: show the boat, medals and name of a slot */
  selectSlot (n) {
    const boat = this.slot(n)
    if (n !== this.chosen) this.play('06e003v0', 'OPEFFECT')
    this.choseSlot(n, !!boat)
    this.eraseBoat()
    if (boat) {
      for (const id of boat.medals) {
        this.setMember(SP.MedalsStart + id - 1, MEDAL_PICTURES[id - 1]).setPosition(570, 65 + 62 * (id - 1))
      }
      this.setName(boat.name)
      this.editable = this.mode === 'save'
      const preview = new Boat(this.game, boat)
      const origin = preview.drawOffset('PhotoBook')
      drawBoatAt(this, preview, 320 + origin.x, 240 + origin.y, 0.75)
    } else {
      this.editable = false
      this.setName('')
    }
    this.setMemberAt(SP.Flerp, '06n003v0', n)
  }

  /** Dir.choseSlot */
  choseSlot (n, occupied) {
    this.saveIfNecessary()
    this.chosen = n
    this.occupied = occupied
    this.changedName = false
    if (this.mode === 'load') {
      this.lingoSprite(SP.LoadBoat).setVisible(occupied)
      for (const o of this.loadObjects) o.active = occupied ? 1 : 0
    }
  }

  eraseBoat () {
    for (let n = SP.BoatStart; n < SP.BoatStart + 52; n++) this.setMember(n, null)
    for (let n = 0; n < 8; n++) this.setMember(SP.MedalsStart + n, null)
    this.boatSprites = []
  }

  // ----- name -----

  setName (name) {
    this.typed = name
    this.updateName()
  }

  updateName () {
    this.nameText.setText(this.typed)
    this.caret.setX(this.nameText.x + this.nameText.width)
  }

  /** Typing in the field of the name. It may not be wider than the plate. */
  key (e) {
    if (!this.editable) return
    if (e.key === 'Backspace') {
      this.typed = this.typed.slice(0, -1)
    } else if (e.key.length === 1) {
      this.nameText.setText(this.typed + e.key)
      if (this.nameText.width <= NAME.maxWidth) this.typed += e.key
    } else {
      return
    }
    this.changedName = true
    this.updateName()
  }

  /** Dir.saveIfNecessary: a changed name goes to the saved boat, and to the boat itself when it was just saved */
  saveIfNecessary () {
    if (!this.changedName) return
    const boat = this.slot(this.chosen)
    if (boat) boat.name = this.typed
    if (this.chosen === this.currentBoatSlot) this.user.boat.name = this.typed
    this.findFirstFree()
  }

  // ----- save -----

  /** PasteCarBH: put the boat of the player in the chosen slot. A boat that is there goes only after "Verwisselen?" */
  paste () {
    if (this.dialogue) return
    if (!this.occupied) return this.prepareEnterName()
    this.play('06d004v0')
    const sprite = this.setMember(SP.Dialogue, '06b015v0').setPosition(528, 437)
    this.dialogue = [[469, 433, 524, 464, true], [530, 432, 585, 463, false]].map(([l, t, r, b, yes]) => (
      this.mouseObject(null, [[l, t, r, b]], 600, {
        cursor: CURSOR,
        click: {
          call: () => {
            for (const o of this.dialogue) o.kill()
            this.dialogue = null
            sprite.setVisible(false)
            if (yes) this.prepareEnterName()
          }
        }
      })
    ))
  }

  /** Dir.prepareEnterName: the boat is saved without a name; the player types one */
  prepareEnterName () {
    this.boatPasted = true
    this.currentBoatSlot = this.chosen
    for (const o of this.pasteObjects) o.kill()
    this.pasteObjects = []
    this.eraseBoat()
    this.setMember(SP.PhotoBG, null)
    this.setMember(SP.BottomOverlay, '06b008v0').setPosition(320, 240)
    this.setMember(SP.LeftOverlay, '06b009v0').setPosition(320, 240)
    this.stopAllEffects()
    this.play('06e001v0')
    this.play('06d002v0')
    this.puppetTransition('wipeRight', 500) // puppetTransition(1, 2, 5, 0): the photo comes on the page
    const { boat } = this.user
    const current = new Boat(this.game)
    const origin = current.drawOffset('PhotoBook')
    drawBoatAt(this, current, 320 + origin.x, 240 + origin.y, 0.75)
    boat.name = ''
    const saves = this.user.saves
    while (saves.length < this.chosen - 1) saves.push(0)
    saves[this.chosen - 1] = { parts: boat.parts.slice(), name: '', medals: boat.medals.slice() }
    this.findFirstFree()
    this.selectSlot(this.chosen)
  }

  // ----- load -----

  /**
   * Dir.loadBoat: the parts of the boat that is built now go to a shelf, the boat that was saved takes their place.
   * A slot loads without a test; checkBoat of the original is only for boats that come from a file.
   */
  loadBoat () {
    if (!this.occupied) return
    const { mulle } = this.game
    const { user } = this
    const saved = this.slot(this.chosen)
    const now = new Boat(this.game)
    const wanted = new Set(saved.parts.map(id => user.junkId(id)))
    const onBoat = new Set(now.parts.map(id => user.junkId(id)))
    const old = now.parts.filter(id => id !== now.hull && id !== now.rudder && !wanted.has(user.junkId(id)))
    if (!now.shelve(old)) return
    const next = new Boat(this.game, saved)
    for (const id of saved.parts) {
      if (id === next.hull || id === next.rudder || onBoat.has(user.junkId(id))) continue
      const where = Object.keys(user.junk).find(place => user.junk[place].some(p => p[0] === user.junkId(id)))
      if (where) user.removeJunkPart(where, id)
    }
    user.boat.parts = saved.parts.slice()
    user.boat.name = saved.name
    user.boat.medals = saved.medals.slice()
    mulle.saveData()
    mulle.goto('quay')
  }

  /** GoBackBH */
  leave () {
    this.play('SndMouseClick', 'OPEFFECT')
    this.saveIfNecessary()
    this.game.mulle.saveData()
    this.game.mulle.goto('quay')
  }

  /** Dir.kill: the page sound, whichever way the album is left. It sounds on in the next scene. */
  shutdown () {
    super.shutdown()
    // Not when the scene is left while it still loads
    if (this.effects) this.play('06e003v0')
  }
}
