import Phaser from 'phaser'
import MulleGame from 'game'
import { installDebug } from 'util/debug'
import { RESUME_KEY, RELOAD_KEY } from 'util/resume'

console.debug('Create game')
var game = new MulleGame()

// A phone may end a hidden page without a pagehide event
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveNow()
})

function saveNow () {
  game.mulle.carried?.cancel()
  const s = game.mulle.activeScene
  if (s && s.sys.settings.status === Phaser.Scenes.RUNNING) s.saveState()
  if (game.mulle.user) game.mulle.user.save()
}

window.addEventListener('pagehide', event => {
  // A scene that is still loading does not own the saved inventory yet.
  game.mulle.carried?.cancel()
  const s = game.mulle.activeScene
  try {
    if (!event.persisted && s && s.sys.settings.status === Phaser.Scenes.RUNNING) s.runShutdown()
  } finally {
    // an error in a scene shutdown must not lose the save
    if (game.mulle && game.mulle.user) game.mulle.user.save()
  }
})

// The browser takes the graphics memory away, for instance on a phone that runs short: save and start the page again
// for the same player.
game.events.once(Phaser.Core.Events.READY, () => {
  game.canvas.addEventListener('webglcontextlost', () => {
    const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0
    // A loss right after a reload would repeat for ever
    if (Date.now() - last < 30000) return
    saveNow()
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    const name = game.mulle.user && Object.keys(game.mulle.UsersDB).find(key => game.mulle.UsersDB[key] === game.mulle.user)
    if (name) sessionStorage.setItem(RESUME_KEY, name)
    location.reload()
  })
})

window.game = game
installDebug(game)
