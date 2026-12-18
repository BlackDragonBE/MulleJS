import MulleCar from './cardata'
import { addJunkPart } from './junkpiles'

class MulleSave {
  constructor (game, data) {
    this.game = game

    if (data) {
      console.debug('[savedata]', 'supplied, apply', data.UserId)

      this.fromJSON(data)
    } else {
      console.debug('[savedata]', 'not found, set defaults')

      this.setDefaults()
    }

    this.calculateParts()
  }

  setDefaults () {
    this.UserId = ''

    this.Car = new MulleCar(this.game)

    // default junk locations
    this.Junk = {
      Pile1: {
        66: new Phaser.Point(296, 234),
        29: new Phaser.Point(412, 311),
        143: new Phaser.Point(416, 186),
        178: new Phaser.Point(570, 255) },
      Pile2: {
        215: new Phaser.Point(545, 222),
        47: new Phaser.Point(386, 304),
        12: new Phaser.Point(239, 269),
        140: new Phaser.Point(352, 187) },
      Pile3: {
        153: new Phaser.Point(512, 153),
        131: new Phaser.Point(464, 298),
        307: new Phaser.Point(246, 285),
        112: new Phaser.Point(561, 293),
        30: new Phaser.Point(339, 189) },
      Pile4: {
        190: new Phaser.Point(182, 143),
        23: new Phaser.Point(346, 203),
        126: new Phaser.Point(178, 301),
        211: new Phaser.Point(75, 193) },
      Pile5: {
        6: new Phaser.Point(192, 377),
        90: new Phaser.Point(102, 290),
        203: new Phaser.Point(33, 122),
        158: new Phaser.Point(186, 164),
        119: new Phaser.Point(375, 268) },
      Pile6: {
        2: new Phaser.Point(160, 351),
        214: new Phaser.Point(130, 172),
        210: new Phaser.Point(281, 300),
        121: new Phaser.Point(85, 275)},
      shopFloor: {},
      yard: {}
    }

    this.NrOfBuiltCars = 0
    this.CompletedMissions = []
    this.OwnStuff = []
    this.myLastPile = 1
    this.gifts = [[27, { x: 462, y: 179 }]]
    this.toYardThroughDoor = true
    this.givenMissions = []
    this.figgeIsComing = false
    this.figgeBeenHere = false
    this.visitedGarage = false
    this.missionIsComing = false
    this.savedCars = MulleSave.emptyAlbum()

    this.language = this.game.mulle.defaultLanguage // 'swedish'
  }

  /**
   * Album slots, index 0 is unused so album pages 1..12 index the array directly
   * @return {array}
   */
  static emptyAlbum () {
    return new Array(13).fill(null)
  }

  /**
   * Bring stored album data into the dense 13 slot shape: holes (null after JSON) stay null,
   * entries from older saves (a bare parts array) become full car records
   * @param {array} raw
   * @return {array}
   */
  static normalizeAlbum (raw) {
    const album = MulleSave.emptyAlbum()

    if (!raw) return album

    for (let page = 1; page <= 12; page++) {
      const entry = raw[page]

      if (Array.isArray(entry)) {
        album[page] = { parts: MulleCar.normalizeParts(entry), medals: [], name: '', cacheList: {} }
      } else if (entry && Array.isArray(entry.parts)) {
        album[page] = {
          parts: MulleCar.normalizeParts(entry.parts),
          medals: Array.isArray(entry.medals) ? entry.medals : [],
          name: typeof entry.name === 'string' ? entry.name : '',
          cacheList: MulleCar.normalizeCache(entry.cacheList)
        }
      }
    }

    return album
  }

  /**
   * Add a medal to the current car (no duplicates), saves the user
   * @param {number} id Medal 1-6
   * @return {boolean} True if the medal was new
   */
  addMedal (id) {
    if (this.Car.hasMedal(id)) return false

    this.Car.addMedal(id)
    this.save()

    return true
  }

  addCompletedMission (id) {
    if (this.isMissionCompleted(id)) return false
    this.CompletedMissions.push(id)
    if (!this.givenMissions.includes(id)) this.givenMissions.push(id)
    this.save()
    return true
  }

  isMissionCompleted (id) {
    return this.CompletedMissions.indexOf(id) !== -1
  }

  /**
   * @param {string|number} dir Destination movie, 92 or '92.DXR'
   * @return {string} Stuff name used to remember the visit
   */
  static visitedName (dir) {
    return '#Visited' + parseInt(dir, 10)
  }

  hasVisited (dir) {
    return this.hasStuff(MulleSave.visitedName(dir))
  }

  setVisited (dir) {
    return this.addStuff(MulleSave.visitedName(dir))
  }

  addStuff (name) {
    if (this.hasStuff(name)) return false

    this.OwnStuff.push(name)

    this.save()

    return true
  }

