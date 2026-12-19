// Small display helpers shared by scenes and objects.

/** Render resolution factor: 2 when the 2x sprites are installed (set in index.html). */
export const R = window.MULLE_RESOLUTION || 1

/** Move a display object to the front of its container or scene. */
export function toTop (o) {
  (o.parentContainer || o.scene.children).bringToTop(o)
}
