/* global Phaser */
'use strict'

/**
 * Medal pictures (cast member names, same in every movie that carries them) and the voice that
 * follows the chime when it is earned (05.DXR MedalBH)
 * 1 hill, 2 far away, 3 mud, 4 car show, 5 racing, 6 weak bridge
 */
export const MEDALS = {
  1: { image: '00n004v0', voice: '05d008v0' },
  2: { image: '00n005v0', voice: '05d009v0' },
  3: { image: '00n006v0', voice: '05d007v0' },
  4: { image: '00n007v0', voice: null },
  5: { image: '00n010v0', voice: '05d006v0' },
  6: { image: '00n009v0', voice: '05d010v0' }
}

const CHIME = '00e021v0'

// Corner of the driving screen where the medal icon blinks
const BLINK_X = 16
const BLINK_Y = 420

// MedalBH runs on the 12 fps score
const FRAME_MS = 1000 / 12
const BLINK_SPEED = 5

/**
 * Medal picture from a movie's cast
 * @param {Phaser.Game} game
 * @param {string} dir Director movie, e.g. '08.DXR'
 * @param {number} id Medal 1-6
 * @return {{key: string, name: string, frame: Phaser.Frame}|false}
 */
export function medalImage (game, dir, id) {
  return game.mulle.getDirectorImage(dir, MEDALS[id].image)
}

/**
 * Chime, blink the medal icon in the corner and speak the medal's voice (MedalBH.Blink)
 * @param {Phaser.Game} game
 * @param {number} id Medal 1-6
 */
function blinkMedal (game, id) {
  const medal = MEDALS[id]
  const image = medalImage(game, '05.DXR', id)

  if (!image) return

  const sprite = new Phaser.Sprite(game, BLINK_X, BLINK_Y, image.key, image.name)
  sprite.visible = false
  game.add.existing(sprite)
  game.mulle.stopMedalSound()
  game.mulle.medalSprite = sprite
  game.mulle.medalPlaying = true
  sprite.events.onDestroy.addOnce(() => {
    game.mulle.medalPlaying = false
    game.mulle.medalSprite = null
    game.time.events.remove(timer)
    if (sound && !soundDone) sound.stop()
  })

  let sound
  let counter = 1
  let voicePlayed = false
  let soundDone = false

  const play = (name) => {
    soundDone = false

    sound = game.mulle.playAudio(name, () => { soundDone = true })
    if (!sound) soundDone = true
  }

  play(CHIME)

  const timer = game.time.events.loop(FRAME_MS, () => {
    if (soundDone) {
      if (!voicePlayed && medal.voice) {
        voicePlayed = true
        play(medal.voice)
      } else {
        sprite.destroy()
        return
      }
    }

    counter++

    if ((counter + Math.floor(3 * BLINK_SPEED / 2)) % (BLINK_SPEED * 2) === 0) {
      sprite.visible = true
    } else if (counter % (BLINK_SPEED * 2) === 0) {
      sprite.visible = false
    }
  })
}

/**
 * Give the current car a medal. When it is new and the driving screen is up, the medal blinks in
 * the corner with its chime and voice.
 * @param {Phaser.Game} game
 * @param {number} id Medal 1-6
 * @return {boolean} False if the car already had the medal
 */
export function awardMedal (game, id) {
  if (!game.mulle.user.addMedal(id)) return false

  if (game.state.current === 'world' || game.state.current === 'carshow') blinkMedal(game, id)

  return true
}
