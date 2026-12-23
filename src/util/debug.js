'use strict'

import Phaser from 'phaser'
import { addJunkPart } from '../struct/junkpiles'
import { pointerWorld } from '../engine/display'
import { onSoundEnd } from '../objects/audio'
import { textureBytes } from '../engine/memory'

// Debug and test tools. Always installed: the debug panel and the Playwright tests use them.
// Everything lives on window.dbg. Use it from the browser console or from a test driver:
//   await dbg.world({ car: 'weak' })          fresh world scene, tutorial skipped, working car
//   await dbg.visit(8)                        drive a car to map object 8 and report what happened
//   dbg.state()                               one-line-per-fact snapshot
//   dbg.help()                                list all tools

const CAR_PRESETS = {
  // chassis 1, 82, 133, 152 + engine 3 (strength 1) + tank 56
  weak: [1, 82, 133, 152, 3, 56],
  // engine 10 has strength 4
  strong: [1, 82, 133, 152, 10, 56],
  fast: [1, 82, 133, 152, 10, 57]
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export function installDebug (game) {
    const mulle = () => game.mulle
  const user = () => game.mulle.user
  // Engine-specific access lives in these few helpers.
  const scene = () => game.mulle.activeScene
  const sceneKey = () => game.mulle.sceneKey()
  const isReady = key => {
    const s = game.mulle.activeScene
    return !!s && s.scene.key === key && s.sys.settings.status === Phaser.Scenes.RUNNING && !s.load.isLoading()
  }
  const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()))
  const car = () => scene().driveCar

  const events = []
  const log = (type, data) => {
    events.push({ t: Math.round(performance.now()), scene: sceneKey(), type, data })
    if (events.length > 2000) events.shift()
  }

  // ---- recording: scene changes, audio, console errors ----
  const origGoto = game.mulle.goto
  game.mulle.goto = (key, ...rest) => {
    log('scene', key)
    return origGoto(key, ...rest)
  }
  const origError = console.error
  console.error = (...args) => {
    log('error', args.map(String).join(' ').slice(0, 200))
    origError(...args)
  }
  window.addEventListener('error', e => log('exception', e.message))
  const wrapAudio = () => {
    if (!game.mulle || !game.mulle.playAudio || game.mulle.playAudio.__dbg) return
    const orig = game.mulle.playAudio
    game.mulle.playAudio = function (id, cb) {
      const r = orig.call(this, id, cb)
      log('audio', id + (r ? '' : ' (missing)'))
      return r
    }
    game.mulle.playAudio.__dbg = true
  }
  setInterval(wrapAudio, 500)

  const until = async (cond, timeout = 15000, step = 100) => {
    const start = performance.now()
    while (performance.now() - start < timeout) {
      const value = cond()
      if (value) return value
      await sleep(step)
    }
    return false
  }

  // ---- state ----
  const objectsOnMap = () => {
    const s = scene()
    if (!s.mapObjects) return []
    const c = s.driveCar
    const here = c && c.showPosition()
    return s.mapObjects.list.filter(o => o.id !== undefined && o.def).map(o => ({
      id: o.id,
      type: o.def.type,
      x: o.x,
      y: o.y,
      dist: here ? Math.round(here.distance(o)) : null,
      inner: o.InnerRadius,
      outer: o.OuterRadius,
      enteredOuter: o.enteredOuter,
      enteredInner: o.enteredInner,
      readyToGo: o.readyToGo,
      canEnter: o.canEnter
    }))
  }

  const state = () => {
    const s = scene()
    const u = user()
    const out = {
      scene: sceneKey(),
      user: u && u.UserId,
      carParts: u && u.Car.Parts.join(','),
      strength: u && u.Car.getProperty('strength'),
      built: u && u.NrOfBuiltCars,
      gifts: u && JSON.stringify(u.gifts)
    }
    if (s && s.driveCar) {
      const c = s.driveCar
      Object.assign(out, {
        map: s.mapCoordinate && [s.mapCoordinate.x, s.mapCoordinate.y],
        mapId: s.mapId,
        pos: [Math.round(c.x), Math.round(c.y)],
        dir: c.direction,
        speed: c.speed,
        altitude: c.altitude,
        fuel: c.fuelCurrent,
        enabled: c.enabled,
        userSteer: c.userSteer,
        tutorial: !!s.tutorial,
        rDests: s.activeWorld && JSON.stringify(s.activeWorld.rDests),
        objects: objectsOnMap()
      })
    }
    return out
  }

  // ---- scene / save control ----
  const go = async (name, wait = 4000) => {
    game.mulle.goto(name)
    await until(() => isReady(name), wait)
    return state()
  }

  const newUser = async (name = 'Dbg' + Date.now() % 10000) => {
    const m = mulle()
    const known = m.findUserName(name)
    m.user = known === null ? m.createUser(name) : m.UsersDB[known]
    return name
  }

  /**
   * Fresh world scene with a working car.
   * opts: car ('weak'|'strong'|'fast' or part id array), map [x,y], pos [x,y], dir (1-16), fuel, built (NrOfBuiltCars)
   */
  const world = async (opts = {}) => {
    const u = user()
    u.Car.Parts = Array.isArray(opts.car) ? opts.car : CAR_PRESETS[opts.car || 'weak']
    u.NrOfBuiltCars = opts.built === undefined ? 4 : opts.built
    mulle().lastSession = null
    game.mulle.goto('world')
    await until(() => isReady('world') && car() && typeof scene().changeMap === 'function' && scene().mapObjects, 8000)
    const s = scene()
    if (s.tutorial) s.endTutorial()
    if (!s.mapId) s.changeMap(s.mapCoordinate, true)
    if (opts.map) teleport(opts)
    else if (opts.pos) teleport({ map: [s.mapCoordinate.x, s.mapCoordinate.y], ...opts })
    return state()
  }

  const teleport = ({ map, pos, dir, fuel }) => {
    const s = scene()
    const c = s.driveCar
    if (map) s.changeMap({ x: map[0], y: map[1] }, true)
    if (pos) c.setCoordinate({ x: pos[0], y: pos[1] })
    if (dir) c.setDirection(dir)
    c.previousPosition.set(c.x, c.y)
    c.enabled = true
    if (fuel !== undefined) c.fuelCurrent = fuel
    return state()
  }

  // ---- autopilot ----
  let autopilot = null
  const stopDrive = () => {
    if (!autopilot) return
    const { s, orig } = autopilot
    s.readControls = orig
    autopilot = null
    const c = s.driveCar
    if (c && c.userSteer) { c.Steering = 0; c.changeSpeed(0); s.lastAccelInput = 0 }
  }

  const directionTo = (from, to) => {
    const angle = Math.atan2(to.x - from.x, from.y - to.y)
    return (Math.round(angle * 8 / Math.PI) + 16) % 16 || 16
  }

  /**
   * Drive the car to a point on the current map. Resolves with why it stopped:
   * 'arrived', 'scene:<name>' (a map object started a scene), 'timeout', or 'stuck'.
   * Steers through the scene's control reader, so a map object that takes program control stops it.
   */
  const drive = async (x, y, { timeout = 20000, radius = 6 } = {}) => {
    stopDrive()
    const startScene = sceneKey()
    // Feed steering through the scene's own control reader, like a player holding keys.
    // Once a map object takes program control, the reader is no longer called, as in the real game.
    const s = scene()
    const orig = s.readControls
    autopilot = { s, orig }
    s.readControls = function () {
      const cc = this.driveCar
      const want = directionTo(cc.showPosition(), { x, y })
      const diff = ((want - cc.direction + 24) % 16) - 8
      cc.Steering = diff === 0 ? 0 : Math.sign(diff)
      cc.keySteer = true
      if (this.lastAccelInput !== 1) cc.changeSpeed(1)
      this.lastAccelInput = 1
    }
    const result = await until(() => {
      if (sceneKey() !== startScene) return 'scene:' + sceneKey()
      const cc = car()
      if (!cc.enabled) return 'disabled'
      if (cc.showPosition().distance({ x, y }) <= radius) return 'arrived'
      return false
    }, timeout, 50)
    if (sceneKey() === startScene) stopDrive()
    else autopilot = null
    return result || 'timeout'
  }

  // ---- map objects ----
  const findObjectMaps = id => {
    const s = scene()
    const w = s.activeWorld
    const maps = []
    const rd = w.rDests && w.rDests[id]
    if (rd) {
      const map = w.getMap(rd.x, rd.y)
      const entry = map.objects.find(o => o[0] === Number(id))
      if (entry) maps.push({ x: rd.x, y: rd.y, point: entry[1] })
      return maps
    }
    // fixed objects: scan the world grid
    for (let y = 1; y <= w.map.length; y++) {
      for (let x = 1; x <= w.map[y - 1].length; x++) {
        const map = w.getMap(x, y)
        if (!map || !map.objects) continue
        const entry = map.objects.find(o => o[0] === Number(id))
        if (entry) maps.push({ x, y, point: entry[1] })
      }
    }
    return maps
  }

  const topoCoord = v => Math.trunc((Math.trunc(v) - 4) / 2)
  /** Terrain value at a screen position of the current map (240+ is wall). */
  const terrain = (x, y) => {
    const c = car()
    return c.pixel(topoCoord(x), topoCoord(y))
  }
  /** True when every sampled point on the straight line between two screen points is passable. */
  const lineClear = (a, b) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2)
    for (let i = 0; i <= steps; i++) {
      const x = a.x + (b.x - a.x) * i / steps
      const y = a.y + (b.y - a.y) * i / steps
      if (terrain(x, y) >= 240) return false
    }
    return true
  }

  /**
   * Put the car `dist` px from object `id` on the right map.
   * Without `angle` it picks the first angle (0, 45, 90 ...) with a clear straight line to the object.
   */
  const near = (id, { dist = 90, angle } = {}) => {
    const hit = findObjectMaps(id)[0]
    if (!hit) throw new Error('object ' + id + ' not found on any map')
    teleport({ map: [hit.x, hit.y] })
    const angles = angle === undefined ? Array.from({ length: 24 }, (_, i) => i * 15) : [angle]
    const dists = angle === undefined ? [dist, dist - 15, dist - 30, dist - 45].filter(d => d >= 30) : [dist]
    for (const d of dists) {
      for (const a of angles) {
        const rad = a * Math.PI / 180
        const pos = { x: Math.round(hit.point.x + Math.sin(rad) * d), y: Math.round(hit.point.y - Math.cos(rad) * d) }
        if (angle === undefined && (terrain(pos.x, pos.y) >= 240 || !lineClear(pos, hit.point))) continue
        teleport({ pos: [pos.x, pos.y], dir: directionTo(pos, hit.point) })
        return { map: [hit.x, hit.y], object: hit.point, pos: [pos.x, pos.y], angle: a, dist: d }
      }
    }
    throw new Error('no clear approach to object ' + id + ' at distance ' + dist)
  }

  /** Approach object `id` from `dist` px away, drive onto it, report what happened. */
  const visit = async (id, opts = {}) => {
    const where = near(id, opts)
    await sleep(600)
    const before = objectsOnMap().find(o => o.id === Number(id))
    const trace = []
    const sampler = setInterval(() => {
      const c = car()
      const o = objectsOnMap().find(x => x.id === Number(id))
      if (!c || sceneKey() !== 'world') return
      trace.push([scene().mapCoordinate.x + ',' + scene().mapCoordinate.y, Math.round(c.x) + ',' + Math.round(c.y), c.speed, 'dir' + c.direction, o ? 'd' + o.dist + (o.enteredOuter ? ' O' : '') + (o.enteredInner ? ' I' : '') + (o.readyToGo ? ' R' : '') : 'noobj'].join(' | '))
    }, 250)
    const result = await drive(where.object.x, where.object.y, { timeout: opts.timeout || 15000, radius: (before && before.inner ? before.inner : 25) - 1 })
    clearInterval(sampler)
    let finalResult = result
    if (result === 'arrived' || result === 'disabled') {
      const startScene = sceneKey()
      // the object plays its voice line first, then starts its scene
      const changed = await until(() => sceneKey() !== startScene && sceneKey(), opts.settle || 10000, 100)
      finalResult = changed ? 'scene:' + changed : result + ', no scene'
    }
    const obj = scene().mapObjects && scene().mapObjects.list.find(o => o.id === Number(id))
    const internals = obj && {
      voicePending: obj.voicePending,
      effectPlaying: !!(obj.effect && obj.effect.isPlaying),
      medalPlaying: mulle().medalPlaying,
      carEnabled: car().enabled
    }
    return { result: finalResult, scene: sceneKey(), where, before, after: objectsOnMap().find(o => o.id === Number(id)), internals, trace, state: state() }
  }

  // ---- inventory / progress ----
  const dbg = {
    help () {
      return Object.keys(dbg).filter(k => k !== 'help').map(k => k + ': ' + (dbg[k].doc || '')).join('\n')
    },
    state,
    log: (n = 40, type) => events.filter(e => !type || e.type === type).slice(-n),
    clearLog: () => { events.length = 0 },
    until,
    sleep,
    go,
    newUser,
    world,
    teleport,
    near,
    terrain,
    lineClear,
    visit,
    drive,
    stop: stopDrive,
    objects: objectsOnMap,
    findObject: findObjectMaps,
    /** Set the car from a preset name or part id list; restarts nothing, call world() after. */
    car: preset => { user().Car.Parts = Array.isArray(preset) ? preset : CAR_PRESETS[preset]; return user().Car.Parts },
    presets: CAR_PRESETS,
    fuel: (amount = 100) => { const c = car(); c.fuelCurrent = amount; c.fuelMax = Math.max(c.fuelMax, amount); return c.fuelCurrent },
    skipTutorial: () => { const s = scene(); if (s.tutorial) s.endTutorial() },
    cache: name => { user().Car.addCache(name); user().save(); return user().Car.hasCache(name) },
    hasCache: name => user().Car.hasCache(name),
    clearCaches: () => { user().Car.CacheList = {}; user().save() },
    giveJunk: (id, pile = 'yard') => { const ok = addJunkPart(game, pile, id); user().save(); return ok },
    gift: id => { user().gifts.push([id]); user().save(); return user().gifts },
    visited: id => user().setVisited(id),
    built: n => { user().NrOfBuiltCars = n; user().save(); return n },
    figge: async () => { await go('garage'); user().figgeIsComing = true; scene().figge(); return state() },
    /** Current scene key, or null. */
    scene: sceneKey,
    /** Resolves after 2 animation frames once scene `key` is created and the loader is idle. */
    ready: async (key, timeout = 20000) => {
      const ok = await until(() => isReady(key), timeout, 50)
      if (!ok) throw new Error('scene ' + key + ' not ready, current: ' + sceneKey())
      await frame(); await frame()
      return true
    },
    /**
     * Go to scene `key` and stop the game loop the moment the scene is created, before its first update.
     * Then advance `frames` steps of 1/60 s. Timers and animations reach the same state on every run, whatever the load.
     * Works for scenes that load assets first (create runs outside a game step).
     */
    enter: async (key, frames = 0) => {
      const created = new Promise(resolve => game.scene.getScene(key).events.once('create', () => { game.loop.sleep(); resolve() }))
      game.mulle.goto(key)
      await created
      for (let i = 0; i < frames; i++) game.step(performance.now(), 1000 / 60)
      return true
    },
    freeze: () => { game.loop.sleep(); return true },
    unfreeze: () => { game.loop.wake(); return true },
    step: () => { game.step(performance.now(), 1000 / 60); return true },
    /** PNG data URL of the backbuffer. */
    snapshot: () => game.canvas.toDataURL('image/png'),
    /** Pointer position in 640x480 game pixels. */
    pointer: () => { const p = pointerWorld(scene()); return [Math.round(p.x), Math.round(p.y)] },
    fps: () => game.loop.actualFps,
    textureMB: () => Math.round(textureBytes(game) / 1048576),
    /** Junk parts as [{id, x, y}]. */
    junkParts: () => scene().junkParts.list.map(p => ({ id: p.part_id, x: p.x, y: p.y })),
    /** Time scale: 1 normal. Values below 1 run game logic faster. */
    speed: factor => {
      const s = scene()
      s.time.timeScale = s.tweens.timeScale = s.anims.globalTimeScale = 1 / factor
      return factor
    },
    /** Skip long voice lines: audio callbacks fire after `ms` instead of the real duration. */
    shortTalk: (ms = 150) => {
      const orig = game.mulle.playAudio
      if (orig.__short) return 'already on'
      const wrapped = function (id, cb) {
        const r = orig.call(this, id, null)
        if (r && cb) {
          // Real playback still runs; stop it early so onStop fires the callbacks.
          setTimeout(() => { if (r.isPlaying) r.stop() }, ms)
          onSoundEnd(r, cb)
        }
        return r
      }
      wrapped.__dbg = true
      wrapped.__short = true
      wrapped.__orig = orig
      game.mulle.playAudio = wrapped
      return 'on'
    },
    longTalk: () => {
      const cur = game.mulle.playAudio
      if (cur.__orig) game.mulle.playAudio = cur.__orig
      return 'off'
    },
    eval: code => (0, eval)(code),
    game
  }
  const docs = {
    state: 'snapshot of scene, car, map objects',
    log: 'log(n, type) recent events: scene, audio, error, exception',
    world: 'world({car, map, pos, dir, fuel, built}) fresh world scene, working car, no tutorial',
    near: 'near(id, {dist, angle}) teleport next to map object id',
    visit: 'visit(id, opts) approach and drive onto object, report result',
    drive: 'drive(x, y, opts) autopilot to point on this map',
    teleport: 'teleport({map, pos, dir, fuel})',
    shortTalk: 'shortTalk(ms) make voice lines end after ms; longTalk() restores',
    speed: 'speed(0.25) run game logic faster',
    scene: 'scene() current scene key or null',
    ready: 'ready(key, timeout) resolves when scene key is created and idle',
    freeze: 'freeze() stop the game loop; step() advances one frame; unfreeze() resumes',
    enter: 'enter(key, frames) go to a scene, freeze before its first update, then step `frames` times (deterministic snapshots)',
    step: 'step() advance one frame while frozen',
    snapshot: 'snapshot() PNG data URL of the canvas',
    pointer: 'pointer() [x, y] in 640x480 game pixels',
    fps: 'fps() frames per second',
    textureMB: 'textureMB() memory of all loaded textures',
    junkParts: 'junkParts() [{id, x, y}] of the junk scene parts, bottom first',
    figge: 'figge() open garage and run Staf Schroot',
    car: 'car(preset|parts) set car parts; presets in dbg.presets',
    cache: 'cache(name) add a car cache flag (e.g. #TreeInRoad)'
  }
  for (const k in docs) dbg[k].doc = docs[k]

  window.dbg = dbg
  console.info('[debug] window.dbg ready; dbg.help() lists tools')
}
