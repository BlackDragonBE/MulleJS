// Port of the MouseHandler and MouseObject Lingo scripts of the boat game (00.CXT ParentScript 20 and 21).
// A scene makes one MouseMaster and any number of MouseObjects. Each object has hit rectangles in stage
// pixels, a layer, a cursor for each state and an optional `report` object that gets mouse(obj, event).
import { pointerWorld } from 'engine/display'

/** Lingo `inside(point, rect)`: left and top are in, right and bottom are out. Rects are [l, t, r, b]. */
export const inside = (x, y, r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3]

export class MouseMaster {
  /** @param {Phaser.Scene} scene */
  constructor (scene) {
    this.scene = scene
    this.objects = [] // sorted by layer, stable
    this.dragMode = 0
    this.currentToWhere = 'NoWhere'
    this.down = false
    this.cursorName = null
    this.lift = 0

    this.onDown = () => this.mouseDown()
    this.onUp = () => this.mouseUp()
    scene.input.on('pointerdown', this.onDown)
    scene.input.on('pointerup', this.onUp)
    scene.input.on('pointerupoutside', this.onUp)
  }

  add (obj) {
    // After every object of the same layer: a later object is on top
    let i = this.objects.length
    while (i > 0 && this.objects[i - 1].layer > obj.layer) i--
    this.objects.splice(i, 0, obj)
  }

  remove (obj) {
    obj.active = 0
    const i = this.objects.indexOf(obj)
    if (i >= 0) this.objects.splice(i, 1)
  }

  /** The pointer. While a finger drags something, the point is above the finger (`lift`). */
  get point () {
    const p = pointerWorld(this.scene)
    p.y -= this.lift
    return p
  }

  /** `cursor(200)`: no pointer for the rest of the scene */
  hide () {
    this.setCursor('None')
    this.hidden = true
  }

  setCursor (name) {
    if (this.hidden || !name || name === 'NoChange' || name === this.cursorName) return
    this.cursorName = name
    this.scene.game.canvas.className = 'C_' + name
  }

  /** Every frame */
  update () {
    const { x, y } = this.point
    let over = null
    // Copy: objects may be added or removed by the events
    const list = this.objects.slice()
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].check(x, y) && !over) over = list[i]
    }
    if (over) {
      if (!this.dragMode && !this.scene.drag?.carrying) {
        this.setCursor(over.rolloverCursor)
      } else {
        this.setCursor(over.dragRolloverCursor)
        this.currentToWhere = over.dragToWhere
      }
    } else if (!this.dragMode) {
      this.setCursor('Standard')
    }
  }

  mouseDown () {
    if (this.down) return
    this.update() // the pointer may have jumped here since the last frame
    this.down = true
    // a part is carried: this click only lets it go
    if (this.scene.drag?.carrying) return
    const { x, y } = this.point
    const list = this.objects.slice()
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].mouseDown(x, y)) {
        this.dragMode = list[i].isDragObject
        this.setCursor(list[i].dragCursor)
        break
      }
    }
  }

  mouseUp () {
    if (!this.down) return
    this.update()
    this.dragMode = 0
    this.down = false
    const { x, y } = this.point
    for (const o of this.objects.slice().reverse()) o.mouseUp(x, y)
  }

  getToWhere () {
    return this.currentToWhere
  }

  destroy () {
    this.scene.input.off('pointerdown', this.onDown)
    this.scene.input.off('pointerup', this.onUp)
    this.scene.input.off('pointerupoutside', this.onUp)
    this.objects = []
  }
}

