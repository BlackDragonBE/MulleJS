// Login (movie 11): choose a name from the list, or type a new one and press Enter. A click on a name puts it in the
// entry plate, a double click logs in (ScrollFieldBH).
// A name can be dragged to the trash beside Mulle to delete the player. At most 6 players; with more names in the list
// (an older save) a scroll bar appears, as in the ScrollFieldBH of the movie.
// After the login a new player sees the intro film (12); the others go straight to the quay or the shipyard.
//
// The movie has no fonts in its data (the list and the entry plate are text fields, and the cast keeps no font
// name for them), so the text uses the same serif font as the login of the first game.
import MielScene from './scene'
import SpriteAnim from './spriteanim'
import { random } from './junkview'
import { inside } from './mouse'
import { R } from 'engine/display'

const LIST = { x: 344, y: 69, w: 203, h: 178 }
const ENTER = { x: 355, y: 314, w: 189, h: 30 }
const MULLE = [19, 147, 179, 480] // ClickMulle, sprite 30
const TRASH = [144, 76, 310, 268] // TrashBH, sprite 15; sprite 30 lies over its lower left corner
const DOUBLE_CLICK_MS = 500
const LINE_H = 28
const VISIBLE = 6
const FONT = { fontFamily: 'serif', fontSize: '22px', color: '#3b2a14', resolution: R }
const TALK_SOUNDS = ['11d003v0', '11d004v0', '11d006v0']

// The scroll bar sits at the right edge of the list: an arrow at each end and the track between them
const BAR = { x: LIST.x + LIST.w - 14, w: 14, arrow: 14 }
const TRACK = { top: LIST.y + BAR.arrow, bottom: LIST.y + LIST.h - BAR.arrow }
const MIN_THUMB = 20
const BAR_COLOR = 0x8a6a3a
const THUMB_COLOR = 0x5a3f1c

/**
 * Mulle and Buffa of the login (MulleLogBH). Mulle's head and body and Buffa each have a SpriteAnim of a chart of
 * movie 11. Mulle scratches, blinks and talks now and then, and warns when a name is dragged to the trash.
 */
class LoginBH {
  constructor (scene) {
    this.scene = scene
    const make = (sprite, chart) => {
      const row = { s: sprite, fl: chart, mv: '#Still' }
      const anim = new SpriteAnim(scene, row)
      scene.anims.set(row, anim)
      anim.begin()
      return anim
    }
    this.head = make(scene.sp('MulleHead'), 'MullePrat')
    this.body = make(scene.sp('MulleBody'), 'MulleLogg')
    this.buffa = make(scene.sp('Buffa'), 'Buffa')
    this.head.onStopped = () => this.stopped()
    this.head.setNormal()
    this.body.setNormal()
    this.lastSound = -1
    // The first thing that happens: Mulle turns to the user and says hello (the Talk frame of the movie)
    this.whichFrame = 'talk'
    this.saySound = '11d001v0'
    this.mode = 'turnto'
    this.head.setAnimAction(this.mode)
    this.buffa.setAnimAction('turnto')
  }

  exitFrame () {
    if (this.whichFrame === 'wait' && this.mode === 'still' && random(50) === 1) this.randomMove()
  }

  randomMove () {
    const n = random(8)
    if (n <= 2) {
      this.mode = 'kli'
      this.head.setAnimAction(this.mode)
      this.buffa.setAnimAction('look')
    } else if (n <= 5) {
      this.head.setAnimAction('blink')
    } else {
      let i
      do { i = random(TALK_SOUNDS.length) } while (i === this.lastSound)
      this.lastSound = i
      this.mode = 'talk'
      this.head.makeSpeech(TALK_SOUNDS[i - 1])
      this.body.setAnimAction('pek')
      this.head.setAnimAction(this.mode)
      this.buffa.setAnimAction('turnto')
    }
  }

  /** WarnOfThrowing and fullAlert: Mulle says the sound at once, also in the middle of something else */
  warn (sound) {
    if (this.whichFrame !== 'talk') this.whichFrame = 'wait'
    this.mode = 'talk'
    this.body.setAnimAction('still')
    this.head.makeSpeech(sound)
    this.head.setAnimAction(this.mode)
  }

  stopped () {
    switch (this.mode) {
      case 'kli':
      case 'pek':
        this.mode = 'still'
        this.head.setNormal()
        break
      case 'turnto':
        this.mode = 'talk'
        this.head.makeSpeech(this.saySound)
        break
      case 'talk':
        this.mode = 'turnfrom'
        this.head.setNormal()
        break
      case 'turnfrom':
        this.mode = 'still'
        this.head.setNormal()
        this.buffa.setAnimAction('turnfrom')
        this.whichFrame = 'wait'
        break
    }
    this.head.setAnimAction(this.mode)
  }
}

