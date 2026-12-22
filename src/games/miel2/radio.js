// Port of RadioHandler (00.CXT ParentScript 47): now and then the radio calls with a mission, and before a change of
// the weather it reads the forecast. The handler lives on mulle.radio; a scene with a radio attaches to it.
// A scene with `radioReport(sounds)` says the lines itself (the quay, with its radio set) and returns false while it
// is busy. In any other scene (the sea) Mulle says all the lines.
import { random } from './junkview'
import { getLevel } from './weather'

// parameterList: level, mission that must be completed first, mission, message
const MISSIONS = [
  [1, 0, 20, '50d001v0'], [1, 0, 21, '50d002v0'],
  [2, 0, 18, '50d004v0'], [2, 0, 25, '50d006v0'], [2, 0, 22, '50d003v0'],
  [3, 7, 19, '50d005v0'], [3, 0, 2, '50d007v0'], [3, 0, 16, '50d009v0'],
  [4, 0, 3, '50d008v0'], [4, 8, 4, '50d013v0'], [5, 0, 99, '50d014v0']
]

const INTROS = ['00d074v0', '00d075v0', '00d076v0', '00d077v0', '00d078v0', '00d079v0']
const BYES = ['00d067v0', '00d069v0', '00d071v0']
// The forecast: by wind direction (1 to 16), wind speed (0 to 3) and weather type (1 to 4)
const DIRECTIONS = { 2: '00d044v0', 4: '00d042v0', 6: '00d045v0', 8: '00d041v0', 10: '00d046v0', 12: '00d043v0', 14: '00d048v0', 16: '00d039v0' }
const SPEEDS = ['00d049v0', '00d072v0', '00d050v0', '00d051v0']
const TYPES = { 1: '00d053v0', 2: '00d073v0', 3: '00d055v0', 4: '00d054v0' }

const pick = list => list[random(list.length) - 1]
const wait = () => 720 + random(2160)

export function attachRadio (scene) {
  const { mulle } = scene.game
  const state = mulle.radio ??= { dialogs: [], counter: wait(), okToReport: true, forecast: null, heard: null }
  let gotForecast = false
  // The lines that Mulle still has to say, and the sound of the present one
  let lines = []
  let said = null

  /** Put the forecast first in line; a newer one takes the place of one that was never read */
  const queueForecast = weather => {
    const sounds = [pick(INTROS), '00d056v0', DIRECTIONS[weather.direction], SPEEDS[weather.speed], TYPES[weather.type], pick(BYES)]
    const i = state.dialogs.findIndex(d => !d.mission)
    if (i < 0) state.dialogs.unshift({ sounds })
    else state.dialogs[i] = { sounds }
    state.heard = weather
  }

  const checkForNewDialog = () => {
    const { user } = mulle
    const level = getLevel(user)
    const open = MISSIONS.filter(([minimum, first, mission]) =>
      level >= minimum && (!first || user.isMissionCompleted(first)) &&
      !user.isMissionCompleted(mission) && !user.isMissionGiven(mission) &&
      !state.dialogs.some(d => d.mission === mission))
    if (!open.length) return
    const [, , mission, message] = pick(open)
    state.dialogs.push({ mission, sounds: [pick(INTROS), message] })
  }

  const sayNext = () => {
    scene.makeMulleTalk(lines.shift(), 'NormalTalk')
    said = scene.talkSound
  }

  const offer = sounds => {
    if (scene.radioReport) return scene.radioReport(sounds.slice())
    if (scene.talking || lines.length) return false
    lines = sounds.slice()
    sayNext()
    return true
  }

  // A forecast that was made where no radio is (yard, shelf, shipyard) is read at the next call
  const missed = mulle.weather?.forecast
  if (missed && missed !== state.heard) queueForecast(missed)

  return {
    loop () {
      if (lines.length) {
        if (!scene.talking) sayNext()
        else if (scene.talkSound !== said) lines = [] // a more important line broke off the message
      }

      if (state.counter !== 0 && !gotForecast) {
        state.counter--
        return
      }
      state.counter = wait()
      if (state.okToReport) checkForNewDialog()
      const dialog = state.dialogs[0]
      if (!dialog) return
      state.okToReport = offer(dialog.sounds)
      if (!state.okToReport) return
      gotForecast = false
      state.dialogs.shift()
      if (dialog.mission) {
        mulle.user.addGivenMission(dialog.mission)
        mulle.saveData()
      }
    },

    report (weather) {
      if (!(weather.timeLeft > 0)) return
      queueForecast(weather)
      gotForecast = true
    },

    close () {
      lines = []
    }
  }
}
