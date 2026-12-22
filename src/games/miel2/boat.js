// Boat, BoatViewHandler and the drop rules of BoatHandler (00.CXT).
// Only the ordered part ids, name and medals belong in the user's save.
import { getMaxSound } from './junkview'

// Both hull lists in Data.cst have four designs per size, in the same order.
const SIZES = ['Large', 'Medium', 'Small']
const SHIPYARD = [
  [390, 167], [390, 137], [390, 110], [390, 95],
  [355, 170], [355, 137], [355, 115], [355, 102],
  [285, 190], [285, 175], [285, 155], [285, 142]
]
const QUAY = { Large: [0, 0, 45], Medium: [-25, 5, 35], Small: [-55, 25, 20] }
// Hull size that the equipment of a user was fitted for, while the boat has no hull
const equipmentSizes = new WeakMap()

export default class Boat {
  /** @param {object} [saved] A saved boat {parts, name, medals} to look at (the album); the boat of the user when left out */
  constructor (game, saved) {
    this.mulle = game.mulle
    this.user = game.mulle.user
    this.saved = saved
    const db = game.cache.json.get('DatacstDB')
    this.hulls = { Wood: db.WoodHullsDB, Metal: db.MetalHullsDB }
    this.rudders = db.RuddersDB
    this.snaps = new Map()
    this.free = new Set()
    this.rebuild()
  }

  get parts () { return (this.saved ?? this.user.boat).parts }

  get capacity () {
    if (!this.hull) return 0
    return this.properties.loadcapacity - (this.properties.weight - this.partProperties(this.hull).weight)
  }

  drawOffset (where) {
    if (!this.hull) return { x: 0, y: 0 }
    if (where === 'ShipYard') {
      const [x, y] = SHIPYARD[this.design]
      return { x, y }
    }
    // The album and the diploma show the boat unloaded
    if (where === 'PhotoBook') {
      const [x, y] = QUAY[this.size]
      return { x, y }
    }
    const [x, y, draft] = QUAY[this.size]
    return { x, y: y + draft * (1 - this.capacity / this.properties.loadcapacity) }
  }

  // Part.getPropertyList inherits the whole list only when the morph's own list is empty.
  partProperties (id) {
    const part = this.mulle.getPart(id)
    if (part.master && !Object.keys(part.properties).length) return this.mulle.getPart(part.master).properties
    return part.properties
  }

  rebuild () {
    this.hull = this.parts.find(id => this.hulls.Wood.includes(id) || this.hulls.Metal.includes(id)) ?? null
    this.rudder = this.parts.find(id => this.rudders.includes(id)) ?? null
    this.material = this.hull ? (this.hulls.Wood.includes(this.hull) ? 'Wood' : 'Metal') : null
    this.design = this.hull ? this.hulls[this.material].indexOf(this.hull) : -1
    this.size = this.hull ? SIZES[Math.floor(this.design / 4)] : null
    this.snaps.clear()
    this.free.clear()
    this.properties = {}
    // The blueprint permits deselecting the hull before selecting another design.
    if (this.hull) {
      this.equipmentSize = this.size
      if (!this.saved) equipmentSizes.set(this.user, this.size)
      for (const id of this.parts) this.applyPart(id)
    } else {
      this.equipmentSize ??= equipmentSizes.get(this.user)
      if (this.rudder) this.applyPart(this.rudder)
    }
  }

  applyPart (id) {
    const part = this.mulle.getPart(id)
    const props = this.partProperties(id)
    for (const key in props) this.properties[key] = (this.properties[key] ?? 0) + props[key]
    if (part.Covers) for (const point of part.Covers) this.free.delete(point)
    // Covered points still locate attached pictures. New offsets are relative to the
    // first required snap, not to the sprite (which has its own registration offset).
    const origin = part.Requires ? this.snaps.get(part.Requires[0]) : null
    for (const { id, fg, bg, offset } of part.new) {
      this.snaps.set(id, {
        x: (origin?.x ?? 0) + offset.x,
        y: (origin?.y ?? 0) + offset.y,
        layers: [fg, bg]
      })
      this.free.add(id)
    }
  }

  fits (id) {
    const required = this.mulle.getPart(id).Requires
    return required.length > 0 && required.every(point => this.free.has(point))
  }

  // DragScript offers every matching position, even if the drop would sink the boat.
  candidates (id) {
    const morphs = this.mulle.getPart(id).MorphsTo
    if (morphs) return morphs.filter(morph => this.fits(morph))
    return this.fits(id) ? [id] : []
  }

  // Parts that take away one of the points
  covering (points) {
    return this.parts.filter(id => this.mulle.getPart(id).Covers?.some?.(point => points.includes(point)))
  }

  /** Parts to remove before a part fits, for the variant that has the fewest */
  blockers (id) {
    let best = []
    for (const variant of this.mulle.getPart(id).MorphsTo || [id]) {
      const required = this.mulle.getPart(variant).Requires
      // A point that no part offers cannot be freed
      if (!required.length || !required.every(point => this.snaps.has(point))) continue
      const list = this.covering(required.filter(point => !this.free.has(point)))
      if (list.length && (!best.length || list.length < best.length)) best = list
    }
    return best
  }

