/* global Blob, URL */
import MulleScene from './base'

import TextInput from '../objects/TextInput'
import MulleSprite from '../objects/sprite'
import MulleBuildCar from '../objects/buildcar'
import MulleButton from '../objects/button'
import MulleFileBrowser from '../objects/MulleFileBrowser'
import LoadSaveCar from '../util/LoadSaveCar'
import DirectorHelper from '../objects/DirectorHelper'
import { medalImage } from '../util/medals'
import { addJunkPart, removeJunkPart } from '../struct/junkpiles'
import { puppetTransition } from '../util/transition'

// Medal icons are listed down the right edge, one fixed slot per medal
const MEDAL_X = 570
const MEDAL_Y = 65
const MEDAL_STEP = 62

/**
 * Album UI
 */
class AlbumState extends MulleScene {
  packs = ['album', 'fileBrowser']

  /**
   * Create a sprite with director position
   * @param {string} dir Director movie
   * @param {string|int} num Director number or name
   * @returns {MulleSprite} Not added to the scene, origin at the top left corner
   */
  positionSprite (dir, num) {
    const image = this.game.mulle.getDirectorImage(dir, num)
    const x = 320 - image.frame.regpoint.x
    const y = 240 - image.frame.regpoint.y
    return new MulleSprite(this, x, y, image.key, image.name).setOrigin(0)
  }

  /**
   * Add a display object to the scene and put it in a container
   * @param {Phaser.GameObjects.Container} container
   * @param {Phaser.GameObjects.GameObject} object
   * @returns {Phaser.GameObjects.GameObject} object
   */
  addTo (container, object) {
    this.add.existing(object)
    container.add(object)
    return object
  }

  init (data) {
    super.init(data)
    this.mode = data.arg
  }

  preload () {
    this.DirResource = '06.DXR'
    super.preload()
  }

  buildPages () {
    if (this.pageGroup) this.pageGroup.destroy()

    this.pageGroup = this.add.container(0, 0)
    this.album_ui.add(this.pageGroup)

    for (let page = 1; page <= 12; page++) {
      let state = 48 // Empty page
      if (this.loadSave.isSaved(page)) state = 60 // A car is saved on this page
      if (page === this.selectedPage) state = 72 // The chosen page

      const sprite = this.addTo(this.pageGroup, this.positionSprite(this.DirResource, page + state))

      if (page !== this.selectedPage) {
        // The hit area is the tab frame extended by 12 pixels on every side
        const button = MulleButton.fromRectangle(this, sprite.x - 12, sprite.y - 12, sprite.width + 24, sprite.height + 24, {
          click: () => {
            this.setPage(page)
          }
        })

        button.cursor = null
        this.addTo(this.pageGroup, button)
      }
    }
  }

  /**
   * Select album page
   * @param page
   */
  setPage (page) {
    if (this.replaceDialog || this.browser) return
    if (page !== this.selectedPage) this.game.mulle.playAudio('06e003v0')
    this.selectedPage = page
    this.showSavedCar(page)
    this.buildPages()
  }

  /**
   * Show a car in the album
   */
  albumCar (parts = null) {
    if (this.albumCarImage) {
      this.albumCarImage.destroy()
    }

    this.albumCarImage = new MulleBuildCar(this, 282, 220, parts, true, false)
    this.background_layer.add(this.albumCarImage)
  }

  /**
   * Picture in the left corner ready for pasting
   */
  showPasteFrame () {
    this.imageFrame = new MulleButton(this, 67, 401, {
      imageDefault: [this.DirResource, 159],
      click: () => { this.pasteCar() }
    })

    this.add.existing(this.imageFrame)

    this.pasting_car = new MulleBuildCar(this, 42, 416, null, true, false)
    this.pasting_car.setScale(0.5)
  }

  /**
   * The disk buttons speak 1250 ms after the pointer enters them
   */
  hoverVoice (button, id) {
    let timer = null
    let voice = null
    button.on('pointerover', () => {
      if (timer) timer.remove(false)
      timer = this.time.delayedCall(1250, () => {
        timer = null
        this.game.sound.stopAll()
        voice = this.game.mulle.playAudio(id)
      })
    })
    button.on('pointerout', () => {
      if (timer) timer.remove(false)
      timer = null
      if (voice) voice.stop()
      voice = null
    })
  }

  /**
   * Click on the paste frame, ask first when the page already holds a car
   */
  pasteCar () {
    if (this.loadSave.isSaved(this.selectedPage)) {
      this.askReplace()
    } else {
      this.prepareEnterName()
    }
  }

