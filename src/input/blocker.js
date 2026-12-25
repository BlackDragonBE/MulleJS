// A dialog that ends the game in this page: one message and one way on. No close button and no Escape.
import { panelButton } from './pausemenu'

/** @param {Phaser.Game} game @param {HTMLElement} stage @return {function(string, string, function)} */
export function createBlocker (game, stage) {
  const root = document.createElement('div')
  root.className = 'overlay block'
  root.hidden = true
  root.setAttribute('role', 'alertdialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'block-message')
  const panel = document.createElement('div')
  panel.className = 'panel'
  const message = document.createElement('h2')
  message.id = 'block-message'
  panel.appendChild(message)
  let run = null
  const button = panelButton(panel, '', () => run(), 'wide')
  root.appendChild(panel)
  stage.appendChild(root)

  return (text, label, action) => {
    if (!root.hidden) return
    game.mulle.carried?.cancel()
    message.textContent = text
    button.textContent = label
    run = action
    game.mulle.input.overlays.show(root, button)
  }
}
