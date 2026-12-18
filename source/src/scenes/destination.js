import MulleState from './base'
import MulleSprite from '../objects/sprite'
import { addJunkPart } from '../struct/junkpiles'

class DestinationState extends MulleState {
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
    this.game.state.start('world')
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
    return this.member('CDDATA.CXT', this.game.mulle.getPart(id).junkView, x, y)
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
