import MulleScene from './base'
import MulleSprite from '../objects/sprite'
import MulleActor from '../objects/actor'
import TextInput from '../objects/TextInput'
import Phaser from 'phaser'
import { isTap, coarsePointer, TOUCH_AREA } from '../input/tap'
import { R, toTop, pointerWorld } from '../engine/display'
import { soundTime } from '../objects/audio'

const MENU = '10.DXR'
const frames = ids => ids.map(id => [MENU, id])

// The intro after the name entry, rebuilt from the score of 10.DXR.
// Pictures are [cast member, x, y, name]. Member 173 is the title card (Dutch cast member 313).
// Named pictures are moved or swapped while the intro plays. Sprites are listed from the lowest score channel up.
const FULL = [320, 240]
const VIEWS = {
  card: [[173, ...FULL]],
  land: [[93, ...FULL]],
  farm: [[94, ...FULL], [97, 0, 0, 'bike']],
  yard: [[1, ...FULL], [15, 0, 0, 'bike'], [14, 534, 151]],
  junk: [[188, ...FULL], [196, 321, 217, 'mulle'], [189, 439, 315], [208, ...FULL, 'part'], [228, 135, 443, 'dog']],
  // The closing shot: the garage with Mulle, and the toolbox (00.CXT) that slides out to the right
  outro: [[12, ...FULL], [97, 621, 432, 'toolbox', '00.CXT']],
  garage: [[5, ...FULL], [107, ...FULL], [106, ...FULL, 'door'], [108, ...FULL], [25, ...FULL, 'visitor'], [4, 372, 300],
    [50, 367, 252, 'battery'], [25, ...FULL, 'walker']],
  sunset: [[96, ...FULL]]
}
// The score runs at 12 frames per second until Mulle has ridden into the yard. The junk and the garage
// run slower: the sound cues of 10e005v0 put them at 9 frames per second.
const FPS = 12
const SLOW_FPS = 9
// Score frames 7-43: the far away bicycle is a film loop of members 97-99, centred on these points.
const FARM_BIKE = [97, 98, 99]
const FARM_PATH = [[-10, 228], [0, 228], [11, 228], [21, 228], [31, 227], [42, 227], [52, 226], [62, 226], [72, 225], [83, 225], [93, 225], [103, 224], [114, 224], [124, 223], [134, 223], [145, 222], [155, 222], [165, 221], [176, 221], [186, 221], [196, 220], [206, 220], [217, 219], [227, 219], [237, 218], [248, 218], [258, 217], [268, 217], [279, 217], [289, 216], [299, 216], [309, 215], [320, 215], [330, 214], [340, 214], [351, 213], [361, 212]]
// Score frames 44-55: Mulle rides towards the viewer.
const WALK = [[15, 196, 155], [15, 201, 162], [15, 206, 170], [15, 211, 177], [16, 244, 198], [16, 252, 204], [16, 260, 211], [16, 268, 217], [17, 310, 236], [17, 321, 239], [18, 310, 236], [18, 310, 236]]
// Score frames 56-70: the cycling film loop (members 19-22) rides on, behind the shed door.
const RIDE_BIKE = [19, 20, 21, 22]
const RIDE_PATH = [[237, 131], [258, 131], [279, 129], [301, 128], [322, 127], [343, 126], [364, 124], [386, 123], [407, 122], [428, 120], [449, 119], [470, 118], [492, 117], [513, 115], [534, 113]]
const FARM_FRAMES = FARM_PATH.length
const WALK_END = FARM_FRAMES + WALK.length
const RIDE_FRAMES = WALK_END + RIDE_PATH.length
const RIDE_START = 13693 // sound cue "Cykla"
const JUNK_START = RIDE_START + RIDE_FRAMES * 1000 / FPS
// DIgAnimChart, path "Throw": the offsets of the part that Mulle digs up, one per step
const THROW_PATH = [[-16, -20], [-32, -33], [-48, -39], [-64, -38], [-80, -30], [-96, -15], [-112, 7], [-128, 36], [-144, 72], [-160, 115], [-186, 185]]
// Sound cues of 10e005v0: Mulle 5535, Cykla 13693, Apparater 21278, Dörr 28830
// Narration over the music (Whisper word times, in ms from the start of 10e005v0, like the cues)
const SONG_SUBS = [
  [5100, 9700, 'Miel Monteur woont met zijn bokser Rivka aan de rand van het bos.'],
  [9700, 13700, 'Achter een meer bij de bergen, helemaal aan het einde van de weg.'],
  [21600, 23100, 'Miel is een vreemde vogel.'],
  [23100, 28700, 'Hij houdt alles bij: apparaten, onderdelen en alle andere rommel.']
]
const STORY_SUBS = [
  [450, 4100, 'Op een dag besluit Mielmonteur een auto te bouwen.'],
  [4280, 9500, 'Hij wil naar het andere uiteinde van de weg rijden om te zien wat er daar te vinden is.'],
  [9660, 17200, 'Want als de weg hier aan deze kant een einde heeft, dan moet er aan de andere kant toch ook een einde zijn, dacht Mielmonteur.'],
  [17380, 20100, 'En dat wilde hij even gaan controleren.']
]

