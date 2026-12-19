/* global Phaser */
/**
 * MulleGame module
 * @module game
 */

import BootState from 'boot'
import LoadState from 'load'

import MulleNet from 'util/network'
import MulleCursor from 'util/cursor'

import MenuState from 'scenes/menu'
import { IntroState, FarewellState } from 'scenes/titles'

import GarageState from 'scenes/garage'
import JunkState from 'scenes/junk'
import YardState from 'scenes/yard'
import AlbumState from 'scenes/album'
import DiplomaState from 'scenes/diploma'

import WorldState from 'scenes/world'

import FiggeFerrumState from 'scenes/figgeferrum'
import RoadDogState from 'scenes/roaddog'
import RoadThingState from 'scenes/roadthing'
import CarShowState from 'scenes/carshow'
import StureStortandState from 'scenes/sturestortand'
import SaftfabrikState from 'scenes/saftfabrik'
import SolhemState from 'scenes/solhem'
import DorisDigitalState from 'scenes/dorisdigital'
import ViolaState from 'scenes/viola'

// var requireScenes = require.context('scenes', true, /\.js$/);
// requireScenes.keys().forEach(requireScenes);

import MulleSubtitle from 'objects/subtitle'

import MulleAudio from 'objects/audio'

import MulleSave from 'struct/savedata'
import { awardMedal } from 'util/medals'
// import PluginState from './scenes/plugin'
import TreeCarState from './scenes/treecar'
import LuddelabbState from './scenes/luddelabb'
import OceanState from './scenes/ocean'
import MudCarState from './scenes/mudcar'
import DirectorHelper from './objects/DirectorHelper'

// import * as MulleScenes from 'scenes/*';

var memberLookup = {}
var directorImageLookup = {}

/**
 * Main game object
 * @extends Phaser.Game
 * @property {self} MulleGame
 */
