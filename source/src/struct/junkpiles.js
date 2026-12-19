/**
 * Junk pile rules (00.CXT junkPileHandlers + User.addJunkPart/removeJunkPart/addYardPart)
 * @module struct/junkpiles
 *
 * Junk is stored in user.Junk[pile][partId] = {x, y, t}. `t` is a sequence number,
 * because JS objects do not keep the insertion order of numeric keys: the last part
 * dropped is drawn on top, and the original drops the oldest yard part when the yard is full.
 */
'use strict'

export const PILES = ['Pile1', 'Pile2', 'Pile3', 'Pile4', 'Pile5', 'Pile6']

export const MAX_PARTS = {
  Pile1: 50,
  Pile2: 50,
  Pile3: 50,
  Pile4: 50,
  Pile5: 50,
  Pile6: 50,
  shopFloor: 15,
  yard: 20
}

// [left, top, right, bottom]
export const RECTS = {
  Pile1: [[193, 260, 637, 400], [291, 193, 637, 263], [361, 153, 636, 194]],
  Pile2: [[210, 252, 654, 380], [256, 174, 651, 262], [365, 120, 667, 188]],
  Pile3: [[150, 281, 639, 380], [127, 162, 643, 291], [183, 100, 639, 164]],
  Pile4: [[0, 324, 425, 404], [3, 174, 425, 325], [3, 90, 425, 182]],
  Pile5: [[6, 268, 450, 412], [5, 180, 411, 275], [0, 100, 303, 189]],
  Pile6: [[0, 275, 400, 390], [1, 201, 368, 283], [4, 135, 270, 203]],
  shopFloor: [[20, 400, 600, 460]],
  yard: [[290, 400, 580, 445]],
  PileDoors: [[8, 106, 56, 323], [44, 84, 115, 224], [111, 41, 151, 103], [463, 47, 503, 107], [512, 69, 592, 208], [572, 94, 637, 312]]
}

export function inRect (x, y, r) {
  return x >= r[0] && x < r[2] && y >= r[1] && y < r[3]
}

function overlaps (a, b) {
  return Math.max(a[0], b[0]) < Math.min(a[2], b[2]) && Math.max(a[1], b[1]) < Math.min(a[3], b[3])
}

// Lingo random(n): 1..n
function random (game, n) {
  return game.rnd.integerInRange(1, Math.max(1, Math.floor(n)))
}

/**
 * Half size of the junk view of a part (Part.getWidth / getHeight)
 */
export function partHalfSize (game, partId) {
  const partData = game.mulle.getPart(partId)
  const img = partData && game.mulle.getDirectorImage('CDDATA.CXT', partData.junkView)
  if (!img) return { w: 0, h: 0 }
  return { w: Math.floor(img.frame.width / 2), h: Math.floor(img.frame.height / 2) }
}

export function count (game, pile) {
  return Object.keys(game.mulle.user.Junk[pile] || {}).length
}

export function checkFull (game, pile) {
  return count(game, pile) >= MAX_PARTS[pile]
}

/**
 * Random pile that is not full
 * @return {string|null} Pile name
 */
export function getRandomPile (game) {
  const available = PILES.filter(pile => !checkFull(game, pile))
  return available.length ? game.rnd.pick(available) : null
}

/**
 * Random valid position for a part in a pile (junkPileHandlers.setPartPosition)
 * @return {{x: number, y: number}}
 */
export function setPartPosition (game, pile, partId) {
  const rects = RECTS[pile]
  const size = partHalfSize(game, partId)

  if (pile === 'shopFloor' || pile === 'yard') {
    const r = rects[random(game, rects.length) - 1]
    return { x: random(game, r[2] - r[0]) + r[0], y: random(game, r[3] - r[1]) + r[1] }
  }

  let bottomline = 0
  for (const r of rects) {
    if (r[3] > bottomline) bottomline = r[3]
  }

  const door = RECTS.PileDoors[parseInt(pile.slice(-1), 10) - 1]
  let loc = { x: 0, y: 999 }

  for (let tries = 0; tries < 200; tries++) {
    const r = rects[random(game, rects.length) - 1]
    const rndH = random(game, Math.min(640, r[2]) - r[0]) - 1
    let rndV = random(game, r[3] - r[1]) - 1
    loc = { x: rndH + r[0], y: rndV + r[1] }

    if (loc.y + size.h >= bottomline) {
      rndV -= loc.y + size.h - bottomline
      loc = { x: rndH + r[0], y: rndV + r[1] }
    }

    if (!overlaps([loc.x - size.w, loc.y - size.h, loc.x + size.w, loc.y + size.h], door)) return loc
  }

  return loc
}

/**
 * Check if a dropped part may stay at a point of a pile (junkPileHandlers.checkPoint)
 * @return {true|false|{x: number, y: number}} true: ok, false: not allowed, point: corrected position
 */
