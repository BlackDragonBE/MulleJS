import MulleSprite from './sprite'
import MulleButton from './button'

class DirectorHelper {
  /**
   *
   * @param {MulleGame} game
   */
  constructor (game) {
    this.game = game
  }

  /**
   * Get key and frame for a director image
   * @param {MulleGame} game
   * @param {string} movie
   * @param {int|string} member
   * @returns {[string, Phaser.Textures.Frame]} Sprite sheet key and frame
   * @deprecated Use getImageByCastNumber or getNamedImage
   */
  static getDirectorImage (game, movie, member) {
    const { key, frame } = game.mulle.getDirectorImage(movie, member)
    return [key, frame]
  }

  /**
   * Get sprite by director movie and cast number
   * @param {string} movie Director movie
   * @param {string} member Director cast member
   * @returns string[] Array with sprite sheet key and frame number
   */
  getImageByCastNumber (movie, member) {
    const e = this.game.mulle.director.byFileNum.get(movie + '_' + member)
    if (e) return [e.key, e.name]
    console.error('Unable to find image', movie, member)
    return [false, false]
  }

  /**
   * Get sprite by director cast name
   * @param {string} name Director cast name
   * @returns string[] Array with sprite sheet key and frame number
   */
  getNamedImage (name) {
    const e = this.game.mulle.director.byName.get(name)
    if (e) return [e.key, e.name]
    console.error('Unable to find image', name)
    return [false, false]
  }

  /**
   * Create a MulleButton with director textures and position
   * @param {MulleGame} game
   * @param {int|null} x X, set to null to use director position
   * @param {int|null} y Y, set to null to use director position
   * @param {Function} callback
   * @param callbackContext Callback context
   * @param {string} movie Director movie
   * @param {int|string} overFrameDir Director cast number or name for hover texture
   * @param {int|string} outFrameDir Director cast number or name for standard texture
   * @param {boolean} center Treat given coordinates as center and convert to top left
   * @return {MulleButton}
   */
  static button (game, x, y, callback, callbackContext, movie, overFrameDir, outFrameDir, center = false) {
    let overKey, outKey, outFrame
    if (overFrameDir) [overKey] = this.getDirectorImage(game, movie, overFrameDir)
    if (outFrameDir) [outKey, outFrame] = this.getDirectorImage(game, movie, outFrameDir)

    if ((overKey && outKey) && (overKey !== outKey)) {
      throw Error('Frames are from different sprite sheets')
    }

    if (x === null && y === null && outFrame) {
      x = 320 - outFrame.regpoint.x
      y = 240 - outFrame.regpoint.y
    }

    if (center && outFrame) {
      [x, y] = this.CenterToOuter(x, y, outFrame.height, outFrame.width)
    }

    return new MulleButton(game.mulle.activeScene, x, y, {
      imageDefault: outFrameDir ? [movie, outFrameDir] : null,
      imageHover: overFrameDir ? [movie, overFrameDir] : null,
      click: () => callback.call(callbackContext)
    })
  }

  static rectangleButton (game, x, y, h, w, callback) {
    return MulleButton.fromRectangle(game.mulle.activeScene, x, y, w, h, { click: callback })
  }

  /**
   * Create a MulleSprite with director texture and position
   * @param {MulleGame} game
   * @param {int|null} x X, set to null to use director position
   * @param {int|null} y Y, set to null to use director position
   * @param {string} movie Director movie
   * @param {int|string} member Director cast number or name
   * @param {boolean} center Treat given coordinates as center and convert to top left
   * @param {boolean} use_regpoint Use the Director regpoint as origin, else the top left corner
   * @return {MulleSprite} Not added to the scene
   */
  static sprite (game, x, y, movie, member, center = false, use_regpoint = true) {
    const [key, frame] = this.getDirectorImage(game, movie, member)
    if (x === null && y === null) {
      x = 320 - frame.regpoint.x
      y = 240 - frame.regpoint.y
    }

    if (center) {
      [x, y] = this.CenterToOuter(x, y, frame.height, frame.width)
    }

    const sprite = new MulleSprite(game.mulle.activeScene, x, y, key, frame.name)
    if (!use_regpoint) sprite.setOrigin(0, 0)
    return sprite
  }

  /**
   * Convert center coordinates to top left coordinates
   * @param {int} x Center X
   * @param {int} y Center Y
   * @param {int} h Height
   * @param {int} w Width
   * @return {[int, int]} Top left coordinates
   */
  static CenterToOuter (x, y, h, w) {
    return [x - w / 2, y - h / 2]
  }
}

export default DirectorHelper
