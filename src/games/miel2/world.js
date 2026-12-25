// Movie 05: a voyage starts at the quay. Stage coordinates are local to one chart square.
import MielScene from './scene'
import { readDrive } from 'input/drive'
import Boat from './boat'
import Motion, { possibleTypes } from './motion'
import SeaWorld from './seaworld'
import SeaObjects from './seaobjects'
import SeaView from './seaview'
import SailingHud from './sailinghud'
import { attachRadio } from './radio'
import Weather, { getLevel } from './weather'
import { random } from './junkview'
import { DEST_MOVIES } from './destinations'

const MOTORS = ['05e016v1', '05e016v0', '05e032v1', '05e055v0', '05e033v0', '05e020v0', '05e052v0', '05e024v0']
// MotorBoatAncestor: pitch (Hz per 1 of motor speed, halved) and volume of each engine sound
const MOTOR_PITCH = [100, 100, 30, 100, 200, 100, 200, 50]
const MOTOR_VOLUME = [0.48, 0.44, 0.8, 0.56, 0.8, 0.62, 0.56, 0.8]

export default class WorldScene extends MielScene {
  constructor () {
    super('world', '05')
  }

  packList () {
    const boat = new Boat(this.game)
    if (!boat.hull) return this.packs
    const hull = 'b' + boat.size[0].toLowerCase() + (boat.material === 'Wood' ? 'w' : 's')
    return [...this.packs, 'maps', 'topography', 'mapobjects', 'external', 'sail', hull]
  }

  preload () {
    super.preload()
    this.boat = new Boat(this.game)
    if (!this.boat.hull) return
    this.load.audioSprite('m78-audio', 'assets/m78-audio.json', ['assets/m78-audio.ogg', 'assets/m78-audio.mp3'])
  }

