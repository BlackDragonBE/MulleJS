import MulleScene from './base'
import MulleSprite from '../objects/sprite'
import { onSoundEnd } from '../objects/audio'
import { addJunkPart } from '../struct/junkpiles'

export const ENGINE_START = [null, '05e074v0', '05e067v0', '05e025v0', '05e004v0', '05e011v0', '05e053v0', '05e018v0', '05e060v0', '05e032v0']

class DestinationState extends MulleScene {
  create () {
    super.create()
    this.sounds = []
    this.exited = false
  }

  allowSkip () {
    this.input.once('pointerup', this.exit, this)
  }

  exit () {
    if (this.exited) return
    this.exited = true
    // The engine start is not stored in this.sounds: shutdown() must not cut it off.
    const user = this.game.mulle.user
    const start = (user && user.Car && ENGINE_START[user.Car.getProperty('EngineType')]) || '05e004v0'
    this.game.mulle.playAudio(start)
    this.game.mulle.goto('world')
  }

  /** Run fn after n movie frames (12 fps) */
  /** Stop a sprite's animation and show the first frame of it again */
  resetAnimation (sprite) {
    const anim = sprite.anims.currentAnim
    sprite.stop()
    if (anim) sprite.setFrame(anim.frames[0].frame.name)
  }

  wait (n, fn) {
    this.time.delayedCall(n * 1000 / 12, fn, [], this)
  }

  play (name, next) {
    const sound = this.game.mulle.playAudio(name)
    if (sound) this.sounds.push({ sound, off: next ? onSoundEnd(sound, next) : null })
    else if (next) next()
  }

  member (movie, id, x, y) {
    const sprite = new MulleSprite(this, x, y)
    sprite.setDirectorMember(movie, id)
    this.add.existing(sprite)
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
    this.input.off('pointerup', this.exit, this)
    // Leaving by click also ends actors that are still in a sentence; their end callbacks
    // must not run after the next scene has started.
    for (const key in this.game.mulle.actors) {
      const actor = this.game.mulle.actors[key]
      if (actor && typeof actor.resetTalk === 'function') actor.resetTalk()
    }
    // Clicking Leave skips the movie immediately: the end callbacks must not run on the world map.
    for (const { sound, off } of this.sounds) {
      if (off) off()
      sound.stop()
    }
  }
}

export default DestinationState
