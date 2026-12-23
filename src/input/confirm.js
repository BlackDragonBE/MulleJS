// "Are you sure?" before something is thrown away for good. HTML like the pause menu, so the gamepad can use it.
import { panelButton } from './pausemenu'

/** @param {Phaser.Game} game @param {HTMLElement} stage @return {function(string, function)} */
export function createConfirm (game, stage) {
  const root = document.createElement('div')
  root.className = 'overlay confirm'
  root.hidden = true
  root.setAttribute('role', 'alertdialog')
  const panel = document.createElement('div')
  panel.className = 'panel'
  const question = document.createElement('h2')
  panel.appendChild(question)
  root.appendChild(panel)
  stage.appendChild(root)

  let action = null
  const close = () => {
    if (root.hidden) return
    root.hidden = true
    action = null
    game.loop.resetDelta()
    game.resume()
    game.sound.resumeAll()
  }
  // the safe answer comes first: it has the focus of a gamepad
  panelButton(panel, 'Nee', close, 'no')
  panelButton(panel, 'Ja, weggooien', () => {
    const yes = action
    close()
    yes?.()
  }, 'yes')
  root.padBack = close
  window.addEventListener('keydown', e => { if (e.key === 'Escape') close() })

  return (text, yes) => {
    question.textContent = text
    action = yes
    root.hidden = false
    game.pause()
    game.sound.pauseAll()
  }
}