  /**
   * "Replace the car on this page?" dialog (ReplaceScript)
   */
  askReplace () {
    if (this.replaceDialog) return
    this.game.mulle.playAudio('06d004v0')
    const dialog = this.add.container(0, 0)
    this.carName.input.disabled = true
    // Swallows the clicks outside the buttons
    dialog.add(this.add.zone(0, 0, 640, 480).setOrigin(0).setInteractive())
    const picture = new MulleSprite(this, 528, 437)
    picture.setDirectorMember(this.DirResource, '06b015v0')
    this.addTo(dialog, picture)

    // Buttons keep the rectangles of the original: yes on the left, no on the right
    const yes = MulleButton.fromRectangle(this, 469, 433, 55, 31, {
      click: () => {
        this.closeReplaceDialog()
        this.prepareEnterName()
      }
    })
    const no = MulleButton.fromRectangle(this, 530, 432, 55, 31, {
      click: () => { this.closeReplaceDialog() }
    })
    for (const button of [yes, no]) {
      button.cursor = null
      this.addTo(dialog, button)
    }

    this.replaceDialog = dialog
  }

  closeReplaceDialog () {
    if (this.replaceDialog) {
      this.replaceDialog.destroy()
      this.replaceDialog = null
      this.carName.input.disabled = false
    }
  }

  /**
   * Put the current car on the selected page and let the player name it
   */
  prepareEnterName () {
    puppetTransition(this, 'wipeRight', 500)
    this.currentCarSlot = this.selectedPage

    this.imageFrame.destroy()
    this.pasting_car.destroy()

    // The new album entry starts without a name, like the car itself
    this.game.mulle.user.Car.Name = ''
    this.loadSave.saveCurrentCar(this.selectedPage)

    this.game.sound.stopAll()
    this.game.mulle.playAudio('06e001v0')
    this.game.mulle.playAudio('06d002v0')

    this.showSavedCar(this.selectedPage)
    this.buildPages()
    this.carName.input.focus()
  }

  /**
   * Replace the car with a saved car record: the parts on the car go back to the junk piles, the
   * parts of the saved car are taken from wherever they are (06.DXR loadCar)
   * @param {{parts: number[], name: string, medals: number[], cacheList: array|object}} saved
   */
  buildSavedCar (saved) {
    if (!saved || this.browser || this.replaceDialog) return
    const user = this.game.mulle.user
    const partsDB = this.game.mulle.PartsDB
    const next = new Set(saved.parts.map(id => partsDB[id].master || id))

    // Take the requested parts first, freeing space for any parts not reused.
    for (const id of next) {
      if (id === 1 || removeJunkPart(this.game, null, id)) continue
      const gift = user.gifts.findIndex(item => item[0] === id)
      if (gift !== -1) user.gifts.splice(gift, 1)
    }
    for (const partId of user.Car.Parts) {
      const master = partsDB[partId].master || partId
      if (master !== 1 && !next.has(master)) addJunkPart(this.game, 'RandomPile', master)
    }

    // loadCar returns a detached copy; imported records are already independent.
    user.Car.Parts = saved.parts
    user.Car.Name = saved.name
    user.Car.Medals = saved.medals
    user.Car.CacheList = saved.cacheList
    user.save()
    this.close()
  }

  /**
   * Show the saved car in the album
   * @param {int} page Album page
   */
  showSavedCar (page) {
    if (this.loadSave.isSaved(page)) {
      const saved = this.loadSave.loadCar(page)
      this.albumCar(saved.parts)
      this.carName.text(saved.name)
      this.carName.input.readOnly = this.mode !== 'save'
      this.showMedals(saved.medals)
      if (this.mode === 'load') this.fetchButton.show()
    } else {
      if (this.albumCarImage) { this.albumCarImage.destroy() }
      this.albumCarImage = null
      this.carName.text('')
      this.carName.input.readOnly = true
      if (this.mode === 'load') { this.fetchButton.hide() }
      this.showMedals([])
    }
  }

  /**
   * Editing the name of the saved car on the chosen page; the pasted car follows it
   */
  nameChanged () {
    if (this.mode !== 'save' || !this.loadSave.isSaved(this.selectedPage)) return
    const name = this.carName.value()
    if (this.selectedPage === this.currentCarSlot) this.game.mulle.user.Car.Name = name
    this.loadSave.changeCarName(this.selectedPage, name)
  }

  /**
   * Choose a saved car file for loading, the car on the file replaces the current car
   */
  importCar () {
    if (this.browser) return
    const keys = this.modifierKeys
    const cheatLoad = keys.CTRL.isDown && keys.SHIFT.isDown && keys.F.isDown
    this.carName.input.disabled = true
    this.browser = new MulleFileBrowser(this, (data) => {
      let car

      try {
        car = this.loadSave.importCar(data, cheatLoad)
      } catch (e) {
        console.warn('Not a car file', e)
      }

      if (!car) {
        // The player does not own all the parts
        this.game.sound.stopAll()
        this.game.mulle.playAudio('07d002v0')
        return false
      }

      this.browser.destroy()
      this.buildSavedCar(car)
    })
    this.browser.once('destroy', () => {
      this.browser = null
      this.carName.input.disabled = false
    })
    this.add.existing(this.browser)
  }

