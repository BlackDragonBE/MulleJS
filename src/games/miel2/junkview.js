// Port of JunkViewHandler (00.CXT ParentScript 27): where parts may lie, and how many.
// Places are 'Quay', 'Yard' and 'Shelf1' to 'Shelf6'. Floors are [l, t, r, b] rects.

export const SHELF_COUNT = 6

const FLOORS = {
  Quay: [[4, 475, 544, 476]],
  Yard: [[4, 475, 636, 476]],
  Shelf: [[145, 94, 632, 95], [145, 209, 632, 210], [145, 314, 632, 315], [145, 409, 632, 410]]
}

const MAX = { Quay: 30, Yard: 10, Shelf: 80 }

const FULL_SOUNDS = {
  Quay: ['00d007v0', '00d008v0'],
  Yard: ['00d009v0', '03d008v0', '03d009v0', '03d010v0'],
  Shelf: ['03d011v0', '03d012v0', '03d014v0'],
  AllFull: ['03d015v0']
}

export const isShelf = where => where.startsWith('Shelf')

const kind = where => isShelf(where) ? 'Shelf' : where

export const getFloorList = where => FLOORS[kind(where)]
export const getMaxNoOfParts = where => MAX[kind(where)]

/** Lingo random(n): 1..n */
export const random = n => 1 + Math.floor(Math.random() * n)

/** Is a place full, when it holds `count` parts? */
export const checkFull = (where, count) => count >= getMaxNoOfParts(where)

/** A random sound of the "full" sounds of a place, or of AllFull */
export const getMaxSound = where => {
  const list = FULL_SOUNDS[kind(where)]
  return list[random(list.length) - 1]
}

/** Picture name of a part in a place: shelf view on shelves, else junk view */
export const getPartPicture = (part, where) => isShelf(where) ? part.getShelfView() : part.getJunkView()

/**
 * Random place for a part on a floor of the place, as the centre of its picture.
 * @param {string} where
 * @param {{w: number, h: number}} size Size of the picture
 */
export const getRandomPosition = (where, size) => {
  const floors = getFloorList(where)
  const floor = floors[random(floors.length) - 1]
  const width = floor[2] - floor[0] - size.w
  return {
    x: floor[0] + random(width) + Math.floor(size.w / 2),
    y: floor[1] - Math.floor(size.h / 2)
  }
}