  create () {
    super.create()
    const { mulle } = this.game
    const { user } = mulle
    if (!this.boat.hull || !possibleTypes(this.boat.properties).length) return mulle.goto('quay')
    for (const pack of ['mapobjects', 'external', 'm78']) mulle.addAudio(pack)
    // A new voyage (no drivingInfo) draws the destinations anew and may bring a mission
    if (!user.drivingInfo) {
      mulle.rDests = null
      if (!user.isMissionGiven(14) && !user.isMissionGiven(15)) user.addGivenMission(13 + random(2))
    }
    this.leaving = false
    this.spriteList = { ToolBox: 106, dialog: 91, DialogOverlay: 92 }
    this.showFrame(3)
    this.weather = mulle.weather ??= new Weather(() => getLevel(user))
    this.weather.reportObject = this
    this.sea = new SeaWorld(this)
    // Dir.init: the boat starts in the present weather; SeaView applies the wind of the map after it
    this.windSpeed = this.weather.windspeed
    this.windDirection = this.weather.windDirection
    this.craft = new Motion(this)
    if (user.drivingInfo) this.resume(user.drivingInfo)
    this.visuals = new SeaView(this)
    this.objects = new SeaObjects(this)
    this.refreshMap()
    this.hud = new SailingHud(this)
    this.radio = attachRadio(this)
    this.keys = this.input.keyboard.createCursorKeys()
    this.ctrl = this.input.keyboard.addKey('CTRL')
    this.input.keyboard.on('keydown-ESC', this.escape, this)
    this.motor = this.water = this.waterName = this.wind = this.bigWave = null
    this.sailWait = 0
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
    this.radio.report(weather)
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

  /** AmbienceSound and the engine */
  ambience () {
    const craft = this.craft
    // One water loop at a time: small waves below 20 % of speed 600, the bow wave from there on
    const percent = 100 * craft.speed / 600
    const water = percent < 20 ? 'WaveSm' : 'Vatten'
    if (water !== this.waterName) {
      // stop, not destroy: MulleAudio keeps one sound per marker and plays it again on the next voyage
      this.stopSound(this.water)
      this.waterName = water
      this.water = this.play(water, 'BG')
    }
    if (this.water) this.water.setVolume(water === 'WaveSm' ? 0.5 : Math.min(1, 0.7 * percent / 100))
    if (this.windSpeed > 1.5) {
      this.wind ||= this.play('05e043v0', 'BG')
      if (this.wind) this.wind.setVolume(Math.min(1, this.windSpeed / 4))
    } else if (this.wind) {
      this.stopSound(this.wind)
      this.wind = null
    }
    if (craft.type === 'Motor' && craft.fuel > 0) {
      const index = Math.min(MOTORS.length, craft.props.enginesound || 1) - 1
      this.motor ||= this.play(MOTORS[index], 'BG')
      if (this.motor) {
        // The samples are 22050 Hz and the frequency rises with the motor speed
        this.motor.setRate(1 + MOTOR_PITCH[index] * Math.abs(craft.motorSpeed) * 2 / 22050).setVolume(MOTOR_VOLUME[index])
      }
    } else if (this.motor) {
      this.stopSound(this.motor)
      this.motor = null
    }
    if (craft.type === 'Sail' && !this.busy && !this.hud.open && --this.sailWait <= 0) {
      this.play('05e044v' + (random(2) - 1))
      this.sailWait = 100 + random(100)
    }
  }

  /** A big wave under the boat */
  hitWave () {
    if (this.bigWave?.isPlaying) return
    this.bigWave = this.play('OneWave2', 'OPEFFECT')
    if (this.bigWave) this.bigWave.setVolume(0.75)
  }

  // A dialog makes the voyage wait: then the touch buttons go and the gamepad shows its cursor
  get driving () {
    return !!this.craft && !this.leaving && !this.hud.open && !this.objects.paused
  }

  padToolbox () {
    this.escape()
  }

  padBack () {
    if (this.hud.open) this.hud.close()
  }

  /** 05.DXR runs twice as fast as the other movies */
  get fps () { return 24 }

  loop () {
    if (this.leaving) return
    this.hud.tick()
    // The weather, the water and its sounds go on while the boat waits
    this.weather.loop()
    this.craft.advanceWaves()
    if (!this.hud.open) {
      if (!this.busy) this.radio.loop()
      if (!this.objects.paused) {
        const { left, right, up, down, shift } = this.keys
        // Touch buttons and gamepad send the same values as the keys
        const drive = readDrive()
        this.craft.loop({
          turn: Math.sign(right.isDown - left.isDown + drive.turn),
          throttle: Math.sign(up.isDown - down.isDown + drive.throttle),
          faster: shift.isDown || drive.faster,
          slower: this.ctrl.isDown || drive.slower,
          mouse: this.mouseMaster.point,
          down: this.mouseMaster.down
        })
      }
      if (this.leaving) return
      if (!this.craft.returning && !this.craft.fishing) this.objects.loop()
      if (this.leaving) return
      this.hud.update()
    }
    this.visuals.loop()
    this.ambience()
  }

   destination (resource) {
     // Destination movies 70–88 are separate scenes (destinations.js).
     if (resource === '04') this.home()
     else if (resource === '03') this.leave('yard', '33b018v0')
     else if (DEST_MOVIES.includes(resource)) {
       this.setTransition('33b007v0', '33e007v0')
       this.suspend('dest' + resource)
     } else this.hud.message('Deze bestemming is nog niet beschikbaar.')
   }

  home (picture = '33b018v0', sound) { this.leave('quay', picture, sound) }

  diploma () {
    this.setTransition('TransTmp8')
    this.suspend('diploma')
  }

  /** HelpBH: the show boat for the type of power in use */
  showBoat () {
    this.suspend('showboat', [this.craft.type])
  }

  /** Dir.prepareToLeave but for the way home: the voyage is kept in drivingInfo and goes on when we come back */
  suspend (key, arg) {
    if (this.leaving) return
    this.leaving = true
    const { mulle } = this.game
    mulle.user.drivingInfo = { ...this.craft.save(), map: { x: this.sea.x, y: this.sea.y } }
    mulle.whereFrom = '05'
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
    this.radio?.close()
    this.radio = null
    if (this.weather?.reportObject === this) this.weather.reportObject = null
    super.shutdown()
  }
}
