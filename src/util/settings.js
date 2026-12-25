import config from 'games/index'
import { isObject, readJson, validProfile } from './savestore'

// Volume and subtitles are shared by all games of the series in one browser. The back-up times and the offline
// download are per game: objects with the game id as key.
const KEY = 'mulle_Settings'
const DEFAULTS = { volume: 1, muted: false, subtitles: true, carry: false, vibration: true, lastBackup: {}, lastReminder: {}, offline: {} }

export function loadSettings () {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch (e) {}
  return { ...DEFAULTS }
}

export function saveSettings (s) {
  // a full or blocked storage must not break the controls; saveUsers tells the player about it
  try { window.localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) {}
}

function validBackup (b) {
  if (!isObject(b) || b.format !== 'mulle-backup' || !isObject(b.saveData)) return false
  // back-ups of the first game have no game field
  if ((b.game || 'miel1') !== config.id) return false
  return Object.values(b.saveData).every(p => validProfile(p))
}

const svg = (inner) => '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'
const ICON_SUBS_ON = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>')
const ICON_SUBS_OFF = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3M4 20L20 4"/>')
const ICON_BACKUP = svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>')
const ICON_RESTORE = svg('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>')
// a pointer with click marks, and a phone that shakes
const ICON_CARRY = svg('<path d="M10 10l4 11 2-5 5-2zM10 3v3M3 10h3M5 5l2 2M15 5l-2 2M5 15l2-2"/>')
const ICON_VIBRATE = svg('<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 9v6M1.5 11v2M20 9v6M22.5 11v2"/>')
const ICON_OFFLINE = svg('<path d="M7 18a4.500 4.5 0 0 1-.5-9 6 6 0 0 1 11.500 1.5A3.800 3.8 0 0 1 17 18M12 11v9M9 17l3 3 3-3"/>')
const ICON_SOUND = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
const ICON_MUTED = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'

// The controls exist twice: in the toolbar and in the pause menu. A change redraws both.
const refreshers = new Set()
const refresh = () => { for (const f of refreshers) f() }

// The offline download: the percentage while it runs, then 'ready' or 'failed'
let download = null

function playOffline (game) {
  if (typeof download === 'number') return
  download = 0
  refresh()
  game.mulle.downloadAll(part => {
    const percent = Math.floor(part * 100)
    if (percent === download) return
    download = percent
    refresh()
  }).then(() => { download = 'ready' }, error => {
    console.warn('[offline]', error)
    download = 'failed'
  }).then(refresh)
}

function offlineLabel (s) {
  if (typeof download === 'number') return `Downloaden: ${download}%`
  if (download === 'failed') return 'Downloaden mislukt'
  return download === 'ready' || s.offline[config.id] ? 'Klaar voor offline' : 'Offline spelen'
}

// A button is an optional icon plus a label span; `title` is the hover text
function button (host, title, label, onclick, icon = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'button'
  b.title = title
  b.innerHTML = icon + '<span></span>'
  b.lastChild.textContent = label
  b.addEventListener('click', onclick)
  host.appendChild(b)
  return b
}

function toggleMute (game) {
  const s = game.mulle.settings
  s.muted = !s.muted
  game.sound.mute = s.muted
  if (!s.muted) game.sound.volume = s.volume
  saveSettings(s)
  refresh()
}

