// Cheats panel in #cheats. Visible while game.mulle.cheats is on (toggle in the debug panel,
// or window.MULLE_CHEATS = true). One panel for the whole game: it follows the active scene and
// every action works at once on the running scene.
import Phaser from 'phaser'
import { createPartInfo, memberUrl } from './partInfo'
import { addJunkPart, removeJunkPart } from '../struct/junkpiles'

// [group, [[scene key, label, hint]]]. Scenes that are in game.mulle.states but not here go to "Other".
const SCENE_GROUPS = [
  ['Main places', [
    ['menu', 'Main menu', 'choose a profile'],
    ['garage', 'Garage', 'build the car'],
    ['yard', 'Yard', 'parts outside the garage'],
    ['junk', 'Junk piles', 'the six piles of parts'],
    ['world', 'Road map', 'drive the car'],
    ['album', 'Album', 'saved cars'],
    ['carshow', 'Car show', ''],
    ['diploma', 'Diploma', '']
  ]],
  ['Destinations', [
    ['solhem', 'Solhem', ''],
    ['saftfabrik', 'Juice factory', 'saftfabrik'],
    ['sturestortand', 'Sture Stortand', ''],
    ['viola', 'Viola', ''],
    ['dorisdigital', 'Doris Digital', ''],
    ['luddelabb', 'Luddelabb', ''],
    ['figgeferrum', 'Figge Ferrum', ''],
    ['ocean', 'Ocean', '']
  ]],
  ['Road events', [
    ['mudcar', 'Mud car', ''],
    ['treecar', 'Tree car', ''],
    ['roadthing', 'Road thing', ''],
    ['roaddog', 'Road dog', '']
  ]]
]

const has = (part, ...names) => names.some(n => part.getProperty(n, 0))
const covers = (part, point) => Array.isArray(part.Covers) && part.Covers.includes(point)
// First match wins. A part gets its properties from the parts it morphs to (getProperty looks there too).
const CATEGORIES = [
  ['chassis', 'Chassis', p => p.new.length >= 10 && !p.Requires],
  ['engine', 'Engines', p => has(p, 'enginetype')],
  ['wheels', 'Wheels & steering', p => covers(p, '#a1') || covers(p, '#a13') ||
    has(p, 'steering', 'acceleration', 'speed', 'break', 'grip', 'strength', 'durability')],
  ['tank', 'Fuel & batteries', p => has(p, 'fuelvolume', 'electricvolume')],
  ['fitting', 'Horns & lights', p => has(p, 'horn', 'horntype', 'exhaustpipe', 'lamps', 'pedals')],
  ['body', 'Bodies & seats', p => has(p, 'comfort', 'loadcapacity', 'funnyfactor')],
  ['other', 'Other', () => true]
]
const categoryOf = part => CATEGORIES.find(([, , test]) => test(part))[0]

