// The HTML dialogs over the game. The game and its sounds stop while at least one is open, and the game and the
// toolbar behind them take no input.
export function createOverlays (game) {
  const open = new Set()
  let focused = null

  const setInert = value => {
    for (const id of ['player', 'settings']) {
      const element = document.getElementById(id)
      if (element) element.inert = value
    }
  }

  return {
    /** @param {HTMLElement} root @param {HTMLElement} [focus] Element that gets the focus, not on a touch screen */
    show (root, focus) {
      if (open.has(root)) return
      root.hidden = false
      if (!open.size) {
        focused = document.activeElement
        game.pause()
        game.sound?.pauseAll()
        setInert(true)
      }
      open.add(root)
      if (game.mulle.input.device !== 'touch') focus?.focus()
    },
    hide (root) {
      if (!open.delete(root)) return
      root.hidden = true
      if (open.size) return
      setInert(false)
      // The time in the dialog does not count as one long frame
      game.loop.resetDelta()
      game.resume()
      game.sound?.resumeAll()
      if (focused?.isConnected) focused.focus()
      focused = null
    },
    /** True when a dialog other than `except` is open */
    isOpen (except) {
      for (const root of open) if (root !== except) return true
      return false
    }
  }
}