export function checkPoint (game, point, partId, pileNum) {
  const size = partHalfSize(game, partId)
  const rects = RECTS['Pile' + pileNum]

  let bottomline = 0
  for (const r of rects) {
    if (r[3] > bottomline) bottomline = r[3]
  }

  let rectToCome = [point.x - size.w, point.y - size.h, point.x + size.w, point.y + size.h]

  let diff = 0
  if (rectToCome[3] > bottomline) {
    diff = rectToCome[3] - bottomline
    rectToCome = [rectToCome[0], rectToCome[1] - diff, rectToCome[2], rectToCome[3] - diff]
  }

  if (!overlaps(rectToCome, RECTS.PileDoors[pileNum - 1]) && rectToCome[3] <= bottomline) {
    return diff === 0 ? true : { x: point.x, y: point.y - diff }
  }

  return false
}

/**
 * Floor position for a part dropped in the garage (junkPileHandlers.correctPosition)
 * @return {{pos: {x: number, y: number}, falling: boolean}}
 */
export function correctPosition (game, partId, loc) {
  const partData = game.mulle.getPart(partId)
  const img = partData && game.mulle.getDirectorImage('CDDATA.CXT', partData.junkView)
  const rect = RECTS.shopFloor[0]

  let x = loc.x
  if (x < rect[0]) x = rect[0]
  else if (x > rect[2]) x = rect[2]

  const halfHeight = img ? Math.floor(img.frame.height / 2) : 0
  const floorLocV = rect[3]

  if (loc.y < floorLocV) {
    return { pos: { x: x, y: floorLocV }, falling: true }
  }

  return { pos: { x: x, y: floorLocV + (halfHeight - (35 + random(game, 10))) }, falling: false }
}

function masterId (game, partId) {
  const partData = game.mulle.getPart(partId)
  return partData && partData.master ? partData.master : parseInt(partId, 10)
}

export function nextSeq (game, pile) {
  let max = 0
  const entries = game.mulle.user.Junk[pile]
  for (const id in entries) {
    if (entries[id].t > max) max = entries[id].t
  }
  return max + 1
}

/**
 * Part ids of a pile in drawing order: entries without a sequence number first, by id
 * @param  {Object} entries user.Junk[pile]
 * @return {string[]}
 */
export function sortedIds (entries) {
  return Object.keys(entries).sort((a, b) => {
    const ta = entries[a].t || 0
    const tb = entries[b].t || 0
    return ta - tb || Number(a) - Number(b)
  })
}

/**
 * Remove a part from a pile, or from wherever it is when no pile is given (User.removeJunkPart)
 * @return {boolean} found
 */
export function removeJunkPart (game, fromWhere, partId) {
  const id = masterId(game, partId)
  const junk = game.mulle.user.Junk

  if (fromWhere) {
    if (!junk[fromWhere] || !(id in junk[fromWhere])) return false
    delete junk[fromWhere][id]
    return true
  }

  for (const pile in junk) {
    if (id in junk[pile]) {
      delete junk[pile][id]
      return true
    }
  }

  return false
}

/**
 * Put a part in a pile (User.addJunkPart + addYardPart)
 * @param {Phaser.Game} game
 * @param {string|number} toWhere  'RandomPile', a pile name, or 0 for the last visited pile
 * @param {number} partId          Part ID (master id for morph parts)
 * @param {{x: number, y: number}} [pos] Fixed position, otherwise a valid random one
 * @return {boolean} added
 */
export function addJunkPart (game, toWhere, partId, pos) {
  const user = game.mulle.user
  const id = masterId(game, partId)

  if (toWhere === 'yard') {
    if (!pos && checkFull(game, 'yard')) {
      // oldest yard part goes to a random pile
      const yard = user.Junk.yard
      let oldest = null
      for (const key in yard) {
        if (oldest === null || (yard[key].t || 0) < (yard[oldest].t || 0)) oldest = key
      }
      if (!addJunkPart(game, 'RandomPile', parseInt(oldest, 10))) return false
      delete yard[oldest]
    }

    const p = pos || setPartPosition(game, 'yard', id)
    user.Junk.yard[id] = { x: p.x, y: p.y, t: nextSeq(game, 'yard') }
    return true
  }

  if (pos) {
    user.Junk[toWhere][id] = { x: pos.x, y: pos.y, t: nextSeq(game, toWhere) }
    return true
  }

  let pile
  if (toWhere === 'RandomPile') {
    pile = getRandomPile(game)
    if (!pile) {
      console.warn('All piles are full!')
      return false
    }
  } else if (typeof toWhere === 'string') {
    pile = toWhere
  } else {
    pile = 'Pile' + (user.myLastPile || 1)
  }

  if (checkFull(game, pile)) return false

  const p = setPartPosition(game, pile, id)
  user.Junk[pile][id] = { x: p.x, y: p.y, t: nextSeq(game, pile) }
  return true
}
