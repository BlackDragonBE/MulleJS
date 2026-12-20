/**
 * @property {array} Parts Parts currently on the car
 */
class MulleCar {
  constructor (game, data) {
    this.game = game

    this.properties = {}
    this.quickProperties = {}
    this.criteria = {}

    if (data) {
      this.Parts = MulleCar.normalizeParts(data.Parts)
      this.Name = data.Name || ''
      this.Medals = data.Medals || []
      this.CacheList = MulleCar.normalizeCache(data.CacheList)
    } else {
      this.Parts = [1, 82, 133, 152] // [1, 12, 82, 133, 152, 7, 307, 142, 145, 122, 201];
      this.clearCar()
    }

    this.enterParts = []
  }

  static normalizeParts (parts) {
    // Director saves represent a bare chassis as an empty list or a leading zero.
    return parts.length && parts[0] !== 0 ? parts : [1]
  }

  getParts () {
    var l = []

    this.Parts.forEach((v) => {
      l.push(this.game.mulle.PartsDB[ v ])
    })

    return l
  }

  hasPart (partId) {
    return this.Parts.indexOf(parseInt(partId)) !== -1
  }

  hasMedal(id) {
    return this.Medals.includes(id)
  }

  addMedal(id) {
    this.Medals.push(id)
    console.log(`Added medal ${id}`)
    console.log('Medals', this.Medals)
  }

