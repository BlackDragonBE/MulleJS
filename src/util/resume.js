import Phaser from 'phaser'

// sessionStorage keys for the reload of the page with the same player (read by load.js)
export const RESUME_KEY = 'mulle_Resume'
export const RELOAD_KEY = 'mulle_ResumeTime'

/** The page goes straight on to the game: a dev URL or a reload with the same player. No start screen then. */
export function isDirect () {
  return new URLSearchParams(window.location.search).has('dev') || sessionStorage.getItem(RESUME_KEY) !== null
}

/** Put what is on screen into the save */
export function saveNow (game) {
  game.mulle.carried?.cancel()
  const s = game.mulle.activeScene
  if (s && s.sys.settings.status === Phaser.Scenes.RUNNING) s.saveState()
  if (game.mulle.user) game.mulle.user.save()
}

/** Start the page again for the same player */
export function reloadForPlayer (game) {
  const name = game.mulle.user && Object.keys(game.mulle.UsersDB).find(key => game.mulle.UsersDB[key] === game.mulle.user)
  if (name) sessionStorage.setItem(RESUME_KEY, name)
  location.reload()
}