class MulleGame extends Phaser.Game {
  constructor () {
    super({

      width: 640,
      height: 480,

      // width: '80%',
      // height: '80%',

      type: Phaser.AUTO,
      parent: 'player',
      antialias: false,

      // 2 when the 2x sprites are installed (set in index.html), so the canvas is rendered at 1280x960
      resolution: window.MULLE_RESOLUTION || 1

    })

    /**
     * Utility library
     * @property {MulleGame} game      Main game
     * @property {Object}    scenes    Scene lookups
     * @property {Object}    audio     Audio collections
     * @property {Object}    actors    Available actors
     * @property {function}  playAudio
     */
    this.mulle = {}

    this.mulle.game = this

    this.mulle.debug = false
    this.mulle.cheats = window.MULLE_CHEATS === true

    // Multiplayer talks to a third-party server; offline unless a build opts in.
    this.mulle.networkEnabled = window.MULLE_NETWORK === true

    this.mulle.networkServer = 'mulle.datagutten.net:8765'
    this.mulle.networkDevServer = 'localhost:8765'

    this.mulle.defaultLanguage = window.MULLE_LANGUAGE || 'english'
    // this.mulle.defaultLanguage = 'swedish';
    /**
     * Helper class for director assets
     * @type {DirectorHelper}
     */
    this.director = new DirectorHelper(this)

    this.mulle.scenes = {

      '02': 'junk',
      '03': 'garage',
      '04': 'yard',
      '05': 'world',
      '06': 'album',
      '08': 'diploma',

      10: 'menu',

      66: 'plugin',

      82: 'mudcar',
      83: 'treecar',
      84: 'roadthing',
      85: 'roaddog',

      86: 'solhem',
      87: 'saftfabrik',
      88: 'sturestortand',
      89: 'viola',
      90: 'dorisdigital',
      91: 'luddelabb',
      92: 'figgeferrum',

      93: 'ocean',
      94: 'carshow'

    }

    this.mulle.states = {

      boot: BootState,
      load: LoadState,

      intro: IntroState,
      farewell: FarewellState,
      menu: MenuState, // 10

      junk: JunkState, // 02
      garage: GarageState, // 03
      yard: YardState, // 04
      world: WorldState, // 05
      album: AlbumState, // 06
      diploma: DiplomaState, // 08

      //plugin: PluginState, // 66

      mudcar: MudCarState, // 82
      treecar: TreeCarState, // 83
      roadthing: RoadThingState, // 84
      roaddog: RoadDogState, // 85
      solhem: SolhemState, // 86
      saftfabrik: SaftfabrikState, // 87
      sturestortand: StureStortandState, // 88
      viola: ViolaState, // 89
      dorisdigital: DorisDigitalState, // 90
      luddelabb: LuddelabbState, // 91
      figgeferrum: FiggeFerrumState, // 92
      ocean: OceanState, // 93

      carshow: CarShowState // 94

    }

    this.mulle.audio = {}

    this.mulle.subtitle = new MulleSubtitle(this)

    this.mulle.actors = {}

    /**
     * Play audio by member name
     * @param  {string} id
     * @param {function} onStop
     * @return {Phaser.Sound} sound object
     */
    this.mulle.playAudio = function (id, onStop = null) {
      for (const a in this.game.mulle.audio) {
        var p = this.game.mulle.audio[a]

        for (var s in p.sounds) {
          if (p.sounds[s].extraData && id.toLowerCase() === p.sounds[s].extraData.dirName.toLowerCase()) {
            var snd = p.play(s)

            if (snd && onStop) { snd.onStop.addOnce(onStop) }

            return snd
          }
        }
      }

      console.error('sound not found', id, this.game.mulle.audio)

      return false
    }

    this.mulle.addAudio = function (key) {
      if (this.game.mulle.audio[key]) return

      this.game.mulle.audio[key] = new MulleAudio(this.game, key + '-audio')

      for (var id in this.game.mulle.audio[key].config.spritemap) {
        this.game.mulle.audio[key].sounds[id].extraData = this.game.mulle.audio[key].config.spritemap[id].data

        /*
        var cues = this.game.mulle.audio[key].config.spritemap[id].cue

        if (cues) {

          this.game.mulle.audio[key].sounds[id].cuePoints = []

          for (var i = 0; i < cues.length; i++) {

            this.game.mulle.audio[key].sounds[id].cuePoints.push( cues[i] ) // addMarker( i + '_' + cues[i][1], cues[i][0] / 1000, 0.1 )

          }

        }
        */
      }

      console.debug('[audio]', 'add', this.game.mulle.audio[key])
    }

    this.mulle.stopAudio = function (id) {
      for (const a in this.game.mulle.audio) {
        var p = this.game.mulle.audio[a]

        for (var s in p.sounds) {
          if (p.sounds[s].extraData && id === p.sounds[s].extraData.dirName) {
            return p.stop(s)
          }
        }
      }

      console.error('sound not found', id)

      return false
    }

    this.mulle.cursor = new MulleCursor(this)

    this.mulle.PartsDB = {}
    this.mulle.getPart = function (id) {
      return this.PartsDB[id]
    }

    // Keyed by user name; no prototype so names like '__proto__' or 'constructor' are plain keys
    this.mulle.UsersDB = Object.create(null)
    this.mulle.maximumUsers = 6
    this.mulle.saveData = function () {
      if (this.game.mulle.savingDisabled) return
      console.debug('SAVING DATA')
      window.localStorage.setItem('mulle_SaveData', JSON.stringify(this.game.mulle.UsersDB))
    }

    /**
     * Stored spelling of a user name, matched case-insensitively like Lingo string compares
     * @param {string} name
     * @return {string|null}
     */
    this.mulle.findUserName = function (name) {
      const lower = name.toLowerCase()

      for (const key in this.game.mulle.UsersDB) {
        if (key.toLowerCase() === lower) return key
      }

      return null
    }

    /**
     * Create a new profile (Users.login for an unknown name)
     * @param {string} name
     * @return {MulleSave|null} null when the user list is full
     */
    this.mulle.createUser = function (name) {
      if (Object.keys(this.game.mulle.UsersDB).length >= this.game.mulle.maximumUsers) return null

      const save = new MulleSave(this.game)
      save.UserId = name

      this.game.mulle.UsersDB[name] = save
      this.game.mulle.saveData()

      return save
    }

    /**
     * Remove a profile (Users.deleteUser)
     * @param {string} name Stored user name
     */
    this.mulle.deleteUser = function (name) {
      if (!(name in this.game.mulle.UsersDB)) return false

      if (this.game.mulle.user && this.game.mulle.user.UserId === name) this.game.mulle.user = null

      delete this.game.mulle.UsersDB[name]
      this.game.mulle.saveData()

      return true
    }

    /**
     * Give the current car a medal; blinks and speaks when on the driving screen
     * @param {number} id Medal 1-6
     * @return {boolean} False when the car already had it
     */
    this.mulle.awardMedal = (id) => awardMedal(this, id)
    this.mulle.medalPlaying = false
    this.mulle.stopMedalSound = () => {
      if (this.mulle.medalPlaying) this.mulle.medalSprite.destroy()
    }

    this.mulle.setData = function (key, value) {
      this.game.mulle.UsersDB[this.game.mulle.activeProfile][key] = value
    }

    this.mulle.loadData = function () {
      // console.debug('LOADING DATA');

      this.game.mulle.UsersDB = Object.create(null)

      var savedata = window.localStorage.getItem('mulle_SaveData')

      if (savedata) {
        var data = JSON.parse(savedata)

        // console.debug('Raw save data', data);

        for (var name in data) {
          this.game.mulle.UsersDB[name] = new MulleSave(this.game, data[name])

          console.debug('[userdata]', 'loaded', name, this.game.mulle.UsersDB[name])
        }

        console.debug('[userdata]', 'finish loading', this.game.mulle.UsersDB)
      } else {
        console.warn('[userdata]', 'empty')
      }
    }

    this.mulle.findFrame = function (collection, name) {
      for (var i in collection) {
        var a = collection[i]
        if (a.frameData.checkFrameName(name)) return a.key
      }

      return false
    }

    this.mulle.frameLookup = {}

    this.mulle.findFrameById = function (id, returnFrame = false) {
      var keys = this.game.cache.getKeys(Phaser.Cache.IMAGE)

      for (var k in keys) {
        var img = this.game.cache.getImage(keys[k], true)

        var frames = img.frameData.getFrames()

        for (var f in frames) {
          if (frames[f].id && id === frames[f].id) {
            // this.game.mulle.frameLookup[ id ] = [img.key, frames[f].name];

            return returnFrame ? { frame: frames[f], key: img.key, name: frames[f].name } : [img.key, frames[f].name]
          }
        }
      }

      return false
    }

    /**
     *
     * @param name
     * @returns {*|Phaser.Frame}
     * @deprecated Use getImageByCastNumber or getNamedImage
     */
    this.mulle.findDirectorMember = function (name) {
      if (memberLookup[name]) {
        return memberLookup[name]
      }

      var keys = this.game.cache.getKeys(Phaser.Cache.IMAGE)

      for (var k in keys) {
        var img = this.game.cache.getImage(keys[k], true)

        var frames = img.frameData.getFrames()

        for (var f in frames) {
          if (frames[f].dirName === name) {
            memberLookup[name] = frames[f]

            return frames[f]
          }
        }
      }

      console.error('get member fail', name)
    }

    /**
     *
     * @param dir
     * @param num
     * @returns {{name: *, key: *, frame: *}|boolean|*}
     * @deprecated Use getImageByCastNumber or getNamedImage
     */
    this.mulle.getDirectorImage = function (dir, num) {
      if (!dir || !num) {
        // console.error('invalid parameters', dir, num);
        return false
      }

      var l = dir + '_' + num

      if (directorImageLookup[l]) return directorImageLookup[l]

      var keys = this.game.cache.getKeys(Phaser.Cache.IMAGE)

      for (var k in keys) {
        var img = this.game.cache.getImage(keys[k], true)

        var frames = img.frameData.getFrames()

        for (var f in frames) {
          if (frames[f].dirFile === dir && (frames[f].dirNum === num || frames[f].dirName === num)) {
            var data = { frame: frames[f], key: img.key, name: frames[f].name }

            directorImageLookup[l] = data

            return data
          }
        }
      }

      console.error('get image fail', dir, num)

      return false
    }

    this.mulle.getFrameRegPoint = function (id) {
      var f = this.game.mulle.findFrameById(id, true)

      if (f) {
        return f.regpoint
      } else {
        return false
      }
    }

    this.mulle.net = new MulleNet(this)
  }

  /**
   * Setup and launch game
   * @return {void}
   */
  setup () {
    for (var i in this.mulle.states) {
      this.state.add(i, this.mulle.states[i])
    }
    const unlockAudio = () => {
      const sound = this.sound
      if (!sound) return
      if (typeof sound.unlock === 'function') sound.unlock()
      if (typeof sound.resumeWebAudioIfSuspended === 'function') sound.resumeWebAudioIfSuspended()
    }
    window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true })
    window.addEventListener('keydown', unlockAudio, { once: true, capture: true })

    this.state.start('boot')
  }
}

export default MulleGame
