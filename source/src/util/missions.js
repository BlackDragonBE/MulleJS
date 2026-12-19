import MulleSprite from '../objects/sprite'
import MulleButton from '../objects/button'
import { toTop } from '../engine/display'

function nextMission (game, type) {
  const user = game.mulle.user
  if (!user.missionIsComing || !user.NrOfBuiltCars || user.NrOfBuiltCars % 2) return
  const mission = Object.values(game.cache.json.get('MissionsDB'))
    .find(m => !user.givenMissions.includes(m.MissionId))
  if (mission && mission.type === type) return mission
}

function delivered (user, mission) {
  user.givenMissions.push(mission.MissionId)
  user.missionIsComing = false
  user.save()
}

/**
 * Full-screen zone that swallows every click; it is added last, so it is the top input object.
 * @param {MulleScene} scene
 * @return {Phaser.GameObjects.Zone}
 */
export function blockInput (scene) {
  const blocker = scene.add.zone(0, 0, 640, 480).setOrigin(0).setInteractive()
  blocker.isBlocker = true
  return blocker
}

function play (game, id, done) {
  if (!game.mulle.playAudio(id, done)) done()
}

export function startPhone (scene) {
  const game = scene.game
  const mission = nextMission(game, '#Telephone')
  if (!mission) return false
  game.mulle.addAudio('mission')
  const blocker = blockInput(scene)
  const phone = scene.phone
  phone.x = 319
  const shake = scene.tweens.add({ targets: phone, x: 321, duration: 1000 / 12, ease: 'Linear', repeat: -1, yoyo: true })
  play(game, '03e001v0', () => {
    shake.stop()
    phone.x = 319
    phone.setDirectorMember('03.DXR', 100)
    // The call picture covers the room: draw it above the floor parts and the car
    const layer = scene.children.getIndex(phone)
    toTop(phone)
    play(game, mission.sound, () => {
      delivered(game.mulle.user, mission)
      phone.setDirectorMember('03.DXR', 102)
      scene.children.moveTo(phone, layer)
      blocker.destroy()
    })
  })
  return true
}

export function addMailbox (yard) {
  const game = yard.game
  const mission = nextMission(game, '#Mail')
  const empty = {
    imageDefault: ['04.DXR', 42],
    imageHover: ['04.DXR', 43],
    soundHover: '04e009v0',
    soundDefault: '04e010v0',
    click: () => {
      if (yard.mulleActor && yard.mulleActor.talkAudio) return
      if (yard.mulleActor) yard.mulleActor.talk('04d001v0')
      else game.mulle.playAudio('04d001v0')
    }
  }
  const mailbox = new MulleButton(yard, 320, 240, mission ? {
    imageDefault: ['04.DXR', 44],
    click: () => {
      const blocker = blockInput(yard)
      const open = () => {
        delivered(game.mulle.user, mission)
        const letter = new MulleSprite(yard, 320, 240)
        letter.setDirectorMember('CDDATA.CXT', mission.image)
        yard.add.existing(letter)
        play(game, mission.sound, () => {
          blocker.once('pointerdown', () => {
            letter.destroy()
            blocker.destroy()
            mailbox.destroy()
            yard.add.existing(new MulleButton(yard, 320, 240, empty))
          })
        })
      }
      if (!yard.mulleActor) play(game, '04d020v0', open)
      else if (yard.mulleActor.talk('04d020v0', open) === false) open()
    }
  } : empty)
  yard.add.existing(mailbox)
}
