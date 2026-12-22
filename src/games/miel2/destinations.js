// Destination scenes: the movies 70, 71 and 76-88. The world scene sends the
// boat here when it enters a destination object; the scene runs the mission
// logic of the movie Dir script (missions.js), shows the result and returns
// to the world. The playhead is the one of PlayheadScene (scene.js).
import { PlayheadScene } from './scene'
import { visitDestination } from './missions'
import { cueTime } from './spriteanim'
import { random } from './junkview'
import Weather, { getLevel } from './weather'
import Boat from './boat'
import { drawBoat } from './boatview'
import Bat from './bat'

export const DEST_MOVIES = ['70', '71', '76', '77', '78', '79', '80', '81',
  '83', '84', '85', '86', '87', '88']

// Dir.new (spriteList) and Dir.init (setSky, drawBoat) of each movie. `boat` is the point that drawBoat gets;
// the draft offset of the world is added to it unless `fixed` (weightCheck = 0).
const STAGE = {
  76: { BoatStart: 5, Sky: 1, boat: [360, 155], volume: 150 },
  77: { BoatStart: 4, Sky: 1, boat: [290, 160] },
  78: { BoatStart: 10, Sky: 1, boat: [315, 165] },
  79: { BoatStart: 6, Sky: 1, boat: [320, 155], volume: 90 },
  80: { BoatStart: 6, Sky: 1, boat: [270, 190] },
  81: { BoatStart: 6, Sky: 1, boat: [200, 165], volume: 55 },
  83: { BoatStart: 6, Sky: 1, boat: [310, 150] },
  84: { BoatStart: 14, Sky: 1, boat: [280, 170], fixed: true }, // a small hull sits at (200, 190)
  85: { BoatStart: 6, boat: [320, 155] },
  86: { BoatStart: 6 },
  87: { BoatStart: 5, Sky: 1, boat: [355, 150], fixed: true },
  88: { BoatStart: 6, Sky: 1, boat: [340, 280] }
}

// `volume` is Dir.init's `set the volume of sound 1 to N` (0-255). Sound channel 1 carries the sound channel of the score
// (and 76's `play(gSound, "76e002v1")`). LeaveDest sets it back to 255; here the volume belongs to the sounds started
// in the scene, which the scene stops on leave, so every new play starts at full volume.
const volumeOf = stage => (stage && stage.volume !== undefined ? stage.volume / 255 : 1)

// Movie 79: `MyrLogBH` (BehaviorScript 73) sits on sprite 5 in frames 1-37, next to the SpriteAnimBH "Body/Point"
// behavior of that sprite. It picks one of the two ants at random as the first frame of the animation.
// The score holds sprite 5 as a Dummy member at (320, 240).
const MYR = ['79a004v0', '79a004v1']

// Sounds that the score of a movie takes from the audio of another movie
const EXTRA_AUDIO = { 88: ['70'] }

// Movie 84: Mulle's answer in these frames is chosen by mulleLogBH (behavior script 91)
const LOG_FRAMES = [77, 83, 89, 96, 102]

// Movie 77 (pastry) and movie 81 (can) set the member of a scripted sprite in the Dir script
const PASTRY = ['77b003v0', '77b004v0', '77b005v0']

