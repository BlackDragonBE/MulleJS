// Play without internet, only for the pages that tools/build_pages.py makes (window.MULLE_SW): their service worker
// keeps every file that the game loads, and downloadAll() loads the others once.
import config from 'games/index'
import { halfSize } from 'engine/memory'
import { saveSettings } from './settings'

const twin = (path, suffix) => path.replace(/(\.[^./]+)$/, suffix + '$1')

/**
 * The files that this device would load
 * @param {object} files The table of files.json
 * @param {{half: boolean, ogg: boolean}} device Half-size atlases, and a browser that plays Ogg
 * @return {string[]}
 */
export function offlineFiles (files, { half, ogg }) {
  const has = path => Object.hasOwn(files, path)
  return Object.keys(files).filter(path => {
    if (half ? has(twin(path, '.half')) : path.includes('.half.')) return false
    if (ogg) return !path.endsWith('.mp3')
    return !(path.endsWith('.ogg') && has(path.slice(0, -4) + '.mp3'))
  })
}

let registered = null

// The worker of the other game covers this folder too until this game has its own
const ownWorker = () => navigator.serviceWorker.controller?.scriptURL === new URL('sw.js', window.location.href).href

/** Resolves when the worker of this game answers the requests of the page */
async function controlled () {
  await registered
  if (ownWorker()) return
  await new Promise((resolve, reject) => {
    // never after a reload that bypasses the worker
    const timer = setTimeout(() => reject(new Error('no service worker')), 60000)
    const check = () => {
      if (!ownWorker()) return
      clearTimeout(timer)
      navigator.serviceWorker.removeEventListener('controllerchange', check)
      resolve()
    }
    navigator.serviceWorker.addEventListener('controllerchange', check)
  })
}

/**
 * Load every file of the game, so that the worker has it. Throws when one is missing at the end.
 * @param {Phaser.Game} game
 * @param {function(number)} [onProgress] Part done, 0..1, by bytes
 */
export async function downloadAll (game, onProgress = () => {}) {
  const files = await (await fetch('files.json', { cache: 'no-cache' })).json()
  await controlled()
  const cache = await caches.open(config.id + '-files')
  const keyOf = path => new URL(path + '?h=' + files[path][0], window.location.href).href
  const stored = async () => new Set((await cache.keys()).map(request => request.url))

  const wanted = offlineFiles(files, { half: halfSize, ogg: !!game.device.audio.ogg })
  const have = await stored()
  const total = wanted.reduce((sum, path) => sum + files[path][1], 0)
  let done = 0
  const count = path => {
    done += files[path][1]
    onProgress(done / total)
  }
  const queue = []
  for (const path of wanted) {
    if (have.has(keyOf(path))) count(path)
    else queue.push(path)
  }
  const worker = async () => {
    while (queue.length) {
      const path = queue.shift()
      const response = await fetch(path)
      if (!response.ok) throw new Error(path + ' ' + response.status)
      await response.arrayBuffer()
      count(path)
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])

  const now = await stored()
  if (!wanted.every(path => now.has(keyOf(path)))) throw new Error('not every file is stored')
  const { settings } = game.mulle
  settings.offline = { ...settings.offline, [config.id]: true }
  saveSettings(settings)
}

export function installOffline (game) {
  if (!window.MULLE_SW || !('serviceWorker' in navigator)) return
  // for the button of the settings, which cannot import this module: that would pull the engine into the save code
  game.mulle.downloadAll = onProgress => downloadAll(game, onProgress)
  // an update may restart the page only before the player is in the game
  const idle = () => [null, 'boot', 'load', config.startScene].includes(game.mulle.sceneKey())
  const updating = ownWorker()

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating && idle()) window.location.reload()
  })
  registered = navigator.serviceWorker.register('sw.js').then(registration => {
    // otherwise the new worker waits for the next visit
    const activate = () => { if (idle()) registration.waiting?.postMessage('activate') }
    activate()
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed') activate() })
    })
    // Look for a new version now. The check that the browser does by itself waits until the game has loaded, and by
    // then the player can be past the start screen. It fails without internet, which is fine.
    registration.update().catch(() => {})
  })
  registered.catch(error => console.warn('[offline]', error))

  // An update of a downloaded game must be complete too
  const timer = setInterval(() => {
    const scene = game.mulle.activeScene
    if (!scene || [null, 'boot', 'load'].includes(game.mulle.sceneKey()) || scene.load.isLoading()) return
    clearInterval(timer)
    // without internet there is no newer version to load
    if (navigator.onLine && game.mulle.settings.offline[config.id]) downloadAll(game).catch(error => console.warn('[offline]', error))
  }, 1000)
}
