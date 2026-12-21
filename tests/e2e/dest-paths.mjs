// Deep-path probe of the destination movies (70, 71, 76-88).
//   MULLE2_PORT=8084 node tests/e2e/dest-paths.mjs [path ...]     (no argument: every path; `list` prints the names)
// Each path starts from a fresh player (`?dev=Test`), sets inventory, missions and boat properties
// through game.mulle.user, opens the `destNN` scene and records the frame sequence, the sounds
// (with the frame that played them) and what the visit changed. A path passes when the scene returns
// to the world without page errors.
import { chromium } from '@playwright/test'

// setup(u, mulle) runs in the page. props override the boat properties after the boat is built from one hull.
const PATHS = {
  // 77 Prima: the dog, the ring, the bag and the restaurant
  '77-first': { movie: 77, watch: [63], setup: () => {} },
  '77-prima': { movie: 77, props: { luxuryfactor: 20 }, setup: u => { u.addGivenMission(5) } },
  '77-prima-cant': { movie: 77, props: { luxuryfactor: 5 }, setup: u => { u.addGivenMission(5) } },
  '77-dog': { movie: 77, props: { doghouse: 1 }, setup: u => { u.addGivenMission(4) } },
  '77-dog-cant': { movie: 77, props: { doghouse: 0 }, setup: u => { u.addGivenMission(4) } },
  '77-ring': { movie: 77, setup: u => { u.setInInventory('Swimring') } },
  '77-bag': { movie: 77, setup: u => { u.setInInventory('DoctorBag') } },
  '77-ringbag': { movie: 77, setup: u => { u.setInInventory('Swimring'); u.setInInventory('DoctorBag') } },
  '77-map': { movie: 77, setup: u => { u.addGivenMission(22) } },
  '77-sc': { movie: 77, props: { luxuryfactor: 20 }, setup: u => { u.addCompletedMission(5) } },
  '77-sc-cant': { movie: 77, props: { luxuryfactor: 5 }, setup: u => { u.addCompletedMission(5) } },
  '77-sc-ring': { movie: 77, setup: u => { u.addCompletedMission(5); u.setInInventory('Swimring') } },
  // 78 Delivery: mission 20 first, then the delivery of the ObjectsDB[18] item (the second one gives part 19)
  '78-first': { movie: 78, setup: () => {} },
  '78-nomission': { movie: 78, setup: u => { u.addCompletedMission(20) } },
  '78-cant': { movie: 78, setup: u => { u.addCompletedMission(20); u.addGivenMission(1) } },
  '78-delivery': { movie: 78, setup: (u, m) => { u.addCompletedMission(20); u.addGivenMission(1); u.setInInventory(m.ObjectsDB[18].CheckFor.Inventory[0].slice(1)) } },
  '78-delivery2': { movie: 78, setup: (u, m) => { u.addCompletedMission(20); u.addCompletedMission(1); u.addGivenMission(1); u.setInInventory(m.ObjectsDB[18].CheckFor.Inventory[0].slice(1)) } },
  '78-delivery6': { movie: 78, setup: (u, m) => { for (let i = 0; i < 5; i++) u.addCompletedMission(1); u.addCompletedMission(20); u.addGivenMission(1); u.setInInventory(m.ObjectsDB[18].CheckFor.Inventory[0].slice(1)) } },
  // 79 Anchor and fuel: sprite 5 is the ant of MyrLogBH
  '79-cant': { movie: 79, watch: [5], setup: () => {} },
  '79-fuel': { movie: 79, watch: [5], setup: (u, m) => { u.setInInventory(m.ObjectsDB[19].checkFor.inventory[0].slice(1)) } },
  // 80 Slide show (story), diary delivery, map; sprite 11 shows the slides
  '80-first': { movie: 80, watch: [11], setup: () => {} },
  '80-story': { movie: 80, watch: [11], setup: u => { u.addCompletedMission(18) } },
  '80-cant': { movie: 80, setup: u => { u.addCompletedMission(18); u.addGivenMission(7) } },
  '80-diary': { movie: 80, setup: u => { u.addCompletedMission(18); u.addGivenMission(7); u.setInInventory('Diary') } },
  '80-map': { movie: 80, setup: u => { u.addCompletedMission(18); u.addGivenMission(19) } },
  // 81 Rotten fish: the can size is random; run a path more than once for the other sizes
  '81-first': { movie: 81, watch: [73], setup: () => {} },
  '81-cant': { movie: 81, watch: [73], props: { loadcapacity: 1 }, setup: () => {} },
  '81-notdelivered': { movie: 81, setup: u => { u.setInInventory('RottenFish') } },
  '81-big': { movie: 81, watch: [73], props: { loadcapacity: 500 }, setup: () => {} },
  // 83 Bench
  '83-first': { movie: 83, setup: () => {} },
  '83-first-bench': { movie: 83, props: { bench: 1 }, setup: () => {} },
  '83-done': { movie: 83, setup: u => { u.addCompletedMission(25) } },
  '83-cant': { movie: 83, setup: u => { u.addCompletedMission(25); u.addGivenMission(13) } },
  '83-bench': { movie: 83, props: { bench: 1 }, setup: u => { u.addCompletedMission(25); u.addGivenMission(13) } },
  '83-repeat': { movie: 83, props: { bench: 1 }, setup: u => { u.addCompletedMission(25); u.addCompletedMission(13); u.addGivenMission(13) } },
  // 84 Tank
  '84-first': { movie: 84, watch: [67], setup: () => {} },
  '84-first-tank': { movie: 84, props: { watertank: 1 }, setup: () => {} },
  '84-cant': { movie: 84, setup: u => { u.addCompletedMission(21) } },
  '84-tank': { movie: 84, props: { watertank: 1 }, setup: u => { u.addCompletedMission(21) } },
  '84-done': { movie: 84, setup: u => { u.addCompletedMission(21); u.addCompletedMission(11) } },
  '84-weed': { movie: 84, watch: [67], props: { combineharvester: 1 }, setup: u => { u.addCompletedMission(21); u.addCompletedMission(11) } },
  // 85 Diary and the suit
  '85-nothing': { movie: 85, setup: () => {} },
  '85-diary': { movie: 85, setup: u => { u.addGivenMission(7) } },
  '85-suit': { movie: 85, setup: u => { u.addCompletedMission(7); u.addGivenMission(8) } },
  // 86 Blind dog
  '86-first': { movie: 86, watch: [11], setup: () => {} },
  '86-medal': { movie: 86, watch: [11], setup: u => { u.boat.medals.length = 0 } },
  '86-done': { movie: 86, setup: u => { u.boat.medals.push(1); u.addGivenMission(8); u.addCompletedMission(8) } },
  '86-cant': { movie: 86, setup: u => { u.boat.medals.push(1); u.addCompletedMission(8); u.addGivenMission(4) } },
  '86-dog': { movie: 86, setup: u => { u.boat.medals.push(1); u.addCompletedMission(8); u.addGivenMission(4); u.setInInventory('Blinddog') } },
  // 87 Repeat visit of the diver's mission
  '87-first': { movie: 87, setup: () => {} },
  '87-dive': { movie: 87, setup: u => { u.setInInventory('Helmet'); u.setInInventory('Suit') } },
  '87-repeat': { movie: 87, setup: u => { u.addCompletedMission(23); u.setInInventory('Helmet'); u.setInInventory('Suit'); u.addNewPart(979) } },
  // 88 Fishing rod
  '88-first': { movie: 88, setup: () => {} },
  '88-rod': { movie: 88, props: { watertank: 1 }, setup: u => { u.addCompletedMission(11) } },
  '88-done': { movie: 88, setup: u => { u.addCompletedMission(24) } },
  // 70, 71, 76
  '70-cant': { movie: 70, setup: () => {} },
  '70-dive': { movie: 70, setup: u => { u.setInInventory('Helmet'); u.setInInventory('Suit') } },
  '71-cant': { movie: 71, setup: () => {} },
  '71-fast': { movie: 71, props: { power: 250 }, setup: () => {} },
  '76-one': { movie: 76, props: { funnyfactor: 2 }, setup: () => {} },
  '76-two': { movie: 76, props: { funnyfactor: 8 }, setup: () => {} },
  '76-three': { movie: 76, props: { funnyfactor: 15 }, setup: () => {} },
  '76-four': { movie: 76, props: { funnyfactor: 22 }, setup: () => {} },
  '76-five': { movie: 76, props: { funnyfactor: 30 }, setup: () => {} }
}

