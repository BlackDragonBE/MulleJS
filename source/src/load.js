import MullePartData from 'struct/partdata'
import MulleScene from 'scenes/base'

class LoadState extends MulleScene {
  preload () {
    // static data
    this.load.json('MapsDB', 'data/maps.hash.json')
    this.load.json('MissionsDB', 'data/missions.hash.json')
    this.load.json('ObjectsDB', 'data/objects.hash.json')
    this.load.json('PartsDB', 'data/parts.hash.json')
    this.load.json('WorldsDB', 'data/worlds.hash.json')

    for (const pack of ['cutscenes', 'characters', 'carparts', 'shared', 'ui']) {
      this.load.pack(pack, 'assets/' + pack + '-pack.json')
    }

    // this.game.load.onPackComplete.add(handleMulleArchive, this);
    // this.game.load.onFileComplete.add(this.game.mulle.hijackFile, this);
    // this.game.load.onLoadComplete.add(this.game.mulle.hijackLoad, this);


    this.progress = this.add.graphics()
    this.loadImage = this.add.image(320 - (235 / 2), 240 - (189 / 2), 'loading').setOrigin(0)
    this.load.on('progress', this.drawProgress, this)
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

    // this.loadText = this.game.add.text(32, 32, 'Loading...', { fill: '#ffffff' });

    this.game.mulle.addAudio('shared')

    this.game.mulle.addAudio('carparts')

    this.game.mulle.loadData()

    // Dev shortcut: ?dev=Name[&scene=garage] logs in and skips the intro and name screen.
    const params = new URLSearchParams(window.location.search)
    const devName = params.get('dev')
    if (devName) {
      const { mulle } = this.game
      const known = mulle.findUserName(devName)
      mulle.user = known === null ? mulle.createUser(devName) : mulle.UsersDB[known]
      this.game.mulle.goto(params.get('scene') || 'garage')
      return
    }

    this.game.mulle.goto('intro')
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
