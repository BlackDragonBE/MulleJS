import Phaser from 'phaser'

// Decodes loaded images off the main thread and in parallel.
// Phaser gives an HTMLImageElement to WebGL, so the browser decodes each atlas on the main thread during the
// upload, one after another. An ImageBitmap is decoded before the upload. WebGL ignores its unpack flags for an
// ImageBitmap, so the bitmap is made flipped and premultiplied, as the textures expect.
//
// The bitmap is only for the upload: the texture then keeps the image element, as without this module. Canvas
// drawImage() and a restored WebGL context need the image the right way up, and the bitmap memory is freed.

const images = new WeakMap() // ImageBitmap -> image element of the same file

const OPTIONS = { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }

Phaser.Loader.FileTypes.ImageFile.prototype.onProcess = function () {
  this.state = Phaser.Loader.FILE_PROCESSING

  const blob = this.xhrLoader.response
  const image = new Image()
  const url = URL.createObjectURL(blob)
  const loaded = new Promise((resolve, reject) => {
    image.onload = resolve
    image.onerror = reject
    image.src = url
  })

  Promise.all([createImageBitmap(blob, OPTIONS), loaded]).then(([bitmap]) => {
    URL.revokeObjectURL(url)
    images.set(bitmap, image)
    this.data = bitmap
    this.onProcessComplete()
  }, () => {
    URL.revokeObjectURL(url)
    this.onProcessError()
  })
}

/** Call for every new texture, after its upload: swaps the bitmaps for the image elements */
export function releaseBitmaps (texture) {
  for (const source of texture.source) {
    const bitmap = source.image
    const image = images.get(bitmap)
    if (!image) continue
    source.image = source.source = source.glTexture.pixels = image
    bitmap.close()
  }
}
