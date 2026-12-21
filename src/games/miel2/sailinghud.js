// Movie 05: MeterScript, TypeSelectButton and MapDisplay.
import { getLevel } from './weather'

const TYPE = { Motor: [164, '05d130v0'], Sail: [161, '05d131v0'], Oar: [167, '05d129v0'] }
const CHART = [
  [[2, 30, 100, 67, 124], [3, 144, 128, 182, 160], [4, 101, 208, 133, 234], [5, 32, 193, 70, 225], [6, 178, 274, 202, 311], [9, 271, 199, 295, 236], [15, 78, 160, 130, 199], [16, -1, 352, 73, 394], [17, 141, 234, 169, 258]],
  [[7, 212, 352, 263, 389], [8, 274, 277, 298, 314], [10, 326, 318, 442, 426], [12, 343, 238, 380, 276]],
  [[11, 414, 141, 480, 234], [13, 516, 45, 553, 83], [14, 530, 327, 620, 378]]
]
const ITEMS = ['Fishingrod', 'Diary', 'Bible', 'Swimring', 'RottenFish', 'DoctorBag', 'Suit', 'Pills', 'helmet']
const ITEM_SOUNDS = [58, 64, 59, 62, 0, 63, 60, 0, 61]
const CURSOR = { rollOver: 'Clickable' }

function bounds (sprite) {
  const { left, top, right, bottom } = sprite.getBounds()
  return [left, top, right, bottom]
}

function meter (value, max, frames) {
  return max ? Math.max(0, Math.min(frames - 1, Math.floor(value * frames / max))) : 0
}

export default class SailingHud {
  constructor (scene) {
    this.scene = scene
    this.user = scene.game.mulle.user
    this.open = false
    this.overlay = []
    this.buttons = []
    scene.setMember(81, null)
    this.update()
    scene.craft.types.forEach((type, i) => {
      this.button(65 + i, () => scene.craft.changeType(type), () => {
        this.hover = type
        if (scene.craft.type !== type) this.hint(TYPE[type][1])
      }, () => { this.hover = null })
    })
    this.button(79, () => this.chart(), () => {
      scene.setMember(79, 'litenkarta-hi')
      this.hint('05d128v0')
    }, () => scene.setMember(79, 'litenkarta'))
    this.button(68, () => scene.showBoat(),
      () => scene.setMember(68, 'HelpButton-hi'), () => scene.setMember(68, 'HelpButton'))
    this.button(106, () => this.toolbox(), () => scene.setLoc(106, 629, 440), () => scene.setLoc(106, 673, 440), [575, 401, 640, 480])
  }

  hint (name) {
    if (getLevel(this.user) === 1) this.scene.makeMulleTalk(name, 'InfoTalk')
  }

  button (channel, click, enter, leave, rect = bounds(this.scene.lingoSprite(channel))) {
    const scene = this.scene
    this.buttons.push(scene.mouseObject(null, [rect], channel, {
      cursor: CURSOR,
      enter: { call: () => { if (!scene.busy) enter() } },
      Leave: { call: leave },
      click: { call: () => { if (!scene.busy) click() } }
    }))
  }

  update () {
    const { craft, visuals, movieFile } = this.scene
    visuals.show(70, movieFile, 197 + meter(Math.abs(craft.speed), 700, 25), 165, 244)
    visuals.show(72, movieFile, 117 + meter(craft.fuel, craft.maxFuel, 13), 250, 445)
    visuals.show(74, movieFile, 187 + meter(craft.hunger, 10000, 4), 320, 240)
    for (let i = 0; i < craft.types.length; i++) {
      const type = craft.types[i]
      const offset = craft.type === type ? 0 : this.hover === type ? 2 : 1
      visuals.show(65 + i, movieFile, TYPE[type][0] + offset, 320, 240)
    }
  }

  panel () {
    this.open = true
    for (const button of this.buttons) button.activePause = 1
    this.area([0, 0, 640, 480], () => this.close())
  }

  area (rect, click, enter, leave) {
    this.overlay.push(this.scene.mouseObject(null, [rect], 400 + this.overlay.length, {
      cursor: CURSOR, click: { call: click }, enter: { call: enter }, Leave: { call: leave }
    }))
  }

  close () {
    this.open = false
    for (const button of this.buttons) button.activePause = 0
    for (const obj of this.overlay) obj.kill()
    this.overlay.length = 0
    for (const n of [80, 81, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100]) this.scene.setMember(n, null)
    this.scene.setMember(79, 'litenkarta')
    this.text?.destroy()
    this.text = null
  }

  message (text) {
    this.panel()
    this.text = this.scene.add.text(320, 220, text, {
      fontFamily: 'Arial', fontSize: '17px', color: '#fff', backgroundColor: '#153c50', padding: { x: 18, y: 16 }, lineSpacing: 6
    }).setOrigin(0.5).setDepth(101)
  }

  chart () {
    this.panel()
    const { sea, craft, visuals, movieFile } = this.scene
    const second = this.user.isInInventory('MapPiece2')
    const third = this.user.isInInventory('MapPiece3')
    const piece = third ? (second ? 4 : 3) : second ? 2 : Number(this.user.isInInventory('MapPiece1'))
    visuals.show(79, movieFile, 81 + piece, 320, 240)
    const x = 19 + 603 * (sea.x - 1 + craft.x / 632) / sea.world.map[0].length
    const y = 16 + 407 * (sea.y - 1 + craft.y / 396) / sea.world.map.length
    this.scene.setMember(81, '05b001v0').setPosition(x, y)
    for (const group of [0, ...(piece ? [1] : []), ...(second ? [2] : [])]) {
      for (const [id, ...rect] of CHART[group]) {
        this.area(rect, () => this.close(), () => {
          visuals.show(80, movieFile, 84 + id, 320, 240)
          const sound = id === 17 ? '05d066v0' : '19d' + String(id < 6 ? id - 1 : id).padStart(3, '0') + 'v0'
          this.scene.makeMulleTalk(sound)
        }, () => this.scene.setMember(80, null))
      }
    }
  }

  toolbox () {
    this.panel()
    const scene = this.scene
    scene.setMember(91, '09b002v0').setPosition(320, 240)
    const option = (rect, pic, action) => this.area(rect, () => {
      this.close()
      action()
    }, () => scene.setMember(92, pic).setPosition(320, 240), () => scene.setMember(92, null))
    option([196, 136, 300, 240], '09b018v0', () => scene.home())
    option([297, 211, 403, 315], '09b019v0', () => scene.diploma())
    option([397, 129, 503, 233], '09b020v0', () => scene.leave('farewell'))
    option([384, 312, 532, 388], '09b006v0', () => this.inventory())
  }

  inventory () {
    this.panel()
    this.scene.setMember(91, '09b007v0').setPosition(320, 240)
    ITEMS.forEach((item, i) => {
      if (!this.user.isInInventory(item)) return
      const sprite = this.scene.setMember(92 + i, `09b0${String(i + 8).padStart(2, '0')}v0`).setPosition(320, 240)
      this.area(bounds(sprite), () => this.close(), () => {
        if (ITEM_SOUNDS[i]) this.scene.makeMulleTalk(`09d0${ITEM_SOUNDS[i]}v0`, 'InfoTalk')
      })
    })
  }
}
