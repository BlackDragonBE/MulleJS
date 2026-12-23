// Steer and gas buttons for driving and sailing: left and right under the left thumb, gas and reverse under the
// right thumb. A thumb may slide from one button to the next without lifting.
import { setDrive } from './drive'

const svg = path => '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" fill="currentColor"><path d="' + path + '"/></svg>'

const BUTTONS = {
  left: { group: 'steer', label: 'Links', icon: svg('M15 4v16L4 12z') },
  right: { group: 'steer', label: 'Rechts', icon: svg('M9 4v16l11-8z') },
  gas: { group: 'pedals', label: 'Gas', icon: svg('M4 15h16L12 4z') },
  reverse: { group: 'pedals', label: 'Achteruit', icon: svg('M4 9h16l-8 11z') }
}

/** @param {HTMLElement} stage @return {{ show: function(boolean) }} */
export function createDriveButtons (stage) {
  const root = document.createElement('div')
  root.className = 'drive'
  root.hidden = true
  const groups = {}
  const buttons = {}
  for (const [name, { group, label, icon }] of Object.entries(BUTTONS)) {
    if (!groups[group]) {
      groups[group] = document.createElement('div')
      groups[group].className = 'drive-' + group
      root.appendChild(groups[group])
    }
    const b = document.createElement('div')
    b.className = 'drive-btn'
    b.dataset.drive = name
    b.setAttribute('role', 'button')
    b.setAttribute('aria-label', label)
    b.innerHTML = icon
    groups[group].appendChild(b)
    buttons[name] = b
  }
  stage.appendChild(root)

  // pointerId -> name of the button under that finger, or null when it has slid off
  const fingers = new Map()

  const under = e => Object.keys(buttons).find(name => {
    const r = buttons[name].getBoundingClientRect()
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom
  }) ?? null

  const apply = () => {
    const held = new Set(fingers.values())
    for (const name in buttons) buttons[name].classList.toggle('held', held.has(name))
    setDrive('touch', {
      turn: held.has('right') - held.has('left'),
      throttle: held.has('gas') - held.has('reverse')
    })
  }

  // A touch keeps sending to the button where it started, so one handler sees every slide
  root.addEventListener('pointerdown', e => {
    e.preventDefault()
    fingers.set(e.pointerId, under(e))
    apply()
  })
  root.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, under(e))
    apply()
  })
  const lift = e => {
    if (fingers.delete(e.pointerId)) apply()
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, lift)

  return {
    show (visible) {
      if (root.hidden === !visible) return
      root.hidden = !visible
      if (!visible) {
        fingers.clear()
        apply()
      }
    }
  }
}
