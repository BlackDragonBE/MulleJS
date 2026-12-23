import Phaser from 'phaser'
import { installAtlases } from 'engine/atlas'
import PrefetchScene from 'engine/prefetch'
import { R } from 'engine/display'
/**
 * MulleGame module
 * @module game
 */

import config from 'games/index'
import BootState from 'boot'
import LoadState from 'load'
import { states as miel2States, install as installMiel2 } from 'games/miel2'

import MulleCursor from 'util/cursor'
import { installInput } from 'input/index'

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

import MulleAudio, { onSoundEnd } from 'objects/audio'

import MulleSave from 'struct/savedata'
import { awardMedal } from 'util/medals'
// import PluginState from './scenes/plugin'
import TreeCarState from './scenes/treecar'
import LuddelabbState from './scenes/luddelabb'
import OceanState from './scenes/ocean'
import MudCarState from './scenes/mudcar'
import DirectorHelper from './objects/DirectorHelper'

// import * as MulleScenes from 'scenes/*';

/**
 * Main game object
 * @extends Phaser.Game
 * @property {self} MulleGame
 */
class MulleGame extends Phaser.Game {
  constructor () {
    super({
      type: Phaser.WEBGL,
      width: 640 * R,
      height: 480 * R,
      parent: 'player',
      antialias: false,
      roundPixels: true,
      // Lets dbg.snapshot() read the canvas at any time
      preserveDrawingBuffer: true,
      banner: false,
      disableContextMenu: true,
      scale: { mode: Phaser.Scale.FIT, fullscreenTarget: 'stage' },
      // All sounds are 22050 Hz. At that rate the decode needs no resampling (almost 3x faster, half the memory)
      // and no sound is resampled by itself while it plays: the browser resamples only the final mix.
      audio: { context: new AudioContext({ sampleRate: 22050 }) }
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

    // Director member lookups, filled by engine/atlas.js while atlases load
    this.mulle.director = { byFileNum: new Map(), byFileName: new Map(), byName: new Map(), byId: new Map() }
    installAtlases(this)
    this.rnd = Phaser.Math.RND

    // Scene that is running now. Scenes set it in init().
    this.mulle.activeScene = null
    this.mulle.sceneKey = () => this.mulle.activeScene ? this.mulle.activeScene.scene.key : null
    this.mulle.goto = (key, arg) => {
      const s = this.mulle.activeScene
      if (s) {
        s.runShutdown()
        s.scene.start(key, { arg })
      } else this.scene.start(key, { arg })
    }

    this.mulle.debug = false
    this.mulle.cheats = window.MULLE_CHEATS === true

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

    if (config.id === 'miel2') {
      // The boat game: its scenes are in games/miel2
      this.mulle.states = { boot: BootState, load: LoadState, ...miel2States }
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
    this.mulle.audioIndex = new Map()

    this.mulle.playAudio = function (id, onStop = null, subtitles = true, loop) {
      const entry = this.audioIndex.get(String(id).toLowerCase())
      if (entry) {
        const snd = entry.audio.play(entry.id, loop)
        if (snd && onStop) onSoundEnd(snd, onStop)
        if (snd && subtitles && this.subtitle) this.subtitle.follow(String(id), snd)
        return snd
      }

      console.error('sound not found', id, this.audio)

      return false
    }

    this.mulle.addAudio = function (key) {
      if (this.audio[key]) return

      const audio = this.audio[key] = new MulleAudio(this.game, key + '-audio')

      // Markers are in cast order. Like Director, the lowest member of a movie wins a duplicated name;
      // a pack added later still replaces the names of earlier packs.
      const seen = new Set()
      for (const id in audio.spritemap) {
        const data = audio.spritemap[id].data
        if (!data || !data.dirName) continue
        const name = data.dirName.toLowerCase()
        if (seen.has(name)) continue
        seen.add(name)
        this.audioIndex.set(name, { audio, id })
      }

      console.debug('[audio]', 'add', audio)
    }

    this.mulle.stopAudio = function (id) {
      const entry = this.audioIndex.get(String(id).toLowerCase())
      if (entry) return entry.audio.stop(entry.id)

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
      window.localStorage.setItem(config.saveKey, JSON.stringify(this.game.mulle.UsersDB))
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

      var savedata = window.localStorage.getItem(config.saveKey)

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

    this.mulle.findFrameById = function (id, returnFrame = false) {
      const e = this.director.byId.get(id)
      if (!e) return false
      return returnFrame ? { frame: e.frame, key: e.key, name: e.name } : [e.key, e.name]
    }

    /**
     * @deprecated Use getImageByCastNumber or getNamedImage
     * @returns {Phaser.Textures.Frame|undefined}
     */
    this.mulle.findDirectorMember = function (name) {
      const e = this.director.byName.get(name)
      if (e) return e.frame
      console.error('get member fail', name)
    }

    /**
     * @deprecated Use getImageByCastNumber or getNamedImage
     * @returns {{name: *, key: *, frame: *}|boolean}
     */
    this.mulle.getDirectorImage = function (dir, num) {
      if (!dir || !num) return false

      const e = this.director.byFileNum.get(dir + '_' + num) || this.director.byFileName.get(dir + '_' + num)
      if (e) return e

      console.error('get image fail', dir, num)

      return false
    }

    this.mulle.getFrameRegPoint = function (id) {
      var f = this.game.mulle.findFrameById(id, true)

      if (f) {
        return f.frame.regpoint
      } else {
        return false
      }
    }

    if (config.id === 'miel2') installMiel2(this)
  }

  /**
   * Setup and launch game
   * @return {void}
   */
  setup () {
    for (const k in this.mulle.states) this.scene.add(k, this.mulle.states[k], false)
    this.scene.add('prefetch', PrefetchScene, true) // runs beside the game scenes

    installInput(this)
    this.scene.start('boot')
  }
}

export default MulleGame
