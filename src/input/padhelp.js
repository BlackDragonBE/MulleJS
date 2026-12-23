// What the gamepad buttons do right now, on screen for as long as the gamepad is in use.
import { icon } from './icons'

/** Narrower than this, the free space beside the picture cannot hold the list */
const SIDE = 140
/** Lower than this, the free space below the picture of a phone cannot hold it */
const BELOW = 110

/** What screen readers hear for a button picture */
const NAMES = { stick: 'Stick', dpad: 'D-pad', a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'Start' }

/** The rows that apply: [buttons, what they do] */
function rows (game, scene, mode) {
  if (mode === 'dialog') return [['dpad', 'kiezen'], ['a', 'bevestigen'], ['b', 'sluiten']]
  if (mode === 'driving') {
    return [
      ['stick', 'sturen'], ['rt', 'gas'], ['lt', 'achteruit'],
      // only the boat has a lever for its speed
      ...(scene.mouseMaster ? [['rb', 'sneller'], ['lb', 'langzamer']] : []),
      ...(scene.padToolbox ? [['y', 'gereedschap']] : []),
      ['start', 'pauze']
    ]
  }
  const carrying = !!(game.mulle.carried || scene.drag?.carrying)
  return [
    ['stick', 'bewegen'], ['rt', 'sneller'], ['lt', 'langzamer'], ['dpad', 'springen'],
    ['a', carrying ? 'neerzetten' : 'klikken'],
    ...(carrying ? [['b', 'terugleggen']] : scene.film ? [['b', 'overslaan']] : scene.padBack ? [['b', 'terug']] : []),
    ['x', 'uitleg'],
    ...(scene.padPage && !carrying ? [['lb rb', 'bladeren']] : []),
    ...(scene.padToolbox && !carrying ? [['y', 'gereedschap']] : []),
    ['start', 'pauze']
  ]
}

/** @param {Phaser.Game} game @param {HTMLElement} stage */
export function createPadHelp (game, stage) {
  const list = document.createElement('dl')
  list.className = 'pad-help'
  list.hidden = true
  stage.appendChild(list)

  let shown = ''
  let placed = ''

  // Beside the picture if there is room, else below it (a phone held upright), else along its top edge
  const place = () => {
    const picture = game.canvas.getBoundingClientRect()
    let where = 'top'
    if (picture.left >= SIDE) where = 'side'
    else if (window.innerHeight - picture.bottom >= BELOW && window.matchMedia('(pointer: coarse)').matches) where = 'below'
    const style = where === 'side'
      ? `left:4px;top:${Math.round(picture.top + picture.height / 2)}px;width:${Math.round(Math.min(picture.left - 8, 200))}px`
      : `left:${Math.round(picture.left)}px;top:${Math.round(where === 'below' ? picture.bottom + 8 : picture.top)}px;width:${Math.round(picture.width)}px`
    if (where + style === placed) return
    placed = where + style
    list.dataset.place = where
    list.style.cssText = style
  }

  return {
    /** @param {Phaser.Scene|null} scene @param {'cursor'|'driving'|'dialog'} [mode] Without a scene the list goes */
    show (scene, mode) {
      list.hidden = !scene
      if (!scene) return
      const content = rows(game, scene, mode)
      const family = game.mulle.input.padFamily || 'xbox'
      const key = family + JSON.stringify(content)
      if (key !== shown) {
        shown = key
        list.replaceChildren(...content.map(([buttons, does]) => {
          const row = document.createElement('div')
          const term = document.createElement('dt')
          const text = document.createElement('dd')
          term.append(...buttons.split(' ').map(button => {
            const image = document.createElement('img')
            image.src = icon(family, button)
            image.alt = NAMES[button]
            return image
          }))
          text.textContent = does
          row.append(term, text)
          return row
        }))
      }
      place()
    }
  }
}
