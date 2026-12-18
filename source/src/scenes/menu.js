import MulleState from './base'
import MulleSprite from '../objects/sprite'
import MulleActor from '../objects/actor'
import TextInput from '../objects/TextInput'

const MENU = '10.DXR'
const frames = ids => ids.map(id => [MENU, id])

// The intro after the name entry, rebuilt from the score of 10.DXR (12 frames per second).
// Pictures are [cast member, x, y]. Member 173 is the title card (Dutch cast member 313).
const FULL = [320, 240]
const GARAGE = [[5, ...FULL], [107, ...FULL], [106, ...FULL], [108, ...FULL], [4, 372, 300]]
const OPEN_DOOR = [[5, ...FULL], [107, ...FULL], [105, ...FULL], [108, ...FULL], [4, 372, 300]]
const VIEWS = {
  card: [[173, ...FULL]],
  land: [[93, ...FULL]],
  farm: [[94, ...FULL]],
  yard: [[1, ...FULL], [14, 534, 151]],
  junk0: [[188, ...FULL], [189, 439, 315], [228, 135, 443], [196, 321, 217]],
  junk1: [[188, ...FULL], [189, 439, 315], [228, 135, 443], [214, 321, 217]],
  junk2: [[188, ...FULL], [189, 439, 315], [228, 135, 443], [202, 321, 217]],
  garage0: GARAGE,
  garage1: [...OPEN_DOOR, [25, ...FULL]],
  garage2: [...GARAGE, [33, ...FULL]],
  garage3: [...GARAGE, [50, 367, 252], [49, 318, 242]],
  sunset: [[96, ...FULL]]
}
// Mulle rides up to the workshop (score frames 44-55). The farm picture before it (frames 7-43)
// has a tiny bicycle in the score, which looks wrong at this size, so it is left out.
const FARM_FRAMES = 37
const WALK = [[15, 196, 155], [15, 201, 162], [15, 206, 170], [15, 211, 177], [16, 244, 198], [16, 252, 204], [16, 260, 211], [16, 268, 217], [17, 310, 236], [17, 321, 239], [18, 310, 236], [18, 310, 236]]
const RIDE_START = 13693 // sound cue "Cykla"
const FPS = 12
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

class MenuState extends MulleState {
  preload () {
    super.preload()
    this.game.load.pack('menu', 'assets/menu.json', null, this)
    this.game.load.pack('menuTransition', 'assets/menuTransition.json', null, this)
  }

