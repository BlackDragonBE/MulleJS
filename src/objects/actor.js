/**
 * MulleActor object
 * @module objects/actor
 */
'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import { onSoundEnd, soundTime } from 'objects/audio'

/**
 * Mulle actor, extension of mulle sprite + phaser sprite
 * @extends MulleSprite
 */
class MulleActor extends MulleSprite {
  /**
   * Create
   * @param  {Phaser.Scene} scene Scene that owns the actor
   * @param  {number}      x     x coordinate
   * @param  {number}      y     y coordinate
   * @param  {string}      name  Hardcoded actor name
   * @param  {boolean}     ignore Ignore invalid actor name
   * @return {void}
   */
  constructor (scene, x, y, name, ignore=false) {
    super(scene, x, y)

    this.actorName = name

    var b = '00.CXT'

    if (this.actorName === 'mulleDefault') {
      this.setDirectorMember(b, 271)

      this.addAnimation('idle', [ [b, 271] ], 10, true, false)

      // VerkstadAnimChart / MulleAnimChart: #Scratch and #ScratchHead at the movie rate
      const frames = members => members.map(n => [b, n])
      this.addAnimation('scratch', frames([272, 273, 274, 275, 276, 275, 276, 275, 274, 273, 272, 271]), 12, false)
      this.addAnimation('scratchHeadUp', frames([277, 278, 279, 280, 281]), 12, false)
      this.addAnimation('scratchHeadDown', frames([282, 281, 282, 281, 280, 279, 278, 277, 271]), 12, false)

      const scratch = ['scratch']
      this.idleMoves = { hold: [60, 120], moves: [scratch, scratch, ['scratchHeadUp', [1, 5], 'scratchHeadDown']] }

      this.addAnimation('lookPlayer', [ [b, 287], [b, 288] ], 10, true, false)

      this.addAnimation('talkPlayer', [ [b, 289], [b, 290], [b, 291], [b, 292], [b, 293], [b, 294], [b, 295] ], 10, true, false)

      this.addAnimation('talkRegular', [ [b, 296], [b, 297], [b, 298], [b, 299], [b, 300], [b, 301], [b, 302] ], 10, true, false)

      // this.addAnimation('turnLeft', [ [b, 283] ], 10, true, false);
      this.addAnimation('lookLeft', [ [b, 283] ], 10, true, false)

      // this.addAnimation('turnRight', [ [b, 286],  [b, 287], ], 10, true, false);

      this.addAnimation('turnBack', [ [b, 285] ], 10, true, false)
    } else if (this.actorName === 'mulleSit') {
      this.setDirectorMember(b, 245)

      this.addAnimation('idle', [ [b, 245] ], 0, true, false)

      // MulleCarAnimChart (04.DXR): #WaveFromCar and #buffa
      const frames = members => members.map(n => [b, n])
      this.addAnimation('waveBack', frames([252, 251, 250, 249, 248, 247, 246, 245]), 12, false)
      this.addAnimation('waveAgain', frames([247, 248, 249, 250, 251, 252, 245]), 12, false)
      this.addAnimation('buffa', frames([261, 262, 263, 262, 245]), 12, false)

      const buffa = ['buffa']
      this.idleMoves = { hold: [30, 50], moves: [['waveBack', [30, 50], 'waveAgain', [30, 80]], buffa, buffa] }

      this.addAnimation('lookPlayer', [ [b, 253] ], 0, true, false)

      this.addAnimation('talkPlayer', [ [b, 253], [b, 254], [b, 255], [b, 256], [b, 257], [b, 258], [b, 259], [b, 260] ], 10, true, false)
    } else if (this.actorName === 'mulleMenuHead') {
      var ten = '10.DXR'

      this.setDirectorMember(ten, 126)

      this.addAnimation('idle', [ [ten, 126] ], 0, true, false)

      this.addAnimation('point', [
        [ten, 136],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 137],
        [ten, 136],
        [ten, 126]
      ], 10, false, false)
    } else if (this.actorName === 'mulleMenuMouth') {
      b = '10.DXR'

      this.setDirectorMember(b, 115)

      this.addAnimation('idle', [ [b, 115] ], 5, true, false)

      this.addAnimation('blink', [ [b, 123] ], 5, true, false)

      this.addAnimation('lookPlayer', [ [b, 115] ], 5, true, false)

      this.addAnimation('talkPlayer', [ [b, 115], [b, 116], [b, 117], [b, 118], [b, 119], [b, 120], [b, 121], [b, 122] ], 10, true, false)
    } else if (this.actorName === 'figge') {
      b = '92.DXR'

      this.setDirectorMember(b, 17)
      this.addAnimation('idle', [ [b, 17] ])
      this.silenceAnimation = 'idle'
      this.addAnimation('talkPlayer', [ [b, 17], [b, 18], [b, 19], [b, 20], [b, 21], [b, 22], [b, 23], [b, 24], [b, 25] ], 10, true, false)
    } else if (this.actorName === 'salkaRight') {
      b = '85.DXR'

      this.setDirectorMember(b, 26)
      this.addAnimation('idle', [ [b, 26], [b, 27], [b, 28], [b, 29], [b, 30], [b, 29], [b, 28], [b, 27] ], 15, true, false)
    } else if (this.actorName === 'salkaLeft') {
      b = '92.DXR'

      this.setDirectorMember(b, 40)
      this.addAnimation('idle', [ [b, 40], [b, 41], [b, 42], [b, 43], [b, 44], [b, 43], [b, 42], [b, 41] ], 15, true, false)
    } else if (this.actorName === 'buffa') {
      this.setDirectorMember(b, 214)
      this.addAnimation('idle', [ [b, 214] ], 10, true, false)
      this.addAnimation('scratch1', [ [b, 214], [b, 215] ], 10, true, false)
      this.addAnimation('bark', [ [b, 222], [b, 223] ], 10, true, false)
    } else if (this.actorName === 'judge') {
      b = '94.DXR'

      this.setDirectorMember(b, 31)

      this.addAnimation('idle', [ [b, 31] ], 10, true)

      this.addAnimation('talk', [ [b, 43], [b, 44], [b, 45], [b, 46], [b, 47] ], 10, true)

      this.addAnimation('raiseScore', [ [b, 31], [b, 32], [b, 33], [b, 34], [b, 35], [b, 36], [b, 37] ], 12, false)
      this.on(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + 'raiseScore', () => {
        console.log('raise hook')
        this.silenceAnimation = 'idleScore'
        this.talkAnimation = 'talkScore'
        this.play('idleScore')
        this.displayScore()
      })

      this.addAnimation('idleScore', [ [b, 37] ], 10, false)

      this.addAnimation('talkScore', [ [b, 37], [b, 38], [b, 39], /* [b, 40], */ [b, 41], [b, 42] ], 10, true)

      this.addAnimation('lowerScore', [ [b, 37], [b, 36], [b, 35], [b, 34], [b, 33], [b, 32], [b, 31] ], 12, false)
      this.on(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + 'lowerScore', () => {
        console.log('lower hook')
        this.silenceAnimation = 'idle'
        this.talkAnimation = 'talk'
        this.play('idle')
      })
    } else if (this.actorName === 'figgeDoor') {
      b = '03.DXR'

      this.setDirectorMember(b, 81)

      this.addAnimation('enter', [ [b, 81], [b, 82], [b, 83], [b, 84], [b, 85] ], 10, false)
      this.on(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + 'enter', () => {
        this.play('entered')
      })

      this.addAnimation('entered', [ [b, 86] ], 10, true)

      this.addAnimation('exit', [ [b, 85], [b, 84], [b, 83], [b, 82], [b, 81] ], 10, false)

      this.addAnimation('talk', [ [b, 86], [b, 87], [b, 88], [b, 89], [b, 90], [b, 91], [b, 92], [b, 93] ], 10, true)

      this.talkAnimation = 'talk'
      this.silenceAnimation = 'entered'
    } else if (this.actorName === 'stureSad') {
      b = '88.DXR'

      this.setDirectorMember(b, 41)

      this.addAnimation('idle', [ [b, 41] ], 10, false)

      this.addAnimation('talk', [ [b, 42], [b, 43], [b, 44], [b, 44], [b, 45]], 10, true)
    } else if (this.actorName === 'stureHappy') {
      b = '88.DXR'

      this.setDirectorMember(b, 33)

      this.addAnimation('idle', [ [b, 33] ], 10, false)

      this.addAnimation('talk', [ [b, 34], [b, 35], [b, 36], [b, 36], [b, 37] ], 8, true)
    } else if (this.actorName === 'garson') {
      b = '87.DXR'

      this.setDirectorMember(b, 15)

      this.addAnimation('idle', [ [b, 15] ], 10, false)

      this.addAnimation('talk', [ [b, 16], [b, 17], [b, 18] ], 8, true)
    } else if (this.actorName === 'miaBody') {
      b = '86.DXR'

      this.setDirectorMember(b, 55)

      this.addAnimation('idle', [ [b, 55] ], 10, false)

      this.addAnimation('catchIntro', [ [b, 55], [b, 56], [b, 57], [b, 58] ], 10, false)

      this.addAnimation('catchEnd', [ [b, 47], [b, 48], [b, 49], [b, 50] ], 10, false)
    } else if (this.actorName === 'miaHead') {
      b = '86.DXR'

      this.setDirectorMember(b, 62)

      this.addAnimation('idle', [ [b, 62] ], 10, false)
      this.addAnimation('talk', [ [b, 63], [b, 64], [b, 65], [b, 66], [b, 67] ], 10, true)

      this.addAnimation('idleCat', [ [b, 69] ], 10, false)
      this.addAnimation('talkCat', [ [b, 69], [b, 70], [b, 71], [b, 72], [b, 73], [b, 74] ], 10, true)
    } else if (this.actorName === 'cat') {
      b = '86.DXR'

      this.setDirectorMember(b, 30)

      this.addAnimation('idle', [ [b, 30] ], 10, false)

      var f = []
      for (var i = 0; i < 12; i++) f.push([b, 31 + i])
      this.addAnimation('jump1', f, 10, false)

      var f = []
      for (var i = 0; i < 4; i++) f.push([b, 43 + i])
      this.addAnimation('jump2', f, 10, false)
    } else if(!ignore) {
      console.error('invalid actor', this.actorName)
    }

