import Phaser from 'phaser'
/* global FileReader, Phaser */
import TextInput from './TextInput'
import MulleButton from './button'
import MulleSprite from './sprite'
import LoadSaveCar from '../util/LoadSaveCar'

const ROWS = 7

class MulleFileBrowser extends MulleSprite {
  constructor (game, callback) {
    super(game, 300, 220)
    this.loadSave = new LoadSaveCar(game)
    this.callback = callback
    this.setDirectorMember('13.DXR', 32)
    const left = this.x - this.regPoint.x
    const top = this.y - this.regPoint.y
    this.path = new TextInput(game, left + 14, top + 5, 302, 14)
    this.path.input.readOnly = true
    this.picker = new TextInput(game, left + 19, top + 229, 228, 16)
    this.picker.type('file')
    this.picker.id('file')
    this.picker.input.accept = '.car'
    this.picker.input.multiple = true
    this.picker.onChange(() => {
      this.files = Array.from(this.picker.input.files).sort((a, b) => a.name.localeCompare(b.name))
      this.first = 0
      this.failed = new Set()
      this.files.forEach(file => this.precheck(file))
      this.select(0)
    })
    this.files = []
    this.first = 0
    this.selected = 0
    this.rows = []
    for (let i = 0; i < ROWS; i++) {
      const row = new Phaser.Text(game, 21, 39 + 23 * i, '', { font: '18px serif' })
      row.inputEnabled = true
      row.events.onInputUp.add(() => this.select(this.first + i))
      this.addChild(row)
      this.rows.push(row)
    }
    const button = (x, y, w, h, click) => this.addChild(MulleButton.fromRectangle(game, x, y, w, h, { click }))
    button(270, 30, 32, 23, () => this.select(this.selected - 1))
    button(270, 185, 32, 24, () => this.select(this.selected + 1))
    button(266, 209, 66, 32, () => this.open())
    button(278, 241, 37, 36, () => this.destroy(true))
  }

  // Cars the player cannot import are marked with a leading ?
  precheck (file) {
    const reader = new FileReader()
    reader.onload = () => {
      let ok = false
      try {
        ok = !!this.loadSave.importCar(reader.result)
      } catch (e) {}
      if (ok || !this.failed || !this.files.includes(file)) return
      this.failed.add(file)
      this.select(this.selected)
    }
    reader.readAsText(file)
  }

  label (file) {
    return (this.failed.has(file) ? '?' : '') + file.name.replace(/\.car$/i, '')
  }

  select (index) {
    if (!this.files[index]) return
    this.selected = index
    this.path.text(this.label(this.files[index]))
    this.first = Math.min(index, Math.max(this.first, index - ROWS + 1))
    this.rows.forEach((row, i) => {
      const file = this.files[this.first + i]
      row.text = file ? this.label(file) : ''
      row.scale.x = 1
      if (row.width > 229) row.width = 229
      row.fill = this.first + i === index ? '#00529a' : '#000000'
    })
  }

  open () {
    const file = this.files[this.selected]
    if (!file || this.reader) return
    const reader = new FileReader()
    this.reader = reader
    reader.onload = () => {
      this.reader = null
      if (this.callback(reader.result) === false) this.path.text('?' + file.name)
    }
    reader.onerror = () => {
      this.reader = null
      this.path.text('?' + file.name)
    }
    reader.readAsText(file)
  }

  destroy (destroyChildren) {
    this.files = []
    if (this.reader) this.reader.abort()
    this.path.remove()
    this.picker.remove()
    super.destroy(destroyChildren)
  }
}

export default MulleFileBrowser
