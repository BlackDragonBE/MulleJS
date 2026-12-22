/**
 * Buildable car
 * @module objects/buildcar
 */
'use strict'

// import MulleSave from 'struct/savedata'

import Phaser from 'phaser'
import MulleSprite from 'objects/sprite'
import MulleActor from 'objects/actor'
import MulleCarPart from 'objects/carpart'
import { addJunkPart, removeJunkPart } from 'struct/junkpiles'

/**
 * Buildable car
 * Emits 'attach' (partId), 'detach' (partId, newId, newPos) and 'refresh'.
 * @extends Phaser.GameObjects.Container
 */
class MulleBuildCar extends Phaser.GameObjects.Container {
  /**
   * Create car
   * @param  {Phaser.Scene} scene
   * @param  {number}      x
   * @param  {number}      y
   * @param  {Array}       parts
   * @param  {Boolean}     isLocked
   * @param  {Boolean}     hasDriver
   * @return {void}
   */
  constructor (scene, x, y, parts, isLocked = false, hasDriver = false) {
    super(scene, x, y)

    this.game = scene.game
    scene.add.existing(this)

    if (parts) {
      this.parts = parts
    } else {
      this.parts = this.game.mulle.user.Car.Parts
    }

    this.locked = isLocked

    this.partSprites = {}

    this.points = {}
    this.layers = {}

    this.snapPoints = []

    this.mulleSit = null
    this.hasDriver = hasDriver

    this.refresh()
  }

  /**
   * Add a child that takes part in the scene's update loop
   * @param {Phaser.GameObjects.GameObject} child
   */
  addChild (child) {
    this.scene.add.existing(child)
    this.add(child)
    return child
  }

