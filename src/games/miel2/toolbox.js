// The toolbox (ToolBoxBH of 00.CXT, used by 02, 03, 04 and 05). It sticks out of the lower right corner, slides out
// when the mouse comes near and opens a panel with the entries trash boat, diploma, quit and inventory. At sea
// (SeaToolBox) the trash boat is the way home, and Mulle says the entries.
import { inside } from './mouse'
import Boat from './boat'
import { coarsePointer } from 'input/tap'

const MAX = 4 // ticks of the slide
const STEP = 11 // pixels a tick
const TRACK = [560, 400, 800, 650] // the box slides back when the mouse leaves this
const ROLL_DELAY = 7 // ticks the mouse must rest on an entry before its sound
const SEA_ROLL_DELAY = 14
const ITEMS = [
  ['Fishingrod', '09b008v0', '09d058v0'], ['Diary', '09b009v0', '09d064v0'], ['Bible', '09b010v0', '09d059v0'],
  ['Swimring', '09b011v0', '09d062v0'], ['RottenFish', '09b012v0', ''], ['DoctorBag', '09b013v0', '09d063v0'],
  ['Suit', '09b014v0', '09d060v0'], ['Pills', '09b015v0', ''], ['helmet', '09b016v0', '09d061v0']
]
const ROLL = {
  TrashBoat: ['09b017v0', '09d001v0'],
  ReturnHome: ['09b018v0', '09d005v0'],
  Diploma: ['09b019v0', '09d002v0'],
  quit: ['09b020v0', '09d003v0'],
  Inventory: ['09b006v0', '09d006v0']
}
const ENTRIES = [
  ['TrashBoat', [196, 136, 300, 240]], ['Diploma', [297, 211, 403, 315]],
  ['quit', [397, 129, 503, 233]], ['Inventory', [384, 312, 532, 388]]
]
const SEA_ENTRIES = [['ReturnHome', ENTRIES[0][1]], ...ENTRIES.slice(1)]
const BORDERS = [[0, 0, 109, 480], [0, 0, 640, 91], [533, 0, 640, 480], [0, 389, 640, 480]]
const CURSOR = { rollOver: 'Clickable' }

export default class ToolBox {
  /** @param {import('./place').default} scene A scene with `spriteList.ToolBox`, `dialog` and `DialogOverlay` */
  constructor (scene) {
    this.scene = scene
    this.entries = ENTRIES
    this.delay = ROLL_DELAY
    this.sprite = scene.lingoSprite(scene.sp('ToolBox'))
    this.startX = this.sprite.x
    this.counter = 0
    this.mode = 'in'
    this.activeClick = true
    this.checkForLeave = false
    this.displaying = false
    this.inChest = false
    this.nowOver = ''
    this.nowOverCounter = 0
    this.sound = null
    this.areas = []
    this.background = []
    const { left, top, right, bottom } = this.sprite.getBounds()
    const grab = coarsePointer ? 36 : 0
    this.box = scene.mouseObject(this, [[left - grab, top - grab, right, bottom]], 0, {
      cursor: CURSOR, report: 1, enter: { call: () => this.enter() }, click: { call: () => this.open() }
    })
  }

  /** The Lingo mouseEnter of the sprite: slide out */
  enter () {
    // a finger opens the box at once; sliding out under it would move the box away
    if (this.scene.input.activePointer.wasTouch) return
    if (!this.activeClick) {
      if (this.mode === 'Out') this.slide('in')
      return
    }
    this.checkForLeave = true
    if (this.mode === 'in') {
      if (this.counter < MAX) this.scene.play('00e110v0', 'OPEFFECT')
      this.slide('Out')
    }
  }

  slide (mode) {
    this.mode = mode
    this.counter = MAX - this.counter
  }

  /** Every tick of the scene */
  tick () {
    const { x, y } = this.scene.mouseMaster.point
    if (this.checkForLeave && !inside(x, y, TRACK)) {
      this.checkForLeave = false
      this.scene.mouseMaster.setCursor('Standard')
      if (this.mode === 'Out') this.slide('in')
    }
    if (this.counter) {
      this.counter--
      this.moveTo(this.startX - (this.mode === 'in' ? this.counter : MAX - this.counter) * STEP)
    }
    if (this.displaying && this.nowOver && this.nowOverCounter && --this.nowOverCounter === 0 && ROLL[this.nowOver]) {
      this.say(ROLL[this.nowOver][1])
    }
  }

  say (sound) {
    this.scene.stopAllEffects()
    this.sound = this.scene.play(sound)
  }

  /** Stop what the panel was saying */
  hush () {
    this.scene.stopAllEffects()
  }

  showPanel () {
    this.scene.setMember(this.scene.sp('dialog'), '09b001v0').setPosition(320, 240)
    this.scene.dialogClosed = false
  }

  moveTo (x) {
    this.box.move(x - this.sprite.x, 0)
    this.sprite.setX(x)
  }

