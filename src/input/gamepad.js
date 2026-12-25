// What the buttons of a gamepad do, once per frame.
import { findPad, readPad, newPresses, nextTarget, padFamily } from './pad'
import { addIconTextures } from './icons'
import { setDrive } from './drive'
import { createCursor } from './cursor'
import { createLetterBoard } from './letters'
import { createPadHelp } from './padhelp'

const ARROWS = ['up', 'down', 'left', 'right']
// Cursor speed with a trigger held
const FASTER = 2
const SLOWER = 0.4

/**
 * @param {Phaser.Game} game
 * @param {HTMLElement} stage
 * @return {function(number)} Call it every frame with the seconds since the last one
 */
export function createGamepad (game, stage) {
  const input = game.mulle.input
  const cursor = createCursor(game, stage)
  input.cursor = cursor.at
  /** A click of the game itself at a point in game pixels */
  input.click = (x, y) => {
    cursor.moveTo(x, y)
    cursor.press()
    cursor.release()
  }
  const board = createLetterBoard(stage)
  const help = createPadHelp(game, stage)
  let before = new Set()
  let soundTried = false

  const hint = document.createElement('div')
  hint.className = 'sound-hint'
  hint.textContent = 'Klik één keer op het spel voor geluid'
  hint.hidden = true
  stage.appendChild(hint)
  window.addEventListener('pointerdown', () => { hint.hidden = true }, true)

  // A pad button does not count as a user action everywhere, so the sound may stay locked
  const unlockSound = () => {
    const context = game.sound.context
    if (soundTried || !context || context.state !== 'suspended') return
    soundTried = true
    context.resume().then(() => { game.sound.unlocked = true }).catch(() => {})
    setTimeout(() => { hint.hidden = context.state !== 'suspended' }, 300)
  }

  const activeScene = () => {
    const scene = game.mulle.activeScene
    return scene && scene.sys.settings.status === 5 ? scene : null // 5: running
  }

  // ----- the pause menu, the letter board and other dialogs: move the focus -----

  // the blocker lies over the other dialogs
  const openOverlay = () => stage.querySelector('.overlay.block:not([hidden])') || stage.querySelector('.overlay:not([hidden])')

  const inOverlay = (overlay, presses) => {
    const items = [...overlay.querySelectorAll('button, input')].filter(e => e.getClientRects().length)
    let focused = items.includes(document.activeElement) ? document.activeElement : null
    const focus = element => {
      for (const e of items) e.classList.toggle('pad-focus', e === element)
      element.focus()
      focused = element
    }
    if (!focused || !focused.classList.contains('pad-focus')) focus(focused || items[0])
    for (const press of presses) {
      if (press === 'a') focused.click()
      else if (press === 'b') overlay.padBack?.()
      else if (press === 'start' && overlay.classList.contains('pause')) input.menu.close()
      else if (focused.type === 'range' && (press === 'left' || press === 'right')) {
        focused[press === 'left' ? 'stepDown' : 'stepUp']()
        focused.dispatchEvent(new Event('input'))
      } else if (ARROWS.includes(press)) {
        const middle = e => {
          const r = e.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, element: e }
        }
        const next = nextTarget(middle(focused), press, items.map(middle))
        if (next) focus(next.element)
      }
    }
  }

  // ----- speak the description of a part -----

  const describe = scene => {
    const mulle = game.mulle
    if (scene.mouseMaster) {
      const { x, y } = cursor.at
      const part = scene.drag?.partId ?? scene.mouseMaster.objects.findLast(o => o.active && o.report?.partId !== undefined && o.insideAreas(x, y))?.report.partId
      const sound = part !== undefined && mulle.getPart(part)?.getSndDescription()
      if (sound) scene.makeMulleTalk(sound)
      return
    }
    const over = mulle.carried?.part || scene.input.hitTestPointer(scene.input.activePointer)
      .find(o => o.playDescription || o.partId !== undefined)
    if (!over) return
    if (over.playDescription) over.playDescription()
    else {
      // a part on the car
      const description = mulle.getPart(over.partId)?.description
      if (description) mulle.actors.mulle?.talk(description)
    }
  }

  // ----- the game -----

  const inGame = (scene, stick, held, presses, seconds) => {
    const driving = scene.driving === true
    if (driving) {
      cursor.release()
      cursor.show(false)
      setDrive('pad', {
        turn: held.has('left') || stick.x < -0.35 ? -1 : held.has('right') || stick.x > 0.35 ? 1 : 0,
        throttle: held.has('rt') - held.has('lt'),
        faster: held.has('rb'),
        slower: held.has('lb')
      })
      for (const press of presses) {
        if (press === 'start') input.menu.open()
        else if (press === 'y') scene.padToolbox?.()
      }
      return
    }
    setDrive('pad', {})
    if (input.device !== 'pad') {
      cursor.show(false)
      return
    }
    // RT speeds the cursor up, LT slows it down for fine work
    const pace = (held.has('rt') ? FASTER : 1) * (held.has('lt') ? SLOWER : 1)
    if (stick.x || stick.y) cursor.move(stick.x, stick.y, seconds * pace)
    for (const press of presses) {
      // a carried part: B puts it back, and the scene does not change under it
      if (game.mulle.carried && ['b', 'y', 'lb', 'rb'].includes(press)) {
        if (press === 'b') game.mulle.carried.cancel()
        continue
      }
      if (press === 'a') {
        const element = cursor.element()
        if (element?.tagName === 'INPUT') board.open(element)
        else if (element) element.click()
        else cursor.press()
      } else if (press === 'b') {
        if (scene.film) input.click(320, 240)
        else scene.padBack?.()
      }
      else if (press === 'x') describe(scene)
      else if (press === 'y') scene.padToolbox?.()
      else if (press === 'lb') scene.padPage?.(-1)
      else if (press === 'rb') scene.padPage?.(1)
      else if (press === 'start') input.menu.open()
      else if (ARROWS.includes(press)) {
        const next = nextTarget(cursor.at, press, cursor.targets())
        if (next) cursor.moveTo(next.x, next.y)
      }
    }
    if (cursor.down && !held.has('a')) cursor.release()
    cursor.show(true)
  }

  window.addEventListener('gamepaddisconnected', () => {
    setDrive('pad', {})
    if (activeScene()?.driving) input.menu.open()
  })

  let stickArrow = null
  return seconds => {
    const pad = findPad()
    if (!pad) {
      cursor.show(false)
      help.show(null)
      before = new Set()
      return
    }
    const family = padFamily(pad.id || '')
    // only when Phaser runs: a texture added while it boots stops the boot
    if (family !== input.padFamily && game.isRunning) {
      input.padFamily = family
      addIconTextures(game, family)
    }
    const { stick, held } = readPad(pad)
    const presses = newPresses(held, before)
    before = held
    if (presses.length || stick.x || stick.y) input.setDevice('pad')
    if (presses.length) unlockSound()

    const overlay = openOverlay()
    if (overlay) {
      cursor.release()
      cursor.show(false)
      setDrive('pad', {})
      // the stick also moves the focus, one step per push
      const arrow = Math.abs(stick.y) > 0.6 ? (stick.y < 0 ? 'up' : 'down') : Math.abs(stick.x) > 0.6 ? (stick.x < 0 ? 'left' : 'right') : null
      if (arrow && arrow !== stickArrow) presses.push(arrow)
      stickArrow = arrow
      if (input.device === 'pad') inOverlay(overlay, presses)
      help.show(input.device === 'pad' ? activeScene() : null, 'dialog')
      return
    }
    const scene = activeScene()
    if (scene) inGame(scene, stick, held, presses, seconds)
    else cursor.show(false)
    help.show(input.device === 'pad' ? scene : null, scene?.driving === true ? 'driving' : 'cursor')
  }
}