export function destinationState (movie) {
  class DestinationScene extends PlayheadScene {
    constructor () {
      super('dest' + movie, String(movie))
    }

    preload () {
      super.preload()
      for (const m of [movie, ...(EXTRA_AUDIO[movie] || [])]) {
        this.load.audioSprite('m' + m + '-audio', `assets/m${m}-audio.json`, [`assets/m${m}-audio.ogg`])
      }
    }

    create () {
      super.create()
      for (const m of EXTRA_AUDIO[movie] || []) this.game.mulle.addAudio('m' + m)
      this.boat = new Boat(this.game)
      this.visit = visitDestination(this)
      this.setStage()
      this.channelSound = null
      this.enteredFrame = 0

      // Clicking anywhere ends the visit early, as the original allows.
      this.mouseObject(this, [[0, 0, 640, 480]], 100, {
        cursor: { rollOver: 'Clickable' },
        dragToWhere: 'leave',
        report: 1
      })

      this.startPlayhead(this.frameOf(this.visit.start || this.visit.marker))
    }

    /** Dir.init: the sprite list, the sky of the weather and the boat */
    setStage () {
      const { mulle } = this.game
      const stage = STAGE[movie]
      this.spriteList = { ...stage }
      this.volume1 = volumeOf(stage)
      if (!stage) return
      if (stage.Sky) {
        const weather = mulle.weather ??= new Weather(() => getLevel(mulle.user))
        this.setMember(stage.Sky, weather.skyMember()).setPosition(320, 240)
      }
      if (stage.boat) {
        const [x, y] = movie === '84' && this.boat.size === 'Small' ? [200, 190] : stage.boat
        const offset = stage.fixed ? { x: 0, y: 0 } : this.boat.drawOffset('World')
        drawBoat(this, this.boat, { x: x + offset.x, y: y + offset.y })
      }
      // 84: the harvester stands by the size of the hull (BehaviorScript 9, beginSprite of frame 27)
      if (movie === '84') {
        const at = { Large: [280, 171], Medium: [280, 179], Small: [200, 196] }[this.boat.size]
        if (at) this.harvester = at
      }
      if (movie === '76') this.setVolume1(this.play('76e002v1'))
      if (movie === '81') this.setMember(73, '81b005v' + this.visit.can).setPosition(320, 240)
      if (movie === '77') this.setMember(63, PASTRY[random(3) - 1]).setPosition(424, 240)
    }

    /** `set the volume of sound 1`: applies to a sound that plays on channel 1 */
    setVolume1 (snd) {
      if (snd && snd.setVolume) snd.setVolume(this.volume1)
      return snd
    }

    // Click ends the visit early (the original movies allow skipping).
    mouse (obj, what) {
      if (what === 'click') this.leave()
    }

    /** What the scripts of a frame do when the playhead arrives (their beginSprite) */
    onEnter (frame) {
      const visit = this.visit
      const prev = this.enteredFrame
      this.enteredFrame = frame
      this.startChannelSound(frame, prev)
      // A sprite that the Lingo fills (sky, boat, can, pastry) exists only in its frames of the score
      for (const [channel, spans] of Object.entries(this.score.scripted)) {
        const sprite = this.sprites[channel]
        if (sprite && sprite.visible && !this.scoreChannels.has(+channel) && !spans.some(([from, to]) => frame >= from && frame <= to)) sprite.setVisible(false)
      }

      // givePart: the part that the mission gives appears on the dummy sprite
      if (this.frameOp(frame) === 'give' && visit.dummy && visit.part) {
        const part = this.game.mulle.getPart(visit.part)
        const view = part && (part.getShelfView() || part.getJunkView())
        if (view) this.setMember(visit.dummy, view)
      }
      if (movie === '80' && frame === 112) this.setMember(11, 'n01') // BehaviorScript 5
      if (movie === '79') this.enter79()
      if (movie === '84') this.enter84(frame)
      if (movie === '86') this.enter86(frame)
    }

    enter79 () {
      // beginSprite: runs when the behavior starts, also when the playhead jumps into the span (label JustDoit)
      const anim = this.animOf(5)
      if (!anim || anim === this.myrAnim) return
      this.myrAnim = anim
      this.lingoSprite(5).setPosition(320, 240)
      anim.setLoc(320, 240)
      anim.setAnimFirstFrame(MYR[random(2) - 1])
      anim.exitFrame()
    }

    // Sprite 62 (BehaviorScript 4 and 9, Dir.startMovie) is only shown or hidden by the Lingo: the score holds it as
    // the empty "Dummy" member (0 x 0) in the frames 1-130 and no script gives it another member, so it never draws.
    enter84 (frame) {
      if (frame === 27 && this.harvester) {
        const [x, y] = this.harvester
        const anim = this.animOf(67)
        if (anim) anim.setLoc(x, y)
        this.lingoSprite(67).setPosition(x, y)
      }
      if (LOG_FRAMES.includes(frame) && this.animOf(70)) {
        const list = ['04d029v0', '84e007v0', '04d027v0']
        this.animOf(70).makeSpeech(random(2) !== 1 ? '84e007v0' : list[random(3) - 1])
      }
    }

    enter86 (frame) {
      if (frame === 31) this.game.mulle.user.deleteFromInventory('Blinddog') // deleteDog
      // BatBH sits on sprite 11 in the frames 1-70
      if (frame <= 70 && !this.bat) this.bat = new Bat(this, 11)
    }

    // The sound channel of the score: a sound starts when the playhead comes into its frames from outside.
    startChannelSound (frame, prev) {
      const span = this.score.sounds.find(([from, to]) => frame >= from && frame <= to)
      if (!span || (prev >= span[0] && prev <= span[1])) return
      this.stopSound(this.channelSound?.snd)
      this.channelSound = this.playTimed(span[2], 'EFFECT')
      this.setVolume1(this.channelSound.snd)
      this.channelCue = 0
    }

    /** The CuePassed events of the sound channel */
    loop () {
      if (this.left) return
      const s = this.channelSound
      while (s && s.cues && this.channelCue < s.cues.length &&
        cueTime(s.cues[this.channelCue][0]) <= this.time.now - s.start) {
        const name = s.cues[this.channelCue++][1]
        if (!s.finished()) this.cuePassed(0, this.channelCue, String(name))
      }
      if (this.bat && this.frame <= 70) this.bat.exitFrame()
      super.loop()
    }

    /** CuePassed of the frame script of the current frame: a sound of the score or of a sprite passed a cue */
    cuePassed (_sprite, _number, name) {
      if (this.frameOp(this.frame) === 'cue') this.go(this.frame + 1) // 71, BehaviorScript 6
      // 80, BehaviorScript 5: the slide show shows the picture of the cue (the Lingo list SPlist holds the cue names)
      if (movie === '80' && this.frame === 112) this.setMember(11, name)
    }

    scriptOp (kind, op) {
      const visit = this.visit
      const user = this.game.mulle.user
      switch (kind) {
        case 'give': return this.frame
        case 'cue': return this.frame
        case 'marker': return this.frameOf(visit.marker)
        case 'trip':
          if (visit.trip) visit.trip()
          return this.frame + 1
        case 'bag':
          if (user.isInInventory('DoctorBag')) {
            user.deleteFromInventory('DoctorBag')
            return this.frameOf(op[1])
          }
          return this.frame + 1
      }
    }

    onLeave () {
      // The leave frame of every destination movie holds this still
      this.setTransition('33b024v0')
      this.game.mulle.saveData()
      this.game.mulle.goto('world')
    }
  }
  return DestinationScene
}
