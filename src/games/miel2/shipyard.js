// Shipyard (movie 01): pick a plan, change the hull material and launch from the ramp.
import PlaceScene from './place'
import Boat from './boat'
import { drawBoat } from './boatview'
import { BuffaBH } from './characters'

const BG_SOUNDS = ['00e108v0', '00e109v0', '00e104v0', '00e107v0']
const DIALOGS = ['01d004v0', '01d005v0', '01d006v0', '00d001v0', '00d002v0', '00d003v0', '00d004v0', '00d005v0']

export default class ShipyardScene extends PlaceScene {
  constructor () {
    super('shipyard', '01')
  }

  create () {
    super.create()
    const { user, firstTimeList } = this.game.mulle
    this.boat = new Boat(this.game)
    this.setupPlace({
      where: 'ShipYard',
      firstKey: 'ShipYard',
      spriteList: { Sky: 1, BoatStart: 10, ToolBox: 67, Mulle: 70, Buffa: 71, dialog: 90, DialogOverlay: 91 },
      firstDialogs: user.veryFirstTime ? ['01d009v0'] : [],
      genDialogs: this.boat.hull ? DIALOGS : DIALOGS.slice(1)
    })
    if (this.firstTime) this.loopCounter = 12
    else if (firstTimeList.SecondShipYard && this.boat.hull) {
      firstTimeList.SecondShipYard = 0
      this.firstTime = true
      this.firstInOrder = true
      this.firstDialogList = ['01d001v0', '01d003v0', '01d002v0']
      this.loopCounter = 120
    }

    this.showFrame(1)
    this.startToolBox()
    this.backgroundSound = null
    this.weatherReport({ timeLeft: 0 })
    drawBoat(this, this.boat, this.where)
    this.startCharacters(this.sp('Mulle'), 'ShipYard')
    this.addCharacter(new BuffaBH(this, this.animOf(this.sp('Buffa')), true))

    this.mouseObject(null, [[35, 248, 545, 355], [36, 249, 100, 299], [78, 279, 312, 316], [313, 307, 538, 349]], 200, {
      SP: 4,
      cursor: { rollOver: 'GoRight' },
      enter: { sound: '01e005v0', Pic: '01b006v0' },
      Leave: { Pic: 'Dummy' },
      click: { call: () => this.boat.hull ? this.go('quay') : this.makeMulleTalk('01d007v0') }
    })
    this.mouseObject(null, [[93, 336, 180, 374]], 201, {
      SP: 5,
      cursor: { rollOver: 'Clickable' },
      enter: { sound: '01e003v0', Pic: '01b003v0' },
      Leave: { Pic: 'Dummy' },
      click: { call: () => this.go('blueprint') }
    })
    this.mouseObject(null, [[10, 141, 71, 229]], 202, {
      SP: 6,
      cursor: { rollOver: 'Clickable' },
      enter: { sound: '01e002v0', Pic: '01b005v0' },
      Leave: { sound: '01e007v0', Pic: 'Dummy' },
      click: { call: () => this.changeMaterial('Metal') }
    })
    this.mouseObject(null, [[74, 152, 156, 220]], 203, {
      SP: 7,
      cursor: { rollOver: 'Clickable' },
      enter: { sound: '01e001v0', Pic: '01b004v0' },
      Leave: { sound: '01e006v0', Pic: 'Dummy' },
      click: { call: () => this.changeMaterial('Wood') }
    })
  }

  changeMaterial (material) {
    if (!this.boat.hull || this.boat.material === material) return
    this.boat.setMaterial(material)
    drawBoat(this, this.boat, this.where)
    this.game.mulle.saveData()
  }

  weatherReport ({ timeLeft }) {
    if (timeLeft) return
    this.setSky()
    this.stopSound(this.backgroundSound)
    this.backgroundSound = this.play(BG_SOUNDS[this.weather.weatherType - 1], 'BG')
  }
}
