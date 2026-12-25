'use strict'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import { R } from '../../engine/display'
import { readJson } from 'util/savestore'

const SCORE_KEY = 'mulle_CustomRacingDB'
const FPS = 12

function format (tenths, name = '') {
  return Math.floor(tenths / 10) + ':' + (tenths % 10) + '0 ' + name.slice(0, 6)
}

export default {
  onCreate () {
    this.mustEnterFrom = this.opt.EnterDir || 1
    this.scores = readJson(SCORE_KEY) || [[186, 'SIEN'], [232, 'STAF']]
    const pos = this.opt.Board
    const board = new MulleSprite(this.scene, pos.x, pos.y)
    board.setDirectorMember('CDDATA.CXT', this.def.FrameList.Board[0])
    // The rows sit 8 px inside the board's top left corner
    const left = board.x - board.displayOriginX + 8
    const top = board.y - board.displayOriginY + 8
    const style = { font: '20px Arial', color: '#00ff00', resolution: R }
    this.rows = [0, 1].map(i => new Phaser.GameObjects.Text(this.scene, left, top + 30 * i, '', style))
    this.extras.push(board, ...this.rows)
    this.showScores()
  },

  showScores () {
    this.rows.forEach((row, i) => { row.setText(format(this.scores[i][0], this.scores[i][1])) })
  },

  onStep () {
    if (this.racing) {
      this.ticks++
      this.rows[0].setText(format(Math.floor(10 * this.ticks / FPS)))
    } else if (this.delay) {
      this.delay--
      if (!this.delay) this.showScores()
      else this.rows[0].setText(this.delay % 6 ? this.result : '')
    }
  },

  onStartSide (car) {
    const diff = Math.abs(this.mustEnterFrom - this.directionTo(car.showPosition(), this))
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
      this.rows[1].setText('')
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
    }
  },

  onExitInner (car) {
    if (this.racing) this.passes += Number(this.fromStart) - Number(this.onStartSide(car))
  }
}
