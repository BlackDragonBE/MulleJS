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

    var s = '- '

    this.database = {
      swedish: {},
      english: {},
      dutch: {}
    }

    // Optional extra subtitle file (e.g. Dutch transcripts of the Dutch voice-over)
    if (window.MULLE_SUBTITLE_FILE && window.MULLE_LANGUAGE) {
      fetch(window.MULLE_SUBTITLE_FILE)
        .then(r => r.json())
        .then(data => { Object.assign(this.database[window.MULLE_LANGUAGE], data) })
        .catch(e => console.error('Failed to load subtitles', e))
    }

    this.setLines('20d124v0', 'swedish', [
      s + 'Bra hjul, på riktiga fälgar.'
    ], 'mulle')

    this.setLines('03d012v0', 'swedish', [
      s + 'Inga hjul, inge kul, inge snurr och inge rull.'
    ], 'mulle')

    this.setLines('03d013v0', 'swedish', [
      s + 'Det verkar som om liksom själva motorn fattas.'
    ], 'mulle')

    this.setLines('03d014v0', 'swedish', [
      s + 'Batteriet som ska ge ström, var är det?'
    ], 'mulle')

    this.setLines('03d015v0', 'swedish', [
      s + 'Soppa saknas!',
      s + 'Tanken är inte bara tom,',
      s + 'den finns ju inte ens!'
    ], 'mulle')

    this.setLines('03d016v0', 'swedish', [
      s + 'Hördu, här fattas ju växellådan!',
      s + 'Det är ju den som ser till att motorn kan driva hjulen.'
    ], 'mulle')

    this.setLines('03d017v0', 'swedish', [
      s + 'Ratten kallas femte hjulet.',
      s + 'Med den styr man i sol som mulet.'
    ], 'mulle')

    this.setLines('03d018v0', 'swedish', [
      s + 'Stopp, stopp stopp! Hur ska du bromsa?'
    ], 'mulle')

    this.setLines('20d124v0', 'english', [
      s + 'Good wheels, on real rims.'
    ], 'mulle')

    this.setLines('03d012v0', 'english', [
      s + 'No wheels, no fun, no spin, no roll.'
    ], 'mulle')

    this.setLines('03d013v0', 'english', [
      s + 'It seems as if the engine itself is missing.'
    ], 'mulle')

    this.setLines('03d014v0', 'english', [
      s + "The battery that's gonna supply power, where's that?"
    ], 'mulle')

    this.setLines('03d015v0', 'english', [
      s + 'No juice!',
      s + "The tank isn't just empty,",
      s + "it doesn't exist!"
    ], 'mulle')

    this.setLines('03d016v0', 'english', [
      s + 'Hey! The transmission is missing!',
      s + "It's the one making it possible for the engine to spin the wheels."
    ], 'mulle')

    this.setLines('03d017v0', 'english', [
      s + 'The steering wheel',
      s + 'is called the fifth wheel.',
      s + "With it, you steer whether it's sunny or cloudy."
    ], 'mulle')

    this.setLines('03d018v0', 'english', [
      s + 'Stop, stop stop! How are you going to brake?'
    ], 'mulle')

    this.actorColors = {
      'mulle': '#CDE7CF'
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

    var k = this.textLines.push({
      text: text,
      time: Date.now(),
      actor: actor
    })

    var del = 1000 * Math.log(text.length)

    // console.log('delay', text, text.length, del);

    this.game.mulle.activeScene.time.delayedCall(del, () => {
      console.log('remove line', k)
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

  getData (file, language) {
    if (!language) language = (this.game.mulle.user && this.game.mulle.user.language) || this.game.mulle.defaultLanguage

    if (!this.database[ language ] || !this.database[ language ][ file ]) return false

    return this.database[ language ][ file ]
  }

  setLines (file, language, lines, actor) {
    if (!this.database[ language ]) return false

    console.debug('[sub-add]', file, language, lines, actor)

    this.database[ language ][ file ] = {
      lines: lines,
      actor: actor
    }

    return true
  }

  refresh () {
    let text = ''

    for (let i in this.textLines) {
      let line = this.textLines[i].text

      /*
      if (this.textLines[i].actor && this.actorColors[ this.textLines[i].actor ]) {
        this.textObject.addColor(this.actorColors[ this.textLines[i].actor ], text.length)
      } else {
        this.textObject.addColor('#ffffff', text.length)
      }
      */

      /*
      var hReg = /\{([A-Za-z0-9]+)\}/g

      var hlMatch
      while((hlMatch = hReg.exec(this.textLines[i].text)) !== null) {

        console.log('hlMatch', hlMatch)

        this.textObject.addColor('#88B14E', text.length + hlMatch.index)

        this.textObject.addColor('#FFFFFF', text.length + hlMatch.index + hlMatch[0].length)

      }
      */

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
