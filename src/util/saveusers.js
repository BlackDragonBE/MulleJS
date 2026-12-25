// Writes the profiles of either game.
import config from 'games/index'
import { writeSaves } from './savestore'
import { notice } from './notice'
import { backup } from './settings'

export function saveUsers (game) {
  const { mulle } = game
  if (mulle.savingDisabled) return
  if (!writeSaves(config.saveKey, mulle.UsersDB)) {
    if (mulle.saveFailed) return
    mulle.saveFailed = true
    notice('Opslaan lukt niet: de opslag van de browser is vol of geblokkeerd. Maak een back-up.', 'Back-up maken', () => backup(game))
    return
  }
  // ask once that the browser does not throw the saves away when it needs space
  if (!mulle.persistAsked && Object.keys(mulle.UsersDB).length) {
    mulle.persistAsked = true
    navigator.storage?.persist?.().catch(() => {})
  }
}
