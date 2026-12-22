// Quay (movie 04): the hub of the game. Parts lie on the quay, the boat is built here, the world is out at sea.
import Boat from './boat'
import { possibleTypes } from './motion'
import { BoatHandler } from './boatview'
import PlaceScene from './place'
import { random } from './junkview'
import { BuffaBH, FiggeBH, RadioBH } from './characters'
import { undrivenTypes } from './showboat'
import { attachRadio } from './radio'

const BG_SOUNDS = { 1: '00e108v0', 2: '00e109v0', 3: '00e104v0', 4: '00e107v0' }
const WIND_SOUNDS = ['00d010v0', '00d011v0', '00d012v0', '00d013v0']
const DORIS_BLUEPRINT = ['04d040v0', '04d044v0']
const DORIS_PARTS = ['04d034v0', '04d035v0', '04d036v0', '04d037v0', '04d038v0', '04d039v0', '04d041v0', '04d042v0', '04d043v0', '04d045v0', '04d046v0']

export default class QuayScene extends PlaceScene {
  constructor () {
    super('quay', '04')
    this.next = ['world']
  }

  create () {
    super.create()
    const { mulle } = this.game
    const { user } = mulle

    this.setupPlace({
      where: 'Quay',
      firstKey: 'Quay',
      spriteList: {
        Sky: 1,
        Figge: 3,
        Buffa: 5,
        PhotoBook: 6,
        Camera: 7,
        Radio: 8,
        Windmeter: 9,
        BoatStart: 10,
        Water: 63,
        Pole: 65,
        Mulle: 66,
        ToolBox: 67,
        JunkStart: 68,
        DragPart: 98,
        dialog: 99,
        DialogOverlay: 100,
        BigRadio: 109
      },
      firstDialogs: ['04d010v0', '04d012v0', '04d047v0', '04d051v0', '04d052v0'],
      genDialogs: [
        '00d001v0', '00d002v0', '00d003v0', '00d004v0', '00d005v0', '04d001v0', '04d002v0', '04d003v0', '04d004v0', '04d007v0',
        '04d013v0', '04d014v0', '04d015v0', '04d016v0', '04d017v0', '04d018v0', '04d019v0', '04d020v0', '04d022v0', '04d023v0',
        '04d027v0', '04d028v0', '04d029v0', '04d030v0', '04d032v0'
      ]
    })
    this.radioDialogList = []
    this.radioCount = 0
    this.radioReporting = false
    this.windReport = false
    // The very first time of a new player the radio talks first
    if (this.firstTime && user.veryFirstTime) this.setRadioList(['00d075v0', '50d012v0'])
    this.radio = attachRadio(this)

    user.setInInventory('Belly', { nr: 1000 })
    for (const [done, given] of [[20, 1], [2, 2], [13, 13]]) if (user.isMissionCompleted(done)) user.addGivenMission(given)

    const built = user.nrOfBuiltBoats
    this.makeDelivery = ((built === 2 || built % 4 === 0) && built > 0 && !user.deliveryMade)

    this.showFrame(1)
    this.startToolBox()

    // The sea is the way to the world
    this.mouseObject(this, [[0, 0, 508, 155]], 0, { cursor: { rollOver: 'GoForward' }, dragToWhere: 'world', report: 1 })
    this.placeObject([602, 97, 1640, 302], 301, 'Yard', 'yard', { rollOver: 'GoRight', DragRollover: 'DropRight' })
    this.placeObject([4, 322, 56, 433], 200, 'NoWhere', 'shipyard', { rollOver: 'GoLeft' })
    const sp = this.spriteList
    this.mouseObject(this, [[477, 331, 509, 379]], 201, {
      cursor: { rollOver: 'GoForward' },
      enter: { Pic: '04b005v0', sound: '04e005v0' },
      Leave: { Pic: 'Dummy' },
      SP: sp.Pole,
      dragToWhere: 'world',
      report: 1
    })
    this.mouseObject(this, [[554, 115, 592, 157]], 202, {
      cursor: { rollOver: 'Clickable' },
      enter: { Pic: '04b006v0', sound: '04e1000v0' },
      Leave: { Pic: 'Dummy' },
      SP: sp.PhotoBook,
      Wait: { Times: 12 },
      dragToWhere: 'PhotoBook',
      report: 1
    })
    this.mouseObject(this, [[550, 184, 587, 230]], 203, {
      cursor: { rollOver: 'Clickable' },
      enter: { Pic: '04b007v0', sound: 'RollOver' },
      Leave: { Pic: 'Dummy' },
      SP: sp.Camera,
      Wait: { Times: 12 },
      dragToWhere: 'Camera',
      report: 1
    })
    this.mouseObject(this, [[479, 18, 536, 70]], 204, { cursor: { rollOver: 'Clickable' }, dragToWhere: 'Windmeter', report: 1 })

    this.setSky()
    this.startCharacters(sp.Mulle, 'Quay', true)
    this.addCharacter(new BuffaBH(this, this.animOf(sp.Buffa), false))
    this.radioBH = this.addCharacter(new RadioBH(this, this.animOf(sp.Radio)))
    this.addCharacter(new FiggeBH(this, sp.Figge))
    this.setWindMeter(this.weather.windspeed)
    const bg = BG_SOUNDS[this.weather.weatherType]
    if (bg) this.play(bg, 'BG')

    this.startJunk()
    this.boatHandler = new BoatHandler(this, new Boat(this.game))
  }

