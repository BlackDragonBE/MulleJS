// Pause menu. It is HTML inside #stage, so it also works in full screen. The game and its sounds stop while it is open.
import { addSettingsControls, typing } from 'util/settings'
import { isInstalled } from 'util/storage'

const ICON_MENU = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'

/** A button for a panel of the overlay; `title` is the hover text */
export function panelButton (host, label, onclick, extra = '', title = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'button ' + extra
  b.title = title
  b.textContent = label
  b.addEventListener('click', onclick)
  host.appendChild(b)
  return b
}

/**
 * @param {Phaser.Game} game
 * @param {HTMLElement} stage The #stage element
 * @return {{ open: function, close: function, toggle: function, readonly isOpen: boolean, root: HTMLElement }}
 */
export function createPauseMenu (game, stage) {
  const toggleButton = document.createElement('button')
  toggleButton.type = 'button'
  toggleButton.className = 'menu-btn'
  toggleButton.title = 'Menu'
  toggleButton.setAttribute('aria-label', 'Menu')
  toggleButton.innerHTML = ICON_MENU
  stage.appendChild(toggleButton)

  const root = document.createElement('div')
  root.className = 'overlay pause'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'Menu')
  root.setAttribute('aria-modal', 'true')
  stage.appendChild(root)

  let panel = null
  let resumeButton = null

  // Built on first use: the settings are loaded by then
  const build = () => {
    panel = document.createElement('div')
    panel.className = 'panel'
    const title = document.createElement('h2')
    title.textContent = 'Pauze'
    panel.appendChild(title)
    resumeButton = panelButton(panel, 'Verder spelen', () => menu.close(), 'wide', 'Sluit het menu en speel verder')
    addSettingsControls(game, panel)
    panelButton(panel, 'Volledig scherm', () => {
      if (game.scale.isFullscreen) game.scale.stopFullscreen()
      else game.scale.startFullscreen()
    }, 'fullscreen-btn', 'Speel op het hele scherm of ga terug')
    if (document.documentElement.classList.contains('no-fullscreen') && !isInstalled()) {
      const hint = document.createElement('p')
      hint.className = 'install-hint'
      hint.textContent = 'Volledig scherm: tik op Delen en dan op “Zet op beginscherm”.'
      panel.appendChild(hint)
    }
    root.appendChild(panel)
  }

  const menu = {
    root,
    get isOpen () { return !root.hidden },
    open () {
      // a carried part would be lost if the menu leaves the scene
      game.mulle.carried?.cancel()
      if (!root.hidden || !game.mulle.settings) return
      if (!panel) build()
      game.mulle.input.overlays.show(root, resumeButton)
    },
    close () {
      game.mulle.input.overlays.hide(root)
    },
    toggle () {
      if (root.hidden) menu.open()
      else menu.close()
    }
  }

  root.padBack = () => menu.close()
  toggleButton.addEventListener('click', () => menu.toggle())
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.isOpen) menu.close()
  })
  window.addEventListener('keydown', e => {
    if (e.key !== 'p' && e.key !== 'P') return
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || typing(e) || game.mulle.input.overlays.isOpen(root)) return
    // P must not reach the scene too: any key ends the driving tutorial
    e.stopImmediatePropagation()
    menu.toggle()
  })

  return menu
}
