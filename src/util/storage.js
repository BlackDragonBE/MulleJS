// Some browsers delete the saves by themselves: remind the player to keep a copy.
import config from 'games/index'
import { notice } from './notice'
import { backup, saveSettings } from './settings'

const DAY = 24 * 60 * 60 * 1000

/** Started from the home screen: there is no browser around the game */
export function isInstalled () {
  return !!(navigator.standalone || window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
}

export function needsReminder (settings, now) {
  return now - settings.lastBackup > 14 * DAY && now - settings.lastReminder > 7 * DAY
}

/** Whether a profile of either game has something to lose */
export function hasProgress (user) {
  return user.NrOfBuiltCars > 0 || user.CompletedMissions?.length > 0 ||
    user.nrOfBuiltBoats > 0 || Object.keys(user.completedMissions || {}).length > 0
}

export function remindBackup (game) {
  // Safari (WebKit) deletes localStorage after 7 days without a visit; apps on the home screen are exempt
  if (!('GestureEvent' in window) || isInstalled()) return
  const { settings, UsersDB } = game.mulle
  const now = Date.now()
  const times = { lastBackup: settings.lastBackup[config.id] || 0, lastReminder: settings.lastReminder[config.id] || 0 }
  if (!Object.values(UsersDB).some(hasProgress) || !needsReminder(times, now)) return
  settings.lastReminder = { ...settings.lastReminder, [config.id]: now }
  saveSettings(settings)
  notice('Deze browser kan je voortgang wissen als je 7 dagen niet speelt. Maak een back-up of zet het spel op je beginscherm.',
    'Back-up maken', () => backup(game))
}
