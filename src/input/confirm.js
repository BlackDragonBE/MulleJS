// "Are you sure?" before something is thrown away for good. HTML like the pause menu, so the gamepad can use it.
import { panelButton } from './pausemenu'

/** @param {Phaser.Game} game @param {HTMLElement} stage @return {function(string, function)} */
export function createConfirm (game, stage) {
  const root = document.createElement('div')
  root.className = 'overlay confirm'
  root.hidden = true
  root.setAttribute('role', 'alertdialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'confirm-question')
  const panel = document.createElement('div')
  panel.className = 'panel'
  const question = document.createElement('h2')
  question.id = 'confirm-question'
  panel.appendChild(question)
  root.appendChild(panel)
  stage.appendChild(root)

  let action = null
  const close = () => {
    if (root.hidden) return
    action = null
    game.mulle.input.overlays.hide(root)
  }
  // the safe answer comes first: it has the focus of a gamepad
  const no = panelButton(panel, 'Nee', close, 'no', 'Niets weggooien')
  panelButton(panel, 'Ja, weggooien', () => {
    const yes = action
    close()
    yes?.()
  }, 'yes', 'Dit kun je niet ongedaan maken')
  root.padBack = close
  window.addEventListener('keydown', e => { if (e.key === 'Escape') close() })

  return (text, yes) => {
    question.textContent = text
    action = yes
    game.mulle.input.overlays.show(root, no)
  }
}