  /**
   * Download the car on the chosen page, or the current car, as a file of the original game
   */
  exportCar () {
    if (this.replaceDialog) return
    const car = this.loadSave.loadCar(this.selectedPage) || this.loadSave.currentCar()

    // Characters not allowed in file names
    const name = car.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'MijnAuto'

    const url = URL.createObjectURL(new Blob([LoadSaveCar.toOriginalGame(car)], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}.car`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  showMedals (medals) {
    if (this.medals) { this.medals.destroy() }
    this.medals = this.add.container(0, 0)

    for (const medal of medals) {
      const { key, frame } = medalImage(this.game, this.DirResource, medal)
      const sprite = new MulleSprite(
        this,
        MEDAL_X - frame.regpoint.x,
        MEDAL_Y + MEDAL_STEP * (medal - 1) - frame.regpoint.y,
        key, frame.name).setOrigin(0)
      this.addTo(this.medals, sprite)
    }
  }

  create () {
    this.game.mulle.addAudio('album')
    super.create()
    this.loadSave = new LoadSaveCar(this.game)
    this.albumCarImage = null
    this.pageGroup = null
    this.medals = null
    this.browser = null
    this.replaceDialog = null
    this.currentCarSlot = null
    this.selectedPage = null
    this.leaving = false
    // Held while importing a car: Ctrl + Shift + F loads a car without checking the parts
    this.modifierKeys = this.input.keyboard.addKeys('SHIFT,CTRL,F', false)

    this.background_layer = this.add.container(0, 0)
    this.background = new MulleSprite(this, 320, 240)
    this.background.setDirectorMember(this.DirResource, 93)
    this.addTo(this.background_layer, this.background)

    // The large picture of the page pastes or loads too (PasteCarBH, LoadCarBH)
    const picture = this.add.zone(62, 45, 476, 350).setOrigin(0).setInteractive()
    picture.on('pointerup', () => {
      if (this.mode === 'load') this.buildSavedCar(this.loadSave.loadCar(this.selectedPage))
      else if (this.mode === 'save' && this.currentCarSlot === null) this.pasteCar()
    })
    this.background_layer.add(picture)

    // The edges of the page lie over the car, below the controls: the order of creation is the draw order
    this.add.container(0, 0, [97, 98, 99, 100].map(member => {
      const sprite = new MulleSprite(this, 320, 240)
      sprite.setDirectorMember(this.DirResource, member)
      return sprite
    }))
    this.album_ui = this.add.container(0, 0)

    // Car name
    this.name_input = this.addTo(this.album_ui, DirectorHelper.sprite(this.game, 210, 427, this.DirResource, 101, false, false))
    this.carName = new TextInput(this.game, this.name_input.x + 10, this.name_input.y + 5, 180, 20)
    this.carName.id('car_name')
    this.carName.input.addEventListener('input', () => { this.nameChanged() })

    if (this.mode === 'save') {
      this.game.mulle.playAudio('06e002v0')
      this.game.mulle.playAudio('06d001v0')

      this.showPasteFrame()

      this.export_button = new MulleButton(this, 515, 440, {
        imageDefault: ['06.DXR', 164],
        click: () => {
          this.game.mulle.playAudio('SndMouseClick', null, false)
          this.exportCar()
        }
      })

      this.add.existing(this.export_button)
      this.hoverVoice(this.export_button, '06d007v0')
    } else { // Show picture
      this.game.mulle.playAudio(this.game.mulle.user.savedCars.some(Boolean) ? '07d001v0' : '07d003v0')

      this.fetchButton = new MulleButton(this, 76, 400, {
        imageDefault: [this.DirResource, 162],
        click: () => {
          this.buildSavedCar(this.loadSave.loadCar(this.selectedPage))
        }
      })

      this.addTo(this.album_ui, this.fetchButton)

      this.importButton = new MulleButton(this, 514, 441, {
        imageDefault: ['06.DXR', 161],
        click: () => {
          this.game.mulle.playAudio('SndMouseClick', null, false)
          this.importCar()
        }
      })
      this.addTo(this.album_ui, this.importButton)
      this.hoverVoice(this.importButton, '07d005v0')
    }

    this.close_button = new MulleButton(this, 573, 440, {
      imageDefault: ['06.DXR', 153],
      click: () => {
        if (this.replaceDialog || this.browser) return
        this.close()
        // after close(), which stops all sounds
        this.game.mulle.playAudio('SndMouseClick', null, false)
      }
    })

    this.addTo(this.album_ui, this.close_button)
    this.setPage(this.loadSave.firstFree(this.mode))
  }

  padBack () {
    if (this.replaceDialog) this.closeReplaceDialog()
    else if (!this.browser) this.close()
  }

  padPage (direction) {
    const page = this.selectedPage + direction
    if (page >= 1) this.setPage(page)
  }

  close () {
    // Back to the garage with the picture for the way back
    this.game.mulle.activeCutscene = '00b020v0'
    this.game.sound.stopAll()
    this.game.mulle.playAudio('06e003v0')
    this.leaving = true
    this.game.mulle.goto('garage')
  }

  shutdown () {
    if (!this.leaving) this.game.sound.stopAll()
    if (this.browser) this.browser.destroy()
    this.carName.remove()
  }
}

export default AlbumState
