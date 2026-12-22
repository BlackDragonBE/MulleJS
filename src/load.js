import MullePartData from 'struct/partdata'
import MulleScene from 'scenes/base'
import config from 'games/index'

class LoadState extends MulleScene {
  preload () {
    // static data
    for (const [key, name] of Object.entries(config.data)) {
      this.load.json(key, 'data/' + name + '.hash.json')
    }

    for (const [key, file] of Object.entries(config.json || {})) this.load.json(key, 'data/' + file)

    for (const pack of config.packs) {
      this.load.pack(pack, 'assets/' + pack + '-pack.json')
    }

    this.progress = this.add.graphics()
    this.loadImage = this.add.image(320, 240, 'loading')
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


    for (const pack of config.audio) this.game.mulle.addAudio(pack)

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

    this.game.mulle.goto(config.startScene)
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