  /**
   * Refresh visible object with parts set earlier
   * @return {void}
   */
  refresh () {
    // console.log('refresh car', this.parts);
    this.clearBlockers()

    this.points = {}
    this.layers = {}

    // Car.carSnapPoints: points that are still free, a multiset like in the original
    this.snapPoints = []

    // this.killAll();
    this.removeAll(true)
    this.partSprites = {}

    // addPart for every part in order: covered points are taken away first, then the new points are offered
    for (const partId of this.parts) {
      const partData = this.game.mulle.getPart(partId)

      if (!partData) {
        console.error('invalid part', partId)
        continue
      }

      if (partData.Covers) {
        partData.Covers.forEach((s) => {
          const i = this.snapPoints.indexOf(s)
          if (i !== -1) this.snapPoints.splice(i, 1)
        })
      }

      partData.new.forEach((v) => {
        this.snapPoints.push(v.id)
        // the first one offered stays (getaProp)
        if (!this.points[ v.id ]) this.points[ v.id ] = { fg: v.fg, bg: v.bg, offset: v.offset }
      })
    }

    // PartsCommon.freeOrBindParts: a part whose own points are in use cannot be grabbed
    const bound = {}
    for (let n = 1; n < this.parts.length; n++) {
      const partData = this.game.mulle.getPart(this.parts[n])
      if (partData && partData.new.length > 0 && !this.areTheseFree(partData.new.map((v) => v.id))) {
        bound[this.parts[n]] = true
      }
    }

    // A part is covered when a part attached after it covers a point it requires.
    // The original allows taking it out anyway; here it stays put until the cover is removed.
    // Only later parts count: if two parts hold the same point (a car saved in that state),
    // each one covering the other would lock both for good.
    const covered = {}
    // Parts that keep a part in place: the parts covering it and the parts attached to it
    const blockers = {}
    this.parts.forEach((id, index) => {
      const partData = this.game.mulle.getPart(id)
      if (!partData || !partData.Requires) return
      blockers[id] = []
      this.parts.slice(index + 1).forEach(otherId => {
        const other = this.game.mulle.getPart(otherId)
        if (other && other.Covers && partData.Requires.some(point => other.Covers.includes(point))) {
          blockers[id].push(otherId)
        }
      })
      covered[id] = blockers[id].length > 0
    })
    for (const id in bound) {
      const ownPoints = this.game.mulle.getPart(parseInt(id)).new.map(v => v.id)
      if (!blockers[id]) blockers[id] = []
      this.parts.forEach(otherId => {
        const other = this.game.mulle.getPart(otherId)
        if (otherId !== parseInt(id) && other && other.Requires && other.Requires.some(point => ownPoints.includes(point))) {
          blockers[id].push(otherId)
        }
      })
    }

    for (let partNum in this.parts) {
      let partId = this.parts[partNum]
      let partData = this.game.mulle.getPart(partId) // this.game.mulle.PartsDB[partId];

      if (!partData) continue

      this.partSprites[ partId ] = {}

      const grabbable = !this.locked && partData.Requires && !bound[partId] && !covered[partId]
      // A part that is held in place: clicking it blinks the parts that block it
      const makeBlocked = (sprite) => {
        sprite.setInteractive()
        sprite.on('pointerover', () => { this.game.mulle.cursor.current = 'Blocked' })
        sprite.on('pointerout', () => { this.game.mulle.cursor.current = null })
        sprite.on('pointerdown', () => this.blinkParts(blockers[partId]))
      }
      const makeGrabbable = (sprite) => {
        sprite.setInteractive()

        sprite.on('pointerover', () => {
          this.game.mulle.cursor.current = 'Grab'
        })

        sprite.on('pointerout', () => {
          this.game.mulle.cursor.current = null
        })

        sprite.on('pointerdown', () => {
          this.game.mulle.cursor.current = null

          console.debug('detach part by drag', partId)

          this.detach(partId)
        })
      }

      // DrawCar.drawCar: layers and snap offset of the first required point, the chassis has none
      const snap = partData.Requires ? this.points[ partData.Requires[0] ] : null
      const snapOffset = snap ? snap.offset : { x: 0, y: 0 }

      if (partData.UseView) {
        // let atlasId_fg = this.game.mulle.findFrame([cp1, cp2], partData.UseView);

        let sprite_fg = new MulleSprite(this.scene, 0, 0)

        // sprite_fg.setFrameId( partData.UseView );
        sprite_fg.setDirectorMember('CDDATA.CXT', partData.UseView)

        sprite_fg.partId = partId

        sprite_fg.layer = partData.Requires ? partData.Requires[0] : null

        // the chassis is drawn in channel 7 (chassisSPOffset)
        sprite_fg.sortIndex = snap ? snap.fg : 7

        sprite_fg.setPosition(partData.offset.x + snapOffset.x, partData.offset.y + snapOffset.y)

        if (grabbable) makeGrabbable(sprite_fg)
        else if (!this.locked && partData.Requires) makeBlocked(sprite_fg)

        this.addChild(sprite_fg)

        this.partSprites[ partId ]['fg'] = sprite_fg
      }

      // a back layer of -1 means that the point has none
      if (partData.UseView2 && (!snap || snap.bg > -1)) {
        // let atlasId_bg = this.game.mulle.findFrame([cp1, cp2], partData.UseView2);

        let sprite_bg = new MulleSprite(this.scene, 0, 0)
        sprite_bg.setDirectorMember('CDDATA.CXT', partData.UseView2)
        sprite_bg.partId = partId

        sprite_bg.layer = partData.Requires ? partData.Requires[0] : null
        sprite_bg.sortIndex = snap ? snap.bg : 7

        sprite_bg.is_bg = true

        sprite_bg.setPosition(partData.offset.x + snapOffset.x, partData.offset.y + snapOffset.y)

        if (grabbable) makeGrabbable(sprite_bg)
        else if (!this.locked && partData.Requires) makeBlocked(sprite_bg)

        this.addChild(sprite_bg)

        this.partSprites[ partId ]['bg'] = sprite_bg
      }

    }

    if (this.hasDriver) {
      this.mulleSit = new MulleActor(this.scene, 0, 0, 'mulleSit')
      this.mulleSit.isMulle = true
      this.mulleSit.sortIndex = 18
      this.addChild(this.mulleSit)
      this.game.mulle.actors.mulle = this.mulleSit

    }

    for (var k in this.points) {
      this.layers[ k ] = { fg: this.points[k].fg, bg: this.points[k].bg }
    }

    this.sortLayers()

    this.emit('refresh')

    console.debug('[build-car]', 'attachment points', this.points)
    // console.log('sprites', this.sprites);
    // console.log('layers', this.layers);
  }

  /**
   * Blink parts to show that they block another part
   * @param {number[]} partIds
   */
  blinkParts (partIds) {
    const targets = []
    for (const id of partIds || []) {
      const sprites = this.partSprites[id]
      if (!sprites) continue
      if (sprites.fg) targets.push(sprites.fg)
      if (sprites.bg) targets.push(sprites.bg)
    }
    if (targets.length === 0) return

    this.scene.tweens.killTweensOf(targets)
    targets.forEach(s => { s.alpha = 1 })
    this.scene.tweens.add({ targets, alpha: 0.2, duration: 150, yoyo: true, repeat: 2 })
  }

  sortLayers () {
    this.sort('sortIndex')
  }

  /**
   * Car.areTheseFree: are all of the points still free to attach to
   * @param  {Array} list Point names
   * @return {boolean}
   */
  areTheseFree (list) {
    if (!list || list.length === 0) return false

    return list.every((p) => this.snapPoints.indexOf(p) !== -1)
  }

