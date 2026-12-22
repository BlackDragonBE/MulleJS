// DrawBoat, BoatPart and BoatHandler (00.CXT). The preview and the finished boat use the same channels.
import { findMember } from './members'
import { random } from './junkview'
import { flashBlockers } from 'util/blockerFlash'

const NO_SNAP = ['04d009v0', '04d024v0', '04d025v0', '04d026v0']

function views (scene, boat, where, id) {
  const { mulle } = scene.game
  const part = mulle.getPart(id)
  const master = part.master > 0 ? mulle.getPart(part.master) : part
  const pictures = [part.UseView || master.UseView, part.UseView2 || master.UseView2]
  // `where` is a place name, or the point that the Lingo gives to drawBoat (destination movies)
  const origin = typeof where === 'string' ? boat.drawOffset(where) : where
  let x = origin.x + part.offset.x
  let y = origin.y + part.offset.y
  if (where === 'Quay') { x += 315; y += 210 }
  let layers
  if (id === boat.hull) {
    layers = [46, 12, 45, 6]
    if (where === 'Quay') pictures.push(part.useViewInside, part.useViewInside2)
  } else if (id === boat.rudder) {
    layers = pictures[1] ? [13, 1] : [1]
  } else {
    const snap = boat.snaps.get(part.Requires[0])
    // Without a hull there are no snap points: the equipment waits, unseen, for the next hull
    if (!snap) return []
    x += snap.x
    y += snap.y
    layers = snap.layers
  }
  const result = []
  pictures.forEach((name, i) => {
    if (!name || !(layers[i] > 0)) return
    const { frame } = findMember(scene.game, name)
    const left = x - frame.pivotX * frame.width
    const top = y - frame.pivotY * frame.height
    result.push({ name, x, y, channel: scene.sp('BoatStart') - 1 + layers[i], area: [left, top, left + frame.width, top + frame.height] })
  })
  return result
}

function show (scene, view) {
  return scene.setMember(view.channel, view.name).setPosition(view.x, view.y)
}

export function drawBoat (scene, boat, where) {
  for (const sprite of scene.boatSprites || []) sprite.setVisible(false)
  scene.boatSprites = []
  const parts = new Map()
  for (const id of boat.parts) {
    const pictures = views(scene, boat, where, id)
    parts.set(id, pictures)
    for (const view of pictures) scene.boatSprites.push(show(scene, view))
  }
  return parts
}

/**
 * DrawBoat with a percentage (album and diploma): the parts are placed from the stage point `at`, which already holds
 * the PhotoBook offset of the hull, and shrunk by `scale`.
 */
export function drawBoatAt (scene, boat, atX, atY, scale) {
  for (const sprite of scene.boatSprites || []) sprite.setVisible(false)
  scene.boatSprites = []
  const origin = boat.drawOffset('PhotoBook')
  for (const id of boat.parts) {
    for (const view of views(scene, boat, 'PhotoBook', id)) {
      const x = atX + Math.trunc((view.x - origin.x) * scale)
      const y = atY + Math.trunc((view.y - origin.y) * scale)
      scene.boatSprites.push(scene.setMember(view.channel, view.name).setScale(scale).setPosition(x, y))
    }
  }
}

export class BoatHandler {
  constructor (scene, boat) {
    this.scene = scene
    this.boat = boat
    this.objects = []
    this.drawParts()
  }

  drawParts () {
    const { scene, boat } = this
    this.clearFlash()
    for (const obj of this.objects) obj.kill()
    this.objects = []
    const parts = this.pictures = drawBoat(scene, boat, 'Quay')
    const hull = parts.get(boat.hull)
    if (hull) {
      const outside = visible => {
        scene.lingoSprite(hull[0].channel).setVisible(visible)
        scene.lingoSprite(scene.sp('Water')).setVisible(visible)
      }
      outside(true)
      this.objects.push(scene.mouseObject(null, [hull[3].area], hull[0].channel, {
        cursor: { rollOver: 'Clickable' },
        click: { insideCheck: 0, call: () => outside(false) },
        enter: { call: () => { if (scene.drag?.inside) outside(false) } },
        Leave: { insideCheck: 1, call: () => outside(true) }
      }))
    }
    for (const [id, pictures] of parts) {
      if (!boat.canDetach(id)) {
        if (id === boat.hull || id === boat.rudder) continue
        const holders = boat.holders(id)
        if (!holders.length) continue
        for (const view of pictures) {
          // Below every grabable part (their channels start at BoatStart), above the sea
          this.objects.push(scene.mouseObject(null, [view.area], 1 + view.channel / 1000, {
            cursor: { rollOver: 'Blocked' },
            down: { call: () => this.holdBlocked(id, holders) }
          }))
        }
        continue
      }
      for (const view of pictures) {
        this.objects.push(scene.mouseObject(null, [view.area], view.channel, {
          cursor: { rollOver: 'Grabable', drag: 'Grabbed' },
          isDragObject: 1,
          down: { call: () => this.pickUp(id) }
        }))
      }
    }
  }