const names = process.argv.slice(2)
if (names[0] === 'list') { console.log(Object.keys(PATHS).join('\n')); process.exit(0) }
const wanted = names.length ? names : Object.keys(PATHS)
const port = process.env.MULLE2_PORT || 8084
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })

async function run (name) {
  const path = PATHS[name]
  if (!path) throw new Error('unknown path ' + name)
  const page = await browser.newPage({ viewport: { width: 700, height: 520 } })
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('requestfailed', r => errors.push('failed: ' + r.url()))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()) })
  await page.goto(`http://127.0.0.1:${port}/index.html?dev=Test`, { timeout: 60000 })
  // The dev login reloads the page once; wait for the quay twice with a pause between
  const quay = () => page.waitForFunction(() => window.game && window.game.mulle && window.game.mulle.user &&
    window.game.scene.getScenes(true)[0]?.boatHandler, null, { timeout: 60000 })
  await quay().catch(() => {})
  await page.waitForTimeout(2500)
  await quay()
  const key = 'dest' + path.movie
  // SHOT_FRAMES=27,83 saves tmp/dest-<path>-<frame>.png the first time the playhead is on those frames
  const shots = (process.env.SHOT_FRAMES || '').split(',').filter(Boolean).map(Number)
  let shooting = true
  const shooter = (async () => {
    const done = new Set()
    while (shooting && shots.length) {
      const frame = await page.evaluate(k => window.game.scene.getScenes(true).find(s => s.scene.key === k)?.frame, 'dest' + path.movie).catch(() => null)
      if (shots.includes(frame) && !done.has(frame)) {
        done.add(frame)
        await page.screenshot({ path: `tmp/dest-${name}-${frame}.png` }).catch(() => {})
      }
      await page.waitForTimeout(20)
    }
  })()
  const result = await page.evaluate(({ setup, props, key, watch }) => new Promise(resolve => {
    const g = window.game
    const m = g.mulle
    const u = m.user
    const boat = g.scene.getScenes(true)[0].boatHandler.boat
    const proto = Object.getPrototypeOf(boat)
    const rebuild = proto.rebuild
    proto.rebuild = function () { rebuild.call(this); Object.assign(this.properties, window.__props || {}) }
    window.__props = props || {}
    u.boat.parts = [g.cache.json.get('DatacstDB').WoodHullsDB[0]]
    u.boat.medals = u.boat.medals || []
    // eslint-disable-next-line no-new-func
    new Function('return ' + setup)()(u, m)
    const before = JSON.stringify({ inv: Object.keys(u.inventory), done: u.completedMissions, given: u.givenMissions, medals: u.boat.medals, gifts: u.gifts })
    const partsBefore = JSON.stringify(Object.values(u.junk).flat().map(p => p[0]))
    const frames = []
    const sounds = []
    const playAudio = m.playAudio
    m.playAudio = function (id, ...rest) {
      sounds.push(`${id}@${window.__frame}`)
      return playAudio.call(this, id, ...rest)
    }
    const t0 = performance.now()
    let marker = null
    let last = null
    let stage = null
    const watched = {}
    const seen = []
    const timer = setInterval(() => {
      const scene = g.scene.getScenes(true).find(s => s.scene.key === key)
      if (scene) {
        window.__frame = scene.frame
        if (scene.visit && marker === null) marker = scene.visit.marker + (scene.visit.start !== scene.visit.marker ? ' (start ' + scene.visit.start + ')' : '')
        if (scene.frame !== last) { frames.push(scene.frame); last = scene.frame }
        if (stage === null) stage = { sky: scene.sprites[1]?.frame?.name, boatSprites: (scene.boatSprites || []).length }
        for (const n of watch) {
          const sprite = scene.sprites[n]
          const now = sprite && sprite.visible ? `${sprite.frame.name}@${Math.round(sprite.x)},${Math.round(sprite.y)}` : 'hidden'
          if (watched[n] !== now) { watched[n] = now; seen.push(`${n}:${now}(f${scene.frame} ${Math.round((performance.now() - t0) / 100) / 10}s)`) }
        }
        window.__visit = scene.visit
      } else if (frames.length || performance.now() - t0 > 8000) {
        clearInterval(timer)
        const visit = window.__visit || {}
        const after = { inv: Object.keys(u.inventory), done: u.completedMissions, given: u.givenMissions, medals: u.boat.medals, gifts: u.gifts }
        const b = JSON.parse(before)
        resolve({
          marker,
          stage,
          seen: seen.join(' '),
          reached: frames.length > 0,
          returned: g.scene.getScenes(true).map(s => s.scene.key),
          frames: frames.join(' '),
          sounds: sounds.join(' '),
          inventory: { before: b.inv, after: after.inv },
          doneBefore: Object.keys(b.done).join(','),
          doneAfter: Object.keys(after.done).map(k => k + '*' + after.done[k].count).join(','),
          given: after.given.join(','),
          medals: after.medals.join(','),
          part: visit.part,
          dummy: visit.dummy,
          newJunk: Object.values(u.junk).flat().map(p => p[0]).filter(id => !JSON.parse(partsBefore).includes(id)),
          seconds: Math.round((performance.now() - t0) / 100) / 10
        })
      }
      if (performance.now() - t0 > 150000) { clearInterval(timer); resolve({ timeout: true, frames: frames.join(' '), sounds: sounds.join(' ') }) }
    }, 20)
    m.goto(key)
  }), { setup: path.setup.toString(), props: path.props, key, watch: path.watch || [] })
  shooting = false
  await shooter
  await page.close()
  return { name, ...result, errors: errors.filter(e => !e.includes('favicon')) }
}

const out = []
for (const name of wanted) {
  try {
    let r
    for (let attempt = 1; ; attempt++) {
      try { r = await run(name); break } catch (e) { if (attempt === 3) throw e }
    }
    out.push(r)
    console.log(JSON.stringify(r))
  } catch (e) {
    console.log(JSON.stringify({ name, failed: e.message }))
  }
}
await browser.close()