  // Older saves only stored the names. Director stores a property list with values.
  static normalizeCache (cache) {
    const values = {}
    if (!cache || typeof cache !== 'object') return values
    const namesOnly = Array.isArray(cache)
    for (const key of namesOnly ? cache : Object.keys(cache)) {
      if (typeof key !== 'string' || !/^#?\w+$/.test(key)) continue
      const name = key.startsWith('#') ? key : '#' + key
      values[name] = namesOnly ? (name === '#ExtraTank' ? 20 : 0) : Number(cache[key]) || 0
    }
    return values
  }

  hasCache (name) {
    return Object.prototype.hasOwnProperty.call(this.CacheList, name)
  }

  getCache (name) {
    return this.CacheList[name]
  }

  addCache (name, value = 0) {
    if (this.getCache(name) === value) return false
    this.CacheList[name] = value
    return true
  }

  removeCache (name) {
    if (!this.hasCache(name)) return false
    delete this.CacheList[name]
    return true
  }

  clearCar () {
    this.Name = ''
    this.Medals = []
    this.CacheList = {}
  }

  set Parts (val) {
    this._Parts = val
    console.debug('[parts]', 'set', val)
    this.updateStats()
  }

  get Parts () {
    return this._Parts
  }

  getProperty (name, defVal = null) {
    return this.properties[ name.toLowerCase() ] !== undefined ? this.properties[ name.toLowerCase() ] : defVal
  }

  getQuickProperty (name, defVal = null) {
    return this.quickProperties[ name.toLowerCase() ] !== undefined ? this.quickProperties[ name.toLowerCase() ] : defVal
  }

  updateStats () {
    var lst = this.getParts()

    var attributes = [
      'weight',
      'break',
      'durability',
      'grip',
      'steering',
      'acceleration',
      'speed',
      'strength',
      'fuelconsumption',
      'fuelvolume',
      'electricconsumption',
      'electricvolume',
      'comfort',
      'funnyfactor',
      'horn',
      'exhaustpipe',
      'lamps',
      'loadcapacity',
      'enginetype',
      'horntype',
      'pedals'
    ]

    this.properties = {}
    attributes.forEach((a) => {
      this.properties[a] = 0
    })

    // regular
    lst.forEach((l) => {
      // console.log(l.properties);

      this.properties.weight += l.getProperty('weight', 0)
      this.properties.break += l.getProperty('break', 0)

      const durability = l.getProperty('durability')
      if (durability && (!this.properties.durability || durability < this.properties.durability)) {
        this.properties.durability = durability
      }

      this.properties.grip += l.getProperty('grip', 0)

      this.properties.steering = Math.max(l.getProperty('steering', 0), this.properties.steering)
      this.properties.acceleration = Math.max(l.getProperty('acceleration', 0), this.properties.acceleration)
      this.properties.speed = Math.max(l.getProperty('speed', 0), this.properties.speed)

      this.properties.strength += l.getProperty('strength', 0)
      this.properties.fuelconsumption += l.getProperty('fuelconsumption', 0)
      this.properties.fuelvolume += l.getProperty('fuelvolume', 0)
      this.properties.electricconsumption += l.getProperty('electricconsumption', 0)
      this.properties.electricvolume += l.getProperty('electricvolume', 0)
      this.properties.comfort += l.getProperty('comfort', 0)
      this.properties.funnyfactor += l.getProperty('funnyfactor', 0)

      if (l.getProperty('horn', 0)) this.properties.horn = 1
      if (l.getProperty('exhaustpipe', 0)) this.properties.exhaustpipe = 1
      if (l.getProperty('lamps', 0)) this.properties.lamps = 1
      if (l.getProperty('pedals', 0)) this.properties.pedals = 1

      this.properties.loadcapacity += l.getProperty('loadcapacity', 0)

      this.properties.enginetype = Math.max(l.getProperty('enginetype', 0), this.properties.enginetype)

      this.properties.horntype = Math.max(l.getProperty('horntype', 0), this.properties.horntype)
    })

    // Screen pixels per 12 Hz Director frame, steering in hundredths of a direction.
    const p = this.properties
    this.quickProperties = Object.assign({}, p, {
      speed: p.speed === 5 ? 13.5 : p.speed * 2,
      break: p.break * 0.3,
      acceleration: (p.acceleration || 1) * 0.2,
      steering: (p.steering + 3) * 10,
      fuelvolume: p.fuelconsumption ? p.fuelvolume * 12 : 0,
      electricvolume: lst.some(part => part.getProperty('electricconsumption') > 0) ? p.electricvolume * 15 : 0,
      electricconsumption: Math.max(0, p.electricconsumption)
    })

    // Evaluate properties to boolean criteria
    this.criteria = { MudGrip: 8, HolesDurability: 3, BigHill: 3, SmallHill: 2 }

    this.criteria.MudGrip = this.getProperty('grip', 0) > this.criteria.MudGrip

    this.criteria.HolesDurability = this.getProperty('durability', 0) > this.criteria.HolesDurability

    this.criteria.BigHill = this.getProperty('strength', 0) > this.criteria.BigHill

    this.criteria.SmallHill = this.getProperty('strength', 0) > this.criteria.SmallHill

    console.debug('[props]', 'updated', this.properties)
    console.debug('[quickprops]', 'updated', this.quickProperties)
  }

  isRoadLegal (talk = false) {
    const parts = this.getParts()
    const wheels = ['#a1', '#a13'].every(point => parts.some(part => part.Covers && part.Covers.includes(point)))
    const refusal = !wheels ? '03d011v0' : !this.properties.comfort ? '03d039v0' : null
    if (talk && refusal) this.game.mulle.actors.mulle.talk(refusal)
    return !refusal
  }

  startSounds () {
    const p = this.properties
    const sounds = []
    if (!p.pedals) {
      if (!p.acceleration) sounds.push('04d004v0')
      if (!p.enginetype) sounds.push('04d022v0')
      if (!p.electricvolume) sounds.push('04d003v0')
      if (!p.fuelvolume && p.enginetype !== 3) sounds.push('04d002v0')
    }
    return sounds
  }

  okToRun () {
    return !this.startSounds().length
  }

  toJSON () {
    return {
      Parts: this.Parts,
      Name: this.Name,
      Medals: this.Medals,
      CacheList: this.CacheList
    }
  }
}

export default MulleCar
