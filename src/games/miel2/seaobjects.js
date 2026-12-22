// Movie 05: Dir.goThroughObjects, Object / Destination and the CDDATA object scripts.
import { random } from './junkview'
import { calcDirection, correctDirection, velocity } from './motion'
import { getLevel } from './weather'
import SeaObjectRace from './seaobjectrace'

const BOB = [0, 0, 1, 1, 1, 0, 0, 0, 0, 0, -1, -1, -1, 0, 0, 0]
const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const symbol = name => name.slice(1).toLowerCase()

// Only #NoDisplay checks gate the objects in the shipped database. Other CheckFor
// entries belong to the destination movies themselves, not to the approach.
function visible (scene, data, options) {
  const { user } = scene.game.mulle
  if (data.CustomObject === 'Racing') {
    const mission = data.SetWhenDone.Missions[0]
    return user.isMissionGiven(mission) || user.isMissionCompleted(mission)
  }
  if (data.IfFound !== '#NoDisplay' || !data.CheckFor) return true
  const checks = data.CheckFor
  if (checks.NotGivenMissions?.some(id => !user.isMissionGiven(id))) return false
  if (checks.Inventory?.some(name => user.isInInventory(symbol(name)))) return false
  if (checks.BoatProp?.some(name => !(scene.craft.props[symbol(name)] > 0))) return false
  if (checks.Parts?.includes('#Random')) {
    const parts = scene.game.cache.json.get('DatacstDB').ExternalPartsDB.Random
    if (!parts.some(id => !user.gotPart(id))) return false
  }
  if (data.CustomObject === 'Pickup') {
    const levels = options.Level ?? checks.Level
    if (levels && !levels.includes(getLevel(user))) return false
  }
  return true
}

function checkRadius (o, craft) {
  const points = o.options.CheckPoints
  let d = distanceSquared(craft, o.loc)
  if (points) {
    d = Infinity
    for (const point of points) d = Math.min(d, distanceSquared(craft, point))
  }
  o.outer = d <= o.outerSquared
  o.inner = o.kind === 'Bridge' ? d < o.innerSquared : d <= o.innerSquared
}

function draw (scene, o, name) {
  return scene.setMember(o.channel, name).setPosition(o.loc.x, o.loc.y)
}

function animate (scene, o) {
  if (o.frames.length > 1) {
    o.frame = (o.frame + 1) % o.frames.length
    draw(scene, o, o.frames[o.frame])
  }
}

function randomAnim (scene, o) {
  if (o.wait) {
    o.wait--
  } else if (++o.ticks === (o.options.Rate ?? 1)) {
    o.ticks = 0
    if (o.frame === o.frames.length) {
      o.frame = 0
      o.wait = o.delay + random(o.delay)
      scene.setMember(o.channel, 'Dummy')
    } else draw(scene, o, o.frames[o.frame++])
  }
}

// The first compass in the movie starts at member 469. Later members duplicate
// the names, and the individual rotation frames do not have unique names.
function compass (scene, o) {
  const { direction } = scene.craft
  if (o.heading === undefined || o.direction === direction) return
  o.direction = direction
  const relative = correctDirection(direction - o.heading)
  const { byFileNum } = scene.game.mulle.director
  const bottom = byFileNum.get('05.DXR_' + (468 + direction))
  const round = byFileNum.get('05.DXR_' + (484 + relative))
  scene.lingoSprite(o.channel).setTexture(bottom.key, bottom.name).setPosition(320, 240).setVisible(true)
  scene.lingoSprite(o.channel + 1).setTexture(round.key, round.name).setPosition(320, 240).setVisible(true)
}

function maelstrom (craft, loc) {
  const x = craft.x - loc.x
  const y = craft.y - loc.y
  const radius = Math.hypot(x, y)
  if (!radius) return
  const sin = Math.sin(2 / radius)
  const cos = Math.cos(2 / radius)
  craft.driftX += y * sin + x * cos - x
  craft.driftY += y * cos - x * sin - y
}

export default class SeaObjects {
  constructor (scene) {
    this.scene = scene
    this.items = []
    this.paused = false
  }

