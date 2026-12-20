import Phaser from 'phaser'
import MulleGame from 'game'
import { installDebug } from 'util/debug'

console.debug('Create game')
var game = new MulleGame()

window.addEventListener('pagehide', event => {
  // A scene that is still loading does not own the saved inventory yet.
  const s = game.mulle.activeScene
  try {
    if (!event.persisted && s && s.sys.settings.status === Phaser.Scenes.RUNNING) s.runShutdown()
  } finally {
    // an error in a scene shutdown must not lose the save
    if (game.mulle && game.mulle.user) game.mulle.user.save()
  }
})

window.game = game
installDebug(game)