export function backup (game) {
  if (game.mulle.user) game.mulle.saveData()
  const data = {
    format: 'mulle-backup',
    version: 1,
    created: new Date().toISOString(),
    game: config.id,
    // when saving fails, the storage is behind the game
    saveData: (game.mulle.saveFailed ? game.mulle.UsersDB : readJson(config.saveKey)) || {},
    racing: config.racingKey ? readJson(config.racingKey) : null
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'miel-saves-' + new Date().toISOString().slice(0, 10) + '.json'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  const { settings } = game.mulle
  settings.lastBackup = { ...settings.lastBackup, [config.id]: Date.now() }
  saveSettings(game.mulle.settings)
}

function restore (game, f) {
  return f.text().then((text) => {
    let b = null
    try { b = JSON.parse(text) } catch (e) {}
    if (!validBackup(b)) {
      alert('Dit is geen back-up van Miel.')
      return
    }
    if (!confirm('Alle profielen in deze browser vervangen door de back-up? Je huidige voortgang gaat verloren.')) return
    game.mulle.savingDisabled = true
    try {
      window.localStorage.setItem(config.saveKey, JSON.stringify(b.saveData))
      if (config.racingKey && b.racing !== null && b.racing !== undefined) {
        window.localStorage.setItem(config.racingKey, JSON.stringify(b.racing))
      }
    } catch (e) {
      game.mulle.savingDisabled = false
      alert('De back-up past niet in de opslag van de browser.')
      return
    }
    location.reload()
  })
}

/** Whether a key press belongs to a text field */
export function typing (e) {
  const tag = e.target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  // A text field on screen (name entry, file browser) may have lost focus; do not steal its keys
  return !!document.querySelector('#player input[type=text], #player input:not([type])')
}

/** Add the mute, volume, subtitle, back-up and restore controls to `host` */
export function addSettingsControls (game, host) {
  const s = game.mulle.settings

  const muteBtn = button(host, '', '', () => toggleMute(game))
  muteBtn.classList.add('icon-btn')

  const label = document.createElement('label')
  label.className = 'volume'
  const range = document.createElement('input')
  range.title = 'Harder of zachter'
  range.setAttribute('aria-label', 'Volume')
  range.type = 'range'
  range.min = 0
  range.max = 100
  range.step = 5
  range.addEventListener('input', () => {
    s.volume = Number(range.value) / 100
    if (!s.muted) game.sound.volume = s.volume
    saveSettings(s)
    refresh()
  })
  label.appendChild(range)
  host.appendChild(label)

  const subBtn = button(host, 'Zet de tekst bij de stemmen aan of uit', '', () => {
    s.subtitles = !s.subtitles
    if (!s.subtitles && game.mulle.subtitle) game.mulle.subtitle.clearTimed()
    saveSettings(s)
    refresh()
  }, ICON_SUBS_ON)

  const carryBtn = button(host, 'Aan: klik om iets op te pakken en klik nog eens om het neer te leggen. Uit: slepen', '', () => {
    s.carry = !s.carry
    saveSettings(s)
    refresh()
  }, ICON_CARRY)

  // only where the browser can vibrate
  const vibrationBtn = 'vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches
    ? button(host, 'Zet het trillen van het apparaat aan of uit', '', () => {
      s.vibration = !s.vibration
      saveSettings(s)
      refresh()
    }, ICON_VIBRATE)
    : null

  button(host, 'Bewaar alle profielen in een bestand', 'Back-up maken', () => backup(game), ICON_BACKUP)

  const file = document.createElement('input')
  file.type = 'file'
  file.accept = '.json,application/json'
  file.style.display = 'none'
  file.addEventListener('change', () => {
    const f = file.files && file.files[0]
    if (f) restore(game, f).finally(() => { file.value = '' })
  })
  host.appendChild(file)
  button(host, 'Zet profielen terug uit een back-upbestand; dit vervangt de huidige voortgang', 'Back-up terugzetten', () => file.click(), ICON_RESTORE)

  // only the online version has a service worker
  const offlineBtn = game.mulle.downloadAll
    ? button(host, 'Download het hele spel om zonder internet te spelen', '', () => playOffline(game), ICON_OFFLINE)
    : null

  if (window.MULLE_OTHER_GAME) {
    const link = document.createElement('a')
    link.className = 'button'
    link.href = window.MULLE_OTHER_GAME
    link.title = 'Ga naar het andere spel'
    link.textContent = 'Speel ook: ' + config.otherTitle
    host.appendChild(link)
  }

  const update = () => {
    muteBtn.innerHTML = s.muted ? ICON_MUTED : ICON_SOUND
    muteBtn.title = (s.muted ? 'Geluid aanzetten' : 'Geluid uitzetten') + ' (M)'
    muteBtn.setAttribute('aria-label', s.muted ? 'Geluid aanzetten' : 'Geluid uitzetten')
    muteBtn.setAttribute('aria-pressed', String(!s.muted))
    host.classList.toggle('muted', s.muted)
    range.value = Math.round(s.volume * 100)
    subBtn.firstChild.outerHTML = s.subtitles ? ICON_SUBS_ON : ICON_SUBS_OFF
    subBtn.lastChild.textContent = s.subtitles ? 'Ondertitels: aan' : 'Ondertitels: uit'
    carryBtn.lastChild.textContent = s.carry ? 'Klikken om te dragen: aan' : 'Klikken om te dragen: uit'
    carryBtn.setAttribute('aria-pressed', String(s.carry))
    if (offlineBtn) offlineBtn.lastChild.textContent = offlineLabel(s)
    if (vibrationBtn) vibrationBtn.lastChild.textContent = s.vibration ? 'Trillen: aan' : 'Trillen: uit'
  }
  refreshers.add(update)
  update()
}

export function installSettings (game) {
  const s = loadSettings()
  game.mulle.settings = s
  game.sound.mute = s.muted
  if (!s.muted) game.sound.volume = s.volume

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'm' && e.key !== 'M') return
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || typing(e)) return
    toggleMute(game)
  })

  const host = document.getElementById('settings')
  if (!host) return
  button(host, 'Zet het spel stil en open het menu', 'Pauze (P)', () => game.mulle.input.menu.open())
  addSettingsControls(game, host)
}
