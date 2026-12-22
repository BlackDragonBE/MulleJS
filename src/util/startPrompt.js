import { R } from 'engine/display'

// The "click to start" screen of both games: the title card of the game (start.webp beside its index.html) with
// the same button. A browser keeps the sound locked until the first click.
export function preloadStartPrompt (scene) {
  scene.load.image('startscreen', 'start.webp')
}

// x: centre of the button, in the free space under the title
export function addStartPrompt (scene, x) {
  const background = scene.add.image(0, 0, 'startscreen').setOrigin(0).setDisplaySize(640, 480)
  const button = scene.add.graphics()
  button.fillStyle(0x1f4f9a)
  button.fillRoundedRect(x - 125, 392, 250, 56, 12)
  button.lineStyle(3, 0x4d8de0)
  button.strokeRoundedRect(x - 125, 392, 250, 56, 12)
  const label = scene.add.text(x, 420, 'Klik om te starten', {
    fontFamily: 'Arial',
    fontSize: '25px',
    fontStyle: 'bold',
    color: '#ffffff',
    resolution: R
  }).setOrigin(0.5)
  return scene.add.container(0, 0, [background, button, label])
}