  setRadioList (list) {
    this.radioDialogList = list
    this.radioCount = list.length
    this.radioReporting = true
  }

  /** The radio calls; refused while somebody talks */
  radioReport (list) {
    if (!this.okToTalk) return false
    this.setRadioList(list)
    return true
  }

  loop () {
    super.loop()
    this.radio.loop()
  }

  shutdown () {
    this.radio?.close()
    super.shutdown()
  }

  /** The Lingo setWindMeter: the pointer of the wind meter turns at the speed of the wind */
  setWindMeter (speed) {
    this.animOf(this.sp('Windmeter')).setAnimAction('speed' + speed)
  }

  makeRadioTalk (sound) {
    return this.radioBH.makeTalk(sound)
  }

  sink () {
    // The movie stops: no mouse, no talk, no other sounds
    this.freeze()
    for (const sprite of Object.values(this.sprites)) sprite.setVisible(false)
    this.showFrame('Sink')
    const frame = this.score.labels.Sink
    const sounds = this.score.sounds.filter(([from]) => from === frame).map(([, , name]) => this.playTimed(name))
    // The original holds the frame while the sound plays
    this.time.delayedCall(Math.max(2000, ...sounds.map(s => s.ms || 0)), () => this.scene.restart())
  }

  mouse (obj, what) {
    const target = obj.dragToWhere
    if (what === 'click') {
      if (target === 'Windmeter') this.windReport = true
      else if (target === 'PhotoBook' || target === 'Camera') {
        // The photo book loads a boat, the camera saves it
        if (!this.drag) {
          this.setLabelTransition(target)
          this.game.mulle.goto('album', target === 'Camera' ? 'Save' : 'Load')
        }
      } else if (target === 'world') {
        if (!possibleTypes(this.boatHandler.boat.properties).length) this.makeMulleTalk('04d049v0')
        else if (!this.drag) {
          const { mulle } = this.game
          mulle.user.nrOfBuiltBoats++
          mulle.user.deliveryMade = 0
          mulle.saveData()
          // leavingForWhichDrivingMovie: a type of power that was never driven gets its show boat film first
          const types = undrivenTypes(mulle.user, this.boatHandler.boat.properties)
          this.setLabelTransition(this.boatHandler.boat.material === 'Wood' ? 'WoodWorld' : 'MetalWorld')
          this.go(types.length ? 'showboat' : 'world', types)
        }
      }
    } else if (what === 'Wait' && this.okToTalk && this.dialogClosed) {
      if (target === 'PhotoBook') this.makeMulleTalk('04d054v0', 'InfoTalk')
      else if (target === 'Camera') this.makeMulleTalk('04d053v0', 'InfoTalk')
    }
  }

  /** The delivery of Doris: a blueprint or a box of parts, after every fourth boat */
  doDelivery () {
    const { mulle } = this.game
    const { user } = mulle
    const built = user.nrOfBuiltBoats
    const index = built === 2 ? 1 : 1 + Math.floor(built / 4)
    const lists = this.game.cache.json.get('DatacstDB').ExternalPartsDB.Delivery
    this.makeDelivery = false
    if (index > lists.length) return false
    const delivery = lists[index - 1]
    if (delivery.length === 0) return false
    if (typeof delivery[0] === 'string') {
      user.setInInventory(delivery[0].replace('#', ''), {})
      mulle.gotNewHull = 1
      this.makeRadioTalk(DORIS_BLUEPRINT[random(DORIS_BLUEPRINT.length) - 1])
    } else {
      for (const id of delivery) user.addNewPart(id)
      mulle.gotNewParts = 1
      this.makeRadioTalk(DORIS_PARTS[random(DORIS_PARTS.length) - 1])
    }
    user.deliveryMade = 1
    mulle.saveData()
    return true
  }

  talkLoop () {
    if (this.makeDelivery) {
      this.doDelivery()
    } else if (this.radioReporting) {
      if (this.radioDialogList.length > 0) {
        const first = this.radioDialogList.length === this.radioCount
        const sound = this.radioDialogList.shift()
        if (first) this.makeMulleTalk(sound, 'NormalTalk')
        else this.makeRadioTalk(sound)
      } else {
        this.loopCounter = 360 + random(720)
        this.radioCount = 0
        this.radioReporting = false
      }
    } else if (this.windReport) {
      this.makeMulleTalk(WIND_SOUNDS[this.weather.windspeed], 'NormalTalk')
      this.windReport = false
    } else {
      super.talkLoop()
    }
  }

  weatherReport (w) {
    this.radio.report(w)
    if (w.timeLeft === 0) {
      this.setSky()
      this.setWindMeter(w.speed)
    }
  }
}
