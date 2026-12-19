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
  constructor (game, id, pos, opt, car) {
    super(game, pos.x, pos.y)
    this.id = id
    this.opt = opt || {}
    const def = this.def = game.mulle.ObjectsDB[id]
    const matched = (def.IfFound === '#NoDisplay' || def.IfFound === '#NoEnter') && found(game.mulle.user, def.CheckFor)
    this.enabled = !(matched && def.IfFound === '#NoDisplay')
    if (!this.enabled) return
    this.canEnter = !(matched && def.IfFound === '#NoEnter')
    this.InnerRadius = typeof this.opt.InnerRadius === 'number' ? this.opt.InnerRadius : def.InnerRadius
    this.OuterRadius = typeof this.opt.OuterRadius === 'number' ? this.opt.OuterRadius : def.OuterRadius
    this.outer = new Phaser.Circle(this.x, this.y, this.OuterRadius * 2)
    this.inner = new Phaser.Circle(this.x, this.y, this.InnerRadius * 2)
    this.animationHelper = new ObjectAnimation(this)
    this.destination = def.type === '#dest' || def.type === '#rdest'
    const distance = car.showPosition().distance(this.position)
    this.enteredOuter = this.destination && distance <= this.OuterRadius
    this.enteredInner = this.destination && distance <= this.InnerRadius
    // A car returning from a movie must leave the outer radius before another visit.
    this.readyToGo = !this.enteredOuter
    if (def.CustomObject) Object.assign(this, handlers[def.CustomObject])
    if (this.onCreate) this.onCreate(car)
    else this.animationHelper.play('normal')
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
    const distance = car.showPosition().distance(this.position)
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
    if (scene === 'yard' || scene === 'garage') car.state.removeSession()
    else car.state.saveSession(this)
    mulle.SetWhenDone = this.def.SetWhenDone
    mulle.activeCutscene = '00b008v0'
    this.game.state.start(scene)
  }

  destroy () {
    if (this.onDestroy) this.onDestroy()
    super.destroy()
  }
}

export default MulleMapObject