export class MouseObject {
  /**
   * @param {MouseMaster} master
   * @param {object|null} report Gets report.mouse(obj, event) when options.report is set
   * @param {number[][]} areas   [l, t, r, b] rects. The first one must contain the pointer, and so must one of the rest.
   * @param {number} layer       Higher layers are on top
   * @param {object} options     cursor {rollOver, drag, DragRollover}, dragToWhere, report, isDragObject,
   *                             Wait {Times}, SP (Lingo sprite for Pic), and per event (enter, Leave, click, down, up, Wait)
   *                             {Pic, sound, StopSound, insideCheck, call}. `call(obj)` replaces the `go(frame)` of the Lingo.
   */
  constructor (master, report, areas, layer, options = {}) {
    this.master = master
    this.report = report
    this.areas = areas.map(a => a.slice())
    this.layer = layer
    this.options = options

    const cursor = options.cursor || {}
    this.rolloverCursor = cursor.rollOver || 'NoChange'
    this.dragCursor = cursor.drag || 'NoChange'
    this.dragRolloverCursor = cursor.DragRollover || 'NoChange'
    this.dragToWhere = options.dragToWhere || 'NoWhere'
    this.reportOn = options.report ? 1 : 0
    this.isDragObject = options.isDragObject ? 1 : 0
    // Counted in movie frames (12 a second); check() runs 60 times a second
    this.waitTimes = ((options.Wait && options.Wait.Times) || 0) * 5
    this.downOn = 0
    this.active = 1
    this.activePause = 0
    this.loopCounter = 0
    this.insideCheck = 1

    const { x, y } = master.point
    this.isInside = this.insideAreas(x, y)
    master.add(this)
    this.check(x, y)
  }

  kill () {
    this.master.remove(this)
  }

  insideAreas (x, y) {
    if (!inside(x, y, this.areas[0])) return 0
    if (this.areas.length === 1) return 1
    for (let i = 1; i < this.areas.length; i++) if (inside(x, y, this.areas[i])) return 1
    return 0
  }

  /** Run the options of an event (picture, sound) */
  fire (event) {
    const a = this.options[event]
    if (!a) return
    const scene = this.master.scene
    const sp = this.options.SP
    if (a.Pic && sp !== undefined) {
      const s = scene.setMember(sp, a.Pic)
      if (s.x === 0 && s.y === 0) s.setPosition(320, 240)
    }
    if (a.sound && !scene.soundBusy() && scene.game.mulle.audioIndex.has(a.sound.toLowerCase())) this.soundId = scene.play(a.sound, 'OPEFFECT')
    if (a.StopSound && this.soundId) scene.stopSound(this.soundId)
    if (a.insideCheck !== undefined) this.insideCheck = a.insideCheck
    if (a.call) a.call(this)
  }

  tell (what) {
    if (this.reportOn && this.report) this.report.mouse(this, what)
  }

  check (x, y) {
    if (!this.active || this.activePause) return 0
    if (this.isInside) {
      if (!this.insideAreas(x, y)) {
        this.isInside = 0
        this.fire('Leave')
        this.loopCounter = 0
        if (this.insideCheck) this.tell('Leave')
      } else if (this.waitTimes > 0) {
        this.loopCounter++
        if (this.waitTimes === this.loopCounter) {
          this.fire('Wait')
          if (this.insideCheck) this.tell('Wait')
        }
      }
    } else if (this.insideAreas(x, y)) {
      this.isInside = 1
      this.fire('enter')
      if (this.insideCheck) this.tell('enter')
    }
    return this.insideCheck ? this.isInside : 0
  }

  mouseDown () {
    if (this.active && !this.activePause && this.isInside && this.insideCheck) {
      this.fire('down')
      this.tell('down')
      this.downOn = 1
      return 1
    }
    return 0
  }

  mouseUp () {
    if (!this.active || this.activePause) return
    if (this.downOn) {
      if (this.isInside && this.insideCheck) {
        this.fire('click')
        if (this.insideCheck) this.tell('click')
      } else {
        this.fire('UpOutside')
        this.tell('UpOutside')
      }
    } else if (this.isInside && this.insideCheck) {
      this.fire('up')
      this.tell('up')
    }
    this.downOn = 0
  }

  move (dx, dy) {
    for (const a of this.areas) {
      a[0] += dx; a[1] += dy; a[2] += dx; a[3] += dy
    }
  }
}
