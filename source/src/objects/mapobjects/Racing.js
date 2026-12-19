'use strict'

import MulleSprite from 'objects/sprite'

const SCORE_KEY = 'mulle_CustomRacingDB'
const FPS = 12

function format (tenths, name = '') {
  return Math.floor(tenths / 10) + ':' + (tenths % 10) + '0 ' + name.slice(0, 6)
}

export default {
  onCreate () {
    this.mustEnterFrom = this.opt.EnterDir || 1
    this.scores = JSON.parse(window.localStorage.getItem(SCORE_KEY)) || [[186, 'SIEN'], [232, 'STAF']]
    const pos = this.opt.Board
    const board = new MulleSprite(this.game, pos.x - this.x, pos.y - this.y)
    board.setDirectorMember('CDDATA.CXT', this.def.FrameList.Board[0])
    this.addChild(board)
    const style = { font: '20px Arial', fill: '#00ff00' }
    this.rows = [0, 1].map(i => board.addChild(new Phaser.Text(this.game, 8, 8 + 30 * i, '', style)))
    this.showScores()
    this.socket = this.game.mulle.net.socket
    if (this.socket) {
      this.networkListener = event => {
        const race = JSON.parse(event.data).race
        if (!race || this.racing || this.delay) return
        this.rows.forEach((row, i) => {
          if (race[i]) row.text = format(Math.floor(race[i].time * 10), race[i].name)
        })
      }
      this.socket.addEventListener('message', this.networkListener)
    }
  },

  onDestroy () {
    if (this.socket) this.socket.removeEventListener('message', this.networkListener)
  },

  showScores () {
    this.rows.forEach((row, i) => { row.text = format(this.scores[i][0], this.scores[i][1]) })
  },

  onStep () {
    if (this.racing) {
      this.ticks++
      this.rows[0].text = format(Math.floor(10 * this.ticks / FPS))
    } else if (this.delay) {
      this.delay--
      if (!this.delay) this.showScores()
      else this.rows[0].text = this.delay % 6 ? this.result : ''
    }
  },

  onStartSide (car) {
    const diff = Math.abs(this.mustEnterFrom - this.directionTo(car.showPosition(), this.position))
    return Math.min(diff, 16 - diff) <= 3
  },

  onEnterInner (car) {
    this.fromStart = this.onStartSide(car)
    if (!this.fromStart) return
    const mulle = this.game.mulle
    if (!this.racing) {
      mulle.playAudio(this.def.Sounds[0])
      this.ticks = 0
      this.passes = 0
      this.racing = true
      this.rows[1].text = ''
    } else if (this.passes === 1) {
      this.racing = false
      this.delay = 24
      mulle.playAudio(this.def.Sounds[1])
      const time = Math.floor(10 * this.ticks / FPS)
      const name = mulle.user.UserId.toUpperCase().slice(0, 6)
      this.result = format(time, name)
      const changed = mulle.user.Car.addCache('#racing', time)
      if (!mulle.user.addCompletedMission(this.def.SetWhenDone.Missions[0]) && changed) mulle.user.save()
      if (time < 150) mulle.awardMedal(this.def.SetWhenDone.Medals[0])
      if (time <= this.scores[1][0]) {
        this.scores[1] = [time, name]
        this.scores.sort((a, b) => a[0] - b[0])
        window.localStorage.setItem(SCORE_KEY, JSON.stringify(this.scores))
      }
      mulle.net.send({ race: this.ticks / FPS })
    }
  },

  onExitInner (car) {
    if (this.racing) this.passes += Number(this.fromStart) - Number(this.onStartSide(car))
  }
}
