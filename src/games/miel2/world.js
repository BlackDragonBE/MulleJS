// Movie 05: a voyage starts at the quay. Stage coordinates are local to one chart square.
import MielScene from './scene'
import Boat from './boat'
import Motion, { possibleTypes } from './motion'
import SeaWorld from './seaworld'
import SeaObjects from './seaobjects'
import SeaView from './seaview'
import SailingHud from './sailinghud'
import Weather, { getLevel } from './weather'
import { random } from './junkview'
import { DEST_MOVIES } from './destinations'

const MOTORS = ['05e016v1', '05e016v0', '05e032v1', '05e055v0', '05e033v0', '05e020v0', '05e052v0', '05e024v0']

export default class WorldScene extends MielScene {
  constructor () {
    super('world', '05')
  }

  preload () {
    super.preload()
    this.boat = new Boat(this.game)
    if (!this.boat.hull) return
    const hull = 'b' + this.boat.size[0].toLowerCase() + (this.boat.material === 'Wood' ? 'w' : 's')
    for (const pack of ['maps', 'topography', 'mapobjects', 'external', 'sail', hull]) {
      this.load.pack(pack, `assets/${pack}-pack.json`)
    }
    this.load.audioSprite('m78-audio', 'assets/m78-audio.json', ['assets/m78-audio.ogg'])
  }

  create () {
    super.create()
    const { mulle } = this.game
    const { user } = mulle
    if (!this.boat.hull || !possibleTypes(this.boat.properties).length) return mulle.goto('quay')
    for (const pack of ['mapobjects', 'external', 'm78']) mulle.addAudio(pack)
    if (!user.isMissionGiven(14) && !user.isMissionGiven(15)) user.addGivenMission(13 + random(2))
    this.leaving = false
    this.showFrame(3)
    this.weather = mulle.weather ??= new Weather(() => getLevel(user))
    this.weather.reportObject = this
    this.sea = new SeaWorld(this)
    this.craft = new Motion(this)
    if (user.drivingInfo) this.resume(user.drivingInfo)
    this.visuals = new SeaView(this)
    this.objects = new SeaObjects(this)
    this.refreshMap()
    this.hud = new SailingHud(this)
    this.keys = this.input.keyboard.createCursorKeys()
    this.input.keyboard.on('keydown-ESC', this.escape, this)
    this.motor = null
    this.sailWait = 0
    const waves = this.play('WaveSm', 'BG')
    if (waves) waves.setVolume(0.35)
    this.wind = this.play('05e043v0', 'BG')
    this.wake = this.play('vatten', 'BG')
    this.ambience()
  }

  escape () {
    if (this.hud.open) this.hud.close()
    else if (!this.busy) this.hud.toolbox()
  }

  get busy () {
    return this.leaving || this.objects.paused || this.craft.returning || this.craft.fishing
  }

  weatherReport (weather) {
    this.visuals.weatherReport(weather)
  }

  changeMap (dx, dy) {
    if (!this.sea.move(this.sea.x + dx, this.sea.y + dy)) return false
    this.refreshMap()
    return true
  }

  refreshMap () {
    this.sea.draw()
    this.visuals.load()
    this.objects.load()
  }

  ambience () {
    const craft = this.craft
    if (this.wind) this.wind.setVolume(Math.min(0.6, this.windSpeed / 10))
    if (this.wake) this.wake.setVolume(Math.min(0.55, Math.abs(craft.speed) / 1100))
    if (craft.type === 'Motor' && craft.fuel > 0) {
      if (!this.motor) {
        const index = Math.min(MOTORS.length, craft.props.enginesound || 1) - 1
        this.motor = this.play(MOTORS[index], 'BG')
      }
      if (this.motor) this.motor.setRate(0.75 + Math.abs(craft.motorSpeed) / 100).setVolume(0.5)
    } else if (this.motor) {
      this.stopSound(this.motor)
      this.motor = null
    }
    if (craft.type === 'Sail' && --this.sailWait <= 0) {
      this.play('05e044v' + (random(2) - 1))
      this.sailWait = 100 + random(100)
    }
  }

  loop () {
    if (this.leaving || this.hud.open) return
    this.weather.loop()
    const { left, right, up, down } = this.keys
    const mouse = this.mouseMaster.down && !this.busy ? this.mouseMaster.point : null
    if (!this.objects.paused) {
      this.craft.loop({
        turn: right.isDown - left.isDown,
        throttle: up.isDown - down.isDown,
        mouse: mouse && mouse.y < 397 ? mouse : null
      })
    }
    if (this.leaving) return
    if (!this.craft.returning && !this.craft.fishing) this.objects.loop()
    if (this.leaving) return
    this.visuals.loop()
    this.hud.update()
    this.ambience()
  }

   destination (resource) {
     // Destination movies 70–88 are separate scenes (destinations.js).
     if (resource === '04') this.home()
     else if (resource === '03') this.leave('yard', '33b018v0')
     else if (DEST_MOVIES.includes(resource)) this.leave('dest' + resource, '33b007v0', '33e007v0')
     else this.hud.message('Deze bestemming is nog niet beschikbaar.')
   }

  home (picture = '33b018v0', sound) { this.leave('quay', picture, sound) }

  /** The diploma comes from the sea: the voyage is kept in drivingInfo and goes on when the diploma is closed */
  diploma () {
    this.setTransition('TransTmp8')
    this.suspend('diploma', '05')
  }

  /** HelpBH: the show boat for the type of power in use; the voyage goes on when it ends */
  showBoat () {
    this.suspend('showboat', undefined, [this.craft.type])
  }

  suspend (key, whereFrom, arg) {
    if (this.leaving) return
    this.leaving = true
    const { mulle } = this.game
    mulle.user.drivingInfo = { ...this.craft.save(), map: { x: this.sea.x, y: this.sea.y } }
    if (whereFrom) mulle.whereFrom = whereFrom
    mulle.saveData()
    mulle.goto(key, arg)
  }

  /** Go on with the voyage that drivingInfo holds */
  resume ({ map, loc, direction, fuel, durability, type }) {
    const { craft, sea } = this
    sea.move(map.x, map.y)
    craft.map = sea.map
    craft.x = loc.x
    craft.y = loc.y
    craft.direction = direction
    craft.history = Array.from({ length: 10 }, () => ({ x: loc.x, y: loc.y }))
    craft.fuel = fuel === 'Full' ? craft.maxFuel : fuel
    if (type !== craft.type) craft.changeType(type)
    craft.durability = durability
    this.game.mulle.user.drivingInfo = 0
  }

  leave (key, picture, sound) {
    if (this.leaving) return
    this.leaving = true
    if (picture) this.setTransition(picture, sound)
    const { mulle } = this.game
    this.craft.save()
    mulle.user.drivingInfo = 0
    mulle.saveData()
    mulle.goto(key)
  }

  shutdown () {
    this.input.keyboard.off('keydown-ESC', this.escape, this)
    if (this.weather?.reportObject === this) this.weather.reportObject = null
    super.shutdown()
  }
}
