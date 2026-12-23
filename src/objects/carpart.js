/**
 * MulleCarPart object
 * @module objects/carpart
 */
'use strict'

import MulleSprite from 'objects/sprite'
import { toTop } from '../engine/display'
import { carries, heldPoint, isTap, withinTap } from '../input/tap'

// Drop targets keep their hit area in frame space (top left of the image)
function overTarget (t, pointer) {
  return !!(t.input && t.input.hitArea) &&
    t.input.hitArea.contains(pointer.worldX - (t.x - t.displayOriginX), pointer.worldY - (t.y - t.displayOriginY))
}

/**
 * Mulle sprite, extension of phaser sprite
 * @extends MulleSprite
 */
class MulleCarPart extends MulleSprite {
  /**
   * Create car part
   * @param  {Phaser.Scene} scene    Scene that owns the part
   * @param  {number}      part_id   Junk part ID
   * @param  {number}      x         x position
   * @param  {number}      y         y position
   * @param  {boolean}     noPhysics Disable physics
   * @return {void}
   */
  constructor (scene, part_id, x, y, noPhysics = false) {
    super(scene, x, y)

    this.part_id = part_id

    this.car = null

    this.canAttach = false
    this.activeMorph = null
    this.activeView = null
    this.noAttach = false
    this.snapSound = false

    this.justDetached = false
    // the part id it had on the car, when it was just taken off
    this.cameFrom = null

    // PartsCommon: a part that was just taken off the car snaps again only after it left its snap area
    this.noSnapUntilLeave = false

    this.protestTimer = null
    this.hintTimer = null

    this.groundSound = false

    this.noPhysics = noPhysics

    this.fallTimer = null
    this.velV = 0

    // snap preview sprites on the car layers (PartsCommon.showUseView)
    this.previewHit = null
    this.previews = []

    this.grabPoint = { x: 0, y: 0 }

    this.dropTargets = []

    // a part in a pile container is drawn above everything else while it is dragged
    this.liftOnDrag = false
    this.liftedFrom = null

    this.dragTicks = 0

    if (!this.game.mulle.PartsDB[ this.part_id ]) {
      console.error('invalid part', this.part_id)
      return
    }

    this.partData = this.game.mulle.getPart(this.part_id)

    // this.sound_grab = "00e004v0";
    this.sound_floor = '00e001v0'
    this.sound_attach = '03e003v0'

    var weight = this.getProperty('weight')
    this.sound_external = weight >= 4 ? '00e006v0' : weight >= 2 ? '00e005v0' : '00e004v0'

    // console.log(this.part_id, 'weight', weight);

    if (weight) {
      /*
        "00e001v0" // light floor
        "00e002v0" // medium floor
        "00e003v0" // heavy floor

        "00e004v0" // light lower
        "00e005v0" // medium lower
        "00e006v0" // heavy lower

        "03e003v0" // light attach
        "03e003v1" // medium attach
        "03e003v2" // heavy attach
      */

      if (weight >= 4) {
        this.sound_attach = '03e003v2'
        this.sound_floor = '00e003v0'
      } else if (weight >= 2) {
        this.sound_attach = '03e003v1'
        this.sound_floor = '00e002v0'
      }
    }

    this.default = {
      junkView: this.game.mulle.getDirectorImage('CDDATA.CXT', this.partData.junkView),
      UseView: this.game.mulle.getDirectorImage('CDDATA.CXT', this.partData.UseView),
      UseView2: this.game.mulle.getDirectorImage('CDDATA.CXT', this.partData.UseView2),
      offset: { ...this.partData.offset }
    }

    this.morphs = null

    // what this part becomes when attached, when it has no morphs: itself
    this.selfCandidate = {
      partId: parseInt(this.part_id, 10),
      partData: this.partData,
      junkView: this.default.junkView,
      UseView: this.default.UseView,
      UseView2: this.default.UseView2,
      offset: this.default.offset
    }

    if (this.partData.MorphsTo) {
      this.morphs = []

      for (let i = 0; i < this.partData.MorphsTo.length; i++) {
        let partId = this.partData.MorphsTo[i]
        let partData = this.game.mulle.getPart(partId)

        // this.morphs.push(partData);

        this.morphs.push({

          partId: partId,
          partData: partData,

          junkView: this.game.mulle.getDirectorImage('CDDATA.CXT', partData.junkView),
          UseView: this.game.mulle.getDirectorImage('CDDATA.CXT', partData.UseView),
          UseView2: this.game.mulle.getDirectorImage('CDDATA.CXT', partData.UseView2),

          offset: { ...partData.offset }

        })
      }
    }


    this.setImage('junkView')

    this.setInteractive()

    scene.input.setDraggable(this, true)


    this.cursor = 'Grab'

    // this.cursorDefault = 'grab';
    // this.cursorGrab = 'grab';

    this.on('pointerover', () => {
      this.game.mulle.cursor.current = 'Grab'
    })

    this.on('pointerout', () => {
      this.game.mulle.cursor.current = null
    })

    // dragging: the part hangs on the pointer by its registration point
    this.on('dragstart', pointer => this.onGrab(pointer))
    this.on('drag', pointer => {
      // PileBH.prepareFrame: a pile part stays put until the mouse leaves the box around the grab point
      if (!this.lifted) {
        if (this.inGrabBox(pointer)) return
        this.lifted = true
      }
      const held = heldPoint(this.scene, pointer)
      this.setPosition(held.worldX, held.worldY)
      this.onMove(held)
    })
    this.on('dragend', pointer => this.onRelease(pointer))

    // console.log('part', this.part_id, this.partData);
  }

