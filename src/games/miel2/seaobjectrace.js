// ObjectRacingScript (CDDATA.CXT). The race clock counts frames; scores are in tenths.
import { calcDirection } from './motion'

const SCORE_KEY = 'miel2_CustomRacingDB'
const FONT = { fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#222222' }
const time = tenths => `${Math.floor(tenths / 10)}:${tenths % 10}0`
const line = ([tenths, name]) => time(tenths) + ' ' + name

export default class SeaObjectRace {
  constructor (scene, object) {
    this.scene = scene
    this.object = object
    const { data, options, channel, loc } = object
    const { Board, Goal } = data.FrameList
    const { x, y } = options.Board
    scene.setMember(channel, Board[0]).setPosition(x, y)
    scene.setMember(channel + 1, Goal[0]).setPosition(loc.x, loc.y)
    this.first = scene.add.text(x - 75, y - 25, '', FONT).setDepth(channel + 2)
    this.second = scene.add.text(x - 75, y + 5, '', FONT).setDepth(channel + 3)
    // Like the Data cast, the scoreboard is shared between players.
    const { mulle } = scene.game
    if (!mulle.racingScores) {
      const saved = !mulle.savingDisabled && window.localStorage.getItem(SCORE_KEY)
      mulle.racingScores = saved ? JSON.parse(saved) : [[186, 'PIA P'], [232, 'STAF S']]
    }
    this.scores = mulle.racingScores
    this.racing = false
    this.delay = 0
    this.showScores()
  }

  destroy () {
    this.first.destroy()
    this.second.destroy()
  }

  showScores () {
    this.first.setText(line(this.scores[0]))
    this.second.setText(line(this.scores[1]))
  }

  fromStartSide () {
    const { loc, options } = this.object
    const { x, y } = this.scene.craft
    const diff = Math.abs((options.EnterDir ?? 1) - calcDirection(x, y, loc.x, loc.y))
    return Math.min(diff, 16 - diff) <= 3
  }

  enter () {
    const { data } = this.object
    const { mulle } = this.scene.game
    const mission = data.SetWhenDone.Missions[0]
    if (!mulle.user.isMissionCompleted(mission)) {
      mulle.user.addCompletedMission(mission)
      mulle.saveData()
    }
    this.enteredFromStart = this.fromStartSide()
    if (!this.enteredFromStart) return
    if (!this.racing) {
      this.scene.play(data.Sounds[0])
      this.crossings = 0
      this.racing = true
      this.frames = 0
      this.second.setText('')
    } else if (this.crossings === 1) {
      this.racing = false
      this.delay = 60
      const tenths = Math.floor(10 * this.frames / this.scene.fps)
      const score = [tenths, mulle.user.userName.slice(0, 6)]
      this.result = line(score)
      if (tenths < 150) this.scene.objects.medal(data.SetWhenDone.Medals[0], data.Sounds[2])
      else this.scene.play(data.Sounds[1])
      if (tenths <= this.scores[1][0]) {
        this.scores[1] = score
        if (tenths < this.scores[0][0]) this.scores.reverse()
        if (!mulle.savingDisabled) window.localStorage.setItem(SCORE_KEY, JSON.stringify(this.scores))
      }
    }
  }

  loop (wasInside) {
    if (wasInside !== this.object.inner) {
      if (!wasInside) this.enter()
      else if (this.racing) {
        // Turning around inside the gate is not a crossing; going backwards undoes one.
        this.crossings += Number(this.enteredFromStart) - Number(this.fromStartSide())
      }
    }
    if (this.racing) {
      this.frames++
      this.first.setText(time(Math.floor(10 * this.frames / this.scene.fps)))
    } else if (this.delay) {
      this.delay--
      if (!this.delay) this.showScores()
      else if (this.delay % 6 === 5) this.first.setText(this.result)
      else if (this.delay % 6 === 0) this.first.setText('')
    }
  }
}