  area (rect, layer, name) {
    return this.scene.mouseObject(this, [rect], layer, { cursor: CURSOR, dragToWhere: name, report: 1 })
  }

  /** mouseUp of the sprite: the panel with the four entries */
  open () {
    if (!this.activeClick) return
    const scene = this.scene
    this.activeClick = false
    this.inChest = false
    this.displaying = true
    this.counter = 0
    this.mode = 'Out'
    this.moveTo(this.startX - MAX * STEP)
    for (const obj of scene.mouseMaster.objects) obj.activePause = 1
    this.background = [this.scene.mouseObject(null, [[0, 0, 640, 480]], 400, {})]
    for (const rect of BORDERS) this.background.push(this.area(rect, 401, 'exit'))
    this.areas = this.entries.map(([name, rect]) => this.area(rect, 402, name))
    this.showPanel()
  }

  mouse (obj, what) {
    const name = obj.dragToWhere
    if (what === 'click') this.click(name)
    else if (what === 'enter') this.rollOver(name)
    else if (what === 'Leave' && name === this.nowOver && !this.inChest) {
      this.scene.setMember(this.scene.sp('DialogOverlay'), null)
      this.nowOver = ''
      this.nowOverCounter = 0
    }
  }

  rollOver (name) {
    const entry = ROLL[name]
    if (entry) {
      const { scene } = this
      scene.setMember(scene.sp('DialogOverlay'), entry[0]).setPosition(320, 240)
    }
    if (!entry && !ITEMS.some(item => item[0] === name)) return
    this.nowOver = name
    if (!this.inChest) {
      this.nowOverCounter = this.delay
      this.scene.stopSound(this.sound)
    }
  }

  click (name) {
    const scene = this.scene
    const { mulle } = scene.game
    if (name === 'exit') this.kill()
    else if (name === 'TrashBoat') {
      mulle.input.confirm('Je boot uit elkaar halen?', () => {
        new Boat(scene.game).trash()
        mulle.saveData()
        mulle.goto('shipyard')
      })
    } else if (name === 'Diploma') mulle.goto('diploma')
    else if (name === 'Inventory') this.inventory()
    else if (name === 'quit') {
      mulle.user.veryFirstTime = 0
      mulle.saveData()
      mulle.goto('farewell')
    }
  }

  /** The inventory: the things Mulle owns lie on the panel and say what they are when the mouse rests on them */
  inventory () {
    const { scene } = this
    for (const obj of this.areas) obj.kill()
    this.areas = []
    this.inChest = true
    this.nowOver = ''
    this.nowOverCounter = 0
    scene.setMember(scene.sp('DialogOverlay'), null)
    scene.setMember(scene.sp('dialog'), '09b007v0')
    this.hush()
    ITEMS.forEach(([item, pic], i) => {
      if (!scene.game.mulle.user.isInInventory(item)) return
      const sprite = scene.setMember(scene.sp('DialogOverlay') + i, pic).setPosition(320, 240)
      const { left, top, right, bottom } = sprite.getBounds()
      this.areas.push(this.area([left, top, right, bottom], 403 + i, item))
    })
  }

  /** The Lingo `kill`: close the panel */
  kill () {
    if (this.displaying) {
      const { scene } = this
      this.displaying = false
      scene.setMember(scene.sp('dialog'), null)
      for (let i = 0; i < 9; i++) scene.setMember(scene.sp('DialogOverlay') + i, null)
      for (const obj of [...this.areas, ...this.background]) obj.kill()
      this.areas = []
      this.background = []
      for (const obj of scene.mouseMaster.objects) obj.activePause = 0
      scene.dialogClosed = true
    }
    this.activeClick = true
  }

  /** endSprite: the sprite is gone from the frame */
  destroy () {
    this.kill()
    this.box.kill()
  }
}

/** The toolbox at sea: the voyage pauses while the panel is open */
export class SeaToolBox extends ToolBox {
  /** @param {import('./world').default} scene @param {import('./sailinghud').default} hud */
  constructor (scene, hud) {
    super(scene)
    this.hud = hud
    this.entries = SEA_ENTRIES
    this.delay = SEA_ROLL_DELAY
  }

  enter () {
    if (!this.scene.busy) super.enter()
  }

  open () {
    if (!this.scene.busy) super.open()
  }

  showPanel () {
    this.hud.pause()
    this.scene.setMember(this.scene.sp('dialog'), '09b002v0').setPosition(320, 240)
  }

  say (sound) {
    if (this.scene.makeMulleTalk(sound)) this.sound = this.scene.talkSound
  }

  hush () {
    this.scene.stopSound(this.scene.talkSound)
  }

  click (name) {
    const { scene } = this
    const go = {
      ReturnHome: () => scene.home(),
      Diploma: () => scene.diploma(),
      quit: () => scene.leave('farewell')
    }[name]
    if (!go) return super.click(name)
    this.kill()
    go()
  }

  kill () {
    const displayed = this.displaying
    super.kill()
    if (!displayed) return
    this.hush()
    this.hud.release()
  }
}