  sprite (x, y, member) {
    const sprite = new MulleSprite(this.game, x, y)
    sprite.setDirectorMember(MENU, member)
    this.game.add.existing(sprite)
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
    this.head = new MulleActor(this.game, 139, 296, 'mulleMenuHead')
    this.head.addAnimation('scratch', frames([130, 129, 128, 127, 128, 127, 128, 129, 130, 131, 132, 133, 134, 135, 126]), 10, false)
    this.head.animations.play('idle')
    this.game.add.existing(this.head)
    this.mouth = new MulleActor(this.game, 139, 296, 'mulleMenuMouth')
    this.mouth.animations.play('idle')
    this.game.add.existing(this.mouth)
    for (const sprite of [body, this.head]) {
      sprite.inputEnabled = true
      sprite.input.useHandCursor = true
      sprite.events.onInputUp.add(this.login, this)
    }

    this.dog = this.sprite(354, 337, 156)
    this.dog.addAnimation('rest', frames([156, 157, 158, 159, 160, 161, 162, 163]), 6, false)
    this.toilet = this.sprite(550, 375, 169)
    this.nameInput = new TextInput(this.game, 90, 60, 180, 28)
    this.nameInput.input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) this.login()
    })
    this.nameInput.input.focus()
    this.list = this.game.add.group()
    this.showNames()
    this.game.input.onUp.add(this.releaseName, this)
    this.game.input.mouse.mouseWheelCallback = event => this.scroll(Math.sign(event.deltaY))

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
      this.dog.animations.play('rest')
      if (!this.mouth.isTalking) this.say('11d001v0')
    })
    this.game.time.events.loop(1000 / 12, this.idle, this)
  }

  say (id) {
    this.head.animations.play('idle')
    this.mouth.visible = true
    this.mouth.talk(id, null, cue => {
      if (cue[1] === 'silence') this.mouth.animations.play('idle')
      if (cue[1] === 'talk') this.mouth.animations.play('talkPlayer')
      if (cue[1] === 'point') this.head.animations.play('point')
    })
  }

  idle () {
    if (this.phase !== 'choose' || this.mouth.isTalking || !this.mouth.visible || this.drag || this.greeting) return
    const rnd = this.game.rnd
    if (rnd.integerInRange(1, 50) !== 1) return
    const action = rnd.integerInRange(1, 8)
    if (action === 1) {
      this.mouth.visible = false
      this.head.animations.play('scratch').onComplete.addOnce(() => { this.mouth.visible = true })
    } else if (action <= 4) {
      this.mouth.animations.play('blink')
      this.game.time.events.add(160, () => {
        if (!this.mouth.isTalking) this.mouth.animations.play('idle')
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
      const label = this.game.add.text(350, 60 + i * 31, name, { font: '24px serif' }, this.list)
      if (label.width > 182) label.width = 182
      label.inputEnabled = true
      label.input.useHandCursor = true
      label.events.onInputDown.add((sprite, pointer) => {
        if (this.phase !== 'choose') return
        this.drag = { name, label, pointer, x: pointer.x, y: pointer.y, moved: false }
      })
    }
    // Older versions allowed more profiles than fit on the board.
    if (this.names.length > rows) {
      for (const step of [-1, 1]) {
        const arrow = this.game.add.text(533, step < 0 ? 59 : 224, step < 0 ? '▲' : '▼', { font: '16px serif' }, this.list)
        arrow.inputEnabled = true
        arrow.input.useHandCursor = true
        arrow.events.onInputUp.add(() => this.scroll(step))
      }
    }
  }

  scroll (step) {
    if (this.phase !== 'choose' || this.drag || this.names.length <= this.game.mulle.maximumUsers) return
    this.firstRow += step
    this.showNames()
  }

  overTrash (pointer) {
    return pointer.x >= 489 && pointer.x <= 611 && pointer.y >= 301 && pointer.y <= 452
  }

  update () {
    if (this.phase === 'intro') this.introUpdate()
    if (!this.drag) return
    const { pointer, x, y, label } = this.drag
    if (!this.drag.moved && Math.abs(pointer.x - x) + Math.abs(pointer.y - y) < 6) return
    this.drag.moved = true
    label.x = pointer.x - label.width / 2
    label.y = pointer.y - label.height / 2
    const open = this.overTrash(pointer)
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
      this.trashOpen = false
      this.toilet.setDirectorMember(MENU, 169)
      if (this.overTrash(pointer)) {
        this.game.mulle.playAudio('11e002v0')
        if (this.game.mulle.findUserName(this.nameInput.value().trim()) === name) this.nameInput.text('')
        this.game.mulle.deleteUser(name)
      }
      this.showNames()
      return
    }
    this.nameInput.text(name)
    this.login()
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
    mulle.net.send({ name: user.UserId })
    this.phase = 'intro'
    if (this.mouth.isTalking) this.mouth.resetTalk()
    this.game.sound.stopAll()
    this.nameInput.remove()
    // The original intro shows full pictures only: hide the whole menu board
    this.game.world.children.forEach(child => { child.visible = false })
    mulle.subtitle.clearTimed()
    this.introView = null
    this.introSprites = []
    this.mover = null
    this.subs = SONG_SUBS
    this.subIndex = -1
    this.setView('card')
    this.game.input.onDown.addOnce(this.enterGarage, this)
    const song = mulle.playAudio('10e005v0', () => {
      if (this.phase === 'intro' && this.narration === song) this.startStory()
    })
    this.narration = song
  }

  startStory () {
    const { mulle } = this.game
    this.setView('sunset')
    this.subs = STORY_SUBS
    this.subIndex = -1
    const story = mulle.playAudio('10e006v0', () => {
      if (this.phase !== 'intro' || this.narration !== story) return
      this.game.time.events.add(800, () => this.enterGarage())
    })
    this.narration = story
  }

  setView (key) {
    if (this.introView === key) return
    this.introView = key
    this.introSprites.forEach(sprite => sprite.destroy())
    this.introSprites = VIEWS[key].map(([member, x, y]) => this.sprite(x, y, member))
    this.mover = null
    if (key === 'yard') {
      this.mover = this.sprite(-100, -100, 15)
      this.introSprites.push(this.mover)
    }
    // keep the subtitle line above the new pictures
    const text = this.game.mulle.subtitle.textObject
    if (this.game.mulle.subtitle.alive() && text.parent) this.game.world.bringToTop(text)
  }

  introUpdate () {
    const sound = this.narration
    if (!sound || !sound.isPlaying) return
    const t = sound.currentTime
    if (this.subs === SONG_SUBS) this.songView(t)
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
    else if (t < 21278) {
      const frame = Math.floor((t - RIDE_START) * FPS / 1000)
      if (frame < FARM_FRAMES) {
        this.setView('farm')
      } else {
        this.setView('yard')
        const [member, x, y] = WALK[Math.min(frame - FARM_FRAMES, WALK.length - 1)]
        this.mover.setDirectorMember(MENU, member)
        this.mover.x = x
        this.mover.y = y
      }
    } else if (t < 28830) this.setView(t < 22400 ? 'junk0' : t < 24200 ? 'junk1' : 'junk2')
    else this.setView(t < 29900 ? 'garage0' : t < 31900 ? 'garage1' : t < 34000 ? 'garage2' : 'garage3')
  }

  enterGarage () {
    if (this.phase !== 'intro') return
    this.phase = 'leaving'
    this.game.mulle.subtitle.clearTimed()
    this.game.mulle.activeCutscene = '03b007v0'
    this.game.state.start('garage')
  }

  shutdown () {
    this.phase = 'leaving'
    this.game.input.onUp.remove(this.releaseName, this)
    this.game.input.onDown.remove(this.enterGarage, this)
    this.game.input.mouse.mouseWheelCallback = null
    this.nameInput.remove()
    this.game.sound.stopAll()
  }
}

export default MenuState
