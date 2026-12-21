// Port of the User and Users scripts of the boat game (00.CXT ParentScript 10 and 9).
// Lingo symbols are plain strings here: place names are 'Quay', 'Yard', 'Shelf1'..'Shelf6'; inventory keys
// are lower case, because Lingo symbols do not care about case.
import { checkFull, getRandomPosition, getMaxSound, getPartPicture, SHELF_COUNT } from './junkview'
import { memberSize } from './members'

const clone = v => JSON.parse(JSON.stringify(v))
const key = s => String(s).toLowerCase()

/** The junk of the data files, {place: {partId: {x, y}}}, as {place: [[partId, x, y], ...]} */
const junkFromData = data => {
  const junk = {}
  for (const [where, parts] of Object.entries(data)) {
    junk[where] = Array.isArray(parts) ? parts.map(p => p.slice()) : Object.entries(parts).map(([id, p]) => [+id, p.x, p.y])
  }
  return junk
}

export class MielUser {
  constructor (game) {
    this.game = game
    this.userId = 0
    this.userName = ''
    this.boat = { parts: [], name: '', medals: [] }
    this.junk = {}
    this.nrOfBuiltBoats = 0
    this.saves = []
    this.completedMissions = {}
    this.inventory = {}
    this.givenMissions = []
    this.deliveryMade = 0
    this.gifts = []
    this.drivingInfo = 0
    this.veryFirstTime = 1
  }

  /** Write all profiles to local storage */
  save () {
    this.game.mulle.saveData()
  }

  /** New profile: template, then the shelves of InitialJunkDB (User.initJunk) */
  static create (game, id, name, misc) {
    const u = new MielUser(game)
    const t = misc['UserNewTemplateDB#1']
    u.userId = id
    u.userName = name
    u.boat = { parts: clone(t.Boat.Parts), name: t.Boat.Name, medals: clone(t.Boat.Medals) }
    u.nrOfBuiltBoats = t.NrOfBuiltBoats
    u.saves = clone(t.Saves)
    u.inventory = {}
    for (const k of Object.keys(t.Inventory)) u.inventory[key(k)] = clone(t.Inventory[k])
    u.givenMissions = clone(t.givenMissions)
    u.gifts = clone(t.gifts)
    u.junk = junkFromData(misc['InitialJunkDB#2'])
    u.addPostalGifts()
    return u
  }

  static fromJSON (game, data) {
    const u = new MielUser(game)
    Object.assign(u, clone(data))
    u.game = game
    u.addPostalGifts()
    return u
  }

  toJSON () {
    const { game, ...data } = this
    return data
  }

  /** User.fromList: parts that were posted to every player are gifts until the player has them */
  addPostalGifts () {
    const postal = this.game.cache.json.get('DatacstDB').ExternalPartsDB.Postal
    for (const id of postal) if (!this.gotPart(id)) this.gifts.push(id)
  }

  getJunk (where) {
    return this.junk[where]
  }

  isJunkPart (id) {
    return Object.values(this.junk).some(list => list.some(p => p[0] === id))
  }

  isBoatPart (id) {
    return this.boat.parts.some(p => this.junkId(p) === id)
  }

  gotPart (id) {
    return this.isJunkPart(id) || this.isBoatPart(id) || this.gifts.includes(id)
  }

  /** The id under which a part is kept: its master, when it has one */
  junkId (id) {
    const part = this.game.mulle.getPart(id)
    return part && part.master > 0 ? part.master : id
  }

  removeJunkPart (where, id) {
    id = this.junkId(id)
    const list = this.junk[where]
    const i = list.findIndex(p => p[0] === id)
    if (i >= 0) list.splice(i, 1)
  }

