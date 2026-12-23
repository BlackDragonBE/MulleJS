// Start (movie 10): the picture with the progress meter. The original loads its casts here.
// Here the scene loads the atlases and sounds of the first scenes, so that going from one scene to the next is quick.
import MielScene from './scene'
import { lowMemory, loadPack } from 'engine/memory'

const PRELOAD = ['11', '01', '15', '03', '02', '04']
const METER_STEPS = 13

export default class StartScene extends MielScene {
  constructor () {
    super('start', '10')
  }

  create () {
    super.create()
    this.showFrame(1)
    this.play('10e001v0')

    this.spriteList = { Meter: 2 }
    const meter = this.sp('Meter')
    const set = p => {
      if (p >= 1) return
      const e = this.game.mulle.director.byFileNum.get('10.DXR_' + (3 + Math.floor((METER_STEPS - 1) * p)))
      if (e) this.lingoSprite(meter).setTexture(e.key, e.name).setPosition(410, 211).setVisible(true)
    }
    set(0)

    // Phones load each scene when it starts: they cannot keep them all
    for (const m of lowMemory ? [] : PRELOAD) {
      loadPack(this.load, 'm' + m)
      this.load.json('score' + m, 'data/score/' + m + '.json')
    }
    this.load.on('progress', set)
    this.load.once('complete', () => {
      this.load.off('progress', set)
      this.game.mulle.goto('login')
    })
    this.load.start()
  }
}
