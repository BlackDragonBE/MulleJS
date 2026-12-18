import MulleSave from '../struct/savedata'
import MulleCar from '../struct/cardata'

const PAGES = 12

/**
 * Album of saved cars (User.saves) and the car file format of the original game
 */
class LoadSaveCar {
  /**
   * @param {Phaser.Game} game
   */
  constructor (game) {
    this.game = game

    if (!Array.isArray(this.game.mulle.user.savedCars)) {
      this.game.mulle.user.savedCars = MulleSave.emptyAlbum()
    }
  }

  static copy (value) {
    return JSON.parse(JSON.stringify(value))
  }

  /**
   * Parse the text of a Lingo value, as written to .car files by the original game, e.g.
   * [#parts: [1, 82], #name: "Car", #medals: [], #cacheList: [:]]
   * @param {string} text
   * @return {*} Lists become arrays, property lists plain objects
   */
  static parseLingo (text) {
    const token = /\s*(\[|\]|:|,|#[A-Za-z0-9_]+|"[^"]*"|-?\d+(?:\.\d+)?|[A-Za-z_]+(?:\([^)]*\))?)/y
    const tokens = []
    text = text.trim()
    while (token.lastIndex < text.length) {
      const match = token.exec(text)
      if (!match) throw new Error('Unexpected input in car data')
      tokens.push(match[1])
    }

    let pos = 0

    const atom = (t) => {
      if (t[0] === '#') return t.substring(1)
      if (t[0] === '"') return t.substring(1, t.length - 1)
      if (/^-?\d/.test(t)) return Number(t)
      return t
    }

    const value = () => {
      const t = tokens[pos++]

      if (t === undefined) throw new Error('Unexpected end of car data')
      if (t !== '[') return atom(t)

      // [:] empty property list
      if (tokens[pos] === ':' && tokens[pos + 1] === ']') {
        pos += 2
        return {}
      }

      const list = []
      const props = Object.create(null)
      let isProps = false

      while (tokens[pos] !== ']') {
        if (tokens[pos] === undefined) throw new Error('Unterminated list in car data')

        const item = value()

        if (tokens[pos] === ':') {
          pos++
          isProps = true
          props[item] = value()
        } else {
          list.push(item)
        }

        if (tokens[pos] === ',') pos++
        else if (tokens[pos] !== ']') throw new Error('Expected comma in car data')
      }

      pos++

      if (isProps && list.length) throw new Error('Mixed list in car data')
      return isProps ? props : list
    }

    const result = value()

    if (pos !== tokens.length) throw new Error('Trailing input in car data')

    return result
  }

  /**
   * Car record from the text of a .car file written by the original game
   * @param {string} carDataString
   * @return {{parts: number[], name: string, medals: number[], cacheList: object}}
   */
  static parseOriginalGame (carDataString) {
    const props = LoadSaveCar.parseLingo(carDataString)
    const data = Object.create(null)
    for (const key of Object.keys(props)) data[key.toLowerCase()] = props[key]

    if (!Array.isArray(data.parts) || !data.parts.every(Number.isInteger)) {
      throw new Error('Not a car file')
    }

    const parts = MulleCar.normalizeParts(data.parts)
    if (parts[0] !== 1) throw new Error('Missing chassis')
    const medals = Array.isArray(data.medals) ? data.medals.filter(m => Number.isInteger(m) && m >= 1 && m <= 6) : []
    return {
      parts,
      name: typeof data.name === 'string' ? data.name : '',
      medals: Array.from(new Set(medals)),
      cacheList: MulleCar.normalizeCache(data.cachelist)
    }
  }

  /**
   * Car record as the text of a Lingo property list, readable by the original game
   * @param {{parts: number[], name: string, medals: number[], cacheList: array|object}} car
   * @return {string}
   */
  static toOriginalGame (car) {
    const cache = Object.keys(car.cacheList).map(name => `${name}: ${Number(car.cacheList[name]) || 0}`)

    return `[#parts: [${car.parts.join(', ')}], #name: "${car.name.replace(/"/g, '')}", #medals: [${car.medals.join(', ')}], #cacheList: ${cache.length ? `[${cache.join(', ')}]` : '[:]'}]`
  }

  /**
   * Current build in album format. saveCar snapshots it when pasted.
   */
  currentCar () {
    const car = this.game.mulle.user.Car

    return { parts: car.Parts, medals: car.Medals, name: car.Name, cacheList: car.CacheList }
  }

  /**
   * Save a car on an album page (User.saveCar stores a copy)
   * @param {int} page Album page to save the car
   * @param {{parts: number[], name: string, medals: number[], cacheList: array|object}} car
   */
  saveCar (page, car) {
    this.game.mulle.user.savedCars[page] = LoadSaveCar.copy(car)
    this.game.mulle.user.save()
  }

  /**
   * Save the current car
   * @param {int} page Album page to save the car
   */
  saveCurrentCar (page) {
    this.saveCar(page, this.currentCar())
  }

  /**
   * Saved car of a page (copy, so changes never reach the album)
   * @param {int} page
   * @return {{parts: number[], name: string, medals: number[], cacheList: array|object}}
   */
  loadCar (page) {
    if (!this.isSaved(page)) return null

    return LoadSaveCar.copy(this.game.mulle.user.savedCars[page])
  }

  /**
   * Rename the car saved on a page (User.changeCarName)
   */
  changeCarName (page, name) {
    if (!this.isSaved(page)) return

    this.game.mulle.user.savedCars[page].name = name
    this.game.mulle.user.save()
  }

  /**
   * Is a car saved on this page?
   * @param {int} page Page number
   * @return {boolean}
   */
  isSaved (page) {
    const saved = this.game.mulle.user.savedCars[page]

    return !!saved && Array.isArray(saved.parts)
  }

  /**
   * Page the album opens on: in save mode the first empty page, otherwise (and when all are full) page 1
   * @param {string} mode 'save' or 'load'
   * @return {int}
   */
  firstFree (mode) {
    if (mode === 'save') {
      for (let page = 1; page <= PAGES; page++) {
        if (!this.isSaved(page)) return page
      }
    }

    return 1
  }

  /**
   * Does the player own every part of a car (FileStuff.checkCar)? Morphed parts count as their master.
   * @param {number[]} parts
   * @param {boolean} cheatLoad Ctrl+Shift+F skips ownership, not part validation
   * @return {boolean}
   */
  canImportParts (parts, cheatLoad) {
    const user = this.game.mulle.user
    const used = new Set()
    return parts.every(partId => {
      const part = this.game.mulle.PartsDB[partId]
      if (!part) return false
      const master = part.master || partId
      if (used.has(master) || (!cheatLoad && !user.hasPart(master))) return false
      used.add(master)
      return true
    })
  }

  /**
   * Read a car from a saved file (13.DXR loadCar)
   * @param {string} carDataString String content from an exported car file
   * @param {boolean} cheatLoad Allow parts not in the player's inventory
   * @return {object|null} The car record or null if its parts are unavailable
   * @throws If the file is not a car file
   */
  importCar (carDataString, cheatLoad = false) {
    const car = LoadSaveCar.parseOriginalGame(carDataString)
    return this.canImportParts(car.parts, cheatLoad) ? car : null
  }
}

export default LoadSaveCar
