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
    this.input.style.font = `${px(fontSize)} ${fontStyle}`
    this.input.style.background = 'none'
    this.input.style.width = px(w)

    this.input.autocomplete = 'off'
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
    this.input.remove()
  }
}

export default TextInput
