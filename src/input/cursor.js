// The cursor of the gamepad. It moves the mouse pointer of Phaser, so every scene answers it like a mouse.
// onMouseMove, onMouseDown and onMouseUp of the InputManager are private in Phaser: keep all calls in this file
// (tests/phone/gamepad.spec.mjs fails when an update changes them).

/** Game pixels a second with the stick at the rim */
const SPEED = 460
/** Speed factor over something that can be clicked */
const SLOW = 0.45
/** Areas larger than this are backgrounds or catchers, not things to jump to */
const HUGE = 150000

const clamp = (v, max) => Math.max(0, Math.min(max, v))

/**
 * @param {Phaser.Game} game
 * @param {HTMLElement} stage
 */
export function createCursor (game, stage) {
  const image = document.createElement('img')
  image.className = 'pad-cursor'
  image.alt = ''
  image.hidden = true
  stage.appendChild(image)

  const at = { x: 320, y: 240 }
  let down = false
  let shownStyle = null
  let hotspot = [0, 0]

  const send = (method, type) => {
    const rect = game.canvas.getBoundingClientRect()
    game.input[method]({
      type,
      pageX: rect.left + window.scrollX + at.x * rect.width / 640,
      pageY: rect.top + window.scrollY + at.y * rect.height / 480,
      button: 0,
      buttons: down ? 1 : 0,
      target: game.canvas,
      timeStamp: performance.now(),
      preventDefault () {}
    })
  }

  /** The art of the mouse cursor that the game shows now, from the CSS of the canvas */
  const draw = () => {
    const style = window.getComputedStyle(game.canvas).cursor
    if (style !== shownStyle) {
      shownStyle = style
      const found = /url\("?([^")]+)"?\)\s+(\d+)\s+(\d+)/.exec(style)
      image.src = found ? found[1] : game.mulle.input.cursorArt
      hotspot = found ? [+found[2], +found[3]] : [5, 1]
    }
    const rect = game.canvas.getBoundingClientRect()
    const base = stage.getBoundingClientRect()
    image.style.transform = `translate(${rect.left - base.left + at.x * rect.width / 640 - hotspot[0]}px, ${rect.top - base.top + at.y * rect.height / 480 - hotspot[1]}px)`
  }

  const overSomething = () => !['', 'C_Standard', 'C_None'].includes(game.canvas.className)

  return {
    at,
    get down () { return down },
    show (visible) {
      image.hidden = !visible
      if (visible) draw()
    },
    /** @param {number} dx @param {number} dy Stick position @param {number} seconds */
    move (dx, dy, seconds) {
      const speed = SPEED * seconds * (overSomething() ? SLOW : 1)
      this.moveTo(at.x + dx * speed, at.y + dy * speed)
    },
    moveTo (x, y) {
      at.x = clamp(x, 639)
      at.y = clamp(y, 479)
      send('onMouseMove', 'mousemove')
    },
    press () {
      if (down) return
      send('onMouseMove', 'mousemove')
      down = true
      send('onMouseDown', 'mousedown')
    },
    release () {
      if (!down) return
      down = false
      send('onMouseUp', 'mouseup')
    },
    /** A text field or button of the page that lies over the game under the cursor */
    element () {
      const rect = game.canvas.getBoundingClientRect()
      const found = document.elementFromPoint(rect.left + at.x * rect.width / 640, rect.top + at.y * rect.height / 480)
      return found?.matches('#player input:not([readonly]), #player button') ? found : null
    },
    targets: () => targets(game)
  }
}

/** Middle of a Phaser game object's hit area in game pixels, or null when it is too large to be a button */
function middleOf (object) {
  const hit = object.input.hitArea
  if (!hit) return null
  let x, y, area
  if (hit.points) {
    const xs = hit.points.map(p => p.x)
    const ys = hit.points.map(p => p.y)
    x = (Math.min(...xs) + Math.max(...xs)) / 2
    y = (Math.min(...ys) + Math.max(...ys)) / 2
    area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
  } else if (hit.radius !== undefined) {
    x = hit.x
    y = hit.y
    area = Math.PI * hit.radius * hit.radius
  } else {
    x = hit.x + hit.width / 2
    y = hit.y + hit.height / 2
    area = hit.width * hit.height
  }
  if (area > HUGE) return null
  return object.getWorldTransformMatrix().transformPoint(x - (object.displayOriginX || 0), y - (object.displayOriginY || 0))
}

/** Middle of the area of a mouse object of the boat game */
function middleOfAreas ({ areas }) {
  const [a, b = a] = areas
  const l = Math.max(0, a[0], b[0])
  const t = Math.max(0, a[1], b[1])
  const r = Math.min(640, a[2], b[2])
  const bottom = Math.min(480, a[3], b[3])
  if (r <= l || bottom <= t || (r - l) * (bottom - t) > HUGE) return null
  return { x: (l + r) / 2, y: (t + bottom) / 2 }
}

/** Where the D-pad can go: the things that can be clicked, or with a part in hand the places it can go */
function targets (game) {
  const scene = game.mulle.activeScene
  if (!scene) return []
  const found = []
  const add = point => {
    if (point) found.push({ x: clamp(point.x, 636), y: clamp(point.y, 476) })
  }
  const objects = scene.mouseMaster ? scene.mouseMaster.objects.filter(o => o.active && !o.activePause && o.insideCheck) : []

  if (scene.drag?.partId !== undefined) {
    for (const o of objects) if (o.dragToWhere !== 'NoWhere') add(middleOfAreas(o))
    return found
  }

  const part = game.mulle.carried?.part
  if (part) {
    if (part.car) {
      const candidates = part.morphs || [part.selfCandidate]
      candidates.forEach((c, i) => {
        if (part.checkCanAttach(part.morphs ? i : null)) part.snapCenters(c).forEach(add)
      })
    }
    for (const [door] of part.dropTargets || []) if (door?.input?.enabled) add(middleOf(door))
    return found
  }

  for (const o of objects) add(middleOfAreas(o))
  const visit = o => {
    if (!o.visible) return
    if (o.input?.enabled) add(middleOf(o))
    if (o.list) o.list.forEach(visit)
  }
  scene.children.list.forEach(visit)

  const rect = game.canvas.getBoundingClientRect()
  for (const field of document.querySelectorAll('#player input, #player button')) {
    const r = field.getBoundingClientRect()
    if (!field.readOnly && r.width) add({ x: (r.left + r.width / 2 - rect.left) * 640 / rect.width, y: (r.top + r.height / 2 - rect.top) * 480 / rect.height })
  }
  return found
}
