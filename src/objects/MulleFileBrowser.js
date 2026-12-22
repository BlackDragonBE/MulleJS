/* global FileReader */
import Phaser from 'phaser'
import TextInput from './TextInput'
import MulleButton from './button'
import MulleSprite from './sprite'
import LoadSaveCar from '../util/LoadSaveCar'
import { R } from '../engine/display'

const ROWS = 7

class MulleFileBrowser extends Phaser.GameObjects.Container {
  constructor (scene, callback) {
    super(scene, 0, 0)
    this.loadSave = new LoadSaveCar(scene.game)
    this.callback = callback
    const background = new MulleSprite(scene, 300, 220)
    background.setDirectorMember('13.DXR', 32)
    this.addChild(background)
    // The parts of the browser are placed from the top left corner of its picture
    const left = background.x - background.displayOriginX
    const top = background.y - background.displayOriginY
    this.path = new TextInput(scene.game, left + 14, top + 5, 302, 14)
    this.path.input.readOnly = true
    this.picker = new TextInput(scene.game, left + 19, top + 229, 228, 16)
    this.picker.type('file')
    this.picker.id('file')
    this.picker.input.accept = '.car'
    this.picker.input.multiple = true
    this.picker.onChange(() => {
      this.files = Array.from(this.picker.input.files).sort((a, b) => a.name.localeCompare(b.name))
      this.firstRow = 0
      this.failed = new Set()
      this.files.forEach(file => this.precheck(file))
      this.select(0)
    })
    this.files = []
    this.firstRow = 0
    this.selected = 0
    this.rows = []
    for (let i = 0; i < ROWS; i++) {
      const row = scene.add.text(left + 21, top + 39 + 23 * i, '', {
        fontFamily: 'serif',
        fontSize: '18px',
        color: '#000000',
        resolution: R
      })
      row.setInteractive()
      row.on('pointerup', () => this.select(this.firstRow + i))
      this.add(row)
      this.rows.push(row)
    }
    const button = (x, y, w, h, click) => this.addChild(MulleButton.fromRectangle(scene, left + x, top + y, w, h, { click }))
    button(270, 30, 32, 23, () => this.select(this.selected - 1))
    button(270, 185, 32, 24, () => this.select(this.selected + 1))
    const click = () => scene.game.mulle.playAudio('SndMouseClick', null, false)
    button(266, 209, 66, 32, () => {
      click()
      this.open()
    })
    button(278, 241, 37, 36, () => {
      click()
      this.destroy()
    })
  }

  // Parts that animate or take input must be in the scene's lists as well as in the container
  addChild (child) {
    this.scene.add.existing(child)
    this.add(child)
    return child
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
    this.firstRow = Math.min(index, Math.max(this.firstRow, index - ROWS + 1))
    this.rows.forEach((row, i) => {
      const file = this.files[this.firstRow + i]
      row.setText(file ? this.label(file) : '')
      row.setScale(row.width > 229 ? 229 / row.width : 1, 1)
      row.setColor(this.firstRow + i === index ? '#00529a' : '#000000')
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

  destroy (fromScene) {
    this.files = []
    if (this.reader) this.reader.abort()
    this.path.remove()
    this.picker.remove()
    super.destroy(fromScene)
  }
}

export default MulleFileBrowser
