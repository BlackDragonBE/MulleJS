import Phaser from 'phaser'
'use strict'

import MulleSprite from 'objects/sprite'
import ObjectAnimation from './mapobjects/animation'
import Cows from './mapobjects/Cows'
import Goats from './mapobjects/Goats'
import Ferry from './mapobjects/Ferry'
import Gas from './mapobjects/Gas'
import Racing from './mapobjects/Racing'
import WBridge from './mapobjects/WBridge'
import CBridge from './mapobjects/CBridge'
import FarAway from './mapobjects/FarAway'
import Picture from './mapobjects/Picture'
import Hill from './mapobjects/Hill'
import Stop from './mapobjects/Stop'
import Sound from './mapobjects/Sound'
import Teleport from './mapobjects/Teleport'

const handlers = { Cows, Goats, Ferry, Gas, Racing, WBridge, CBridge, FarAway, Picture, Hill, Stop, Sound, Teleport }

function found (user, check) {
  return (check.Cache && check.Cache.some(key => user.Car.hasCache(key))) ||
    (check.Medals && check.Medals.some(id => user.Car.hasMedal(id))) ||
    (check.UserStuff && check.UserStuff.some(key => user.hasStuff(key))) ||
    (check.Missions && check.Missions.some(id => user.isMissionCompleted(id))) ||
    (check.Parts && !user.getOnePart(check.Parts))
}

class MulleMapObject extends MulleSprite {
  constructor (scene, id, pos, opt, car) {
    super(scene, pos.x, pos.y)
    this.id = id
    this.opt = opt || {}
    // Display objects that belong to this one (Racing board), kept next to it in the map container
    this.extras = []
    const def = this.def = this.game.mulle.ObjectsDB[id]
    const matched = (def.IfFound === '#NoDisplay' || def.IfFound === '#NoEnter') && found(this.game.mulle.user, def.CheckFor)
    this.enabled = !(matched && def.IfFound === '#NoDisplay')
    if (!this.enabled) return
    this.canEnter = !(matched && def.IfFound === '#NoEnter')
    this.InnerRadius = typeof this.opt.InnerRadius === 'number' ? this.opt.InnerRadius : def.InnerRadius
    this.OuterRadius = typeof this.opt.OuterRadius === 'number' ? this.opt.OuterRadius : def.OuterRadius
    this.outer = new Phaser.Geom.Circle(this.x, this.y, this.OuterRadius)
    this.inner = new Phaser.Geom.Circle(this.x, this.y, this.InnerRadius)
    this.animationHelper = new ObjectAnimation(this)
    this.destination = def.type === '#dest' || def.type === '#rdest'
    const distance = car.showPosition().distance(this)
    this.enteredOuter = this.destination && distance <= this.OuterRadius
    this.enteredInner = this.destination && distance <= this.InnerRadius
    // A car returning from a movie must leave the outer radius before another visit.
    this.readyToGo = !this.enteredOuter
    if (def.CustomObject) Object.assign(this, handlers[def.CustomObject])
    if (this.onCreate) this.onCreate(car)
    else this.animationHelper.play('normal')
  }

  /**
   * Put the object into the map container, optionally at an index, with its extras directly above it
   * @param {Phaser.GameObjects.Container} container
   * @param {number} [index]
   */
  addTo (container, index) {
    this.scene.add.existing(this)
    if (index === undefined) container.add(this)
    else container.addAt(this, index)
    let at = container.getIndex(this) + 1
    for (const extra of this.extras) {
      this.scene.add.existing(extra)
      container.addAt(extra, at++)
    }
  }

  directionTo (from, to) {
    const angle = Math.atan2(to.x - from.x, from.y - to.y)
    return (Math.round(angle * 8 / Math.PI) + 16) % 16 || 16
  }

  playEffect (slot) {
    if (!this.effect || !this.effect.isPlaying) this.effect = this.game.mulle.playAudio(this.def.Sounds[slot])
  }

  step (car) {
    this.animationHelper.step()
    const distance = car.showPosition().distance(this)
    const outer = distance <= this.OuterRadius
    const inner = distance <= this.InnerRadius
    if (outer && !this.enteredOuter) {
      this.enteredOuter = true
      if (this.destination) {
        this.animationHelper.play('Outer')
        this.voicePending = true
      } else if (this.onEnterOuter) this.onEnterOuter(car)
    }
    if (inner !== this.enteredInner) {
      this.enteredInner = inner
      if (inner) {
        if (this.destination && this.readyToGo && this.canEnter) {
          car.programControl(true)
          car.setSpeed(0)
          car.Steering = 0
          this.game.mulle.user.setVisited(Number(this.def.DirResource))
        } else if (this.onEnterInner) this.onEnterInner(car)
      } else if (this.onExitInner) this.onExitInner(car)
    }
    if (!outer && this.enteredOuter) {
      this.enteredOuter = false
      if (this.destination) {
        this.readyToGo = true
        this.animationHelper.play('normal')
      } else if (this.onExitOuter) this.onExitOuter(car)
    }
    if (this.destination && outer && this.readyToGo) this.visit(car)
    if (this.onStep) this.onStep(car)
  }

  visit (car) {
    const mulle = this.game.mulle
    if (this.voicePending) {
      if (mulle.medalPlaying) return
      this.voicePending = false
      const slot = this.canEnter ? 0 : 1
      if (this.def.Sounds[slot]) this.playEffect(slot)
    }
    if (!this.enteredInner || !this.canEnter || (this.effect && this.effect.isPlaying)) return
    this.readyToGo = false
    car.enabled = false
    if (car.engineAudio) car.engineAudio.stop()
    const scene = mulle.scenes[this.def.DirResource]
    if (scene === 'yard' || scene === 'garage') car.scene.removeSession()
    else car.scene.saveSession(this)
    mulle.SetWhenDone = this.def.SetWhenDone
    mulle.activeCutscene = '00b008v0'
    this.game.mulle.goto(scene)
  }

  destroy (fromScene) {
    if (!this.scene) return
    if (this.onDestroy) this.onDestroy()
    for (const extra of this.extras) extra.destroy()
    super.destroy(fromScene)
  }
}

export default MulleMapObject
