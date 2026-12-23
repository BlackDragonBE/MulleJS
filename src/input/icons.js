// Gamepad button pictures from Kenney's Input Prompts (CC0, icons/LICENSE.txt). Files are <family>-<button>.svg.
const files = import.meta.glob('./icons/*.svg', { eager: true, query: '?inline', import: 'default' })

/** A data URL of the picture of a button, for the kind of pad in use */
export const icon = (family, button) => files[`./icons/${family}-${button}.svg`]

/** Make the pictures of one kind of pad available to Phaser scenes, as 'pad-<family>-<button>' */
export function addIconTextures (game, family) {
  for (const path of Object.keys(files)) {
    const key = 'pad-' + path.slice('./icons/'.length, -'.svg'.length)
    if (key.startsWith(`pad-${family}-`) && !game.textures.exists(key)) game.textures.addBase64(key, files[path])
  }
}
