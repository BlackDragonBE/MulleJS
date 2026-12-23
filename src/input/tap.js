// What a finger does differently from a mouse: it wobbles while it taps, and it covers what it holds.

/** A touch that moves less than this (CSS pixels) is a tap */
export const TAP_CSS = 10
/** A held part hangs this far above the finger (CSS pixels) */
export const LIFT_CSS = 32
/** Smallest size of a touch area in game pixels: about 44 CSS pixels on a phone */
export const TOUCH_AREA = 64

/** True on a touch screen */
export const coarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * @param {number} dx Movement in canvas pixels
 * @param {number} dy
 * @param {{x: number, y: number}} displayScale Canvas pixels per CSS pixel
 */
export function withinTap (dx, dy, displayScale) {
  return Math.hypot(dx / displayScale.x, dy / displayScale.y) < TAP_CSS
}

/** Has this touch stayed close to where it went down? */
export const isTap = (scene, pointer) =>
  withinTap(pointer.x - pointer.downX, pointer.y - pointer.downY, scene.scale.displayScale)

/** The height of the lift in game pixels */
export const liftOf = scene => LIFT_CSS * scene.scale.displayScale.y / scene.cameras.main.zoom

/**
 * Where a held object is drawn: at the mouse, or above the finger
 * @return {{worldX: number, worldY: number}} The pointer itself, or a point for a touch
 */
export function heldPoint (scene, pointer) {
  if (!pointer.wasTouch) return pointer
  return { worldX: pointer.worldX, worldY: pointer.worldY - liftOf(scene), wasTouch: true }
}


/** Click to carry: a click picks a part up and the next click lets it go. The gamepad always works this way. */
export const carries = game => game.mulle.input?.device === 'pad' || !!game.mulle.settings?.carry