  /**
   * Parts to remove before a part fits: they cover a point that it requires.
   * A variant with a point that no part on the car offers cannot be freed, so it does not count.
   * @param  {Array[]} variants Requires list of the part, or of each of its morphs
   * @return {number[]} Blockers of the variant that has the fewest
   */
  blockingParts (variants) {
    let best = []

    for (const requires of variants) {
      if (!requires || !requires.every((p) => this.points[p])) continue

      const missing = requires.filter((p) => !this.snapPoints.includes(p))
      const blockers = this.parts.filter((id) => {
        const covers = this.game.mulle.getPart(id)?.Covers
        return covers && missing.some((p) => covers.includes(p))
      })

      if (blockers.length && (!best.length || blockers.length < best.length)) best = blockers
    }

    return best
  }

  /**
   * Flash the parts in the way solid red, until clearBlockers
   * @param {number[]} partIds
   */
  showBlockers (partIds) {
    this.clearBlockers()

    const sprites = partIds.flatMap((id) => Object.values(this.partSprites[id] || {}))
    let red = false
    const flash = () => {
      red = !red
      for (const s of sprites) {
        if (red) s.setTint(0xff2020).setTintMode(Phaser.TintModes.FILL)
        else s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
      }
    }
    flash()

    this.blockHint = {
      sprites,
      timer: this.scene.time.addEvent({ delay: 350, loop: true, callback: flash })
    }
  }

  clearBlockers () {
    if (!this.blockHint) return

    const { sprites, timer } = this.blockHint
    this.blockHint = null
    timer.remove(false)
    for (const s of sprites) {
      if (s.active) s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
    }
  }

  /**
   * Attach a part by ID
   * @param  {number} partId
   * @return {Boolean} successful
   */
  attach (partId, noSave = false) {
    if (this.locked) return false

    // changing the car forgets its name, medals and cache (PartsCommon.letGoOfPart)
    this.game.mulle.user.Car.clearCar()

    this.parts.push(parseInt(partId))

    this.emit('attach', partId)

    this.refresh()

    if (!noSave) this.save()

    return true
  }

  /**
   * Detach a part by ID
   * @param  {number}  partId
   * @param  {Boolean} makePart   create part and start dragging
   * @return {Boolean} successful
   */
  detach (partId, makePart = false) {
    if (this.locked) return false

    console.debug('detach part', partId)

    var partIndex = this.parts.indexOf(partId)
    if (partIndex === -1) return false

    let partData = this.game.mulle.getPart(partId)

    // changing the car forgets its name, medals and cache (PartsCommon.grabbedPart)
    this.game.mulle.user.Car.clearCar()

    const fg = this.partSprites[ partId ].fg
    var newPos = { x: this.x + fg.x, y: this.y + fg.y }
    var newId = partData.master ? partData.master : partId

    this.parts.splice(partIndex, 1)

    this.emit('detach', partId, newId, newPos)

    this.refresh()

    if (makePart) {
      var holdPart = new MulleCarPart(this.scene, newId)
      holdPart.car = this
      holdPart.justDetached = true
      holdPart.noSnapUntilLeave = true

      this.scene.add.existing(holdPart)
      this.junkParts.add(holdPart)

      const pointer = this.scene.input.activePointer
      holdPart.setPosition(pointer.worldX, pointer.worldY)

      holdPart.startDrag(pointer)

      this.game.mulle.playAudio(holdPart.sound_attach)
    }

    this.save()

    return true
  }

  destroy (fromScene) {
    if (this.mulleSit && this.game.mulle.actors.mulle === this.mulleSit) this.game.mulle.actors.mulle = null

    super.destroy(fromScene)
  }

  /**
   * Break up the car (Car.trash + FDialogBH): the parts go to random piles and the
   * first cars get their starter parts back
   * @return {number[]} Starter parts that were put back on the car
   */
  trash () {
    const user = this.game.mulle.user

    for (const partId of this.parts) {
      if (partId > 1) addJunkPart(this.game, 'RandomPile', partId)
    }

    let starter
    if (user.NrOfBuiltCars === 0) starter = [82, 133, 152]
    else if (user.NrOfBuiltCars === 1) starter = [82, 152]
    else if (user.NrOfBuiltCars === 2) starter = [82]
    else starter = []

    this.parts = [1, ...starter]

    for (const partId of starter) removeJunkPart(this.game, null, partId)

    user.Car.clearCar()
    this.refresh()
    this.save()

    return starter
  }

  /**
   * Dump data into user save object
   * @return {void}
   */
  save () {
    this.game.mulle.user.Car.Parts = this.parts
    // this.game.mulle.user.save();
  }
}

export default MulleBuildCar