  /**
   * Fall to a floor line at 12 Hz (FloorPartBH.exitFrame): velV grows by 8 per frame
   * @param {number} targetY Floor line
   * @param {Object} opts maxVel, clamp, driftLeftOf, maxX, onLand
   */
  fall (targetY, opts = {}) {
    this.stopFall()
    this.velV = 0

    this.fallTimer = this.scene.time.addEvent({ delay: 1000 / 12, loop: true, callback: () => {
      const drift = opts.driftLeftOf && this.x < opts.driftLeftOf

      if (this.y < targetY) {
        this.velV = Math.min(this.velV + 8, opts.maxVel)
        this.y += this.velV
        if (opts.clamp) this.y = Math.min(this.y, targetY)
        if (drift) this.x += 20
        return
      }

      if (drift) {
        this.x += 20
        return
      }

      if (opts.maxX && this.x > opts.maxX) this.x = opts.maxX

      this.stopFall()
      if (!opts.silent) this.game.mulle.playAudio(this.sound_floor)
      if (opts.onLand) opts.onLand(this)
    } })
  }

  stopFall () {
    if (this.fallTimer) {
      this.fallTimer.remove(false)
      this.fallTimer = null
    }
  }

  /**
   * Snap candidate under the pointer, if any
   * @param  {Phaser.Input.Pointer} pointer
   * @return {number|null} Candidate index
   */
  findSnap (pointer) {
    const candidates = this.morphs || [this.selfCandidate]

    for (let i = 0; i < candidates.length; i++) {
      if (!this.checkCanAttach(this.morphs ? i : null)) continue

      const hover = this.snapCenters(candidates[i]).some((m) => {
        return pointer.worldX >= m.x - 40 && pointer.worldX < m.x + 40 && pointer.worldY >= m.y - 40 && pointer.worldY < m.y + 40
      })

      if (hover) return i
    }

    return null
  }

  /**
   * Show the attached views on the car layers while snapped
   * @param {number} hit Candidate index
   */
  showPreview (hit) {
    if (this.previewHit === hit) return

    this.clearPreview()

    const c = (this.morphs || [this.selfCandidate])[hit]
    const snap = this.car.points[c.partData.Requires[0]]
    const x = c.offset.x + snap.offset.x
    const y = c.offset.y + snap.offset.y

    const add = (member, sortIndex) => {
      const sprite = new MulleSprite(this.scene, x, y)
      sprite.setDirectorMember('CDDATA.CXT', member)
      sprite.sortIndex = sortIndex
      this.scene.add.existing(sprite)
      this.car.add(sprite)
      this.previews.push(sprite)
    }

    if (c.partData.UseView) add(c.partData.UseView, snap.fg)
    if (c.partData.UseView2 && snap.bg > -1) add(c.partData.UseView2, snap.bg)

    this.previewHit = hit
    this.alpha = 0
    this.car.sortLayers()
  }

  clearPreview () {
    for (const sprite of this.previews) sprite.destroy()
    this.previews = []
    this.previewHit = null
    this.alpha = 1
  }

