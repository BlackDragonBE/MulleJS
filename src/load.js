import MullePartData from 'struct/partdata'
import MulleScene from 'scenes/base'
import config from 'games/index'
import { loadPack } from 'engine/memory'
import { RESUME_KEY, isDirect } from 'util/resume'
import { notice } from 'util/notice'
import { remindBackup } from 'util/storage'

class LoadState extends MulleScene {
  early = true

  preload () {
    // static data
    for (const [key, name] of Object.entries(config.data)) {
      this.load.json(key, 'data/' + name + '.hash.json')
    }

    for (const [key, file] of Object.entries(config.json || {})) this.load.json(key, 'data/' + file)

    // A direct start goes to a scene at once; the start screen can show before the late packs are there
    this.direct = isDirect()
    for (const pack of [...config.packs, ...(this.direct ? config.latePacks : [])]) loadPack(this.load, pack)

    if (this.direct) {
      this.progress = this.add.graphics()
      this.loadImage = this.add.image(320, 240, 'loading')
    } else {
      this.loadImage = this.add.image(0, 0, 'startscreen').setOrigin(0).setDisplaySize(640, 480)
      this.progress = this.add.graphics()
    }
    this.load.on('progress', this.drawProgress, this)
    this.drawProgress(0)
  }

  create () {
    var parts = this.cache.json.get('PartsDB')

    for (var id in parts) {
      this.game.mulle.PartsDB[id] = new MullePartData(this.game, id, parts[id])
    }

    this.game.mulle.MapsDB = this.cache.json.get('MapsDB')

    this.game.mulle.WorldsDB = this.cache.json.get('WorldsDB')

    /*
    this.game.mulle.WorldsDB = {};
    for (var id in worlds) {
      this.game.mulle.WorldsDB[id] = new MulleWorld(this.game, id)
      this.game.mulle.WorldsDB[id].fromJSON(worlds[id])
    }
    */

    this.game.mulle.ObjectsDB = this.cache.json.get('ObjectsDB')


    for (const pack of [...config.audio, ...(this.direct ? config.latePacks : [])]) this.game.mulle.addAudio(pack)

    this.game.mulle.loadData()

    // Dev shortcut: ?dev=Name[&scene=garage] logs in and skips the intro and name screen.
    const params = new URLSearchParams(window.location.search)
    const devName = params.get('dev')
    if (devName && config.devScene) {
      const { mulle } = this.game
      if (mulle.login) {
        mulle.login(devName)
      } else {
        const known = mulle.findUserName(devName)
        mulle.user = known === null ? mulle.createUser(devName) : mulle.UsersDB[known]
      }
      this.game.mulle.goto(params.get('scene') || config.devScene)
      return
    }

    // After a lost graphics context the page started again: go on with the same player
    const resume = sessionStorage.getItem(RESUME_KEY)
    sessionStorage.removeItem(RESUME_KEY)
    if (resume !== null && this.resume(resume)) return

    const { saveProblem } = this.game.mulle
    if (saveProblem === 'restored') notice('Je opgeslagen spel was beschadigd. De laatste goede versie is teruggezet.')
    else if (saveProblem === 'damaged') notice('Een deel van je opgeslagen spel is beschadigd en kon niet worden geladen.')
    else remindBackup(this.game)

    this.game.mulle.goto(config.startScene)
  }

  resume (name) {
    const { mulle } = this.game
    if (mulle.findUserName(name) === null) return false
    if (mulle.login) {
      mulle.login(name)
      mulle.goto(mulle.user.boat.parts.length ? 'quay' : 'shipyard')
    } else {
      mulle.user = mulle.UsersDB[mulle.findUserName(name)]
      mulle.justStarted = true
      mulle.goto('garage')
    }
    return true
  }

  shutdown () {
    if (this.loadImage) {
      this.loadImage.destroy()
    }

    if (this.progress) {
      this.progress.destroy()
    }
  }
}

export default LoadState
