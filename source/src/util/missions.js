import Phaser from 'phaser'
import MulleSprite from '../objects/sprite'
import MulleButton from '../objects/button'

function nextMission (game, type) {
  const user = game.mulle.user
  if (!user.missionIsComing || !user.NrOfBuiltCars || user.NrOfBuiltCars % 2) return
  const mission = Object.values(game.cache.getJSON('MissionsDB'))
    .find(m => !user.givenMissions.includes(m.MissionId))
  if (mission && mission.type === type) return mission
}

function delivered (user, mission) {
  user.givenMissions.push(mission.MissionId)
  user.missionIsComing = false
  user.save()
}

function blockInput (game) {
  const blocker = game.add.sprite(0, 0)
  blocker.hitArea = new Phaser.Rectangle(0, 0, 640, 480)
  blocker.inputEnabled = true
  blocker.input.priorityID = 100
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
  const blocker = blockInput(game)
  const phone = scene.phone
  phone.x = 319
  const shake = game.add.tween(phone).to({ x: 321 }, 1000 / 12, Phaser.Easing.Linear.None, true, 0, -1, true)
  play(game, '03e001v0', () => {
    shake.stop()
    phone.x = 319
    phone.setDirectorMember('03.DXR', 100)
    // The call picture covers the room: draw it above the floor parts and the car
    const layer = phone.parent.getChildIndex(phone)
    phone.bringToTop()
    play(game, mission.sound, () => {
      delivered(game.mulle.user, mission)
      phone.setDirectorMember('03.DXR', 102)
      phone.parent.setChildIndex(phone, layer)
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
  const mailbox = new MulleButton(game, 320, 240, mission ? {
    imageDefault: ['04.DXR', 44],
    click: () => {
      const blocker = blockInput(game)
      const open = () => {
        delivered(game.mulle.user, mission)
        const letter = new MulleSprite(game, 320, 240)
        letter.setDirectorMember('CDDATA.CXT', mission.image)
        game.add.existing(letter)
        play(game, mission.sound, () => {
          blocker.events.onInputDown.addOnce(() => {
            letter.destroy()
            blocker.destroy()
            mailbox.destroy()
            game.add.existing(new MulleButton(game, 320, 240, empty))
          })
        })
      }
      if (!yard.mulleActor) play(game, '04d020v0', open)
      else if (yard.mulleActor.talk('04d020v0', open) === false) open()
    }
  } : empty)
  game.add.existing(mailbox)
}
