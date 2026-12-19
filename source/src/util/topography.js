/**
 * Topography of the current map: a 316x198 canvas holding one frame of the 'topography' atlas.
 * `data` is the RGBA pixel array that MulleDriveCar.pixel() samples.
 */
class TopographyMap {
  constructor (game) {
    this.game = game
    this.canvas = document.createElement('canvas')
    this.canvas.width = 316
    this.canvas.height = 198
    this.context = this.canvas.getContext('2d', { willReadFrequently: true })
    this.data = this.context.getImageData(0, 0, 316, 198).data
  }

  /**
   * @param {string} name Frame of the 'topography' atlas
   */
  draw (name) {
    const f = this.game.textures.get('topography').get(name)
    this.context.clearRect(0, 0, 316, 198)
    this.context.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, 316, 198)
    this.data = this.context.getImageData(0, 0, 316, 198).data
  }
}

export default TopographyMap
