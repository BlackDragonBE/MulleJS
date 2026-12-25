// The saves in localStorage. A damaged save must not stop the game: the last good one is kept beside it
// (<key>_Backup), and the damaged text itself too (<key>_Damaged).
import config from 'games/index'

export function isObject (v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/** The parsed value, or null when it is missing or does not parse */
export function readJson (key, storage = window.localStorage) {
  try {
    return JSON.parse(storage.getItem(key))
  } catch (e) {
    return null
  }
}

/** Whether a stored profile has the parts that the game cannot do without */
export function validProfile (p, gameId = config.id) {
  if (!isObject(p)) return false
  if (gameId === 'miel1') return isObject(p.Car) && isObject(p.Junk)
  return isObject(p.boat) && Array.isArray(p.boat.parts) && isObject(p.junk)
}

function tryWrite (storage, key, value) {
  try { storage.setItem(key, value) } catch (e) {}
}

/**
 * @param {string} key
 * @param {function(string, object): *} revive Makes a user of a stored profile; may throw
 * @return {{ users: object, problem: null|'restored'|'damaged' }} 'restored': every profile is there again;
 *   'damaged': something is lost
 */
export function readSaves (key, revive, storage = window.localStorage, gameId = config.id) {
  // no prototype: names like '__proto__' or 'constructor' are plain keys
  const users = Object.create(null)
  const raw = storage.getItem(key)
  if (!raw) return { users, problem: null }

  const main = readJson(key, storage)
  const spare = readJson(key + '_Backup', storage)
  const sources = [isObject(main) ? main : {}, isObject(spare) ? spare : {}]
  const names = Object.keys(sources[isObject(main) ? 0 : 1])
  let intact = isObject(main)
  let lost = !intact && !names.length

  for (const name of names) {
    const used = sources.find(source => {
      if (!Object.hasOwn(source, name) || !validProfile(source[name], gameId)) return false
      try {
        users[name] = revive(name, source[name])
        return true
      } catch (e) {
        console.error('[userdata]', 'cannot load', name, e)
        return false
      }
    })
    if (used !== sources[0]) intact = false
    if (!used) lost = true
  }

  if (intact) {
    tryWrite(storage, key + '_Backup', raw)
    return { users, problem: null }
  }
  tryWrite(storage, key + '_Damaged', raw)
  return { users, problem: lost ? 'damaged' : 'restored' }
}

/** @return {boolean} False when the browser refuses: the storage is full or blocked */
export function writeSaves (key, users, storage = window.localStorage) {
  try {
    storage.setItem(key, JSON.stringify(users))
    return true
  } catch (e) {
    return false
  }
}