  removeStuff (name) {
    if (!this.hasStuff(name)) return false

    var i = this.OwnStuff.indexOf(name)

    this.OwnStuff.splice(i, 1)

    this.save()

    return true
  }

  hasStuff (name) {
    return this.OwnStuff.indexOf(name) !== -1
  }

  hasPart (partId) {
    const parts = this.game.mulle.PartsDB
    if (!parts[partId]) return false
    const id = parts[partId].master || Number(partId)

    for (const pile in this.Junk) {
      if (id in this.Junk[pile]) return true
    }
    for (const current of this.Car.Parts) {
      if ((parts[current].master || Number(current)) === id) return true
    }
    return this.gifts.some(gift => gift[0] === id)
  }

  /**
   * @param {string}       pile   Pile name
   * @param {number}       partId Part ID
   * @param {Phaser.Point} pos    Position in pile
   * @param {Boolean}      noSave Don't save user data
   */
  addPart (pile, partId, pos, noSave = false) {
    if (!this.Junk[pile]) return false
    if (!addJunkPart(this.game, pile, partId, pile === 'yard' ? undefined : pos)) return false

    if (!noSave) this.save()

    return true
  }

  calculateParts () {
    this.availableParts = {}

    var defaultParts = {
      Postal: [],
      JunkMan: [13, 20, 17, 89, 290, 120, 18, 19, 173, 21, 297, 22, 24, 25, 185, 26, 27, 28, 32, 35, 91, 132, 129, 134, 137, 146, 149, 154, 168, 216, 174, 175, 177, 189, 191, 192, 193, 233, 199, 208, 209, 212, 221, 227, 229, 235, 251, 264, 278, 294, 295, 14],
      Destinations: [162, 99, 172, 54, 306, 287, 113, 283, 9],
      Random: [33, 38, 41, 42, 43, 176, 48, 53, 55, 64, 65, 74, 75, 76, 92, 93, 100, 101, 104, 107, 116, 130, 96, 155, 161, 181, 186, 195, 196, 200, 213, 219, 220, 222, 228, 230, 234, 236, 239, 242, 245, 248, 254, 257, 260, 261, 265, 271, 272, 273, 286, 288, 296]
    }

    for (var cat in defaultParts) {
      this.availableParts[cat] = []

      for (var id of defaultParts[cat]) {
        if (!this.hasPart(id)) {
          this.availableParts[cat].push(id)
        }
      }
    }

  }

  // Object.getOnePart: prefer an outstanding destination reward over the random pool.
  getOnePart (ids) {
    this.calculateParts()
    let random = false
    for (const id of Array.isArray(ids) ? ids : [ids]) {
      if (this.availableParts.Destinations.includes(id)) return id
      if (id === '#Random' || id === '#random') random = true
    }
    return random && this.availableParts.Random.length ? this.availableParts.Random[0] : null
  }

  getRandomPart () {
    return this.getOnePart('#Random')
  }

  save () {
    this.game.mulle.saveData()
  }

  fromJSON (data) {
    this.UserId = data.UserId

    this.Car = new MulleCar(this.game, data.Car)

    this.Junk = data.Junk

    this.NrOfBuiltCars = data.NrOfBuiltCars || 0
    this.CompletedMissions = Array.isArray(data.CompletedMissions) ? data.CompletedMissions : []
    this.OwnStuff = Array.isArray(data.OwnStuff) ? data.OwnStuff : []
    this.myLastPile = data.myLastPile || 1
    this.gifts = Array.isArray(data.gifts) ? data.gifts : []
    this.toYardThroughDoor = data.toYardThroughDoor === undefined ? true : !!data.toYardThroughDoor
    this.givenMissions = Array.isArray(data.givenMissions) ? data.givenMissions : []
    this.figgeIsComing = !!data.figgeIsComing
    this.figgeBeenHere = !!data.figgeBeenHere
    this.visitedGarage = !!data.visitedGarage
    this.missionIsComing = !!data.missionIsComing
    for (const id of this.CompletedMissions) {
      if (!this.givenMissions.includes(id)) this.givenMissions.push(id)
    }
    this.savedCars = MulleSave.normalizeAlbum(data.savedCars)

    this.language = this.game.mulle.defaultLanguage // data.language ? data.language : this.game.mulle.defaultLanguage
  }

  toJSON () {
    return {
      UserId: this.UserId,
      Car: this.Car,
      Junk: this.Junk,
      NrOfBuiltCars: this.NrOfBuiltCars,
      CompletedMissions: this.CompletedMissions,
      OwnStuff: this.OwnStuff,
      givenMissions: this.givenMissions,
      myLastPile: this.myLastPile,
      gifts: this.gifts,
      toYardThroughDoor: this.toYardThroughDoor,
      figgeIsComing: this.figgeIsComing,
      figgeBeenHere: this.figgeBeenHere,
      visitedGarage: this.visitedGarage,
      missionIsComing: this.missionIsComing,
      savedCars: this.savedCars
    }
  }
}

export default MulleSave
