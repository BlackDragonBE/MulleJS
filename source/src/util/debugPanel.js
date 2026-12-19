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

  button('state', () => {
    const st = dbg().state()
    console.table(st)
    const text = JSON.stringify(st, null, 1)
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
  })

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

  const status = document.createElement('span')
  status.id = 'debug-status'
  host.appendChild(status)
  setInterval(() => {
    status.textContent = `${dbg().scene()} | ${dbg().pointer().join(',')} | ${Math.round(dbg().fps())} fps`
  }, 500)
}
