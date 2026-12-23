import Phaser from 'phaser'
import { releaseBitmaps } from './imagedecode'

// Prepares every atlas that carries Director metadata (see build_scripts/assets/build_spritesheets.py):
//  - Upscaled atlases (meta.scale = k) keep frame sizes in game pixels and sample the k times larger region.
//  - Frame pivots come from the Director registration point, so sprites need no pivot code.
//  - Frames are indexed in game.mulle.director for member lookups.

export function installAtlases (game) {
  game.textures.on(Phaser.Textures.Events.ADD, key => {
    const texture = game.textures.get(key)
    releaseBitmaps(texture)
    prepareTexture(game, texture)
  })
}

export function prepareTexture (game, texture) {
  if (!texture.customData || !texture.customData.meta) return
  const k = parseFloat(texture.customData.meta.scale) || 1
  const dir = game.mulle.director

  for (const name of texture.getFrameNames()) {
    const frame = texture.get(name)
    const d = frame.customData
    if (!d || !d.frame) continue

    if (k !== 1) {
      const { x, y, w, h } = d.frame
      const tw = frame.source.width
      const th = frame.source.height
      frame.setSize(w / k, h / k, x / k, y / k)
      frame.setUVs(w / k, h / k, x / tw, 1 - y / th, (x + w) / tw, 1 - (y + h) / th)
    }

    frame.customPivot = true
    frame.pivotX = d.regpoint ? d.regpoint.x / frame.width : 0
    frame.pivotY = d.regpoint ? d.regpoint.y / frame.height : 0

    frame.regpoint = d.regpoint || null
    frame.dirFile = d.dirFile
    frame.dirName = d.dirName
    frame.dirNum = d.dirNum
    frame.id = d.id

    index(dir, texture, name, frame, d)
  }
}

function index (dir, texture, name, frame, d) {
  const entry = { key: texture.key, name, frame }
  const add = (map, id) => { if (id !== undefined && id !== null && !map.has(id)) map.set(id, entry) }
  add(dir.byFileNum, `${d.dirFile}_${d.dirNum}`)
  add(dir.byFileName, `${d.dirFile}_${d.dirName}`)
  add(dir.byName, d.dirName)
  add(dir.byId, d.id)
}

/** Add the frames of a prepared atlas to the Director lookups again */
export function indexTexture (dir, texture) {
  if (!texture.customData?.meta) return
  for (const name of texture.getFrameNames()) {
    const frame = texture.get(name)
    if (frame.customData?.frame) index(dir, texture, name, frame, frame.customData)
  }
}
