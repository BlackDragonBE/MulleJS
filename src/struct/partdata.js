'use strict'

// The first game writes the keys in lower case (partId, master, junkView, description, offset, new).
// The boat game writes them capitalised (PartID, Master, JunkView, SndDescription, Offset, New),
// and has more fields: ShelfView, UseViewInside, UseViewInside2, SndAttachOnBoat, SndDropOn, ClickArea.
const pick = (data, ...names) => {
  for (const n of names) if (data[n] !== undefined) return data[n]
}

class MullePartData {
  constructor (game, partId, partData) {
    this.game = game

    this.partId = parseInt(partId)

    this.data = partData // game.mulle.PartsDB[ partId ];

    this.junkView = pick(this.data, 'junkView', 'JunkView')
    this.UseView = this.data.UseView
    this.UseView2 = this.data.UseView2

    this.description = pick(this.data, 'description', 'SndDescription')

    // boat game only
    this.shelfView = this.data.ShelfView
    this.useViewInside = this.data.UseViewInside
    this.useViewInside2 = this.data.UseViewInside2
    this.sndAttachOnBoat = this.data.SndAttachOnBoat
    this.sndDropOn = this.data.SndDropOn
    this.clickArea = this.data.ClickArea

    this.Requires = this.data.Requires
    this.Covers = this.data.Covers

    const master = pick(this.data, 'master', 'Master')
    if (master !== 0) {
      this.master = master
      // this.master = new MulleCarpart( this._master );
    } else {
      this.master = false
    }

    this.MorphsTo = this.data.MorphsTo ? this.data.MorphsTo : false

    this.new = []
    const newPoints = pick(this.data, 'new', 'New')
    if (newPoints) {
      for (var i = 0; i < newPoints.length; i++) {
        var e = newPoints[i]
        this.new.push({
          id: e[0],
          fg: e[1][0],
          bg: e[1][1],
          offset: { x: e[2][0], y: e[2][1] }
        })
      }
    }

    // car offset
    const offset = pick(this.data, 'offset', 'Offset')
    this.offset = { x: offset[0], y: offset[1] }

    // lowercase properties, thanks lingo
    this.properties = {}

    if (this.data.Properties) {
      for (var n in this.data.Properties) {
        this.properties[ n.toLowerCase() ] = this.data.Properties[n]
      }
    }
  }

  // Boat game: a part with a `master` uses the pictures and sounds of the master part when it has none itself
  getJunkView () {
    return !this.junkView && this.master ? this.game.mulle.getPart(this.master).getJunkView() : this.junkView
  }

  getShelfView () {
    return !this.shelfView && this.master ? this.game.mulle.getPart(this.master).getShelfView() : this.shelfView
  }

  getSndDescription () {
    return !this.description && this.master ? this.game.mulle.getPart(this.master).getSndDescription() : this.description
  }

  /** @param {string} where 'Quay', 'Yard' or 'Shelf<n>' */
  getSndDropOn (where) {
    const snd = this.sndDropOn && this.sndDropOn[where.startsWith('Shelf') ? 'Shelf' : where]
    return !snd && this.master ? this.game.mulle.getPart(this.master).getSndDropOn(where) : snd
  }

  getProperty (name, defVal = null) {
    /*
    if (!this.data) return false

    // quick lookup
    if (this.data.Properties[name]) return this.data.Properties[name]

    // case insensitive lookup
    for (var n in this.data.Properties) {
      if (name.toLocaleString() === n.toLowerCase()) {
        return this.data.Properties[n]
      }
    }
    */

    name = name.toLowerCase()

    if (this.properties[ name ]) return this.properties[ name ]

    // traverse
    if (this.MorphsTo) {
      for (var i in this.MorphsTo) {
        var m = this.game.mulle.getPart(this.MorphsTo[i])

        if (!m) {
          console.error('invalid part', this.MorphsTo[i])
          continue
        }

        if (m.getProperty(name, defVal)) return m.getProperty(name, defVal)
      }
    }

    return defVal
  }
}

export default MullePartData
