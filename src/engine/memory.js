// Texture memory. Phones keep only the atlases of the scene on screen, load nothing ahead, and take half-size
// atlases where the server has them. `?lowmem` turns this on in a desktop browser, `?half` asks for half-size atlases.
import config from 'games/index'
import { indexTexture } from './atlas'

const params = new URLSearchParams(window.location.search)

export const lowMemory = params.has('lowmem') || window.matchMedia('(pointer: coarse)').matches

// The *.half.* files come from tools/to_half.py. The Pages workflow makes them and sets the flag.
export const halfSize = lowMemory && (window.MULLE_HALF_ATLASES === true || params.has('half'))

/** Queue the asset pack assets/<pack>-pack.json */
export function loadPack (loader, pack) {
  return loader.pack(pack, 'assets/' + pack + (halfSize ? '-pack.half.json' : '-pack.json'))
}

const ATLAS_KEY = /-sprites-\d+$/

/** Atlas keys that a loaded pack file lists */
function atlasKeys (game, pack) {
  const data = game.cache.json.get(pack)
  if (!data) return []
  return Object.values(data).flatMap(section => section?.files || [])
    .filter(file => file.type === 'atlas').map(file => file.key)
}

/**
 * Drop the atlases that the scene `scene` does not need. Call it before the scene loads its packs.
 * @param {Phaser.Game} game
 * @param {Phaser.Scene} scene
 */
export function unloadAtlases (game, scene) {
  const keep = new Set()
  for (const pack of [...config.packs, ...config.latePacks, ...scene.packList()]) {
    for (const key of atlasKeys(game, pack)) keep.add(key)
  }

  // The transition still comes from the movie that was just left, and the next scene shows it while it loads
  const still = game.mulle.activeCutscene
  if (still) {
    const { byFileNum, byFileName, byName } = game.mulle.director
    const entry = byFileNum.get('00.CXT_' + still) || byFileName.get('00.CXT_' + still) || byName.get(still)
    if (entry) keep.add(entry.key)
  }

  const gone = new Set(game.textures.getTextureKeys().filter(key => ATLAS_KEY.test(key) && !keep.has(key)))
  if (!gone.size) return

  // A cached pack file makes the loader skip the pack, so it goes too
  for (const pack of game.cache.json.getKeys()) {
    if (atlasKeys(game, pack).some(key => gone.has(key))) game.cache.json.remove(pack)
  }
  for (const key of gone) game.textures.remove(key)

  // The first texture with a member name wins, so the index is built again from what is left
  for (const map of Object.values(game.mulle.director)) map.clear()
  for (const key of game.textures.getTextureKeys()) indexTexture(game.mulle.director, game.textures.get(key))
}

/** Bytes of all loaded textures (RGBA, uncompressed) */
export function textureBytes (game) {
  let bytes = 0
  for (const key of game.textures.getTextureKeys()) {
    for (const source of game.textures.get(key).source) bytes += source.width * source.height * 4
  }
  return bytes
}
