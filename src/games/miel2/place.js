// Shared part of the scenes where parts lie around: yard (03), shelf (02) and quay (04).
// Each has a sky, a weather, parts that can be dragged, and Mulle who talks now and then.
import MielScene from './scene'
import { JunkHandler } from './junk'
import { random } from './junkview'
import Weather, { getLevel } from './weather'
import { MulleBH } from './characters'
import ToolBox from './toolbox'

export default class PlaceScene extends MielScene {
  /**
   * @param {object} o
   * @param {string} o.where       Place of the parts: 'Yard', 'Quay' or 'Shelf<n>'
   * @param {string} o.firstKey    Key in mulle.firstTimeList of the first visit
   * @param {object} o.spriteList  Lingo sprite numbers by name
   * @param {string[]} o.firstDialogs Sounds Mulle says during the first visit
   * @param {string[]} o.genDialogs   Sounds Mulle says at random
   * @param {string} [o.genTalk]   Talk kind of the random sounds: 'InfoTalk' always faces the player
   */
  setupPlace ({ where, firstKey, spriteList, firstDialogs, genDialogs, genTalk = 'NormalTalk' }) {
    const { mulle } = this.game
    this.where = where
    this.spriteList = spriteList
    this.firstDialogList = firstDialogs.slice()
    this.genDialogList = genDialogs
    this.genTalk = genTalk
    this.dialogClosed = true
    this.characters = []
    this.firstInOrder = false
    this.loopCounter = random(360)
    this.firstTime = !!mulle.firstTimeList[firstKey]
    if (this.firstTime) mulle.firstTimeList[firstKey] = 0

    if (!mulle.weather) mulle.weather = new Weather(() => getLevel(mulle.user))
    this.weather = mulle.weather
    this.weather.reportObject = this
  }

  /** The place has a Sky sprite, and the Lingo setSky puts the picture of the weather in it */
  setSky () {
    this.setMember(this.sp('Sky'), this.weather.skyMember()).setPosition(320, 240)
  }

  /** Start the behaviors of the score and give Mulle his talking sprite (and the other characters theirs) */
  startCharacters (mulleSprite, mulleChart, pee = false) {
    this.startAnims()
    this.mulleBH = this.addCharacter(new MulleBH(this, this.animOf(mulleSprite), mulleChart, pee))
  }

  addCharacter (character) {
    this.characters.push(character)
    return character
  }

  /** The toolbox sprite of the frame slides out of the lower right corner. Call after `showFrame`. */
  startToolBox () {
    this.toolBox = new ToolBox(this)
  }

  padToolbox () {
    if (!this.toolBox) return
    if (this.toolBox.displaying) this.toolBox.kill()
    else this.toolBox.open()
  }

  padBack () {
    if (this.toolBox?.displaying) this.toolBox.kill()
  }

  startJunk () {
    this.junk = new JunkHandler(this, this.where)
    this.junk.drawParts()
  }

  /** The Dir `loop`: the weather, the parts, and Mulle's talk */
  loop () {
    this.tickAnims()
    for (const c of this.characters) c.exitFrame()
    if (this.toolBox) this.toolBox.tick()
    this.weather.loop()
    if (this.junk) this.junk.loop()
    if (this.okToTalk && this.dialogClosed) {
      if (this.loopCounter > 0) this.loopCounter--
      this.talkLoop()
    }
  }

  /** Mulle says the first dialogs one by one, then a random line now and then */
  talkLoop () {
    if (this.loopCounter !== 0) return
    if (this.firstTime) {
      if (this.firstDialogList.length > 0) {
        const i = this.firstInOrder ? 0 : random(this.firstDialogList.length) - 1
        this.makeMulleTalk(this.firstDialogList.splice(i, 1)[0], 'InfoTalk')
        this.loopCounter = 120 + random(120)
      } else {
        this.firstTime = false
      }
    } else {
      this.makeMulleTalk(this.genDialogList[random(this.genDialogList.length) - 1], this.genTalk)
      this.loopCounter = 360 + random(720)
    }
  }

  weatherReport () {}

  /** Mouse object of a place: click goes to a scene, a drop adds the part to the place */
  placeObject (rect, layer, where, scene, cursor, arg) {
    return this.mouseObject(null, [rect], layer, {
      click: { call: () => this.go(scene, arg) },
      cursor,
      dragToWhere: where
    })
  }

  go (scene, arg) {
    if (this.drag) return
    // The labels of the score are named after the place; the shelves have one each
    this.setLabelTransition(scene === 'shelf' ? arg : scene[0].toUpperCase() + scene.slice(1))
    this.game.mulle.goto(scene, arg)
  }

  shutdown () {
    // Lingo: the kill of the Dir sets WhereFrom, which the diploma uses to come back
    this.game.mulle.whereFrom = { Quay: '04', Yard: '03', ShipYard: '01' }[this.where] ?? '02'
    if (this.junk) this.junk.kill()
    this.junk = null
    if (this.weather && this.weather.reportObject === this) this.weather.reportObject = null
    super.shutdown()
  }
}