  load () {
    const { scene } = this
    const { craft, sea } = scene
    for (const o of this.items) {
      o.race?.destroy()
      for (let n = 0; n < o.count; n++) scene.setMember(o.channel + n, 'Dummy')
    }
    this.items.length = 0
    if (this.paused) this.resume()
    craft.noMotor = false
    craft.freeZone = false
    let under = 36
    let over = 45
    for (const [id, loc, options = {}] of sea.map.objects) {
      const data = scene.game.mulle.ObjectsDB[id]
      if (data.type === '#rdest') {
        const map = sea.rDests[id]
        if (map?.x !== sea.x || map.y !== sea.y) continue
      }
      if (!visible(scene, data, options)) continue
      const { Over = 0, Under = 0 } = data.SpriteInfo
      const o = {
        data,
        loc,
        options,
        kind: data.CustomObject || 'Destination',
        channel: Over ? over : under,
        count: Over || Under,
        frames: options.FrameList ?? data.FrameList.normal,
        frame: 0,
        ticks: 0,
        innerSquared: (options.Radius ?? options.InnerRadius ?? data.InnerRadius) ** 2,
        outerSquared: (options.OuterRadius ?? data.OuterRadius) ** 2,
        inner: false,
        outer: false,
        cooldown: 0
      }
      under += Under
      over += Over
      this.init(o)
      this.items.push(o)
    }
  }

  init (o) {
    const { scene } = this
    const { craft } = scene
    switch (o.kind) {
      case 'Destination':
        // A boat launched at the quay (or returning from a movie) must sail
        // clear of its outer circle before the destination is armed again.
        checkRadius(o, craft)
        o.ready = !o.outer
        draw(scene, o, o.frames[0])
        break
      case 'Picture':
      case 'Pickup':
      case 'Bridge':
        o.sprite = draw(scene, o, o.frames[0])
        break
      case 'Gas':
        if (o.options.Show) draw(scene, o, o.options.Show)
        break
      case 'RandomAnim':
        o.delay = o.options.Wait ?? 400
        o.wait = o.delay + random(o.delay)
        break
      case 'FogEdge':
        o.bounds = scene.setMember(o.channel, o.options.Pic).setPosition(320, 240).getBounds()
        break
      case 'Compass':
        if (!craft.props.compass) {
          scene.makeMulleTalk('05d005v0')
          break
        }
        o.heading = calcDirection(craft.x, craft.y, o.loc.x, o.loc.y)
        if (scene.game.mulle.enteredObjectId === 26) o.heading = correctDirection(o.heading + 8)
        else scene.makeMulleTalk('05d057v0')
        scene.setMember(o.channel + 2, 'CompassNeedle').setPosition(320, 240)
        compass(scene, o)
        break
      case 'Maelstrom':
        draw(scene, o, 'MaelstromPic')
        break
      case 'Stream': {
        const v = velocity(o.options.Dir ?? 8)
        const speed = o.options.Speed ?? 2
        o.dx = v.x * speed / 100
        o.dy = v.y * speed / 100
        break
      }
      case 'Racing':
        o.race = new SeaObjectRace(scene, o)
        break
    }
  }

  // Program control lasts until the effect or speech ends. Keep the specific
  // sound handle: unrelated effects may still be playing when it finishes.
  pause (sound, first = 0, count = 0) {
    this.sound = sound
    this.first = first
    this.count = count
    this.paused = true
  }

  resume () {
    for (let i = 0; i < this.count; i++) this.scene.setMember(this.first + i, 'Dummy')
    this.count = 0
    this.sound = null
    this.paused = false
  }

  medal (id, sound) {
    const { scene } = this
    const { mulle } = scene.game
    const { medals } = mulle.user.boat
    if (medals.includes(id)) return
    medals.push(id)
    mulle.saveData()
    scene.setMember(91, '33b019v0').setPosition(320, 202)
    scene.setMember(92, '00n003v0-1').setPosition(320, 202)
    scene.setMember(93, '33b020v0').setPosition(320, 202)
    this.pause(scene.play(sound, 'OPEFFECT'), 91, 3)
  }

  loop () {
    if (this.paused) {
      if (this.sound?.isPlaying) return
      this.resume()
    }
    for (const o of this.items) {
      if (o.done) continue
      this.step(o)
      if (this.paused) break
    }
  }

