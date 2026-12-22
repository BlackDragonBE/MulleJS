import Phaser from 'phaser'

/**
 * Audio collection over one audio sprite (a pack's `<name>-audio` file).
 * One sound per marker: different lines can play at once, the same line restarts.
 */
class MulleAudio {
  constructor (game, key) {
    this.game = game
    this.key = key
    this.spritemap = game.cache.json.get(key).spritemap
    this.sounds = {}
  }

  /**
   * @param {string} id Marker name
   * @param {boolean} [loop] Repeat until stopped. Without it the loop flag of the cast member (marker) applies.
   * @return {Phaser.Sound.WebAudioSound}
   */
  play (id, loop) {
    const s = this.sounds[id] || (this.sounds[id] = this.game.sound.addAudioSprite(this.key))
    const marker = this.spritemap[id]
    s.extraData = marker.data
    // Always pass a value: Phaser writes an explicit one into the marker config, where it would stick
    s.play(id, { loop: loop ?? Boolean(marker.loop) })
    return s
  }

  stop (id) {
    if (this.sounds[id]) this.sounds[id].stop()
  }

  playId (id) {
    for (const i in this.spritemap) {
      if (this.spritemap[i].id && id === this.spritemap[i].id) {
        return this.play(i)
      }
    }
  }
}

/** Call fn(sound) once when the sound completes or is stopped. Returns a function that removes the listeners. */
export function onSoundEnd (sound, fn) {
  const done = () => {
    sound.off(Phaser.Sound.Events.COMPLETE, done)
    sound.off(Phaser.Sound.Events.STOP, done)
    fn(sound)
  }
  sound.once(Phaser.Sound.Events.COMPLETE, done)
  sound.once(Phaser.Sound.Events.STOP, done)
  return () => {
    sound.off(Phaser.Sound.Events.COMPLETE, done)
    sound.off(Phaser.Sound.Events.STOP, done)
  }
}

/** Remove every end listener added by onSoundEnd. */
export function clearSoundEnd (sound) {
  sound.removeAllListeners(Phaser.Sound.Events.COMPLETE)
  sound.removeAllListeners(Phaser.Sound.Events.STOP)
}

/** Play position in milliseconds. */
export function soundTime (sound) {
  return sound.seek * 1000
}

export default MulleAudio
