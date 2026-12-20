/**
 * MulleSprite object
 * @module objects/sprite
 */
'use strict'

import Phaser from 'phaser'
import directorAnimation from '../util/directorAnimation'

/**
 * Mulle sprite, extension of phaser sprite.
 * Frame pivots come from the Director registration points (engine/atlas.js).
 * @extends Phaser.GameObjects.Sprite
 */
class MulleSprite extends Phaser.GameObjects.Sprite {
  /**
   * Create
   * @param {Phaser.Scene}   scene Scene that owns the sprite
   * @param {number}         x     x coordinate
   * @param {number}         y     y coordinate
   * @param {string}         key   texture atlas key
   * @param {string|number}  frame frame name
   */
  constructor (scene, x, y, key = '__DEFAULT', frame) {
    super(scene, x, y, key, frame)

    this.game = scene.game

    /**
     * Director movie
     * @type {string}
     */
    this.movie = ''
  }

  setFrameId (val) {
    const f = this.game.mulle.findFrameById(val)

    if (f) {
      this.setTexture(f[0], f[1])
      return true
    }
    return false
  }

  /**
   * Set sprite frame by Director member
   * Deprecated, use DirectorHelper.sprite
   * @param {string} dir
   * @param {number} num
   * @deprecated
   */
  setDirectorMember (dir, num) {
    const { director } = this.game.mulle
    let e
    if (!num) {
      // dir is a member number or name from any movie
      e = director.byName.get(dir)
      if (!e) {
        for (const v of director.byFileNum.values()) {
          if (v.frame.dirNum === dir) { e = v; break }
        }
      }
    } else {
      e = director.byFileNum.get(dir + '_' + num) || director.byFileName.get(dir + '_' + num)
    }

    if (e) {
      this.setTexture(e.key, e.name)
      return true
    }

    console.error('set member fail', dir, num)

    return false
  }

  loadDirectorTexture (name) {
    const [key, frame] = this.game.director.getNamedImage(name)
    this.setTexture(key, frame)
  }

  /**
   * Add animation with director members instead of frames
   * @param {string}  name           Animation name
   * @param {array}   members        [movie, member] pairs
   * @param {number}  fps            Frames per second
   * @param {boolean} loop           Repeat forever
   * @param {boolean} killOnComplete Hide when done
   * @return {Phaser.Animations.Animation}
   */
  addAnimation (name, members, fps, loop, killOnComplete = false) {
    const frames = members.map(v => {
      const img = this.game.mulle.getDirectorImage(v[0], v[1])
      return { key: img.key, frame: img.name }
    })

    return this.createAnimation(name, frames, fps, loop, killOnComplete)
  }

  createAnimation (name, frames, fps, loop, killOnComplete = false) {
    return this.anims.create({
      key: name,
      frames,
      // 0 and undefined: single frame or the engine default of the original
      frameRate: fps === 0 ? 1 : (fps || 60),
      repeat: loop ? -1 : 0,
      hideOnComplete: !!killOnComplete
    })
  }

  /**
   * Add animation with director offset frames
   * @param {string} name Animation name
   * @param {int} firstFrame First frame number
   * @param {array} frames Frames relative to first frame
   * @param {boolean} loop Loop the animation
   * @returns {Phaser.Animations.Animation}
   */
  addDirectorAnimation (name, firstFrame, frames, loop = false) {
    const [key, names] = directorAnimation.createAnimation(this.game, this.movie, firstFrame, frames)
    return this.createAnimation(name, names.map(frame => ({ key, frame })), 10, loop)
  }

  /**
   * Play a named animation
   * @param {string} name
   * @param {{fps: number, loop: boolean, kill: boolean, onComplete: function}} opt
   */
  playAnimation (name, { fps, loop, kill, onComplete } = {}) {
    this.play({
      key: name,
      ...(fps && { frameRate: fps }),
      ...(loop !== undefined && { repeat: loop ? -1 : 0 }),
      ...(kill && { hideOnComplete: true })
    })
    if (onComplete) this.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + name, onComplete)
    return this
  }
}

export default MulleSprite
