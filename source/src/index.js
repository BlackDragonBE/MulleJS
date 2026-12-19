/*
console.log('Import Phaser');
import PIXI from 'expose-loader?PIXI!phaser-ce/build/custom/pixi.js';
import p2 from 'expose-loader?p2!phaser-ce/build/custom/p2.js';
import Phaser from 'expose-loader?Phaser!phaser-ce/build/custom/phaser-split.js';
*/

// import Phaser from 'phaser-ce';

import MulleGame from 'game'
import { installDebug } from 'util/debug'
console.debug('Import Game')

console.debug('Create game')
var game = new MulleGame()

console.debug('Override atlas')
Phaser.AnimationParser.JSONDataHash = function (game, json) {
  //  Malformed?
  if (!json['frames']) {
    console.warn("Phaser.AnimationParser.JSONDataHash: Invalid Texture Atlas JSON given, missing 'frames' object")
    console.log(json)
    return
  }

  //  Let's create some frames then
  var data = new Phaser.FrameData()

  //  By this stage frames is a fully parsed array
  var frames = json['frames']
  var newFrame
  var i = 0

  // Atlas pixels per game pixel (2 for the upscaled sprites). Frames are stored in game pixels.
  var scale = parseFloat(json.meta && json.meta.scale) || 1

  // console.log('json hash hijack', json['meta']['image'], frames);

  for (var key in frames) {
    newFrame = data.addFrame(new Phaser.Frame(
      i,
      frames[key].frame.x / scale,
      frames[key].frame.y / scale,
      frames[key].frame.w / scale,
      frames[key].frame.h / scale,
      key
    ))
    newFrame.textureScale = scale

    if (frames[key].trimmed) {
      newFrame.setTrim(
        frames[key].trimmed,
        frames[key].sourceSize.w,
        frames[key].sourceSize.h,
        frames[key].spriteSourceSize.x,
        frames[key].spriteSourceSize.y,
        frames[key].spriteSourceSize.w,
        frames[key].spriteSourceSize.h
      )
    }

    if (frames[key].rotated) {
      newFrame.rotated = true
    }

    if (frames[key].regpoint) {
      newFrame.regpoint = new Phaser.Point(frames[key].regpoint.x, frames[key].regpoint.y)
    }

    newFrame.dirName = frames[key].dirName
    newFrame.dirFile = frames[key].dirFile
    newFrame.dirNum = frames[key].dirNum

    if (frames[key].id) {
      newFrame.id = frames[key].id
    }

    i++
  }

  return data
}

// Frames of upscaled atlases are in game pixels, but the texture region is textureScale times larger.
// Sprite size, hit areas and positions keep using the game-pixel frame; only the UVs use the real region.
for (const type of [Phaser.Sprite, Phaser.Image, Phaser.Button, Phaser.TileSprite]) {
  const proto = type.prototype
  if (!Object.prototype.hasOwnProperty.call(proto, 'setFrame')) continue
  const original = proto.setFrame
  proto.setFrame = function (frame) {
    original.call(this, frame)
    // Phaser marks every texture as game.resolution-times larger and halves it when drawing. Our
    // textures are in game pixels (upscaled ones through the crop below), so undo that.
    this.texture.baseTexture.resolution = 1
    const k = frame.textureScale
    if (k && k !== 1) {
      const crop = this.texture.crop
      crop.x = frame.x * k
      crop.y = frame.y * k
      crop.width = frame.width * k
      crop.height = frame.height * k
      this.texture._updateUvs()
    }
  }
}

window.addEventListener('pagehide', event => {
  // A state that is still loading does not own the saved inventory yet.
  if (!event.persisted && game.state._created) game.state.getCurrentState().shutdown()
  if (game.mulle && game.mulle.user) game.mulle.user.save()
})

window.game = game
installDebug(game)

// module.exports = game;