export default class LoginScene extends MielScene {
  constructor () {
    super('login', '11')
  }

  create () {
    super.create()
    this.spriteList = { EnterField: 14, ScrollMain: 22, MulleBody: 5, MulleHead: 6, Buffa: 8 }
    this.showFrame('Wait')

    this.typed = ''
    this.entry = this.add.text(ENTER.x + 6, ENTER.y + 2, '', FONT).setDepth(40)
    this.cursorText = this.add.text(0, ENTER.y + 2, '|', FONT).setDepth(40)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.cursorText.setVisible(!this.cursorText.visible) })
    this.names = []
    this.lastClick = null
    this.top = 0
    this.makeScrollBar()
    this.drawNames()

    this.input.keyboard.on('keydown', e => this.key(e))
    this.input.on('pointermove', p => this.pointerMove(p))
    this.input.on('pointerup', p => this.pointerUp(p))
    this.input.on('wheel', (p, over, dx, dy) => this.wheel(p, dy))

    // Click on Mulle: the same as Enter
    this.mouseObject(null, [MULLE], 10, { cursor: { rollOver: 'Clickable' }, click: { call: () => this.tryToLeave() } })

    this.character = new LoginBH(this)
    this.updateEntry()
  }

  /** Typed name, with the cursor after it */
  updateEntry () {
    this.entry.setText(this.typed)
    this.cursorText.setX(this.entry.x + this.entry.width)
  }

  key (e) {
    if (e.key === 'Enter') return this.tryToLeave()
    if (e.key === 'Backspace') {
      this.typed = this.typed.slice(0, -1)
    } else if (e.key.length === 1) {
      // Same limit as the field: the text may not be wider than the plate
      this.entry.setText(this.typed + e.key)
      if (this.entry.width <= ENTER.w - 20) this.typed += e.key
    }
    this.updateEntry()
  }

  // ----- the list and its scroll bar -----

  /** The names in alphabetical order */
  sortedNames () {
    return Object.keys(this.game.mulle.UsersDB).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
  }

  makeScrollBar () {
    const zone = (x, y, w, h, color, down) => {
      const r = this.add.rectangle(x, y, w, h, color).setOrigin(0).setDepth(35).setInteractive()
      r.on('pointerdown', down)
      return r
    }
    const track = TRACK.bottom - TRACK.top
    this.bar = {
      track: zone(BAR.x, TRACK.top, BAR.w, track, BAR_COLOR, p => this.trackDown(p)).setAlpha(0.35),
      up: zone(BAR.x, LIST.y, BAR.w, BAR.arrow, BAR_COLOR, () => this.arrowDown(-1)),
      down: zone(BAR.x, TRACK.bottom, BAR.w, BAR.arrow, BAR_COLOR, () => this.arrowDown(1)),
      thumb: zone(BAR.x, TRACK.top, BAR.w, track, THUMB_COLOR, p => this.thumbDown(p)).setDepth(36)
    }
    this.arrowLabels = [
      this.add.text(BAR.x + BAR.w / 2, LIST.y + BAR.arrow / 2, '▲', { ...FONT, fontSize: '10px', color: '#ffffff' }).setOrigin(0.5).setDepth(37),
      this.add.text(BAR.x + BAR.w / 2, TRACK.bottom + BAR.arrow / 2, '▼', { ...FONT, fontSize: '10px', color: '#ffffff' }).setOrigin(0.5).setDepth(37)
    ]
    this.held = 0 // direction of the arrow that is held down
    this.heldWait = 0
  }

  get maxTop () {
    return Math.max(0, this.all.length - VISIBLE)
  }

  /** Show the lines of the list from `top` on, and the scroll bar when the names do not all fit */
  drawNames () {
    for (const n of this.names) n.destroy()
    this.all = this.sortedNames()
    this.top = Math.min(this.top, this.maxTop)
    const scrolls = this.all.length > VISIBLE
    this.names = this.all.slice(this.top, this.top + VISIBLE).map((name, i) => {
      // Leave room for the scroll bar
      const t = this.add.text(LIST.x + 4, LIST.y + 4 + i * LINE_H, name, FONT).setDepth(40).setInteractive()
      t.userName = name
      if (scrolls && t.width > LIST.w - BAR.w - 8) t.setCrop(0, 0, (LIST.w - BAR.w - 8) * R, t.height * R)
      t.on('pointerdown', p => this.startDrag(t, p))
      return t
    })
    for (const o of [...Object.values(this.bar), ...this.arrowLabels]) o.setVisible(scrolls)
    if (!scrolls) return
    // The thumb is as tall as the part of the list that is visible
    const track = TRACK.bottom - TRACK.top
    const h = Math.max(MIN_THUMB, track * VISIBLE / this.all.length)
    this.thumbH = h
    this.bar.thumb.setSize(BAR.w, h)
    this.bar.thumb.input.hitArea.setSize(BAR.w, h)
    this.bar.thumb.setY(TRACK.top + (track - h) * this.top / this.maxTop)
  }

  scrollTo (top) {
    top = Math.max(0, Math.min(this.maxTop, top))
    if (top === this.top) return
    this.top = top
    this.drawNames()
  }

  /** The arrows scroll one line at once, then after a short wait one line per tick while held */
  arrowDown (dir) {
    this.held = dir
    this.heldWait = 3
    this.scrollTo(this.top + dir)
  }

  /** A click on the track beside the thumb scrolls a page */
  trackDown (p) {
    const y = this.cameras.main.getWorldPoint(p.x, p.y).y
    if (y < this.bar.thumb.y) this.scrollTo(this.top - VISIBLE)
    else if (y > this.bar.thumb.y + this.thumbH) this.scrollTo(this.top + VISIBLE)
  }

  thumbDown (p) {
    const y = this.cameras.main.getWorldPoint(p.x, p.y).y
    this.thumbGrab = y - this.bar.thumb.y
  }

  /** Drag of the thumb: the position of the thumb sets the first line */
  dragThumb (p) {
    const y = this.cameras.main.getWorldPoint(p.x, p.y).y - this.thumbGrab
    const free = TRACK.bottom - TRACK.top - this.thumbH
    this.scrollTo(Math.round((y - TRACK.top) / free * this.maxTop))
  }

  wheel (p, dy) {
    const { x, y } = this.cameras.main.getWorldPoint(p.x, p.y)
    if (x >= LIST.x && x < LIST.x + LIST.w && y >= LIST.y && y < LIST.y + LIST.h) this.scrollTo(this.top + Math.sign(dy))
  }

  // ----- list lines: click to choose, drag onto Mulle to delete -----

  startDrag (t, p) {
    this.dragged = { text: t, x: p.x, y: p.y, moved: false, over: false }
    this.game.canvas.className = 'C_Grabbed'
  }

  pointerMove (p) {
    if (this.thumbGrab !== undefined) return this.dragThumb(p)
    const d = this.dragged
    if (!d) return
    const w = this.cameras.main.getWorldPoint(p.x, p.y)
    if (Math.abs(p.x - d.x) + Math.abs(p.y - d.y) > 4) d.moved = true
    if (!d.moved) return
    if (!d.ghost) d.ghost = this.add.text(0, 0, d.text.userName, FONT).setDepth(60).setOrigin(0.5)
    d.ghost.setPosition(w.x, w.y)
    const over = inside(w.x, w.y, TRASH) && !inside(w.x, w.y, MULLE)
    if (over && !d.over) this.character.warn('11d007v0') // Mulle warns: this throws the name away
    d.over = over
  }

  pointerUp (p) {
    this.held = 0
    this.thumbGrab = undefined
    const d = this.dragged
    if (!d) return
    this.dragged = null
    this.game.canvas.className = 'C_Standard'
    if (d.ghost) d.ghost.destroy()
    if (!d.moved) return this.clickName(d.text.userName)
    if (d.over) {
      this.play('70e001v0', 'OPEFFECT')
      this.game.mulle.deleteUser(d.text.userName)
      this.drawNames()
    }
  }

  // ----- login -----

  clickName (name) {
    const now = this.time.now
    const double = this.lastClick?.name === name && now - this.lastClick.time <= DOUBLE_CLICK_MS
    this.lastClick = { name, time: now }
    if (double) return this.login(name)
    this.typed = name
    this.updateEntry()
  }

  tryToLeave () {
    const name = this.typed.trim()
    if (!name) return
    const { mulle } = this.game
    const known = mulle.findUserName(name)
    if (known !== null) return this.login(known)
    if (Object.keys(mulle.UsersDB).length >= mulle.maximumUsers) {
      this.character.warn('11d008v0') // the list is full
      return
    }
    this.login(name)
  }

  login (name) {
    if (this.game.mulle.login(name) !== 'Ok') return
    // The Lingo plays the intro (movie 12, ends in the shipyard) after every login. The port plays it for a player
    // who has not built anything yet; a player with a boat goes straight to the quay (a click skips the intro anyway).
    const { user } = this.game.mulle
    this.game.mulle.goto(user.veryFirstTime && !user.boat.parts.length ? 'intro' : user.boat.parts.length ? 'quay' : 'shipyard')
  }

  /** The Dir `loop`: the animations, the held scroll arrow and Mulle's idle moves */
  loop () {
    this.tickAnims()
    this.character.exitFrame()
    if (this.held) {
      if (this.heldWait > 0) this.heldWait--
      else this.scrollTo(this.top + this.held)
    }
  }
}
