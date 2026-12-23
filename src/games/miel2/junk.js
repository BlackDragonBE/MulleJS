// Port of JunkHandler, JunkPart and DragScript (00.CXT ParentScript 13, 14 and 24).
// A JunkHandler shows the parts of one place (Quay, Yard or a shelf) as sprites that fall to the floor.
// Picking up a part starts a DragScript. Dropping it adds it to the place under the pointer.
import { getFloorList, getMaxNoOfParts, getPartPicture } from './junkview'
import { carries, isTap, liftOf, withinTap } from 'input/tap'
import { memberSize } from './members'
import { pointerWorld } from 'engine/display'

class JunkPart {
  /**
   * @param {MielScene} scene
   * @param {number} sp Lingo sprite number
   * @param {number} partId
   * @param {{x: number, y: number}} loc Centre of the picture
   * @param {JunkHandler} handler
   */
  constructor (scene, sp, partId, loc, handler) {
    this.scene = scene
    this.sp = sp
    this.partId = partId
    this.handler = handler
    this.pointX = 0
    this.pointY = 0
    this.velX = 0
    this.velY = 0
    this.hDiff = 0
    this.vDiff = 0
    this.hVel = 0
    this.vVel = 0

    const { mulle } = scene.game
    const part = mulle.getPart(partId)
    const where = handler.where
    const picture = getPartPicture(part, where)
    const size = memberSize(scene.game, picture)
    this.junkPicture = part.getJunkView()
    const floors = getFloorList(where)

    // Area of the picture around its location
    const mid = { x: Math.floor(size.w / 2), y: Math.floor(size.h / 2) }
    const area = [loc.x - mid.x, loc.y - mid.y, loc.x - mid.x + size.w, loc.y - mid.y + size.h]
    this.isMoving = true
    for (const floor of floors) {
      if (area[3] >= floor[1] && area[3] <= floor[3] && area[0] >= floor[0] && area[2] <= floor[2]) {
        this.isMoving = false
        break
      }
      if (area[0] < floor[0]) {
        this.hDiff = floor[0] - area[0]
        this.hVel = 4
      } else if (area[2] > floor[2]) {
        this.hDiff = floor[2] - area[2]
        this.hVel = -4
      } else {
        this.hDiff = 0
        this.hVel = 0
      }
      if (area[3] < floor[1]) {
        this.vDiff = floor[1] - area[3]
        this.vVel = 4
        break
      }
      if (area[3] > floor[3]) {
        this.vDiff = floor[3] - area[3]
        this.vVel = -4
        continue
      }
      this.vDiff = 0
      this.vVel = 0
    }

    scene.setMember(sp, picture).setPosition(loc.x, loc.y)
    this.mouseObject = scene.mouseObject(this, [area], sp, {
      cursor: { rollOver: 'Grabable', drag: 'Grabbed' }, isDragObject: 1, report: 1
    })
    if (this.isMoving) this.mouseObject.active = 0
  }

  kill () {
    this.mouseObject.kill()
  }

  /** Every frame. The part falls with a speed that grows by 4 pixels each frame. */
  loop () {
    if (!this.isMoving) return
    if (this.hDiff === 0 && this.vDiff === 0) {
      this.isMoving = false
      this.mouseObject.active = 1
      const snd = this.scene.game.mulle.getPart(this.partId).getSndDropOn(this.handler.where)
      if (snd) this.scene.play(snd, 'OPEFFECT')
      return
    }
    if (Math.abs(this.velX + this.hVel) <= Math.abs(this.hDiff)) {
      this.velX += this.hVel
      this.hDiff -= this.velX
    } else {
      this.velX = this.hDiff
      this.hDiff = 0
    }
    if (Math.abs(this.velY + this.vVel) <= Math.abs(this.vDiff)) {
      this.velY += this.vVel
      this.vDiff -= this.velY
    } else {
      this.velY = this.vDiff
      this.vDiff = 0
    }
    this.mouseObject.move(this.velX, this.velY)
    const s = this.scene.lingoSprite(this.sp)
    s.setPosition(s.x + this.velX, s.y + this.velY)
    const entry = this.scene.game.mulle.user.junk[this.handler.where].find(p => p[0] === this.partId)
    if (entry) { entry[1] = s.x; entry[2] = s.y }
  }

  mouse (obj, what) {
    if (what === 'down') {
      this.mouseObject.active = 0
      this.scene.setMember(this.sp, 'Dummy')
      this.handler.pickedUp(this.partId, this.junkPicture)
    }
  }
}

/** The part that is dragged: a sprite that follows the pointer */
class DragScript {
  constructor (scene, handler, partId, picture) {
    this.scene = scene
    this.handler = handler
    this.partId = partId
    this.sp = scene.sp('DragPart')
    const { x, y } = pointerWorld(scene)
    scene.setMember(this.sp, picture).setPosition(x, y)
    this.startX = x
    this.startY = y
    this.moved = false
    // click to carry: the next click lets the part go
    this.carrying = false
    this.objects = [scene.mouseObject(this, [[-1000, -1000, 1640, 1480]], 300, { report: 1, cursor: { DragRollover: 'Grabbed' } })]
    scene.drag = this
  }

