'use strict'

import { R } from '../engine/display'
import { onSoundEnd, soundTime } from './audio'

// Boat-game scenes give their sprites depth = Lingo sprite number; the text must stay above all of them
const SUBTITLE_DEPTH = 100000

class MulleSubtitle {
  constructor (game) {
    this.game = game

    this.textLines = []

    this.lastLine = null

    /** Lines and word times per audio member name */
    this.database = {}

    // e.g. Dutch transcripts of the Dutch voice-over
    if (window.MULLE_SUBTITLE_FILE) {
      fetch(window.MULLE_SUBTITLE_FILE)
        .then(r => r.json())
        .then(data => { Object.assign(this.database, data) })
        .catch(e => console.error('Failed to load subtitles', e))
    }
  }

  makeObject () {
    if (this.alive()) this.textObject.destroy()

    // Centred horizontally, bottom edge at y = 460 (the lower edge of the 420..460 subtitle box)
    this.textObject = this.game.mulle.activeScene.add.text(320, 460, '', {
      fontFamily: 'arial',
      fontSize: '20px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
      backgroundColor: 'rgba(0, 0, 0, .6)',
      align: 'center',
      lineSpacing: -4,
      wordWrap: { width: 600 },
      resolution: R
    }).setOrigin(0.5, 1).setDepth(SUBTITLE_DEPTH)
  }

  // A state change destroys the text object together with the world
  alive () {
    return !!(this.textObject && this.textObject.scene)
  }

  showLine (text, actor) {
    if (this.game.mulle.settings && !this.game.mulle.settings.subtitles) return false
    if (!text) {
      console.error('subtitle line with no text')
      return false
    }

    if (!this.alive()) {
      // this.game.mulle.subtitle = new MulleSubtitle( this.game );
      this.makeObject()
    }

    console.debug('[subtitle]', text, actor)

    this.textLines.push({
      text: text,
      time: Date.now(),
      actor: actor
    })

    var del = 1000 * Math.log(text.length)


    this.game.mulle.activeScene.time.delayedCall(del, () => {
      this.textLines.splice(0, 1)
      this.refresh()
    })

    // if( this.textLines.length >= 3 ) this.textLines.splice(0, 1);

    this.refresh()

    this.lastLine = Date.now()

    return true
  }

  /**
   * Show one line, replacing whatever is on screen (used for audio-synced subtitles)
   */
  showTimed (text, actor) {
    if (this.game.mulle.settings && !this.game.mulle.settings.subtitles) return false
    if (!text) return false
    if (!this.alive()) this.makeObject()

    this.textLines = [{ text: text, time: Date.now(), actor: actor }]
    this.refresh()
    return true
  }

  clearTimed () {
    this.textLines = []
    if (this.alive()) this.refresh()
  }

  /**
   * Subtitle a voice clip that plays without an actor (letters, hover voices, dialogs)
   * @param {string} id Audio member name
   * @param {Phaser.Sound.BaseSound} sound
   */
  follow (id, sound) {
    const data = this.getData(id.toLowerCase())
    if (!data) return
    const scene = this.game.mulle.activeScene

    if (!data.times) {
      data.lines.forEach((line, i) => {
        if (i === 0) this.showLine(line, data.actor)
        else scene.time.delayedCall(900 * Math.log(data.lines[i - 1].length + 1), () => this.showLine(line, data.actor))
      })
      return
    }

    let shown = -1
    const loop = scene.time.addEvent({ delay: 1000 / 30, loop: true, callback: () => {
      const t = soundTime(sound)
      let index = -1
      for (let i = data.times.length - 1; i >= 0; i--) {
        if (t >= data.times[i][0] - 80 && t <= data.times[i][1] + 250) { index = i; break }
      }
      if (index === shown) return
      shown = index
      if (index === -1) this.clearTimed()
      else this.showTimed(data.lines[index], data.actor)
    } })
    onSoundEnd(sound, () => {
      loop.remove(false)
      this.clearTimed()
    })
  }

  getData (file) {
    return this.database[file] || false
  }

  refresh () {
    let text = ''

    for (let i in this.textLines) {
      let line = this.textLines[i].text

      // {word} marks a highlighted word; the text object has one colour, so only the braces go
      line = line.replace(/\{([A-Za-z0-9\s]+)\}/g, (match, group) => group)

      text += line

      text += '\n'
    }

    text = text.trim('\n')

    this.textObject.text = text

    this.textObject.setVisible(text !== '')
  }
}

export default MulleSubtitle
