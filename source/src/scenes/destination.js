import MulleScene from './base'
import MulleSprite from '../objects/sprite'
import { addJunkPart } from '../struct/junkpiles'

export const ENGINE_START = [null, '05e074v0', '05e067v0', '05e025v0', '05e004v0', '05e011v0', '05e053v0', '05e018v0', '05e060v0', '05e032v0']

class DestinationState extends MulleScene {
  create () {
    super.create()
    this.sounds = []
    this.exited = false
  }

  allowSkip () {
    this.game.input.onUp.addOnce(this.exit, this)
  }

  exit () {
    if (this.exited) return
    this.exited = true
    // The engine start is not stored in this.sounds: shutdown() must not cut it off.
    const user = this.game.mulle.user
    const start = (user && user.Car && ENGINE_START[user.Car.getProperty('EngineType')]) || '05e004v0'
    this.game.mulle.playAudio(start)
    this.game.state.start('world')
  }

  /** Run fn after n movie frames (12 fps) */
  wait (n, fn) {
    this.game.time.events.add(n * 1000 / 12, fn, this)
  }

  play (name, next) {
    const sound = this.game.mulle.playAudio(name, next)
    if (sound) this.sounds.push({ sound, next })
    else if (next) next()
  }

  member (movie, id, x, y) {
    const sprite = new MulleSprite(this.game, x, y)
    sprite.setDirectorMember(movie, id)
    this.game.add.existing(sprite)
    return sprite
  }

  showPart (id, x, y) {
    const view = this.game.mulle.getPart(id).junkView
    const img = this.game.mulle.getDirectorImage('CDDATA.CXT', view)
    const half = img && img.frame ? Math.floor(img.frame.height / 2) : 0
    return this.member('CDDATA.CXT', view, x, y - half)
  }

  givePart (id) {
    const user = this.game.mulle.user
    if (!id || user.hasPart(id)) return false
    return addJunkPart(this.game, 'yard', id)
  }

  shutdown () {
    this.exited = true
    this.game.input.onUp.remove(this.exit, this)
    // Leaving by click also ends actors that are still in a sentence; their end callbacks
    // must not run after the next scene has started.
    for (const key in this.game.mulle.actors) {
      const actor = this.game.mulle.actors[key]
      if (actor && typeof actor.resetTalk === 'function') actor.resetTalk()
    }
    for (const { sound, next } of this.sounds) {
      if (next) sound.onStop.remove(next)
      sound.stop()
    }
    // Clicking Leave skips the movie immediately. Timers and tweens owned by the movie must not
    // run later on the world map and restart or replay the scene.
    this.game.time.events.removeAll()
    this.game.tweens.removeAll()
  }
}

export default DestinationState
