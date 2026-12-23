// A small button to skip a film on a touch screen. A tap anywhere does that too, but nothing shows it.
export function createSkipButton (game, stage) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'skip-btn'
  button.textContent = 'Overslaan »'
  button.hidden = true
  button.addEventListener('click', () => {
    game.mulle.input.click(320, 240)
  })
  stage.appendChild(button)
  return { show: visible => { button.hidden = !visible } }
}