  kill () {
    for (const o of this.objects) o.kill()
    this.objects = []
    this.scene.boatHandler?.clearFlash()
    this.scene.setMember(this.sp, 'Dummy')
    this.scene.drag = null
    if (this.carrying) this.scene.game.mulle.carried = null
    if (this.scene.mouseMaster) this.scene.mouseMaster.lift = 0
  }

  update () {
    const pointer = this.scene.input.activePointer
    if (!this.carrying && pointer.wasTouch && !this.moved && !isTap(this.scene, pointer)) {
      this.moved = true
      this.scene.mouseMaster.lift = liftOf(this.scene)
    }
    const { x, y } = this.scene.mouseMaster.point
    this.scene.lingoSprite(this.sp).setPosition(x, y)
    this.scene.boatHandler?.preview(this, this.targets.get(this.scene.mouseMaster.getToWhere()))
  }

  mouse (obj, what) {
    if (what !== 'up' || !this.handler) return
    const pointer = this.scene.input.activePointer
    const { x, y } = this.scene.mouseMaster.point
    const { game } = this.scene
    let tap
    if (this.carrying) tap = withinTap(pointer.x - this.pickedAt.x, pointer.y - this.pickedAt.y, this.scene.scale.displayScale)
    else tap = pointer.wasTouch ? !this.moved && isTap(this.scene, pointer) : x === this.startX && y === this.startY
    if (tap && !this.carrying && carries(game)) {
      this.carrying = true
      this.pickedAt = { x: pointer.x, y: pointer.y }
      this.scene.mouseMaster.lift = 0
      const { handler } = this
      game.mulle.carried = { cancel: () => handler.putBack() }
      return
    }
    if (tap) {
      const snd = game.mulle.getPart(this.partId).getSndDescription()
      if (snd) this.scene.makeMulleTalk(snd)
    }
    // the second click at the same place puts the part back
    if (tap && this.carrying) this.handler.putBack()
    else this.handler.dropped(this.partId, { x, y })
  }
}

export class JunkHandler {
  /** @param {MielScene} scene Has spriteList.JunkStart and spriteList.DragPart @param {string} where */
  constructor (scene, where) {
    this.scene = scene
    this.where = where
    this.parts = []
    this.dragScript = null
  }

  cleanUp () {
    for (const p of this.parts) p.kill()
    this.parts = []
  }

  kill () {
    this.cleanUp()
    if (this.dragScript) this.dragScript.kill()
    this.dragScript = null
  }

  drawParts () {
    this.cleanUp()
    const { scene, where } = this
    const start = scene.sp('JunkStart')
    const list = scene.game.mulle.user.getJunk(where)
    list.forEach(([id, x, y], i) => this.parts.push(new JunkPart(scene, start + i, id, { x, y }, this)))
    for (let i = list.length; i < getMaxNoOfParts(where); i++) scene.setMember(start + i, 'Dummy')
  }

  loop () {
    for (const p of this.parts) p.loop()
    if (this.dragScript) this.dragScript.update()
  }

  pickedUp (partId, picture, source) {
    const entry = !source && this.scene.game.mulle.user.getJunk(this.where).find(p => p[0] === partId)
    const origin = entry ? { x: entry[1], y: entry[2] } : undefined
    if (!source) this.scene.game.mulle.user.removeJunkPart(this.where, partId)
    this.dragScript = new DragScript(this.scene, this, partId, picture)
    this.dragScript.source = source
    this.dragScript.origin = origin
    this.scene.boatHandler?.startDrag(this.dragScript)
  }

  /** Return the carried part to where it was picked up */
  putBack () {
    const { scene, where } = this
    const { mulle } = scene.game
    const drag = this.dragScript
    scene.boatHandler?.preview(drag, undefined)
    drag.kill()
    this.dragScript = null
    if (drag.source) {
      Object.assign(mulle.user.boat, drag.source)
      scene.boatHandler.boat.rebuild()
    } else {
      mulle.user.addJunkPart(where, drag.partId, drag.origin)
    }
    mulle.saveData()
    this.drawParts()
    scene.boatHandler?.drawParts()
  }

  /** The part is let go at `loc`. Where it goes depends on the mouse object under the pointer. */
  dropped (partId, loc) {
    const { scene, where } = this
    const { mulle } = scene.game
    const { user } = mulle
    const toWhere = scene.mouseMaster.getToWhere()
    const drag = this.dragScript
    const target = drag.targets?.get(toWhere)
    scene.boatHandler?.preview(drag, undefined)
    drag.kill()
    this.dragScript = null
    const sink = target && !scene.boatHandler.attach(target.id)
    if (!target && toWhere !== 'NoWhere' && user.addJunkPart(toWhere, partId)) {
      const snd = mulle.getPart(partId).getSndDropOn(toWhere)
      if (snd) scene.play(snd.slice(0, -1) + '0', 'OPEFFECT')
    } else if ((!target || sink) && !user.addJunkPart(where, partId, sink ? { x: 300, y: 300 } : loc) && drag.source) {
      Object.assign(user.boat, drag.source)
      scene.boatHandler.boat.rebuild()
    }
    mulle.saveData()
    this.drawParts()
    scene.boatHandler?.drawParts()
    if (sink) scene.sink()
  }
}