export function installCheatsPanel (game) {
  const host = document.getElementById('cheats')
  if (!host || host.dataset.ready) return
  host.dataset.ready = '1'
  const mulle = game.mulle
  const { thumb, partText, partName, partLabel } = createPartInfo(mulle)

  const el = (tag, className, text) => {
    const e = document.createElement(tag)
    if (className) e.className = className
    if (text !== undefined) e.textContent = text
    return e
  }
  const button = (label, onclick, title, className = 'button') => {
    const b = el('button', className, label)
    if (title) b.title = title
    b.addEventListener('click', onclick)
    return b
  }

  const tabBar = el('div', 'ck-tabs')
  const message = el('div', 'ck-message', 'Cheats are on. Pick a tab.')
  const body = el('div', 'ck-body')
  host.append(tabBar, message, body)

  const say = (text, bad = false) => {
    message.textContent = text
    message.classList.toggle('bad', bad)
  }
  const scene = () => {
    const s = mulle.activeScene
    return s && s.sys.settings.status === Phaser.Scenes.RUNNING ? s : null
  }
  const ensureUser = async () => {
    if (!mulle.user) await window.dbg.newUser('Dev')
  }

  // ---- tab: go to a scene ----
  const scenesTab = () => {
    const root = el('div', 'ck-scenes')
    const known = new Set(SCENE_GROUPS.flatMap(([, list]) => list.map(([key]) => key)))
    const other = Object.keys(mulle.states).filter(k => k !== 'boot' && k !== 'load' && !known.has(k))
    const groups = SCENE_GROUPS.concat([['Other', other.map(k => [k, k, ''])]])
    const buttons = new Map()
    for (const [title, list] of groups) {
      if (!list.length) continue
      const group = el('fieldset', 'ck-group')
      group.append(el('legend', '', title))
      for (const [key, label, hint] of list) {
        if (!mulle.states[key]) continue
        const b = button(label, async () => {
          await ensureUser()
          mulle.goto(key)
          say('Going to ' + label + '.')
        }, hint ? `${label} (${key}): ${hint}` : `scene ${key}`)
        buttons.set(key, b)
        group.append(b)
      }
      root.append(group)
    }
    const test = el('fieldset', 'ck-group')
    test.append(el('legend', '', 'Road map with a test car'))
    for (const [car, hint] of [['weak', 'basic engine, climbs gentle hills'], ['strong', 'strong engine, climbs steep hills'], ['fast', 'strong engine and a fast tank']]) {
      test.append(button(car, async () => {
        await ensureUser()
        say(`Road map with the ${car} car.`)
        window.dbg.world({ car })
      }, `New road map, tutorial skipped, ${car} car: ${hint}`))
    }
    root.append(test)
    return {
      root,
      update: key => buttons.forEach((b, k) => b.classList.toggle('current', k === key))
    }
  }

  // ---- tab: give a part ----
  const partsTab = () => {
    const root = el('div', 'ck-parts')
    const filters = el('div', 'ck-filters')
    const search = el('input')
    search.type = 'search'
    search.placeholder = 'search name or #id'
    const missing = el('input')
    missing.type = 'checkbox'
    const missingLabel = el('label', 'ck-check')
    missingLabel.append(missing, ' only parts I do not have')
    const count = el('span', 'ck-count')
    const chips = el('div', 'ck-chips')
    const grid = el('div', 'ck-grid')
    filters.append(chips, search, missingLabel, count)
    root.append(filters, el('div', 'ck-help', 'Click a part to get it. Dark parts are already yours.'), grid)

    let category = 'all'
    const chipButtons = [['all', 'All'], ...CATEGORIES.map(([id, label]) => [id, label])].map(([id, label]) => {
      const b = button(label, () => { category = id; apply() }, '', 'button chip')
      b.dataset.category = id
      chips.append(b)
      return b
    })

    const cards = []
    let built = false
    const build = () => {
      built = true
      for (const id of Object.keys(mulle.PartsDB)) {
        const part = mulle.PartsDB[id]
        if (part.master) continue
        const card = el('button', 'ck-card')
        const url = thumb(part)
        if (url) {
          const img = el('img')
          img.src = url
          img.alt = ''
          card.append(img)
        } else card.append(el('span', 'ck-noimg', '?'))
        card.append(el('b', '', partLabel(part)), el('small', '', '#' + part.partId), el('i', 'ck-state'))
        card.title = `#${part.partId} ${partName(part)} ${partText(part)}`.replace(/\s+/g, ' ').trim()
        card.addEventListener('click', () => give(part))
        const text = `${partLabel(part)} #${part.partId} ${partText(part)}`.toLowerCase()
        const entry = { part, card, text, category: categoryOf(part), state: '' }
        cards.push(entry)
        grid.append(card)
      }
    }
    const apply = () => {
      const q = search.value.trim().toLowerCase().replace(/^#/, '')
      let shown = 0
      for (const c of cards) {
        const ok = (category === 'all' || c.category === category) &&
          (!q || c.text.includes(q) || String(c.part.partId) === q) &&
          (!missing.checked || !c.state)
        c.card.hidden = !ok
        if (ok) shown++
      }
      chipButtons.forEach(b => b.classList.toggle('current', b.dataset.category === category))
      count.textContent = `${shown} of ${cards.length} parts`
    }
    search.addEventListener('input', apply)
    missing.addEventListener('change', apply)

    // Where a part is right now: 'car', 'floor' (garage scene), or 'owned' (any pile, yard or gift)
    const stateOf = (part, s) => {
      const user = mulle.user
      const id = Number(part.partId)
      if (user.Car.Parts.some(p => (mulle.getPart(p).master || Number(p)) === id)) return 'car'
      if (s && s.scene.key === 'garage' && s.junkParts.list.some(p => Number(p.part_id) === id)) return 'floor'
      return user.hasPart(id) ? 'owned' : ''
    }
    const STATE_TEXT = { car: 'on the car', floor: 'on the floor', owned: 'owned' }

    const give = part => {
      const s = scene()
      const user = mulle.user
      const label = partLabel(part)
      const id = Number(part.partId)
      const state = stateOf(part, s)
      if (state === 'car') return say(`${label} is already on the car.`, true)
      if (state === 'floor') {
        const sprite = s.junkParts.list.find(p => Number(p.part_id) === id)
        sprite.setPosition(320, 240)
        return say(`${label} is already on the garage floor. Moved it to the middle.`)
      }
      // take it from wherever the player has it
      removeJunkPart(game, null, id)
      user.gifts = user.gifts.filter(gift => gift[0] !== id)
      if (s && s.scene.key === 'garage') {
        s.makePart(id, 320, 240)
        say(`${label}: dropped on the garage floor.`)
      } else {
        if (!addJunkPart(game, 'yard', id)) return say(`${label}: the yard is full.`, true)
        user.save()
        if (s && s.scene.key === 'yard') {
          s.drawParts()
          say(`${label}: added to the yard.`)
        } else say(`${label}: added to the yard. Open the yard to see it.`)
      }
    }

    return {
      root,
      enter: () => { if (!built && mulle.user) { build(); apply() } },
      update: s => {
        if (!built) return
        for (const c of cards) {
          const state = stateOf(c.part, s)
          if (state === c.state) continue
          c.state = state
          c.card.classList.toggle('owned', !!state)
          c.card.querySelector('.ck-state').textContent = STATE_TEXT[state] || ''
        }
        if (missing.checked) apply()
      }
    }
  }

  // ---- tab: garage actions ----
  const garageTab = () => {
    const root = el('div', 'ck-garage')
    const group = el('fieldset', 'ck-group')
    group.append(el('legend', '', 'Garage'))
    group.append(button('Call Figge', () => {
      const s = scene()
      const user = mulle.user
      user.calculateParts()
      if (!user.availableParts.JunkMan.length) return say('Figge has no parts left to bring.', true)
      s.figge()
      say('Figge comes to the door and puts 3 new parts in the yard.')
    }, 'Figge visits the garage and leaves 3 parts in the yard (same as his normal visit)'))
    root.append(group)
    return { root }
  }

  // ---- tab: road map ----
  const mapTab = () => {
    const root = el('div', 'ck-map')
    let built = null
    let cells = []
    const build = s => {
      built = s
      cells = []
      root.replaceChildren(el('div', 'ck-help', 'Click a map to put the car there.'))
      const grid = el('div', 'ck-mapgrid')
      s.activeWorld.map.forEach((row, y) => {
        const line = el('div', 'ck-maprow')
        row.forEach((m, x) => {
          const b = el('button', 'ck-map-cell')
          const url = memberUrl(mulle, 'CDDATA.CXT', m.MapImage, 72)
          if (url) {
            const img = el('img')
            img.src = url
            img.alt = ''
            b.append(img)
          }
          b.append(el('small', '', 'map ' + m.MapId))
          b.title = `Map ${m.MapId} (column ${x + 1}, row ${y + 1})`
          b.addEventListener('click', () => {
            s.changeMap({ x: x + 1, y: y + 1 }, true)
            say(`Moved to map ${m.MapId}.`)
          })
          cells.push([x + 1, y + 1, b])
          line.append(b)
        })
        grid.append(line)
      })
      root.append(grid)
    }
    return {
      root,
      enter: s => { if (s && s.activeWorld && built !== s) build(s) },
      update: s => {
        if (s && s.mapCoordinate) cells.forEach(([x, y, b]) => b.classList.toggle('current', x === s.mapCoordinate.x && y === s.mapCoordinate.y))
      }
    }
  }

  const TABS = [
    { id: 'scenes', label: 'Go to', make: scenesTab, show: () => true },
    { id: 'parts', label: 'Parts', make: partsTab, show: () => !!mulle.user },
    { id: 'garage', label: 'Garage', make: garageTab, show: (key, s) => key === 'garage' && !!mulle.user && !!s },
    { id: 'map', label: 'Road map', make: mapTab, show: (key, s) => key === 'world' && !!s && !!s.activeWorld && !!s.mapSprite }
  ]
  for (const tab of TABS) {
    tab.view = tab.make()
    tab.view.root.hidden = true
    tab.button = button(tab.label, () => { active = tab; refresh() }, '', 'button tab')
    tabBar.append(tab.button)
    body.append(tab.view.root)
  }
  let active = TABS[0]

  // Runs every 250 ms and when a tab or the cheats toggle changes, so the panel follows the scene
  const refresh = () => {
    host.hidden = !mulle.cheats
    if (host.hidden) return
    const s = scene()
    const key = s ? s.scene.key : null
    for (const tab of TABS) tab.button.hidden = !tab.show(key, s)
    if (active.button.hidden) active = TABS[0]
    for (const tab of TABS) {
      const on = tab === active
      tab.view.root.hidden = !on
      tab.button.classList.toggle('current', on)
    }
    if (active.view.enter) active.view.enter(s)
    if (active.view.update) active.view.update(active.id === 'scenes' ? key : s)
  }
  window.addEventListener('mulle-cheats', refresh)
  setInterval(refresh, 250)
  refresh()
}