  /**
   * @param {string} where
   * @param {number} id
   * @param {{x: number, y: number}} [loc] Centre of the picture; random on a floor when left out
   * @return {boolean} False when the part is already there or the place is full (then Mulle says so)
   */
  addJunkPart (where, id, loc) {
    const list = this.junk[where]
    if (!list || list.some(p => p[0] === id)) return false
    if (checkFull(where, list.length)) {
      this.talk(getMaxSound(where))
      return false
    }
    if (!loc) {
      const part = this.game.mulle.getPart(id)
      loc = getRandomPosition(where, memberSize(this.game, getPartPicture(part, where)))
    }
    list.push([id, Math.round(loc.x), Math.round(loc.y)])
    return true
  }

  /** A new part comes in the yard. When the yard is full, its oldest part goes to a shelf. */
  addNewPart (id) {
    if (this.gotPart(id)) return false
    if (checkFull('Yard', this.junk.Yard.length)) {
      const shelf = this.getRandomShelf()
      if (shelf !== 'AllFull') {
        const old = this.junk.Yard[0][0]
        this.removeJunkPart('Yard', old)
        this.addJunkPart(shelf, old)
      } else {
        this.talk(getMaxSound('AllFull'))
        return false
      }
    }
    this.addJunkPart('Yard', id)
    return true
  }

  getRandomShelf () {
    const open = []
    for (let i = 1; i <= SHELF_COUNT; i++) {
      if (!checkFull('Shelf' + i, this.junk['Shelf' + i].length)) open.push('Shelf' + i)
    }
    return open.length ? open[Math.floor(Math.random() * open.length)] : 'AllFull'
  }

  talk (sound) {
    const scene = this.game.mulle.activeScene
    if (scene && scene.makeMulleTalk) scene.makeMulleTalk(sound)
  }

  // Missions and inventory
  isMissionCompleted (id) { return this.completedMissions[id] !== undefined }
  getCompletedMissionInfo (id) { return this.completedMissions[id] }

  addCompletedMission (id) {
    const info = this.completedMissions[id]
    if (info) info.count++
    else this.completedMissions[id] = { count: 1 }
    this.givenMissions = this.givenMissions.filter(m => m !== id)
  }

  addGivenMission (id) { if (!this.givenMissions.includes(id)) this.givenMissions.push(id) }
  isMissionGiven (id) { return this.givenMissions.includes(id) }

  isInInventory (name) { return this.inventory[key(name)] !== undefined }
  lookUpInventory (name) { return this.inventory[key(name)] }
  setInInventory (name, value = {}) { this.inventory[key(name)] = value }
  deleteFromInventory (name) { delete this.inventory[key(name)] }
}

/** The profiles of a player (Users script): at most 6, saved as one JSON object under config.saveKey. */
export function installUsers (game, saveKey, misc) {
  const { mulle } = game

  mulle.maximumUsers = 6
  mulle.UsersDB = Object.create(null)

  mulle.loadData = () => {
    mulle.UsersDB = Object.create(null)
    const raw = window.localStorage.getItem(saveKey)
    if (!raw) return
    const data = JSON.parse(raw)
    for (const name of Object.keys(data)) mulle.UsersDB[name] = MielUser.fromJSON(game, data[name])
  }

  mulle.saveData = () => {
    if (mulle.savingDisabled) return
    window.localStorage.setItem(saveKey, JSON.stringify(mulle.UsersDB))
  }

  /** Users.login: log in a known name, or make a profile. Returns 'Ok' or 'error' (list full). */
  mulle.login = name => {
    const known = mulle.findUserName(name)
    if (known !== null) {
      mulle.user = mulle.UsersDB[known]
      return 'Ok'
    }
    if (Object.keys(mulle.UsersDB).length >= mulle.maximumUsers) return 'error'
    const used = Object.values(mulle.UsersDB).map(u => u.userId)
    let id = 1
    while (used.includes(id)) id++
    mulle.user = mulle.UsersDB[name] = MielUser.create(game, id, name, misc())
    mulle.saveData()
    return 'Ok'
  }

  mulle.deleteUser = name => {
    if (!(name in mulle.UsersDB)) return false
    if (mulle.user && mulle.user.userName === name) mulle.user = null
    delete mulle.UsersDB[name]
    mulle.saveData()
    return true
  }
}