class MenuState extends MulleScene {
  packs = ['menu', 'menuTransition', 'menuIntro', 'menuOutro']
  next = ['garage']

  preload () {
    super.preload()
    this.load.json('menuAnimations', 'assets/menu-animations.json')
    this.load.json('menuIntroAnimations', 'assets/menuIntro-animations.json')
  }

  sprite (x, y, member, movie = MENU) {
    const sprite = new MulleSprite(this, x, y)
    sprite.setDirectorMember(movie, member)
    this.add.existing(sprite)
    return sprite
  }

  create () {
    super.create()
    const { mulle } = this.game
    if (mulle.user) {
      mulle.user.save()
      mulle.user = null
    }
    mulle.addAudio('menu')
    this.phase = 'choose'
    this.greeting = true
    this.firstRow = 0
    this.drag = null
    this.trashOpen = false
    this.lastLine = null
    this.sprite(320, 240, 2)
    const body = this.sprite(139, 296, 125)
    this.head = new MulleActor(this, 139, 296, 'mulleMenuHead')
    this.head.addAnimation('scratch', frames([130, 129, 128, 127, 128, 127, 128, 129, 130, 131, 132, 133, 134, 135, 126]), 10, false)
    this.head.play('idle')
    this.add.existing(this.head)
    this.mouth = new MulleActor(this, 139, 296, 'mulleMenuMouth')
    this.mouth.play('idle')
    this.add.existing(this.mouth)
    for (const sprite of [body, this.head]) {
      sprite.setInteractive()
      sprite.on('pointerup', this.login, this)
    }

    this.buffa = this.sprite(491, 380, 163)
    this.buffaFrames = []
    this.toilet = this.sprite(550, 375, 169)
    this.nameInput = new TextInput(this.game, 93, 61, 180, 26)
    this.nameInput.input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) this.login()
    })
    this.nameInput.input.focus()
    this.nameInput.continueButton(this.game, 93, 92, () => this.login())
    this.list = this.add.container(0, 0)
    this.showNames()
    this.input.on('pointerup', this.releaseName, this)
    this.input.on('wheel', this.onWheel, this)

    mulle.subtitle.setLines('11d001v0', 'swedish', [
      '- Hej!',
      '- Jag heter {Mulle Meck}!',
      '- Vill du bygga bilar med mig?',
      '- Skriv ditt namn så kan vi sätta igång.',
      '- Har du byggt förr så klickar du på ditt namn i {listan}.'
    ], 'mulle')
    mulle.subtitle.setLines('11d001v0', 'english', [
      '- Hello!',
      '- My name is {Mulle Meck}!',
      '- Do you want to build cars with me?',
      '- Write down your name so we can start.',
      "- If you've been here before, click your name in the {list}."
    ], 'mulle')
    mulle.playAudio('10e001v0', () => {
      if (this.phase !== 'choose') return
      mulle.playAudio('10e002v0')
      this.greeting = false
      if (!this.mouth.isTalking) this.say('11d001v0')
    })
    this.time.addEvent({ delay: 1000 / 12, loop: true, callback: this.idle, callbackScope: this })
  }

  onWheel (pointer, objects, dx, dy) {
    this.scroll(Math.sign(dy))
  }

  say (id) {
    this.head.play('idle')
    this.mouth.visible = true
    this.mouth.talk(id, null, cue => {
      if (cue[1] === 'silence') this.mouth.play('idle')
      if (cue[1] === 'talk') this.mouth.play('talkPlayer')
      if (cue[1] === 'point') this.head.play('point')
    })
  }

  // BuffaAnimChart "Sleep", repeated: hold, snore, breathe. Chart frame 1 is member 156.
  sleep () {
    if (!this.buffaFrames.length) {
      const [{ args: [hold, min, max] }, snore, ...breath] = this.cache.json.get('menuAnimations').BuffaAnimChart.Sleep
      this.buffaFrames = [...Array(min + this.game.rnd.integerInRange(1, max - min)).fill(hold), snore, ...breath]
    }
    let next = this.buffaFrames.shift()
    if (next.args) {
      this.game.mulle.playAudio(next.args[this.game.rnd.integerInRange(0, next.args.length - 1)], null, false)
      next = this.buffaFrames.shift()
    }
    this.buffa.setDirectorMember(MENU, 155 + next)
  }

  idle () {
    if (this.phase !== 'choose') return
    this.sleep()
    if (this.mouth.isTalking || !this.mouth.visible || this.drag || this.greeting) return
    const rnd = this.game.rnd
    if (rnd.integerInRange(1, 50) !== 1) return
    const action = rnd.integerInRange(1, 8)
    if (action === 1) {
      this.mouth.visible = false
      this.head.playAnimation('scratch', { onComplete: () => { this.mouth.visible = true } })
    } else if (action <= 4) {
      this.mouth.play('blink')
      this.time.delayedCall(160, () => {
        if (!this.mouth.isTalking) this.mouth.play('idle')
      })
    } else {
      let line
      do { line = rnd.integerInRange(2, 6) } while (line === this.lastLine)
      this.lastLine = line
      this.say(`11d00${line}v0`)
    }
  }

  showNames () {
    this.list.removeAll(true)
    this.names = Object.keys(this.game.mulle.UsersDB).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    const rows = this.game.mulle.maximumUsers
    this.firstRow = Math.max(0, Math.min(this.firstRow, this.names.length - rows))
    for (let i = 0; i < rows && this.firstRow + i < this.names.length; i++) {
      const name = this.names[this.firstRow + i]
      const label = this.add.text(350, 60 + i * 31, name, { fontFamily: 'serif', fontSize: '24px', color: '#000000', resolution: R })
      if (label.width > 182) label.setScale(182 / label.width, 1)
      this.list.add(label)
      label.setInteractive()
      label.on('pointerdown', pointer => {
        if (this.phase !== 'choose') return
        const pw = pointerWorld(this, pointer)
        this.drag = { name, label, pointer, x: pw.x, y: pw.y, moved: false }
      })
    }
    // Older versions allowed more profiles than fit on the board.
    if (this.names.length > rows) {
      for (const step of [-1, 1]) {
        const arrow = this.add.text(533, step < 0 ? 59 : 224, step < 0 ? '▲' : '▼', { fontFamily: 'serif', fontSize: '16px', color: '#000000', resolution: R })
        this.list.add(arrow)
        // a finger needs more than the glyph
        const pad = coarsePointer ? (TOUCH_AREA - arrow.width) / 2 : 0
        arrow.setInteractive(new Phaser.Geom.Rectangle(-pad, -8, arrow.width + 2 * pad, arrow.height + 16), Phaser.Geom.Rectangle.Contains)
        arrow.on('pointerup', () => this.scroll(step))
      }
    }
  }

  scroll (step) {
    if (this.phase !== 'choose' || this.drag || this.names.length <= this.game.mulle.maximumUsers) return
    this.firstRow += step
    this.showNames()
  }

  // The lid opens over the closed lid and stays open inside the larger open rectangle
  overTrash () {
    const { x, y } = pointerWorld(this)
    if (this.trashOpen) return x >= 489 && x <= 611 && y >= 301 && y <= 452
    return x >= 489 && x <= 588 && y >= 352 && y <= 452
  }

  update () {
    if (this.phase === 'intro') this.introUpdate()
    if (!this.drag) return
    const { pointer, x, y, label } = this.drag
    const pw = pointerWorld(this, pointer)
    if (!this.drag.moved && (pointer.wasTouch ? isTap(this, pointer) : Math.abs(pw.x - x) + Math.abs(pw.y - y) < 6)) return
    this.drag.moved = true
    label.x = pw.x - label.displayWidth / 2
    label.y = pw.y - label.displayHeight / 2
    const open = this.overTrash()
    if (this.trashOpen !== open) {
      this.trashOpen = open
      this.toilet.setDirectorMember(MENU, open ? 170 : 169)
      if (open) {
        this.game.mulle.playAudio('11e001v0')
        this.say('11d007v0')
      }
    }
  }

  releaseName (pointer) {
    if (!this.drag || this.drag.pointer !== pointer) return
    const { name, moved } = this.drag
    this.drag = null
    if (moved) {
      const overTrash = this.overTrash(pointer)
      this.trashOpen = false
      this.toilet.setDirectorMember(MENU, 169)
      if (overTrash) {
        this.game.mulle.input.confirm(`Speler ${name} weggooien?`, () => {
          this.game.mulle.playAudio('11e002v0')
          if (this.game.mulle.findUserName(this.nameInput.value().trim()) === name) this.nameInput.text('')
          this.game.mulle.deleteUser(name)
          this.showNames()
        })
      }
      this.showNames()
      return
    }
    this.nameInput.text(name)
    // A single release only fills the field; a second one on the same name logs in
    const now = this.game.loop.time
    const last = this.lastNameClick
    this.lastNameClick = { name, time: now }
    if (last && last.name === name && now - last.time <= 500) this.login()
  }

  login () {
    if (this.phase !== 'choose' || this.drag) return
    const name = this.nameInput.value().trim()
    if (!name) {
      this.nameInput.input.focus()
      return
    }
    const { mulle } = this.game
    const known = mulle.findUserName(name)
    const user = known === null ? mulle.createUser(name) : mulle.UsersDB[known]
    if (!user) {
      this.say('11d008v0')
      return
    }
    mulle.user = user
    this.game.mulle.justStarted = true
    this.phase = 'intro'
    if (this.mouth.isTalking) this.mouth.resetTalk()
    this.game.sound.stopAll()
    this.nameInput.remove()
    // The original intro shows full pictures only: hide the whole menu board
    this.children.list.forEach(child => { child.visible = false })
    mulle.subtitle.clearTimed()
    this.introView = null
    this.introSprites = []
    this.parts = {}
    this.charts = { ...this.cache.json.get('menuAnimations'), ...this.cache.json.get('menuIntroAnimations') }
    this.subs = SONG_SUBS
    this.subIndex = -1
    this.story = null
    this.setView('card')
    this.input.once('pointerdown', this.enterGarage, this)
    this.song = mulle.playAudio('10e005v0')
  }

  // The story starts with the garage pictures, over the song (score frame 79)
  startStory () {
    this.subs = STORY_SUBS
    this.subIndex = -1
    this.story = this.game.mulle.playAudio('10e006v0', () => {
      if (this.phase === 'intro') this.playOutro()
    })
  }

  // Score frames 90-106, after the story
  playOutro () {
    this.game.mulle.subtitle.clearTimed()
    this.setView('outro')
    const { toolbox } = this.parts
    let frame = 90
    this.time.addEvent({
      delay: 1000 / FPS,
      repeat: 16,
      callback: () => {
        if (++frame > 106) return this.enterGarage()
        if (frame === 98) this.game.mulle.playAudio('00e040v0')
        if (frame >= 100) toolbox.x = 621 + 7 * (frame - 99)
      }
    })
  }

  setView (key) {
    if (this.introView === key) return
    this.introView = key
    this.introSprites.forEach(sprite => sprite.destroy())
    this.parts = {}
    this.introSprites = VIEWS[key].map(([member, x, y, name, movie]) => {
      const sprite = this.sprite(x, y, member, movie)
      if (name) this.parts[name] = sprite
      return sprite
    })
    // keep the subtitle line above the new pictures
    const text = this.game.mulle.subtitle.textObject
    if (this.game.mulle.subtitle.alive()) toTop(text)
  }

  introUpdate () {
    // The song drives the pictures up to the closing shot, the story (once it has started) the subtitles
    if (this.song.isPlaying && this.introView !== 'outro') this.songView(soundTime(this.song))
    const sound = this.story || this.song
    if (!sound.isPlaying) return
    const t = soundTime(sound)
    const subs = this.subs
    let index = -1
    for (let i = subs.length - 1; i >= 0; i--) {
      if (t >= subs[i][0] - 80 && t <= subs[i][1] + 250) {
        index = i
        break
      }
    }
    if (index === this.subIndex) return
    this.subIndex = index
    const { subtitle } = this.game.mulle
    if (index === -1) subtitle.clearTimed()
    else subtitle.showTimed(subs[index][2])
  }

  songView (t) {
    if (t < 5535) this.setView('card')
    else if (t < RIDE_START) this.setView('land')
    else if (t < JUNK_START) {
      const frame = Math.floor((t - RIDE_START) * FPS / 1000)
      if (frame < FARM_FRAMES) {
        this.setView('farm')
        this.loopSprite(this.parts.bike, FARM_BIKE[frame % FARM_BIKE.length], ...FARM_PATH[frame])
      } else if (frame < WALK_END) {
        this.setView('yard')
        const [member, x, y] = WALK[frame - FARM_FRAMES]
        this.parts.bike.setDirectorMember(MENU, member)
        this.parts.bike.x = x
        this.parts.bike.y = y
      } else {
        this.setView('yard')
        const step = frame - WALK_END
        this.loopSprite(this.parts.bike, RIDE_BIKE[step % RIDE_BIKE.length], ...RIDE_PATH[step])
      }
    } else this.junkView(Math.floor((t - JUNK_START) * SLOW_FPS / 1000))
  }

  // A film loop sprite is placed by the centre of its picture, not by the registration point.
  loopSprite (sprite, member, x, y) {
    sprite.setDirectorMember(MENU, member)
    sprite.x = x + sprite.displayOriginX - sprite.width / 2
    sprite.y = y + sprite.displayOriginY - sprite.height / 2
  }

  // Score frames 71-73: Mulle digs, pulls and finds a part while the dog watches. Each frame waits
  // for its animation chart to end. The steps are the animation steps since the junk appeared.
  junkView (step) {
    const { DIgAnimChart: mulle, DogAnimChart: dog } = this.charts
    const digEnd = mulle.Dig.length
    const pullEnd = digEnd + mulle.Pull.length
    const findEnd = pullEnd + mulle.Find.length
    if (step >= findEnd) return this.garageView(step - findEnd)
    this.setView('junk')
    const { parts } = this
    const list = step < digEnd ? mulle.Dig : step < pullEnd ? mulle.Pull : mulle.Find
    const first = step < digEnd ? 0 : step < pullEnd ? digEnd : pullEnd
    parts.mulle.setDirectorMember(MENU, 195 + list[step - first])
    parts.part.visible = step >= digEnd && step < pullEnd
    if (parts.part.visible) {
      const [dx, dy] = THROW_PATH[Math.min(step - digEnd, THROW_PATH.length - 1)]
      parts.part.setPosition(320 + dx, 240 + dy)
    }
    const look = step < pullEnd ? dog.Look[(step - first) % dog.Look.length] : dog.SeeBattery[Math.min(step - pullEnd, dog.SeeBattery.length - 1)]
    parts.dog.setDirectorMember(MENU, 227 + look)
  }

  // Score frames 79-87: the door opens, Mulle walks in with the battery, puts it on the car frame and walks back.
  garageView (step) {
    if (!this.story) this.startStory()
    const { Battery, GoBack } = this.charts.BatteryAnimChart
    const walkStart = 6
    const backStart = walkStart + Battery.length
    // Score frame 88: the sunset stays until the story has ended
    if (step >= backStart + GoBack.length) return this.setView('sunset')
    this.setView('garage')
    const { parts } = this
    const waiting = step >= 1 && step <= 5
    parts.door.setDirectorMember(MENU, waiting ? 105 : 106)
    parts.visitor.visible = waiting
    parts.walker.visible = step >= walkStart
    parts.battery.visible = step >= backStart
    if (step < walkStart) return
    const back = step >= backStart
    const list = back ? GoBack : Battery
    const index = Math.min(step - (back ? backStart : walkStart), list.length - 1)
    parts.walker.setDirectorMember(MENU, 24 + list[index])
    parts.walker.x = back ? 318 : 320
    parts.walker.y = back ? 242 : 240
  }

  get film () {
    return this.phase === 'intro'
  }

  enterGarage () {
    if (this.phase !== 'intro') return
    this.phase = 'leaving'
    this.game.mulle.subtitle.clearTimed()
    this.game.mulle.activeCutscene = '03b007v0'
    this.game.mulle.goto('garage')
  }

  shutdown () {
    this.phase = 'leaving'
    this.input.off('pointerup', this.releaseName, this)
    this.input.off('pointerdown', this.enterGarage, this)
    this.input.off('wheel', this.onWheel, this)
    this.nameInput.remove()
    this.game.sound.stopAll()
  }
}

export default MenuState