  /**
   * Set active image
   * @param {string} name junkView/UseView/UseView2
   */
  setImage (name) {
    var src = this.activeMorph != null ? this.morphs[ this.activeMorph ] : this.default

    if (this.texture.key === src[name].key && this.frame.name === src[name].name) return

    if (this.texture.key === src[name].key) {

      this.setFrame(src[name].name)
    } else {
      this.setTexture(src[name].key, src[name].name)
    }

    this.activeView = name

    console.debug('set image', this.activeMorph, name, src[name].key, src[name].name)
  }

  onMove (pointer) {
    if (this.dropTargets) {
      for (var t of this.dropTargets) {
        // console.log(i, this.dropTargets[i]);

        if (!t[0].input || !t[0].input.hitArea) continue

        if (overTarget(t[0], pointer)) {
          if (!t[0].isHovering) {
            t[0].cursor = t[0].cursorDrag

            t[0].emit('pointerover')

            t[0].isHovering = true

            // this.game.mulle.cursor.add( t[0].cursorDrag );
          }

          break
        } else {
          if (t[0].isHovering) {
            t[0].cursor = t[0].cursorHover

            t[0].emit('pointerout')

            t[0].isHovering = null

            // this.game.mulle.cursor.remove( t[0].cursorDrag );
          }
        }
      }
    }

    if (!this.car) return

    if (!this.justDetached && this.noAttach) {
      this.activeMorph = null
      this.canAttach = false

      if (this.activeView !== 'junkView') this.setImage('junkView')

      return
    }

    // PartsCommon.generateSnapRects: a snap area is a square around the middle of the part when attached
    let hit = this.findSnap(pointer)

    if (this.noSnapUntilLeave) {
      if (hit === null) this.noSnapUntilLeave = false
      else hit = null
    }

    if (hit !== null) {
      this.canAttach = true
      this.activeMorph = this.morphs ? hit : null
      this.showPreview(hit)

      if (!this.snapSound) {
        this.game.mulle.playAudio(this.sound_attach)
        this.snapSound = true
      }
    } else {
      if (this.snapSound) {
        this.game.mulle.playAudio(this.sound_attach)
        this.snapSound = false
      }

      this.canAttach = false
      this.activeMorph = null
      this.clearPreview()
    }
  }

  /**
   * Middle of the attached views of a candidate in game coordinates
   * @param  {Object} candidate Morph or the part itself
   * @return {{x: number, y: number}[]}
   */
  snapCenters (candidate) {
    const snapOffset = this.car.points[candidate.partData.Requires[0]].offset
    const centers = []

    for (const view of [candidate.UseView, candidate.UseView2]) {
      if (!view) continue

      const f = view.frame

      centers.push({
        x: Math.floor(f.width / 2) - f.regpoint.x + this.car.x + candidate.offset.x + snapOffset.x,
        y: Math.floor(f.height / 2) - f.regpoint.y + this.car.y + candidate.offset.y + snapOffset.y
      })
    }

    return centers
  }

  /**
   * Check if part can be attached: all points it requires must still be free
   * @param  {number} morph Morph index
   * @return {boolean}
   */
  checkCanAttach (morph = null) {
    const partData = morph != null && this.morphs ? this.morphs[ morph ].partData : this.partData

    return this.car.areTheseFree(partData.Requires)
  }

