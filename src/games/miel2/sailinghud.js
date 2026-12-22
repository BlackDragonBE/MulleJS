// Movie 05: MeterScript, TypeSelectButton and MapDisplay.
import { getLevel } from './weather'
import { SeaToolBox } from './toolbox'

const TYPE = { Motor: [164, '05d130v0'], Sail: [161, '05d131v0'], Oar: [167, '05d129v0'] }
const CHART = [
  [[2, 30, 100, 67, 124], [3, 144, 128, 182, 160], [4, 101, 208, 133, 234], [5, 32, 193, 70, 225], [6, 178, 274, 202, 311], [9, 271, 199, 295, 236], [15, 78, 160, 130, 199], [16, -1, 352, 73, 394], [17, 141, 234, 169, 258]],
  [[7, 212, 352, 263, 389], [8, 274, 277, 298, 314], [10, 326, 318, 442, 426], [12, 343, 238, 380, 276]],
  [[11, 414, 141, 480, 234], [13, 516, 45, 553, 83], [14, 530, 327, 620, 378]]
]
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
    this.toolBox = new SeaToolBox(scene, this)
    this.buttons.push(this.toolBox.box)
  }

  hint (name) {
    if (getLevel(this.user) === 1) this.say(name)
  }

  /** MulleSez priority 6, the lowest: such a line breaks off another one of its kind, never a more important one */
  say (name) {
    const { scene } = this
    if (scene.talking && scene.talkSound === this.line) {
      if (name === this.lineName) return
      scene.stopSound(this.line)
    }
    if (!scene.makeMulleTalk(name, 'InfoTalk')) return
    this.line = scene.talkSound
    this.lineName = name
  }

  button (channel, click, enter, leave) {
    const scene = this.scene
    this.buttons.push(scene.mouseObject(null, [bounds(scene.lingoSprite(channel))], channel, {
      cursor: CURSOR,
      enter: { call: () => { if (!scene.busy) enter() } },
      Leave: { call: leave },
      click: { call: () => { if (!scene.busy) click() } }
    }))
  }

  tick () {
    this.toolBox.tick()
  }

  update () {
    const { craft, visuals, movieFile } = this.scene
    visuals.show(70, movieFile, 197 + meter(Math.abs(craft.speed), 700, 25), 165, 244)
    // MeterScript: integer fuel per step, 14 pictures
    const step = Math.max(1, Math.floor((craft.gaugeMax || 0) / 13))
    visuals.show(72, movieFile, 117 + Math.min(13, Math.floor(craft.fuel / step)), 250, 445)
    visuals.show(74, movieFile, 187 + meter(craft.hunger, 10000, 4), 320, 240)
    for (let i = 0; i < craft.types.length; i++) {
      const type = craft.types[i]
      const offset = craft.type === type ? 0 : this.hover === type ? 2 : 1
      visuals.show(65 + i, movieFile, TYPE[type][0] + offset, 320, 240)
    }
  }

  /** The voyage waits and the buttons sleep, until release() */
  pause () {
    this.open = true
    for (const button of this.buttons) button.activePause = 1
  }

  panel () {
    this.pause()
    this.area([0, 0, 640, 480], () => this.close())
  }

  area (rect, click, enter, leave) {
    this.overlay.push(this.scene.mouseObject(null, [rect], 400 + this.overlay.length, {
      cursor: CURSOR, click: { call: click }, enter: { call: enter }, Leave: { call: leave }
    }))
  }

  release () {
    this.open = false
    for (const button of this.buttons) button.activePause = 0
  }

  /** Close the chart, the message or the toolbox */
  close () {
    if (this.toolBox.displaying) return this.toolBox.kill()
    this.release()
    for (const obj of this.overlay) obj.kill()
    this.overlay.length = 0
    for (const n of [80, 81]) this.scene.setMember(n, null)
    this.scene.setMember(79, 'litenkarta')
    // The place description ends with the chart
    if (this.chartLine && this.scene.talkSound === this.chartLine) this.scene.stopSound(this.chartLine)
    this.chartLine = null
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
          this.say(sound)
          if (this.lineName === sound) this.chartLine = this.line
        }, () => this.scene.setMember(80, null))
      }
    }
  }

  toolbox () {
    this.toolBox.open()
  }
}