  /** Parts that keep an attached part in place: they took away a point that it offers */
  holders (id) {
    const taken = this.mulle.getPart(id).new.map(p => p.id).filter(point => !this.free.has(point))
    return this.covering(taken).filter(other => other !== id)
  }

  attach (id) {
    if (!this.fits(id)) return false
    const { weight = 0, stability = 0 } = this.partProperties(id)
    if (weight > this.capacity || this.properties.stability + stability < 0) return false
    this.parts.push(id)
    this.applyPart(id)
    return true
  }

  canDetach (id) {
    return id !== this.hull && id !== this.rudder && this.parts.includes(id) &&
      this.mulle.getPart(id).new.every(point => this.free.has(point.id))
  }

  detach (id) {
    if (!this.canDetach(id)) return false
    this.parts.splice(this.parts.indexOf(id), 1)
    this.clearIdentity()
    // Other parts can cover the same point. Replay instead of freeing it twice.
    this.rebuild()
    return true
  }

  clearIdentity () {
    this.user.boat.name = ''
    this.user.boat.medals.length = 0
  }

  setMaterial (material) {
    if (!this.hull || !this.hulls[material]) return false
    return this.build(this.hulls[material][this.design], this.rudder)
  }

  // HullRuddBH (15): changing designs keeps the equipment, changing size shelves it.
  build (hull, rudder = null) {
    const design = Math.max(this.hulls.Wood.indexOf(hull), this.hulls.Metal.indexOf(hull))
    if ((hull !== null && design < 0) || (rudder !== null && !this.rudders.includes(rudder))) return false
    if (this.hull === hull && this.rudder === rudder) return true
    const equipment = this.parts.filter(id => id !== this.hull && id !== this.rudder)
    if (hull && SIZES[Math.floor(design / 4)] !== this.equipmentSize) {
      if (!this.shelve(equipment)) return false
      equipment.length = 0
    }
    this.parts.length = 0
    if (hull) this.parts.push(hull)
    if (rudder) this.parts.push(rudder)
    this.parts.push(...equipment)
    // HullRuddBH only trashes the boat, and with it name and medals, when the size changes. A rudder of another
    // size is the one way to drop the hull while picking a new rudder.
    const resized = hull ? SIZES[Math.floor(design / 4)] !== this.size : rudder && rudder !== this.rudder
    if (this.hull && resized) this.clearIdentity()
    this.rebuild()
    return true
  }

  // Boat.trash (00.CXT): the equipment goes to random shelves (and is lost when all are full), hull and rudder go away.
  trash () {
    for (const part of [...this.parts]) {
      const id = this.user.junkId(part)
      if (id === this.hull || id === this.rudder) continue
      const shelf = this.user.getRandomShelf()
      if (shelf !== 'AllFull') this.user.addJunkPart(shelf, id)
      else this.user.talk(getMaxSound('AllFull'))
    }
    this.parts.length = 0
    this.clearIdentity()
    this.rebuild()
  }

  // Unlike Boat.trash, never discard equipment when the last shelf fills up.
  shelve (equipment) {
    const moved = []
    for (const part of equipment) {
      const id = this.user.junkId(part)
      const shelf = this.user.getRandomShelf()
      if (shelf === 'AllFull' || !this.user.addJunkPart(shelf, id)) {
        for (const [where, master] of moved) this.user.removeJunkPart(where, master)
        this.user.talk(getMaxSound('AllFull'))
        return false
      }
      moved.push([shelf, id])
    }
    return true
  }

  // RecalcBoatProps (05) works on a copy: driving scales must not affect construction.
  sailingProperties (type) {
    const p = { ...this.properties }
    if (!this.hull) return p
    // makeCleanBoat: inactive propulsion still weighs something, but contributes no thrust.
    for (const id of this.parts) {
      const part = this.partProperties(id)
      if ((part.engine && type !== 'Motor') || (part.oar && type !== 'Oar')) {
        p.power = (p.power ?? 0) - (part.power ?? 0)
        p.speed = (p.speed ?? 0) - (part.speed ?? 0)
      }
      if (part.outboardengine && type !== 'Motor') {
        p.depth -= part.depth ?? 0
        p.maxdepth -= part.depth ?? 0
        if (type === 'Sail') p.steerpart = (p.steerpart ?? 0) - (part.steerpart ?? 0)
      }
    }
    const hullWeight = this.partProperties(this.hull).weight
    const weight = p.weight > hullWeight ? p.weight : hullWeight + 50
    const load = Math.trunc(100 * (weight - hullWeight) / p.loadcapacity)
    p.realdepth = p.depth + Math.trunc(load * (p.maxdepth - p.depth) / 100)
    p.realresistance = p.waterresistance + Math.trunc(load * (p.maxwaterresistance - p.waterresistance) / 100)
    if (type === 'Sail') p.power = Math.trunc((p.sailsize ?? 0) * 60 / 100)
    const inertia = 400 + 2 * p.weight
    p.retardation = Math.trunc(20000 / inertia)
    p.acceleration = Math.min(100, Math.max(30, Math.trunc(((p.power ?? 0) + 50) * 2000 / inertia / 11)))
    const stability = 100 - Math.trunc((weight - 18) / 20)
    p.stabilities = [stability, Math.max(0, stability - p.stability)]
    p.durability *= 1000
    p.manoeuverability *= 2
    return p
  }
}
