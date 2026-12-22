// Yard (movie 03): the parts that came in lie here. Six shelves stand in the back, the quay is to the left.
import PlaceScene from './place'
import { random } from './junkview'

const SHELF_AREAS = [
  [131, 43, 206, 307], [207, 40, 288, 314], [289, 34, 380, 322],
  [381, 31, 479, 329], [480, 28, 579, 335], [580, 25, 640, 343]
]
// Master parts of the plugin packs (pakket1-10.cst, datacst ExternalPartsDB.Packs). The original posts them all at once;
// like miel1, one pending part arrives per yard visit, by chance, as a gift.
const PACK_CHANCE = 0.1
const GIFT_DIALOGS = ['GiftSnd1', 'GiftSnd2', 'GiftSnd3']
const DORIS_DIALOGS = ['03d003v0', '03d004v0', '03d005v0']

export default class YardScene extends PlaceScene {
  constructor () {
    super('yard', '03')
  }

  create () {
    super.create()
    const { mulle } = this.game
    const { user } = mulle

    this.setupPlace({
      where: 'Yard',
      firstKey: 'Yard',
      spriteList: { Sky: 1, Mulle: 4, ToolBox: 5, JunkStart: 7, Gift: 38, dialog: 40, DialogOverlay: 41, DragPart: 100 },
      firstDialogs: ['03d001v0', '03d002v0', '03d006v0', '03d007v0'],
      genDialogs: ['00d001v0', '00d002v0', '00d003v0', '00d004v0', '00d005v0'],
      genTalk: 'InfoTalk'
    })
    if (this.firstTime) this.loopCounter = 12

    this.showFrame(1)
    this.startToolBox()

    this.placeObject([29, 0, 124, 300], 301, 'Quay', 'quay', { rollOver: 'GoLeft', DragRollover: 'DropLeft' })
    SHELF_AREAS.forEach((area, i) => {
      this.placeObject(area, 302 + i, 'Shelf' + (i + 1), 'shelf', { rollOver: 'GoForward', DragRollover: 'DropForward' }, 'Shelf' + (i + 1))
    })

    this.postPackPart()
    this.gotGifts = user.gifts.length > 0
    if (this.gotGifts) {
      this.setMember(this.sp('Gift'), '03b999v0').setPosition(320, 430)
      this.mouseObject(this, [[262, 383, 379, 478]], 308, {
        cursor: { rollOver: 'Clickable' }, dragToWhere: 'Gift', report: 1
      })
    }

    this.setSky()
    this.startCharacters(this.sp('Mulle'), 'Yard')
    this.startJunk()
  }

  /** One pending plugin pack part may arrive as a gift */
  postPackPart () {
    const { mulle } = this.game
    const pending = this.game.cache.json.get('DatacstDB').ExternalPartsDB.Packs.filter(id => !mulle.user.gotPart(id))
    if (!pending.length || Math.random() >= PACK_CHANCE) return
    mulle.user.gifts.push(pending[random(pending.length) - 1])
    mulle.saveData()
  }

  mouse (obj, what) {
    if (what !== 'click' || obj.dragToWhere !== 'Gift') return
    const { user } = this.game.mulle
    // Empty the list first: gotPart() counts a pending gift as owned, so addNewPart would refuse it.
    // A full yard sends its oldest part to a shelf; a part that fits nowhere stays a gift.
    const gifts = user.gifts
    user.gifts = []
    user.gifts = gifts.filter(id => !user.addNewPart(id) && !user.gotPart(id))
    this.game.mulle.saveData()
    // Label Gift: the open gift box for three seconds, then the yard again
    this.junk.kill()
    this.junk = null
    this.endAnims()
    this.characters.length = 0
    this.toolBox.destroy()
    this.toolBox = null
    this.showFrame('Gift')
    for (const s of Object.values(this.sprites)) if (!this.scoreChannels.has(+s.depth)) s.setVisible(false)
    // Nothing under the picture may react to the mouse
    for (const o of this.mouseMaster.objects.slice()) o.kill()
    this.time.delayedCall(3000, () => this.game.mulle.goto('yard'))
  }

  talkLoop () {
    const { mulle } = this.game
    const talk = list => this.makeMulleTalk(list[random(list.length) - 1], 'InfoTalk')
    const reset = () => { this.loopCounter = this.firstTime ? 120 + random(120) : 360 + random(720) }
    if (mulle.gotNewParts) {
      talk(DORIS_DIALOGS)
      mulle.gotNewParts = 0
      reset()
    } else if (this.gotGifts) {
      talk(GIFT_DIALOGS)
      this.gotGifts = false
      reset()
    } else {
      super.talkLoop()
    }
  }
}
