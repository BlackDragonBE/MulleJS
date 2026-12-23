// A letter board, so that a gamepad can type a name. It fills the text field of the game and presses Enter in it.
import { panelButton } from './pausemenu'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** @param {HTMLElement} stage @return {{ open: function(HTMLInputElement), close: function }} */
export function createLetterBoard (stage) {
  const root = document.createElement('div')
  root.className = 'overlay letters'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'Naam')
  const panel = document.createElement('div')
  panel.className = 'panel'
  const name = document.createElement('h2')
  panel.appendChild(name)
  root.appendChild(panel)
  stage.appendChild(root)

  let field = null
  let text = ''
  const update = () => { name.textContent = text || '\u00a0' }
  const type = letter => {
    // A name starts with a capital
    const next = text + (text && !text.endsWith(' ') ? letter.toLowerCase() : letter)
    field.value = next
    // The field drops what does not fit on its plate
    field.dispatchEvent(new Event('input'))
    text = field.value
    update()
  }

  const close = () => { root.hidden = true }
  for (const letter of LETTERS) panelButton(panel, letter, () => type(letter), 'letter')
  panelButton(panel, 'Spatie', () => type(' '))
  panelButton(panel, 'Wissen', () => {
    text = text.slice(0, -1)
    field.value = text
    field.dispatchEvent(new Event('input'))
    update()
  })
  panelButton(panel, 'Klaar', () => {
    close()
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  }, 'done')
  root.padBack = close

  return {
    open (input) {
      field = input
      text = input.value
      update()
      root.hidden = false
    },
    close
  }
}
