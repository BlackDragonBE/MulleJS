// Always-visible debug panel in #debug. Uses only window.dbg and game.mulle.

export function installDebugPanel (game) {
  const host = document.getElementById('debug')
  if (!host || host.dataset.ready) return
  host.dataset.ready = '1'
  const dbg = () => window.dbg
  const mulle = game.mulle

  const button = (label, onclick, title) => {
    const b = document.createElement('button')
    b.className = 'button'
    b.textContent = label
    if (title) b.title = title
    b.addEventListener('click', onclick)
    host.appendChild(b)
    return b
  }
  const toggle = (label, get, set, title) => {
    const b = button('', () => { set(!get()); update() }, title)
    const update = () => { b.textContent = label + ' ' + (get() ? 'on' : 'off') }
    update()
    return b
  }
  const select = (options, onchange) => {
    const s = document.createElement('select')
    options.forEach(([value, text]) => {
      const o = document.createElement('option')
      o.value = value
      o.textContent = text
      s.appendChild(o)
    })
    if (onchange) s.addEventListener('change', () => onchange(s.value))
    host.appendChild(s)
    return s
  }
  const ensureUser = async () => {
    if (!mulle.user) await dbg().newUser('Dev')
  }

  toggle('overlay', () => mulle.debug, v => { mulle.debug = v })
  toggle('cheats', () => mulle.cheats, v => { mulle.cheats = v }, 'applies when a scene starts')

  const scenes = select(Object.keys(mulle.states).filter(k => k !== 'boot' && k !== 'load').map(k => [k, k]))
  button('go', async () => {
    await ensureUser()
    dbg().go(scenes.value)
  })

  ;['weak', 'strong', 'fast'].forEach(car => button('world ' + car, async () => {
    await ensureUser()
    dbg().world({ car })
  }))

  let short = false
  toggle('short talk', () => short, v => {
    short = v
    if (v) dbg().shortTalk()
    else dbg().longTalk()
  })

  select([['1', '1x'], ['0.5', '2x'], ['0.25', '4x']], v => dbg().speed(Number(v)))

  let frozen = false
  const freezeBtn = button('freeze', () => {
    frozen = !frozen
    if (frozen) dbg().freeze()
    else dbg().unfreeze()
    freezeBtn.textContent = frozen ? 'unfreeze' : 'freeze'
  })
  button('step', () => dbg().step())

  // state: shows the snapshot below the panel (click again to hide), logs it and copies it
  const state = document.createElement('pre')
  state.id = 'debug-state'
  state.hidden = true
  button('state', () => {
    if (!state.hidden) { state.hidden = true; return }
    const st = dbg().state()
    console.table(st)
    const text = JSON.stringify(st, null, 1)
    state.textContent = text
    state.hidden = false
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
  }, 'show the game state here, log it to the console and copy it as JSON')

  button('screenshot', () => {
    const a = document.createElement('a')
    a.href = dbg().snapshot()
    a.download = 'miel-' + dbg().scene() + '-' + new Date().toISOString().replace(/[:.]/g, '-') + '.png'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  })

  button('wipe save', () => {
    if (!confirm('Delete all profiles in this browser?')) return
    mulle.savingDisabled = true
    window.localStorage.removeItem('mulle_SaveData')
    location.reload()
  })

  // car stats: the properties of the current car, refreshed twice a second while shown
  let showStats = false
  toggle('car stats', () => showStats, v => { showStats = v; stats.hidden = !v; refreshStats() }, 'properties and criteria of the current car')
  const stats = document.createElement('pre')
  stats.id = 'debug-car'
  stats.hidden = true
  const yes = ok => ok ? 'yes' : 'NO '
  const refreshStats = () => {
    if (!showStats) return
    const car = mulle.user && mulle.user.Car
    if (!car) { stats.textContent = 'no user'; return }
    const p = car.properties || {}
    const v = name => p[name] || 0
    const row = (label, value, note = '') => '  ' + label.padEnd(24) + String(value).padEnd(6) + note
    // The thresholds are the ones in struct/cardata.js (criteria) and objects/drivecar.js
    const need = (value, min) => ' needs more than ' + min + ' ' + yes(value > min)
    const parts = car.getParts()
    const wheels = ['#a1', '#a13'].every(point => parts.some(part => part.Covers && part.Covers.includes(point)))
    stats.textContent = [
      'Parts: ' + car.Parts.join(', '),
      '',
      'Terrain (what the car can drive over)',
      row('Mud (grip)', v('grip'), need(v('grip'), 8)),
      row('Potholes (durability)', v('durability'), need(v('durability'), 3)),
      row('Steep hill (strength)', v('strength'), need(v('strength'), 3)),
      row('Gentle hill (strength)', v('strength'), need(v('strength'), 2)),
      row('Road legal', yes(car.isRoadLegal()), 'needs wheels (' + yes(wheels) + ') and comfort (' + yes(v('comfort') > 0) + ')'),
      '',
      'Driving',
      row('Top speed', v('speed')),
      row('Acceleration', v('acceleration')),
      row('Braking', v('break')),
      row('Steering', v('steering')),
      row('Weight', v('weight')),
      row('Engine type', v('enginetype')),
      '',
      'Fuel and power',
      row('Fuel tank', v('fuelvolume')),
      row('Fuel use', v('fuelconsumption')),
      row('Battery', v('electricvolume')),
      row('Battery use', v('electricconsumption')),
      '',
      'Extras',
      row('Comfort', v('comfort')),
      row('Load capacity', v('loadcapacity')),
      row('Funny factor', v('funnyfactor')),
      row('Horn', yes(v('horn'))),
      row('Exhaust pipe', yes(v('exhaustpipe'))),
      row('Lamps', yes(v('lamps'))),
      row('Pedals', yes(v('pedals')))
    ].join('\n')
  }

  const status = document.createElement('span')
  status.id = 'debug-status'
  host.appendChild(status)
  host.appendChild(stats)
  host.appendChild(state)
  setInterval(() => {
    refreshStats()
    status.textContent = `${dbg().scene()} | ${dbg().pointer().join(',')} | ${Math.round(dbg().fps())} fps`
  }, 500)
}