  onGrab (pointer) {
    // console.debug('grab part', this);

    this.dragTicks = 0

    if (this.liftOnDrag && this.parentContainer) {
      this.liftedFrom = this.parentContainer
      this.liftedFrom.remove(this)
      this.scene.add.existing(this)
    }
    toTop(this)

    // this.game.mulle.playAudio( this.sound_grab );

    this.groundSound = false

    this.wasFalling = !!this.fallTimer
    this.stopFall()

    // DragPartBH: the part hangs on the mouse by its registration point
    this.grabPoint.x = Math.floor(pointer.worldX)
    this.grabPoint.y = Math.floor(pointer.worldY)
    this.home = { x: this.x, y: this.y }
    // a finger that only taps leaves the part where it is
    this.lifted = !this.noPhysics && !pointer.wasTouch
    if (this.lifted) this.setPosition(pointer.worldX, pointer.worldY)

    if (!this.car) return

    if (this.morphs) {
      var ok = this.morphs.length
      this.morphs.forEach((m, i) => {
        if (!this.checkCanAttach(i)) ok--
      })

      this.noAttach = ok <= 0
    } else {
      this.noAttach = !this.checkCanAttach()
    }

    // DragPartBH.justStarted: no snapping until the cursor left every snap area it started in
    if (!this.noAttach && this.findSnap(heldPoint(this.scene, pointer)) !== null) this.noSnapUntilLeave = true

    this.cancelProtest()

    // GaragePortBH/MulleShopBH.waitForProtest: Mulle protests after about 14 frames at 12 fps
    if (this.noAttach && !this.justDetached) {
      // Not in the original: show why for as long as the part is held. A click for the description is shorter.
      this.hintTimer = this.scene.time.delayedCall(200, () => {
        const variants = this.morphs ? this.morphs.map((m) => m.partData.Requires) : [this.partData.Requires]
        const blockers = this.car.blockingParts(variants)
        this.car.showBlockers(blockers)
        // the held part is often on top of the parts in the way
        if (blockers.length) this.alpha = 0.4
      })
      this.protestTimer = this.scene.time.delayedCall(14 * 1000 / 12, () => {
        this.protestTimer = null
        if (this.game.mulle.actors.mulle) {
          this.game.mulle.actors.mulle.talk('03d04' + this.game.rnd.integerInRange(0, 2) + 'v0')
        }
      })
    }
  }

  /**
   * Start dragging a part that was created while the pointer is already down (detached from the car)
   * @param {Phaser.Input.Pointer} pointer
   */
  startDrag (pointer) {
    const input = this.scene.input
    this.onGrab(pointer)

    const move = p => {
      // a finger that has not moved yet holds the part where it was
      if (p.wasTouch && isTap(this.scene, p)) return
      const held = heldPoint(this.scene, p)
      this.setPosition(held.worldX, held.worldY)
      this.onMove(held)
    }
    const up = p => {
      input.off('pointermove', move)
      this.stopManualDrag = null
      this.onRelease(p)
    }
    this.stopManualDrag = () => {
      input.off('pointermove', move)
      input.off('pointerup', up)
    }
    input.on('pointermove', move)
    input.once('pointerup', up)
  }

  /** The button or finger that holds the part goes up */
  onRelease (pointer) {
    if (carries(this.game) && this.inGrabBox(pointer)) this.startCarry(pointer)
    else this.onDrop(this, pointer)
  }

  /** Keep the part on the pointer until the next click. A second click at the same place puts it back. */
  startCarry (pointer) {
    const scene = this.scene
    const pickedAt = { x: pointer.x, y: pointer.y }
    const move = p => {
      this.setPosition(p.worldX, p.worldY)
      this.onMove(p)
    }
    // on top of everything, so that the click that drops does not press a button underneath
    const catcher = scene.add.zone(0, 0, 640, 480).setOrigin(0).setDepth(1e6).setInteractive()
    catcher.on('pointerdown', move)
    catcher.on('pointerup', p => {
      this.stopManualDrag()
      if (withinTap(p.x - pickedAt.x, p.y - pickedAt.y, scene.scale.displayScale)) this.putBack()
      else this.onDrop(this, p, true)
    })
    scene.input.on('pointermove', move)
    this.stopManualDrag = () => {
      scene.input.off('pointermove', move)
      catcher.destroy()
      this.stopManualDrag = null
      this.game.mulle.carried = null
    }
    this.game.mulle.carried = { part: this, cancel: () => this.putBack(true) }
    move(pointer)
  }

  /** Return a carried part to where it was picked up */
  putBack (silent = false) {
    this.stopManualDrag?.()
    this.cancelProtest()
    this.clearPreview()
    this.canAttach = false
    this.activeMorph = null
    this.snapSound = false
    this.noSnapUntilLeave = false
    this.justDetached = false
    if (!silent) this.playDescription()

    if (this.cameFrom !== null) {
      const { car, cameFrom } = this
      this.destroy()
      car.attach(cameFrom)
      return
    }
    if (this.liftedFrom) {
      this.liftedFrom.add(this)
      this.liftedFrom = null
    }
    this.setImage('junkView')
    this.setPosition(this.home.x, this.home.y)
  }

  cancelProtest () {
    if (this.hintTimer) {
      this.hintTimer.remove(false)
      this.hintTimer = null
      this.alpha = 1
      this.car.clearBlockers()
    }

    if (this.protestTimer) {
      this.protestTimer.remove(false)
      this.protestTimer = null
    }
  }

