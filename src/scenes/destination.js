import Phaser from 'phaser'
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
    // The "leaving" still is on screen while the map loads
    this.game.mulle.activeCutscene = '00b008v0'
    // The engine start is not stored in this.sounds: shutdown() must not cut it off.
    const user = this.game.mulle.user
    const start = (user && user.Car && ENGINE_START[user.Car.getProperty('EngineType')]) || '05e004v0'
    this.game.mulle.playAudio(start)
    this.game.mulle.goto('world')
  }

  /** Stop a sprite's animation and show the first frame of it again */
  resetAnimation (sprite) {
    const anim = sprite.anims.currentAnim
    sprite.stop()
    if (anim) sprite.setFrame(anim.frames[0].frame.name)
  }

  /** Run fn after n movie frames (12 fps) */
  wait (n, fn) {
    this.time.delayedCall(n * 1000 / 12, fn, [], this)
  }

  play (name, next) {
    const sound = this.game.mulle.playAudio(name)
    if (sound) this.sounds.push({ sound, off: next ? onSoundEnd(sound, next) : null })
    else if (next) next()
  }

  /** Play a sound without subtitles; it stops when the player leaves */
  sfx (name) {
    const sound = this.game.mulle.playAudio(name, null, false)
    if (sound) this.sounds.push({ sound, off: null })
  }

  /**
   * The #Wait movement of the behaviour anim charts: hold for min..max movie frames, then run one random
   * action, repeat. Skipped while the sprite talks or plays something else than its 'idle' animation.
   * @param {MulleSprite} sprite
   * @param {string} movie Director movie of the action members
   * @param {number[]} hold [min, max] movie frames
   * @param {{members: number[], sounds: ?string[]}[]} actions
   */
  waitLoop (sprite, movie, [min, max], actions) {
    actions.forEach(({ members }, i) => {
      sprite.addAnimation(`wait${i}`, members.map(id => [movie, id]), 12, false)
      sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + `wait${i}`, () => sprite.play('idle'))
    })
    if (!sprite.anims.get('idle')) sprite.createAnimation('idle', [{ key: sprite.texture.key, frame: sprite.frame.name }], 12, false)
    if (!sprite.anims.currentAnim) sprite.play('idle')

    const { rnd } = this.game
    const next = () => this.wait(rnd.between(min, max), () => {
      if (!sprite.active) return
      if (!sprite.isTalking && sprite.anims.currentAnim.key === 'idle') {
        const i = rnd.between(0, actions.length - 1)
        sprite.play(`wait${i}`)
        if (actions[i].sounds) this.sfx(rnd.pick(actions[i].sounds))
      }
      next()
    })
    next()
  }

  /** Mulle standing beside the car now and then scratches his chin or head */
  standingMulle (mulle) {
    const scratch = { members: [272, 273, 274, 275, 276, 275, 276, 275, 274, 273, 272, 271] }
    const head = { members: [277, 278, 279, 280, 281, 281, 281, 282, 281, 282, 281, 280, 279, 278, 277, 271] }
    this.waitLoop(mulle, '00.CXT', [60, 120], [scratch, scratch, head])
  }

  /** Buffa shrugs, and sometimes barks */
  buffaWait (buffa) {
    const shrug = { members: [214, 214, 215, 215, 214, 214, 215, 215, 214, 214, 215, 215, 214, 214, 215, 215] }
    const bark = {
      members: [222, 223, 223, 222, 222, 222, 223, 223, ...Array(15).fill(222)],
      sounds: ['00e017v0', '00e018v0', '00e019v0']
    }
    this.waitLoop(buffa, '00.CXT', [20, 40], [...Array(10).fill(shrug), bark])
  }

  /**
   * Mulle and Buffa in the car of a destination movie: they face the player and blink, and get the
   * 'lookfront' and 'vink' animations of the MuBil chart (member 245 is chart value 1).
   */
  sitMulle (car) {
    const mulle = car.mulleSit
    const frames = members => members.map(id => ['00.CXT', id])
    mulle.anims.remove('idle')
    mulle.addAnimation('idle', frames([262]), 12, false)
    mulle.addAnimation('lookfront', frames([262, ...Array(11).fill(245), 262]), 12, false)
    mulle.addAnimation('vink', frames([246, 246, 247, 247, 248, 249, 250, 251, 252, 248, 247, 247, 246, 246]), 12, false)
    mulle.play('idle')
    this.waitLoop(mulle, '00.CXT', [3, 32], [{ members: [261, ...Array(15).fill(262), 263] }])
    return mulle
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
