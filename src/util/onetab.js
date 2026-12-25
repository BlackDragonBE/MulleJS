// One tab at a time plays a game: two tabs would overwrite each other's saves. The tab that plays holds a Web Lock.
import config from 'games/index'
import { saveNow } from './resume'

export function guardTab (game) {
  // only on https and localhost, not on a plain http address in the local network
  if (!navigator.locks) return
  const name = config.saveKey

  const takeOver = () => {
    // the other tab loses the lock, saves, and this one reads that save after a reload
    navigator.locks.request(name, { steal: true }, () => new Promise(() => setTimeout(() => location.reload(), 500)))
  }
  const block = () => {
    game.mulle.savingDisabled = true
    game.mulle.input.block('Het spel is al open in een ander tabblad.', 'Hier verder spelen', takeOver)
  }

  // Not `ifAvailable`: right after a reload the old page can hold the lock for a moment
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 1000)
  let granted = false
  navigator.locks.request(name, { signal: abort.signal }, () => {
    granted = true
    clearTimeout(timer)
    return new Promise(() => {})
  }).catch(error => {
    if (error.name !== 'AbortError') throw error
    // another tab took the lock over
    if (granted) saveNow(game)
    block()
  })
}
