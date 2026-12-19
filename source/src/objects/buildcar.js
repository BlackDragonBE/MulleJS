/**
 * Buildable car
 * @module objects/buildcar
 */
'use strict'

// import MulleSave from 'struct/savedata'

import MulleSprite from 'objects/sprite'
import MulleActor from 'objects/actor'
import MulleCarPart from 'objects/carpart'
import { addJunkPart, removeJunkPart } from 'struct/junkpiles'

/**
 * Buildable car
 * @extends Phaser.Group
 */
class MulleBuildCar extends Phaser.Group {
  /**
   * Create car
   * @param  {Phaser.Game} game
   * @param  {number}      x
   * @param  {number}      y
   * @param  {Array}       parts
   * @param  {Boolean}     isLocked
   * @param  {Boolean}     hasDriver
   * @return {void}
   */
  constructor (game, x, y, parts, isLocked = false, hasDriver = false) {
    super(game)

    this.x = x
    this.y = y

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

    this.onAttach = new Phaser.Signal()
    this.onDetach = new Phaser.Signal()
    this.onRefresh = new Phaser.Signal()

    this.refresh()
  }

  /**
   * Refresh visible object with parts set earlier
   * @return {void}
   */
  refresh () {
    // console.log('refresh car', this.parts);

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

    // A part is covered when another part on the car covers a point it requires.
    // The original allows taking it out anyway; here it stays put until the cover is removed.
    const covered = {}
    for (const id of this.parts) {
      const partData = this.game.mulle.getPart(id)
      if (!partData || !partData.Requires) continue
      covered[id] = this.parts.some(otherId => {
        if (otherId === id) return false
        const other = this.game.mulle.getPart(otherId)
        return other && other.Covers && partData.Requires.some(point => other.Covers.includes(point))
      })
    }

    for (let partNum in this.parts) {
      let partId = this.parts[partNum]
      let partData = this.game.mulle.getPart(partId) // this.game.mulle.PartsDB[partId];

      if (!partData) continue

      this.partSprites[ partId ] = {}

      const grabbable = !this.locked && partData.Requires && !bound[partId] && !covered[partId]
      const makeGrabbable = (sprite) => {
        sprite.inputEnabled = true

        sprite.events.onInputOver.add(() => {
          this.game.mulle.cursor.current = 'Grab'
        })

        sprite.events.onInputOut.add(() => {
          this.game.mulle.cursor.current = null
        })

        sprite.events.onInputDown.add(() => {
          this.game.mulle.cursor.current = null

          console.debug('detach part by drag', partId)

          this.detach(partId)
        }, this.game)
      }

      // DrawCar.drawCar: layers and snap offset of the first required point, the chassis has none
      const snap = partData.Requires ? this.points[ partData.Requires[0] ] : null
      const snapOffset = snap ? snap.offset : { x: 0, y: 0 }

      if (partData.UseView) {
        // let atlasId_fg = this.game.mulle.findFrame([cp1, cp2], partData.UseView);

        let sprite_fg = new MulleSprite(this.game, 0, 0)

        // sprite_fg.setFrameId( partData.UseView );
        sprite_fg.setDirectorMember('CDDATA.CXT', partData.UseView)

        sprite_fg.partId = partId

        sprite_fg.layer = partData.Requires ? partData.Requires[0] : null

        // the chassis is drawn in channel 7 (chassisSPOffset)
        sprite_fg.sortIndex = snap ? snap.fg : 7

        sprite_fg.position.add(partData.offset.x + snapOffset.x, partData.offset.y + snapOffset.y)

        if (grabbable) makeGrabbable(sprite_fg)

        this.add(sprite_fg)

        this.partSprites[ partId ]['fg'] = sprite_fg
      }

      // a back layer of -1 means that the point has none
      if (partData.UseView2 && (!snap || snap.bg > -1)) {
        // let atlasId_bg = this.game.mulle.findFrame([cp1, cp2], partData.UseView2);

        let sprite_bg = new MulleSprite(this.game, 0, 0)
        sprite_bg.setDirectorMember('CDDATA.CXT', partData.UseView2)
        sprite_bg.partId = partId

        sprite_bg.layer = partData.Requires ? partData.Requires[0] : null
        sprite_bg.sortIndex = snap ? snap.bg : 7

        sprite_bg.is_bg = true

        sprite_bg.position.add(partData.offset.x + snapOffset.x, partData.offset.y + snapOffset.y)

        if (grabbable) makeGrabbable(sprite_bg)

        this.add(sprite_bg)

        this.partSprites[ partId ]['bg'] = sprite_bg
      }

      // console.log( partId, sprite.regPoint );
    }

    if (this.hasDriver) {
      this.mulleSit = new MulleActor(this.game, 0, 0, 'mulleSit')
      this.mulleSit.isMulle = true
      this.mulleSit.sortIndex = 18
      this.addChild(this.mulleSit)
      this.game.mulle.actors.mulle = this.mulleSit

      // this.mulleSit.animations.play('wave');
    }

    for (var k in this.points) {
      this.layers[ k ] = { fg: this.points[k].fg, bg: this.points[k].bg }
    }

    this.sortLayers()

    this.onRefresh.dispatch()

    console.debug('[build-car]', 'attachment points', this.points)
    // console.log('sprites', this.sprites);
    // console.log('layers', this.layers);
  }

  sortLayers () {
    this.customSort((a, b) => {
      return a.sortIndex < b.sortIndex ? -1 : 1
    })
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
   * Attach a part by ID
   * @param  {number} partId
   * @return {Boolean} successful
   */
  attach (partId, noSave = false) {
    if (this.locked) return false

    // changing the car forgets its name, medals and cache (PartsCommon.letGoOfPart)
    this.game.mulle.user.Car.clearCar()

    this.parts.push(parseInt(partId))

    this.onAttach.dispatch(partId)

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

    var newPos = this.partSprites[ partId ].fg.worldPosition.clone()
    var newId = partData.master ? partData.master : partId

    this.parts.splice(partIndex, 1)

    this.onDetach.dispatch(partId, newId, newPos)

    this.refresh()

    if (makePart) {
      var holdPart = new MulleCarPart(this.game, newId)
      holdPart.car = this
      holdPart.justDetached = true
      holdPart.noSnapUntilLeave = true

      // holdPart.setJunkPile( this.game.mulle.user.Junk.shopFloor, true );

      this.junkParts.addChild(holdPart)

      holdPart.position.set(this.game.input.activePointer.x, this.game.input.activePointer.y)

      holdPart.input.startDrag(this.game.input.activePointer)

      this.game.mulle.playAudio(holdPart.sound_attach)
    }

    this.save()

    return true
  }

  destroy () {
    if (this.mulleSit && this.game.mulle.actors.mulle === this.mulleSit) this.game.mulle.actors.mulle = null

    super.destroy()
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