  destroy (...args) {
    if (this.stopManualDrag) this.stopManualDrag()
    this.cancelProtest()
    this.stopFall()
    this.clearPreview()

    super.destroy(...args)
  }

  /**
   * Debug aid: remember why a drop attached or not (shown by the debug panel, car stats)
   */
  recordDrop (pointer) {
    if (!this.car) return
    this.game.mulle.lastDrop = {
      part: this.part_id,
      attach: !this.noAttach && this.canAttach,
      canAttach: this.canAttach,
      noAttach: this.noAttach,
      previewHit: this.previewHit,
      activeMorph: this.activeMorph,
      noSnapUntilLeave: this.noSnapUntilLeave,
      justDetached: !!this.justDetached,
      snapNow: this.findSnap(pointer),
      pointer: [Math.round(pointer.worldX), Math.round(pointer.worldY)]
    }
  }

  // PileBH.grabPart / PartsCommon: trackRect = rect(mx - 2, my - 2, mx + 2, my + 2); Lingo inside() excludes right and bottom
  inGrabBox (pointer) {
    // a finger wobbles more than a mouse
    if (pointer.wasTouch) return withinTap(pointer.x - pointer.downX, pointer.y - pointer.downY, this.scene.scale.displayScale)

    const dx = Math.floor(pointer.worldX) - this.grabPoint.x
    const dy = Math.floor(pointer.worldY) - this.grabPoint.y
    return dx >= -2 && dx < 2 && dy >= -2 && dy < 2
  }

  onDrop (obj, pointer, carried = false) {
    if (this.liftedFrom) {
      this.liftedFrom.add(this)
      this.liftedFrom = null
    }

    this.clicked = !carried && !this.justDetached && this.inGrabBox(pointer)
    // from here on the drop is where the part is drawn
    // (a carried part is not held under a finger, so it drops where the click is)
    const finger = pointer.wasTouch
    if (!carried) pointer = heldPoint(this.scene, pointer)

    this.recordDrop(pointer)

    this.cancelProtest()

    // a visible snap preview is the promise to the player: releasing now attaches
    if (this.previewHit !== null) {
      this.canAttach = true
      this.noAttach = false
      this.activeMorph = this.morphs ? this.previewHit : null
    }

    this.clearPreview()

    if (this.clicked) {
      this.playDescription()
      // PileBH.putOnTop: a click leaves the part where it was. So does a tap on a part that was at rest.
      if (this.noPhysics || (finger && !this.wasFalling)) {
        this.setPosition(this.home.x, this.home.y)
        return
      }
    }

    this.snapSound = false

    this.noSnapUntilLeave = false
    this.justDetached = false

    if (!this.noAttach && this.canAttach) {
      var partId = this.part_id

      if (this.activeMorph !== null) partId = this.morphs[ this.activeMorph ].partId

      console.log('attach part by drag', partId)

      this.emit('pointerout')

      this.destroy()

      this.car.attach(partId)

      return
    } else {
      this.activeMorph = null
      this.setImage('junkView')
    }

    // drop action
    if (this.dropTargets) {
      for (var dt of this.dropTargets) {
        // console.log(i, this.dropTargets[i]);

        if (!dt[0].input || !dt[0].input.hitArea) continue

        if (overTarget(dt[0], pointer)) {
          var g = this.game // save this just for a second

          var ret = dt[1](this)

          if (ret) {
            g.mulle.cursor.remove(dt[0].cursor)

            dt[0].cursor = dt[0].cursorHover

            return
          }
        }
      }
    }

    // scene specific rules for a part that was dropped outside the car and the doors
    if (this.dropHandler) this.dropHandler(this, pointer)
  }

  /**
   * Have Mulle talk about the part
   * @return {void}
   */
  playDescription () {
    const mulle = this.game.mulle.actors.mulle

    if (!mulle || !this.partData.description || this.game.mulle.sceneKey() === 'yard') return

    // not again while the same description is still being told
    const last = this.game.mulle.describedPart
    if (last && last.id === this.part_id && last.audio && last.audio === mulle.talkAudio) return

    mulle.talk(this.partData.description)

    this.game.mulle.describedPart = { id: this.part_id, audio: mulle.talkAudio }
  }

  getProperty (name) {
    return this.partData.getProperty(name)
  }
}

export default MulleCarPart