    this.isTalking = false

    this.sentenceNum = 0

    /**
     * Scenes whose behaviour picks the talk chart per line set this: id => true for the normal talk
     * @type {function(string): boolean}
     */
    this.useRegularTalk = null
    this.regularLine = false

    this.idleTimer = null
  }

  /**
   * Play the moves of the #Wait action of the anim chart while the actor does not talk
   */
  startIdle () {
    const { hold, moves } = this.idleMoves
    const rnd = this.game.rnd
    let steps = []
    let wait = 0

    this.idleTimer = this.scene.time.addEvent({ delay: 1000 / 12, loop: true, callback: () => {
      if (this.talkAudio) {
        steps = []
        wait = 0
        return
      }
      // a move is still playing
      if (this.anims.isPlaying && this.anims.getName() !== 'idle') return
      if (wait > 0) {
        wait--
        return
      }
      if (!steps.length) steps = [hold, ...rnd.pick(moves)]
      const step = steps.shift()
      if (Array.isArray(step)) wait = rnd.integerInRange(step[0], step[1])
      else this.play(step)
    } })
  }

  /** Talk animation of the current line */
  playTalk () {
    this.play(this.regularLine ? 'talkRegular' : this.talkAnimation || 'talkPlayer')
  }

  /**
   * Make actor talk
   * @param  {string}   id    Sound name/ID
   * @param  {function} onEnd End callback
   * @param {function} onCue
   * @return {void}
   */
  talk (id, onEnd = null, onCue = null) {
    // console.log('talk', id, onEnd);

    this.isTalking = true

    if (this.talkAudio) {
      console.warn('talk while already talking')
      this.resetTalk()
    }

    console.debug('[talk]', this.actorName, id)

    this.regularLine = !this.talkAnimation && !!this.useRegularTalk && this.useRegularTalk(id)

    if (onCue) {
      this.on('cue', onCue)
    } else {
      this.on('cue', (v) => {
        if (v[1].toLowerCase() === 'silence') this.play(this.regularLine ? 'idle' : this.silenceAnimation || 'lookPlayer')
        if (v[1].toLowerCase() === 'talk') this.playTalk()
      })
    }

    this.talkAudio = this.game.mulle.playAudio(id, null, false)

    if (!this.talkAudio) {
      console.error('invalid talk audio', this, id)
      this.talkAudio = null
      return false
    }

    var subData = this.game.mulle.subtitle.getData(id)

    // Timed subtitles ([startMs, endMs] per line) follow the audio position
    this.timedSub = subData && subData.times ? subData : null
    this.timedSubIndex = -1

    if (this.timedSub) {
      // shown by updateTimedSub() from the talk loop
    } else if (subData) {
      var cueAmount = 1

      var lines = subData.lines

      // var lines = this.game.mulle.subtitle.database[ this.game.mulle.user.language ][ id ];

      var lineAmount = lines.length

      if (this.talkAudio.extraData && this.talkAudio.extraData.cue) {
        var onlyTalk = this.talkAudio.extraData.cue.find(function (v) { return v[1].toLowerCase() === 'talk' })

        cueAmount = onlyTalk ? onlyTalk.length : 1
      }

      console.debug('[talk-sub]', 'sentences', cueAmount)

      if (cueAmount === 1) {
        if (lineAmount > 1) {
          console.debug('[talk-sub]', this.actorName, 'only one cue, but multiple lines')

          /*
            // add all at once
            for (var t of lines) {
              this.game.mulle.subtitle.showLine(t);
            }
          */

          for (var i in lines) {
            if (i === 0) {
              this.game.mulle.subtitle.showLine(lines[ i ], subData.actor)
            } else {
              var del = 900 * Math.log(lines[i].length)

              this.scene.time.delayedCall(del, () => {
                this.game.mulle.subtitle.showLine(lines[ i ], subData.actor)
              })
            }
          }
        } else {
          console.debug('[talk-sub]', this.actorName, 'only one sentence')

          this.game.mulle.subtitle.showLine(lines[ 0 ], subData.actor)
        }
      } else {
        console.debug('[talk-sub]', this.actorName, this.talkAudio.extraData.cue)

        this.on('cue', (v) => {
          if (v[1].toLowerCase() === 'talk') {
            this.game.mulle.subtitle.showLine(lines[ this.sentenceNum ], subData.actor)
            this.sentenceNum++
          }
        })
      }

      // this.game.mulle.subtitle.text = this.game.mulle.subtitles[id][0];
    } else {
      console.warn('no subtitle', id)
    }

    // if(!this.talkAudio.cuePoints) return;

    this.cuesCompleted = {}

    this.onAudioPlay()

    this.offEnd = []
    if (onEnd) this.offEnd.push(onSoundEnd(this.talkAudio, onEnd))
    this.offEnd.push(onSoundEnd(this.talkAudio, () => this.onAudioStop()))

    // console.log( 'talk audio', this.talkAudio );
  }

  /**
   * Internal audio play hook
   * @return {void}
   */
  onAudioPlay () {
    // console.log('audio play');

    this.playTalk()

    this.talkLoop = this.scene.time.addEvent({ delay: 1000 / 30, loop: true, callback: () => {
      // console.log('talk loop', this.talkAudio.currentTime);

      this.updateTimedSub()

      if (!this.talkAudio.extraData || !this.talkAudio.extraData.cue) {
        console.warn('no cue points', this.talkAudio)
        return
      }

      this.talkAudio.extraData.cue.forEach((v, k) => {
        if (!this.cuesCompleted[k] && soundTime(this.talkAudio) >= v[0]) {
          this.emit('cue', v)

          this.cuesCompleted[k] = true
        }
      })
    } })
  }

  /**
   * Internal audio stop hook
   * @return {void}
   */
  onAudioStop () {
    // console.log('audio stop');
    if (this.anims.get('idle'))
      this.play('idle')
    else if(!this.silenceAnimation)
      console.warn('No silence animation for actor', this.actorName)
    else {
      console.debug('Audio stop, start silenceAnimation', this.silenceAnimation)
      this.play(this.silenceAnimation)
    }

    this.resetTalk()

    this.isTalking = false
  }

  /**
   * Show the subtitle line that matches the current audio position
   * @return {void}
   */
  updateTimedSub () {
    if (!this.timedSub || !this.talkAudio) return

    const t = soundTime(this.talkAudio)
    const times = this.timedSub.times
    let index = -1

    // latest line whose window (a little early, a little late) contains t
    for (let i = times.length - 1; i >= 0; i--) {
      if (t >= times[i][0] - 80 && t <= times[i][1] + 250) {
        index = i
        break
      }
    }

    if (index === this.timedSubIndex) return
    this.timedSubIndex = index

    if (index === -1) {
      this.game.mulle.subtitle.clearTimed()
    } else {
      this.game.mulle.subtitle.showTimed(this.timedSub.lines[index], this.timedSub.actor)
    }
  }

  /**
   * Stop talking, remove audio, and reset animation
   * @return {void}
   */
  resetTalk () {
    // console.log('reset talk');

    this.sentenceNum = 0

    if (this.timedSub) {
      this.game.mulle.subtitle.clearTimed()
      this.timedSub = null
    }

    if (this.talkAudio) {
      this.offEnd.forEach(off => off())
      this.offEnd = []

      this.talkAudio.stop()
      this.talkAudio = null

      // console.log('removed events');
    }

    if (this.talkLoop) {
      this.talkLoop.remove(false)
      this.talkLoop = null
    }

    this.removeAllListeners('cue')
  }

  destroy (fromScene) {
    this.resetTalk()
    if (this.idleTimer) this.idleTimer.remove(false)
    this.idleTimer = null

    super.destroy(fromScene)
  }
}

export default MulleActor
