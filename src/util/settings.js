import config from 'games/index'

// Volume and subtitles are shared by all games of the series in one browser
const KEY = 'mulle_Settings'
const DEFAULTS = { volume: 1, muted: false, subtitles: true }

export function loadSettings () {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch (e) {}
  return { ...DEFAULTS }
}

export function saveSettings (s) {
  window.localStorage.setItem(KEY, JSON.stringify(s))
}

function isObject (v) {
  return v && typeof v === 'object' && !Array.isArray(v)
}

function validBackup (b) {
  if (!isObject(b) || b.format !== 'mulle-backup' || !isObject(b.saveData)) return false
  // back-ups of the first game have no game field
  if ((b.game || 'miel1') !== config.id) return false
  // the save layout of the boat game is not fixed yet, so only the first game is checked in depth
  if (config.id !== 'miel1') return Object.values(b.saveData).every(isObject)
  return Object.values(b.saveData).every(u => isObject(u) && isObject(u.Car) && isObject(u.Junk))
}

export function installSettings (game) {
  const s = loadSettings()
  game.mulle.settings = s

  const apply = () => {
    game.sound.mute = s.muted
    if (!s.muted) game.sound.volume = s.volume
  }
  apply()

  const host = document.getElementById('settings')
  if (!host) return

  const persist = () => saveSettings(s)
  const svg = (inner) => '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'
  const ICON_SUBS_ON = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>')
  const ICON_SUBS_OFF = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3M4 20L20 4"/>')
  const ICON_BACKUP = svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>')
  const ICON_RESTORE = svg('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>')
  // A button is an optional icon plus a label span; setLabel changes the text only
  const button = (label, onclick, icon = '') => {
    const b = document.createElement('button')
    b.className = 'button'
    b.innerHTML = icon + '<span></span>'
    b.lastChild.textContent = label
    b.addEventListener('click', onclick)
    host.appendChild(b)
    return b
  }
  const setLabel = (b, label, icon) => {
    b.lastChild.textContent = label
    if (icon) b.firstChild.outerHTML = icon
  }

  const ICON_SOUND = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  const ICON_MUTED = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  const muteBtn = button('', () => toggleMute())
  muteBtn.classList.add('icon-btn')
  const updateMute = () => {
    muteBtn.innerHTML = s.muted ? ICON_MUTED : ICON_SOUND
    muteBtn.title = (s.muted ? 'Geluid aanzetten' : 'Geluid uitzetten') + ' (M)'
    muteBtn.setAttribute('aria-label', s.muted ? 'Geluid aanzetten' : 'Geluid uitzetten')
    muteBtn.setAttribute('aria-pressed', String(!s.muted))
    host.classList.toggle('muted', s.muted)
  }
  const toggleMute = () => {
    s.muted = !s.muted
    if (s.muted) {
      game.sound.mute = true
    } else {
      game.sound.mute = false
      game.sound.volume = s.volume
    }
    updateMute()
    persist()
  }
  updateMute()

  const label = document.createElement('label')
  label.className = 'volume'
  const range = document.createElement('input')
  range.title = 'Volume'
  range.setAttribute('aria-label', 'Volume')
  range.type = 'range'
  range.min = 0
  range.max = 100
  range.step = 5
  range.value = Math.round(s.volume * 100)
  range.addEventListener('input', () => {
    s.volume = Number(range.value) / 100
    if (!s.muted) game.sound.volume = s.volume
    persist()
  })
  label.appendChild(range)
  host.appendChild(label)

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'm' && e.key !== 'M') return
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    const tag = e.target && e.target.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    // A text field on screen (name entry, file browser) may have lost focus; do not steal its keys
    if (document.querySelector('#player input[type=text], #player input:not([type])')) return
    toggleMute()
  })

  const subBtn = button('', () => {
    s.subtitles = !s.subtitles
    if (!s.subtitles && game.mulle.subtitle) game.mulle.subtitle.clearTimed()
    updateSub()
    persist()
  }, ICON_SUBS_ON)
  const updateSub = () => setLabel(subBtn, s.subtitles ? 'Ondertitels: aan' : 'Ondertitels: uit', s.subtitles ? ICON_SUBS_ON : ICON_SUBS_OFF)
  updateSub()

  button('Back-up maken', () => {
    if (game.mulle.user) game.mulle.saveData()
    const parse = (k) => {
      try { return JSON.parse(window.localStorage.getItem(k)) } catch (e) { return null }
    }
    const data = {
      format: 'mulle-backup',
      version: 1,
      created: new Date().toISOString(),
      game: config.id,
      saveData: parse(config.saveKey) || {},
      racing: config.racingKey ? parse(config.racingKey) || null : null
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
  }, ICON_BACKUP)

  const file = document.createElement('input')
  file.type = 'file'
  file.accept = '.json,application/json'
  file.style.display = 'none'
  file.addEventListener('change', () => {
    const f = file.files && file.files[0]
    if (!f) return
    f.text().then((text) => {
      let b = null
      try { b = JSON.parse(text) } catch (e) {}
      if (!validBackup(b)) {
        alert('Dit is geen back-up van Miel.')
        return
      }
      if (!confirm('Alle profielen in deze browser vervangen door de back-up? Je huidige voortgang gaat verloren.')) return
      game.mulle.savingDisabled = true
      window.localStorage.setItem(config.saveKey, JSON.stringify(b.saveData))
      if (config.racingKey && b.racing !== null && b.racing !== undefined) {
        window.localStorage.setItem(config.racingKey, JSON.stringify(b.racing))
      }
      location.reload()
    }).finally(() => { file.value = '' })
  })
  host.appendChild(file)
  button('Back-up terugzetten', () => file.click(), ICON_RESTORE)
}
