// Pixel lengths in 640x480 game space; --s is the canvas scale set in boot.js
const px = (n) => `calc(${n}px * var(--s, 1))`

class TextInput {
  constructor (game, x, y, w, fontSize, fontStyle = 'serif') {
    this.input = document.createElement('input')
    this.input.style.position = 'absolute'
    this.input.style.top = px(y)
    this.input.style.left = px(x)
    this.input.style.border = 'none'
    this.input.style.outline = 'none'
    // iOS zooms the page when a focused field has text under 16 px
    const size = window.matchMedia('(pointer: coarse)').matches ? `max(16px, ${px(fontSize)})` : px(fontSize)
    this.input.style.font = `${size} ${fontStyle}`
    this.input.style.background = 'none'
    this.input.style.width = px(w)

    this.input.autocomplete = 'off'
    this.input.spellcheck = false
    this.input.enterKeyHint = 'done'
    this.input.maxLength = 100
    this.input.addEventListener('input', () => {
      if (this.input.type !== 'text' || !this.input.clientWidth) return
      while (this.input.value.length && this.input.scrollWidth > this.input.clientWidth) {
        this.input.value = this.input.value.slice(0, -1)
      }
    })
    document.getElementById('player').appendChild(this.input)
  }

  text (text) {
    this.input.value = text
    this.updateButton()
  }

  /**
   * A visible way to go on, for touch screens and gamepads, which have no Enter key at hand.
   * It shows when there is a name. Mouse and keyboard keep the picture as it was.
   */
  continueButton (game, x, y, go) {
    this.button = document.createElement('button')
    this.button.type = 'button'
    this.button.className = 'continue-btn'
    this.button.textContent = 'Verder \u25b6'
    this.button.style.left = px(x)
    this.button.style.top = px(y)
    this.button.addEventListener('click', go)
    document.getElementById('player').appendChild(this.button)
    this.devices = game.mulle.input.listeners
    this.device = () => game.mulle.input.device
    this.onDevice = () => this.updateButton()
    this.devices.add(this.onDevice)
    this.input.addEventListener('input', this.onDevice)
    this.updateButton()
  }

  updateButton () {
    if (this.button) this.button.hidden = !this.input.value.trim() || !['touch', 'pad'].includes(this.device())
  }

  value () {
    return this.input.value
  }

  type (type) {
    this.input.setAttribute('type', type)
  }

  id (id) {
    this.input.setAttribute('id', id)
  }

  onChange (listener) {
    this.input.addEventListener('change', listener)
  }

  remove () {
    this.devices?.delete(this.onDevice)
    this.button?.remove()
    this.input.remove()
  }
}

export default TextInput
