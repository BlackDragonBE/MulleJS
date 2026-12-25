// The input layer of both games: the device in use, the pause menu, the drive buttons and the gamepad.
import Phaser from 'phaser'
import { createPauseMenu } from './pausemenu'
import { createDriveButtons } from './touch'
import { createGamepad } from './gamepad'
import { createConfirm } from './confirm'
import { createOverlays } from './overlay'
import { createBlocker } from './blocker'
import { createSkipButton } from './skip'
import config from 'games/index'

/** The stage follows the visible part of the window, so the picture stays in view when a keyboard opens */
function followViewport (game) {
  const viewport = window.visualViewport
  if (!viewport) return
  const apply = () => {
    // Pinch zoom also shrinks the visual viewport; only a keyboard may resize the stage
    if (viewport.scale > 1.01) return
    document.documentElement.style.setProperty('--app-h', viewport.height + 'px')
    if (window.matchMedia('(pointer: coarse)').matches) window.scrollTo(0, 0)
    // Phaser makes its canvas when it boots
    if (!game.isBooted) return
    game.scale.getParentBounds()
    game.scale.refresh()
  }
  viewport.addEventListener('resize', apply)
}

/** @param {Phaser.Game} game */
export function installInput (game) {
  const stage = document.getElementById('stage')
  // iPhone has no full screen for pages, only as an app on the home screen
  if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) document.documentElement.classList.add('no-fullscreen')

  const input = game.mulle.input = {
    /** 'mouse', 'touch', 'keys' or 'pad': the one that was used last */
    device: window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse',
    listeners: new Set(),
    /** Picture of the gamepad cursor when the game shows no cursor of its own */
    cursorArt: config.id === 'miel2' ? 'ui/Standard.png' : 'ui/default.png',
    setDevice (device) {
      if (device === this.device) return
      this.device = device
      stage.dataset.device = device
      for (const f of this.listeners) f(device)
    }
  }
  stage.dataset.device = input.device

  // Only real events count: the gamepad cursor sends events of its own
  window.addEventListener('pointerdown', e => input.setDevice(e.pointerType === 'touch' ? 'touch' : 'mouse'), true)
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) input.setDevice('mouse')
  }, true)
  window.addEventListener('keydown', e => {
    // Typing on a phone keyboard is still touch
    if (e.isTrusted && e.target?.tagName !== 'INPUT') input.setDevice('keys')
  }, true)

  input.overlays = createOverlays(game)
  input.menu = createPauseMenu(game, stage)
  input.confirm = createConfirm(game, stage)
  input.block = createBlocker(game, stage)
  const skipButton = createSkipButton(game, stage)
  const driveButtons = createDriveButtons(stage)

  const gamepad = createGamepad(game, stage)

  // A loop of its own: the game loop stops in the pause menu
  let last = performance.now()
  const frame = now => {
    gamepad(Math.min(0.1, Math.max(0, now - last) / 1000))
    last = now
    const scene = game.mulle.activeScene
    const driving = !!scene && scene.sys.settings.status === Phaser.Scenes.RUNNING && scene.driving === true
    driveButtons.show(driving && input.device === 'touch' && !input.menu.isOpen)
    skipButton.show(!!scene?.film && input.device === 'touch' && !input.menu.isOpen)
    window.requestAnimationFrame(frame)
  }
  window.requestAnimationFrame(frame)

  followViewport(game)
}
