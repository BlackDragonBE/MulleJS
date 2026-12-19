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
  const stats = document.createElement('div')
  stats.id = 'debug-car'
  stats.hidden = true
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const num = n => Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
  const badge = (ok, yesText = 'yes', noText = 'NO') => `<b class="${ok ? 'ok' : 'bad'}">${ok ? yesText : noText}</b>`
  // How struct/cardata.js updateStats combines the parts into one value
  const RULES = {
    weight: 'sum', break: 'sum', grip: 'sum', strength: 'sum', fuelconsumption: 'sum', fuelvolume: 'sum',
    electricconsumption: 'sum', electricvolume: 'sum', comfort: 'sum', funnyfactor: 'sum', loadcapacity: 'sum',
    steering: 'max', acceleration: 'max', speed: 'max', enginetype: 'max', horntype: 'max',
    durability: 'lowest', horn: 'flag', exhaustpipe: 'flag', lamps: 'flag', pedals: 'flag'
  }
  const RULE_NOTE = { sum: 'sum of parts', max: 'best part', lowest: 'weakest part', flag: 'any part' }
  const ENGINES = { 0: 'none', 1: 'type 1', 2: 'type 2', 3: 'type 3 (no fuel needed)' }
  // [label, property, bar scale, threshold lines [value, label]]
  const GROUPS = [
    ['Terrain', [
      ['Grip', 'grip', 16, [[8, 'mud']]],
      ['Durability', 'durability', 8, [[3, 'potholes']]],
      ['Strength', 'strength', 8, [[2, 'gentle hill'], [3, 'steep hill']]]
    ]],
    ['Driving', [
      ['Top speed', 'speed', 6, []],
      ['Acceleration', 'acceleration', 6, []],
      ['Braking', 'break', 6, []],
      ['Steering', 'steering', 6, []],
      ['Weight', 'weight', 40, []],
      ['Engine type', 'enginetype', 3, []]
    ]],
    ['Fuel and power', [
      ['Fuel tank', 'fuelvolume', 10, []],
      ['Fuel use', 'fuelconsumption', 10, []],
      ['Battery', 'electricvolume', 10, []],
      ['Battery use', 'electricconsumption', 10, []]
    ]],
    ['Extras', [
      ['Comfort', 'comfort', 6, []],
      ['Load capacity', 'loadcapacity', 10, []],
      ['Funny factor', 'funnyfactor', 10, []],
      ['Horn', 'horn', 1, []],
      ['Horn type', 'horntype', 4, []],
      ['Exhaust pipe', 'exhaustpipe', 1, []],
      ['Lamps', 'lamps', 1, []],
      ['Pedals', 'pedals', 1, []]
    ]]
  ]
  const SOUND_NOTES = {
    '04d004v0': 'no acceleration', '04d022v0': 'no engine type', '04d003v0': 'no battery', '04d002v0': 'no fuel tank'
  }
  // Part names (data/part_names.json) and sprite thumbnails (junkView, cut from the atlas once per part)
  let partNames = {}
  fetch('data/part_names.json').then(r => r.json()).then(n => { partNames = n }).catch(() => {})
  const thumbs = new Map()
  // Sub-parts (master set) have no junk sprite or name of their own: use the master
  const rootOf = part => (part.master && mulle.getPart(part.master)) || part
  const thumb = part => {
    if (!thumbs.has(part.partId)) {
      let url = ''
      try {
        const root = rootOf(part)
        const img = mulle.getDirectorImage('CDDATA.CXT', root.junkView || root.UseView)
        const f = img && img.frame
        if (f && f.source && f.source.image) {
          const c = document.createElement('canvas')
          c.width = f.cutWidth
          c.height = f.cutHeight
          c.getContext('2d').drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight)
          url = c.toDataURL()
        }
      } catch (e) { url = '' }
      thumbs.set(part.partId, url)
    }
    return thumbs.get(part.partId)
  }
  const partName = part => partNames[part.partId] || partNames[rootOf(part).partId] || ''
  const partImg = (part, cls) => { const u = thumb(part); return u ? `<img class="${cls}" src="${u}" alt="">` : '' }
  const partTip = part => esc(`#${part.partId} ${partName(part)}`.trim())
  let lastHtml = ''
  const renderCar = car => {
    const p = car.properties || {}
    const q = car.quickProperties || {}
    const v = name => p[name] || 0
    const parts = car.getParts()
    const wheels = ['#a1', '#a13'].every(point => parts.some(part => part.Covers && part.Covers.includes(point)))
    // Which parts give each property
    const givers = name => parts.filter(part => part.getProperty(name, 0))

    const bar = (value, scale, marks) => {
      const pct = x => Math.max(0, Math.min(100, x / scale * 100))
      const ticks = marks.map(([at, label]) => `<i class="tick" style="left:${pct(at)}%" title="${esc(label)} needs more than ${at}"></i>`).join('')
      const pass = marks.length && marks.every(([at]) => value > at)
      const cls = !marks.length ? '' : pass ? 'pass' : marks.some(([at]) => value > at) ? 'part' : 'fail'
      return `<span class="bar ${cls}"><u style="width:${pct(value)}%"></u>${ticks}</span>`
    }

    const statRow = ([label, name, scale, marks]) => {
      const value = v(name)
      const game = q[name]
      const gameCell = game !== undefined && game !== value ? `<span class="game">${num(game)}</span>` : ''
      const rule = RULES[name]
      const who = givers(name).map(part => `<span class="chip" title="${partTip(part)}">${partImg(part, 'mini')}${esc(partName(part) || part.partId)}<sup>${num(part.getProperty(name, 0))}</sup></span>`).join('')
      const checks = marks.map(([at, what]) => `${esc(what)} ${badge(value > at)}`).join(' &middot; ')
      const shown = name === 'enginetype' ? (ENGINES[value] || value) : num(value)
      return `<tr class="${value ? '' : 'zero'}"><th>${label}</th><td class="n">${shown}</td><td class="n">${gameCell}</td>` +
        `<td>${bar(value, Math.max(scale, value), marks)}</td><td class="rule">${RULE_NOTE[rule] || ''}</td><td>${checks}${checks && who ? ' ' : ''}${who}</td></tr>`
    }

    // Parts table: every property a part gives, one column per property
    const cols = Object.keys(RULES).filter(name => parts.some(part => part.getProperty(name, 0)))
    const partRows = parts.map(part => `<tr><th>${partImg(part, 'thumb')}</th><td class="desc"><b>${esc(partName(part) || 'unnamed')}</b> <small>#${part.partId}</small></td>` +
      cols.map(name => { const x = part.getProperty(name, 0); return `<td class="n${x ? '' : ' zero'}">${x ? num(x) : '&middot;'}</td>` }).join('') + '</tr>')
    const totals = cols.map(name => `<td class="n"><b>${num(v(name))}</b></td>`).join('')

    const sounds = car.startSounds()
    const start = sounds.length
      ? sounds.map(s => `<span class="chip bad">${esc(SOUND_NOTES[s] || s)}</span>`).join(' ')
      : badge(true, 'ready', '')
    const cache = Object.keys(car.CacheList || {})

    return `<div class="head"><span><b>${esc(car.Name || 'unnamed car')}</b> &middot; ${parts.length} parts</span>` +
      `<span>road legal ${badge(car.isRoadLegal())} <small>wheels ${badge(wheels)} comfort ${badge(v('comfort') > 0)}</small></span>` +
      `<span>start ${start}</span>` +
      `<span>medals ${(car.Medals || []).length ? car.Medals.map(esc).join(', ') : 'none'}</span>` +
      `<span>cache ${cache.length ? cache.map(esc).join(', ') : 'none'}</span>` +
      `<span>last part drop <small>${mulle.lastDrop ? esc(JSON.stringify(mulle.lastDrop)) : 'none'}</small></span></div>` +
      GROUPS.map(([title, rows]) => `<h4>${title}</h4><table class="stats"><thead><tr><th></th><th>total</th><th title="value used while driving (cardata quickProperties)">in game</th><th></th><th>rule</th><th>from parts (name<sup>value</sup>)</th></tr></thead><tbody>${rows.map(statRow).join('')}</tbody></table>`).join('') +
      `<h4>Parts</h4><table class="stats parts"><thead><tr><th></th><th>part</th>${cols.map(c => `<th class="rot" title="${c}"><span>${c}</span></th>`).join('')}</tr></thead>` +
      `<tbody>${partRows.join('')}</tbody><tfoot><tr><th></th><td class="desc">car total</td>${totals}</tr></tfoot></table>`
  }
  const refreshStats = () => {
    if (!showStats) return
    const car = mulle.user && mulle.user.Car
    const html = car ? renderCar(car) : 'no user'
    if (html === lastHtml) return
    lastHtml = html
    stats.innerHTML = html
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
