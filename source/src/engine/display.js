// Small display helpers shared by scenes and objects.

/** Render resolution factor: 2 when the 2x sprites are installed (set in index.html). */
export const R = window.MULLE_RESOLUTION || 1

/** Move a display object to the front of its container or scene. */
export function toTop (o) {
  (o.parentContainer || o.scene.children).bringToTop(o)
}

const point = { x: 0, y: 0 }

/**
 * Pointer position in game pixels (640x480). Use this to poll the pointer from update loops.
 * Phaser only fills pointer.worldX/worldY while it hit-tests an input event, so they can be stale.
 * The returned object is reused: read it at once and do not keep it.
 */
export function pointerWorld (scene, pointer = scene.input.activePointer) {
  const p = scene.cameras.main.getWorldPoint(pointer.x, pointer.y)
  point.x = p.x
  point.y = p.y
  return point
}