  sound (id) {
    const { mulle } = this.scene.game
    const snd = mulle.getPart(id).sndAttachOnBoat || mulle.getPart(mulle.user.junkId(id)).sndAttachOnBoat
    if (snd) this.scene.play(snd, 'OPEFFECT')
  }

  spritesOf (id) {
    return (this.pictures.get(id) || []).map(view => this.scene.lingoSprite(view.channel))
  }

  flash (blockers, held) {
    this.clearFlash()
    this.stopFlash = flashBlockers(this.scene, blockers.flatMap(id => this.spritesOf(id)), held)
  }

  clearFlash () {
    this.hintTimer?.remove(false)
    this.hintTimer = null
    this.stopFlash?.()
    this.stopFlash = null
  }

  // The player presses a part that is held in place: show what holds it, until the button is let go
  holdBlocked (id, holders) {
    this.flash(holders, this.spritesOf(id))
    const { input } = this.scene
    const release = () => {
      input.off('pointerup', release)
      input.off('pointerupoutside', release)
      this.clearFlash()
    }
    input.on('pointerup', release)
    input.on('pointerupoutside', release)
  }

  pickUp (id) {
    const { scene, boat } = this
    const { mulle } = scene.game
    const { name, medals, parts } = mulle.user.boat
    const source = { name, medals: medals.slice(), parts: parts.slice() }
    if (!boat.detach(id)) return
    this.sound(id)
    this.drawParts()
    const master = mulle.user.junkId(id)
    scene.junk.pickedUp(master, mulle.getPart(master).getJunkView(), source)
  }

  startDrag (drag) {
    const { scene, boat } = this
    drag.targets = new Map()
    for (const id of boat.candidates(drag.partId)) {
      const target = 'Boat' + id
      const pictures = views(scene, boat, 'Quay', id)
      drag.targets.set(target, { id, pictures })
      if (['#e1', '#t1'].includes(scene.game.mulle.getPart(id).Requires[0])) drag.inside = true
      // MouseObject treats its first area as a bounding box, not as an alternative.
      for (const view of pictures) {
        drag.objects.push(scene.mouseObject(null, [view.area], 301 + drag.objects.length, {
          dragToWhere: target, cursor: { DragRollover: 'Grabbed' }
        }))
      }
    }
    if (boat.hull && !drag.targets.size) {
      scene.makeMulleTalk(NO_SNAP[random(NO_SNAP.length) - 1])
      const blockers = boat.blockers(drag.partId)
      // A click for the description is shorter than the delay
      if (blockers.length) this.hintTimer = scene.time.delayedCall(200, () => this.flash(blockers, [scene.lingoSprite(drag.sp)]))
    }
  }

  preview (drag, target) {
    if (target === drag.preview) return
    const { scene } = this
    if (drag.preview) {
      for (const view of drag.preview.pictures) scene.setMember(view.channel, 'Dummy')
    }
    drag.preview = target
    scene.lingoSprite(drag.sp).setVisible(!target)
    if (target) {
      for (const view of target.pictures) show(scene, view)
      this.sound(target.id)
    }
  }

  attach (id) {
    const { scene, boat } = this
    if (!boat.attach(id)) return false
    const props = boat.properties
    if (boat.capacity <= props.loadcapacity / 10) scene.makeMulleTalk('04d048v0')
    else if (props.stability <= boat.partProperties(boat.hull).stability / 10) scene.makeMulleTalk('04d056v0')
    return true
  }
}