  step (o) {
    const { scene } = this
    const { craft } = scene
    const { props } = craft
    switch (o.kind) {
      case 'Picture': return animate(scene, o)
      case 'RandomAnim': return randomAnim(scene, o)
      case 'Compass': return compass(scene, o)
      case 'FogEdge':
        if (o.bounds.contains(craft.x, craft.y)) {
          scene.makeMulleTalk(props.compass ? '05d006v0' : '05d005v0')
          o.done = true
        }
        return
    }
    const wasInside = o.inner
    const wasNear = o.outer
    checkRadius(o, craft)
    if (o.cooldown) o.cooldown--
    switch (o.kind) {
      case 'Destination': return this.destination(o, wasNear)
      case 'Racing': return o.race.loop(wasInside)
      case 'Pickup':
        o.sprite.setY(o.loc.y + BOB[++o.ticks % BOB.length])
        if (o.inner && !wasInside) this.pickup(o)
        break
      case 'Gas':
        if (o.inner && !wasInside && props.fuelconsumption > 0) {
          craft.speed = 0
          craft.stopMotor()
          craft.fuel = craft.gaugeMax = craft.maxFuel
          this.pause(scene.play(o.data.Sounds[0], 'OPEFFECT'))
        } else if (!o.inner && o.outer && !wasNear && !o.told) {
          scene.makeMulleTalk(o.data.Sounds[random(o.data.Sounds.length - 1)])
          o.told = true
        }
        break
      case 'MulleComment':
        if (o.inner) {
          scene.makeMulleTalk(o.options.Sound)
          o.done = true
        }
        break
      case 'Stream':
        if (o.outer) {
          craft.driftX += o.dx
          craft.driftY += o.dy
        }
        break
      case 'Maelstrom':
        if (o.outer) maelstrom(craft, o.loc)
        break
      case 'NoMotor':
        if (o.inner && !wasInside) {
          craft.noMotor = true
          if (craft.type !== 'Motor' && !o.cooldown) scene.makeMulleTalk(o.data.Sounds[0])
        }
        if (o.inner && craft.type === 'Motor') this.block(o, wasInside)
        break
      case 'Bridge':
        animate(scene, o)
        if (o.inner && props.sailwithpole) this.block(o, wasInside)
        break
      case 'RiverEnter':
        if (o.inner && props.realdepth > 8) this.block(o, wasInside)
        break
      case 'Reef':
        if (o.inner && props.realdepth > (o.options.Depth ?? 4)) this.block(o, wasInside)
        break
    }
  }

  block (o, wasInside) {
    const { scene } = this
    const { craft } = scene
    if (!wasInside) {
      if (!o.cooldown && o.data.Sounds.length) {
        scene.makeMulleTalk(o.data.Sounds[o.kind === 'NoMotor' ? random(2) : 0])
      }
      o.cooldown = 100
      craft.stepback(2)
      o.x = craft.x
      o.y = craft.y
    }
    craft.x = o.x
    craft.y = o.y
    craft.speed = 0
  }

  pickup (o) {
    const { scene } = this
    const { craft } = scene
    o.done = true
    scene.setMember(o.channel, 'Dummy')
    for (const item of o.data.SetWhenDone.Inventory) scene.game.mulle.user.setInInventory(symbol(item))
    scene.game.mulle.saveData()
    if (scene.makeMulleTalk(o.data.Sounds[0])) {
      craft.speed = 0
      craft.stopMotor()
      scene.setMember(75, o.data.FrameList.Trans).setPosition(320, 200)
      this.pause(scene.talkSound, 75, 1)
    }
  }

  destination (o, wasNear) {
    const { scene } = this
    const { craft } = scene
    if (o.outer !== wasNear) {
      craft.freeZone = o.outer
      if (!o.outer) o.ready = true
      o.frames = o.outer ? o.data.FrameList.Outer : o.data.FrameList.normal
      o.frame = 0
      draw(scene, o, o.frames[0])
    } else animate(scene, o)
    if (!o.ready || !o.outer) return
    if (!o.told) {
      o.told = true
      if (o.data.Sounds.length && scene.makeMulleTalk(o.data.Sounds[0])) o.speech = scene.talkSound
    }
    if (!o.inner) return
    craft.speed = 0
    craft.stopMotor()
    if (o.speech?.isPlaying) {
      this.pause(o.speech)
      return
    }
    o.ready = false
    scene.game.mulle.enteredObjectId = o.data.ObjectId
    if (o.data.DirResource === '04') scene.home()
    else scene.destination(o.data.DirResource)
  }
}
